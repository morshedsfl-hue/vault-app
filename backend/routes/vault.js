// routes/vault.js
const express    = require('express');
const multer     = require('multer');
const { v4: uuid } = require('uuid');
const authenticate = require('../middleware/auth');
const crypto     = require('../services/cryptoService');
const drive      = require('../services/driveService');
const userStore  = require('../services/userStore');

const router = express.Router();

// Multer: memory storage, 50MB limit
const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 50 * 1024 * 1024 },
});

// ── POST /api/vault/upload ───────────────────────────────────────
// Encrypts file server-side and stores on Google Drive
router.post('/upload', authenticate, upload.single('file'), async (req, res) => {
  try {
    const { password } = req.body;
    if (!req.file)   return res.status(400).json({ error: 'No file provided' });
    if (!password)   return res.status(400).json({ error: 'Vault password required' });
    if (password.length < 4) return res.status(400).json({ error: 'Password too short' });

    const { originalname, buffer, mimetype, size } = req.file;

    // 1. Encrypt the file buffer
    const encryptedBuf = crypto.encryptBuffer(buffer, password);

    // 2. Upload encrypted blob to Google Drive
    const fileId       = uuid();
    const driveFilename = `${req.user.id}_${fileId}.vault`;
    const driveFile    = await drive.uploadFile(encryptedBuf, driveFilename);

    // 3. Save metadata in user store (NO password, NO plaintext stored)
    const ext = originalname.includes('.')
      ? originalname.split('.').pop().toLowerCase()
      : '';

    const fileMeta = {
      id:           fileId,
      originalName: originalname,
      ext,
      mimeType:     mimetype,
      size,
      encryptedSize: encryptedBuf.length,
      driveFileId:  driveFile.id,
      uploadedAt:   new Date().toISOString(),
    };

    userStore.addFile(req.user.id, fileMeta);

    res.status(201).json({
      message: 'File encrypted and stored',
      file:    fileMeta,
    });

  } catch (err) {
    console.error('[vault/upload]', err);
    res.status(500).json({ error: 'Upload failed: ' + err.message });
  }
});

// ── GET /api/vault/files ─────────────────────────────────────────
router.get('/files', authenticate, (req, res) => {
  try {
    const files = userStore.getFiles(req.user.id);
    res.json({ files });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/vault/files/:fileId/download ────────────────────────
// Downloads ENCRYPTED file from Drive (no decryption)
router.get('/files/:fileId/download', authenticate, async (req, res) => {
  try {
    const file = userStore.getFile(req.user.id, req.params.fileId);
    if (!file) return res.status(404).json({ error: 'File not found' });

    const encBuf = await drive.downloadFile(file.driveFileId);

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition',
      `attachment; filename="${encodeURIComponent(file.originalName)}.vault"`);
    res.setHeader('X-Original-Name', file.originalName);
    res.setHeader('X-Original-Ext', file.ext);
    res.setHeader('Content-Length', encBuf.length);
    res.send(encBuf);

  } catch (err) {
    console.error('[vault/download]', err);
    res.status(500).json({ error: 'Download failed: ' + err.message });
  }
});

// ── POST /api/vault/files/:fileId/decrypt-download ───────────────
// Downloads AND decrypts (user provides password)
router.post('/files/:fileId/decrypt-download', authenticate, async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) return res.status(400).json({ error: 'Password required' });

    const file = userStore.getFile(req.user.id, req.params.fileId);
    if (!file)  return res.status(404).json({ error: 'File not found' });

    const encBuf  = await drive.downloadFile(file.driveFileId);
    const plainBuf = crypto.decryptBuffer(encBuf, password);

    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition',
      `attachment; filename="${encodeURIComponent(file.originalName)}"`);
    res.setHeader('Content-Length', plainBuf.length);
    res.send(plainBuf);

  } catch (err) {
    console.error('[vault/decrypt-download]', err);
    const status = err.message.includes('wrong password') ? 400 : 500;
    res.status(status).json({ error: err.message });
  }
});

// ── DELETE /api/vault/files/:fileId ─────────────────────────────
router.delete('/files/:fileId', authenticate, async (req, res) => {
  try {
    const file = userStore.getFile(req.user.id, req.params.fileId);
    if (!file) return res.status(404).json({ error: 'File not found' });

    // Delete from Drive first
    await drive.deleteFile(file.driveFileId);

    // Remove metadata
    userStore.deleteFile(req.user.id, req.params.fileId);

    res.json({ message: 'File deleted' });
  } catch (err) {
    console.error('[vault/delete]', err);
    res.status(500).json({ error: 'Delete failed: ' + err.message });
  }
});

module.exports = router;
