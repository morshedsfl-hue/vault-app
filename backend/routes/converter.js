// routes/converter.js
const express      = require('express');
const multer       = require('multer');
const authenticate = require('../middleware/auth');
const crypto       = require('../services/cryptoService');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 50 * 1024 * 1024 },
});

// ── POST /api/converter/encrypt ──────────────────────────────────
// Encrypts any uploaded file and returns .vault blob for download
router.post('/encrypt', authenticate, upload.single('file'), async (req, res) => {
  try {
    const { password } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No file provided' });
    if (!password) return res.status(400).json({ error: 'Password required' });

    const { originalname, buffer } = req.file;
    const encBuf = crypto.encryptBuffer(buffer, password);

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition',
      `attachment; filename="${encodeURIComponent(originalname)}.vault"`);
    res.setHeader('Content-Length', encBuf.length);
    res.send(encBuf);

  } catch (err) {
    console.error('[converter/encrypt]', err);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/converter/decrypt ──────────────────────────────────
// Decrypts an uploaded .vault file and returns original file
router.post('/decrypt', authenticate, upload.single('file'), async (req, res) => {
  try {
    const { password, originalName } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No file provided' });
    if (!password) return res.status(400).json({ error: 'Password required' });

    const encBuf   = req.file.buffer;
    const plainBuf = crypto.decryptBuffer(encBuf, password);

    // Determine original filename
    const outName = originalName ||
      req.file.originalname.replace(/\.vault$/i, '') ||
      'decrypted_file';

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition',
      `attachment; filename="${encodeURIComponent(outName)}"`);
    res.setHeader('Content-Length', plainBuf.length);
    res.send(plainBuf);

  } catch (err) {
    console.error('[converter/decrypt]', err);
    const status = err.message.includes('wrong password') || err.message.includes('failed') ? 400 : 500;
    res.status(status).json({ error: err.message });
  }
});

module.exports = router;
