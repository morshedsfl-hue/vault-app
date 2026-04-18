// services/driveService.js
const { google }  = require('googleapis');
const { Readable } = require('stream');

let _drive = null;

function getDrive() {
  if (_drive) return _drive;

  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/drive.file'],
  });

  _drive = google.drive({ version: 'v3', auth });
  return _drive;
}

// ── Upload encrypted blob to Drive ──────────────────────────────
async function uploadFile(encryptedBuffer, vaultFilename) {
  const drive    = getDrive();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  const res = await drive.files.create({
    requestBody: {
      name:    vaultFilename,           // e.g. "abc123_1234567890.vault"
      parents: folderId ? [folderId] : [],
    },
    media: {
      mimeType: 'application/octet-stream',
      body:     Readable.from(encryptedBuffer),
    },
    fields: 'id, name, size',
  });

  return res.data;   // { id, name, size }
}

// ── Download encrypted blob from Drive ──────────────────────────
async function downloadFile(driveFileId) {
  const drive = getDrive();

  const res = await drive.files.get(
    { fileId: driveFileId, alt: 'media' },
    { responseType: 'arraybuffer' }
  );

  return Buffer.from(res.data);
}

// ── Delete file from Drive ───────────────────────────────────────
async function deleteFile(driveFileId) {
  const drive = getDrive();
  await drive.files.delete({ fileId: driveFileId });
}

module.exports = { uploadFile, downloadFile, deleteFile };
