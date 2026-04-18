// services/cryptoService.js
const crypto = require('crypto');

const ALGORITHM   = 'aes-256-gcm';
const KEY_LEN     = 32;     // 256 bits
const IV_LEN      = 12;     // 96 bits (GCM standard)
const AUTH_TAG_LEN = 16;    // 128 bits
const SALT_LEN    = 32;     // 256 bits
const PBKDF2_ITER = 310_000; // OWASP 2023 recommendation
const PBKDF2_HASH = 'sha256';

// ── Derive AES key from password + salt ─────────────────────────
function deriveKey(password, salt) {
  return crypto.pbkdf2Sync(
    password,
    salt,
    PBKDF2_ITER,
    KEY_LEN,
    PBKDF2_HASH
  );
}

// ── Encrypt file buffer ──────────────────────────────────────────
// Output format: [salt:32][iv:12][authTag:16][ciphertext:N]
function encryptBuffer(plainBuffer, password) {
  const salt    = crypto.randomBytes(SALT_LEN);
  const iv      = crypto.randomBytes(IV_LEN);
  const key     = deriveKey(password, salt);

  const cipher  = crypto.createCipheriv(ALGORITHM, key, iv);
  const enc1    = cipher.update(plainBuffer);
  const enc2    = cipher.final();
  const authTag = cipher.getAuthTag();

  // Zero the key from memory ASAP
  key.fill(0);

  return Buffer.concat([salt, iv, authTag, enc1, enc2]);
}

// ── Decrypt file buffer ──────────────────────────────────────────
// Expects buffer in format: [salt:32][iv:12][authTag:16][ciphertext:N]
function decryptBuffer(encBuffer, password) {
  if (encBuffer.length < SALT_LEN + IV_LEN + AUTH_TAG_LEN + 1) {
    throw new Error('Invalid encrypted file — too small');
  }

  let offset = 0;
  const salt    = encBuffer.subarray(offset, offset + SALT_LEN);  offset += SALT_LEN;
  const iv      = encBuffer.subarray(offset, offset + IV_LEN);    offset += IV_LEN;
  const authTag = encBuffer.subarray(offset, offset + AUTH_TAG_LEN); offset += AUTH_TAG_LEN;
  const ciphertext = encBuffer.subarray(offset);

  const key     = deriveKey(password, salt);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted;
  try {
    const d1 = decipher.update(ciphertext);
    const d2 = decipher.final();
    decrypted = Buffer.concat([d1, d2]);
  } catch {
    key.fill(0);
    throw new Error('Decryption failed — wrong password or corrupted file');
  }

  key.fill(0);
  return decrypted;
}

// ── Hash user login password (bcrypt-style with crypto) ─────────
function hashPassword(plainPassword) {
  const salt   = crypto.randomBytes(16).toString('hex');
  const hash   = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(plainPassword, storedHash) {
  const [salt, hash] = storedHash.split(':');
  const attempt      = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(attempt, 'hex'));
}

module.exports = {
  encryptBuffer,
  decryptBuffer,
  hashPassword,
  verifyPassword,
};
