// routes/auth.js
const express    = require('express');
const jwt        = require('jsonwebtoken');
const { v4: uuid } = require('uuid');
const rateLimit  = require('express-rate-limit');
const crypto     = require('../services/cryptoService');
const userStore  = require('../services/userStore');

const router = express.Router();

// Rate limit: max 10 attempts per 15 min on auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many attempts. Try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

function makeTokens(userId) {
  const accessToken = jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
  const refreshToken = jwt.sign(
    { userId },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' }
  );
  return { accessToken, refreshToken };
}

// ── POST /api/auth/register ──────────────────────────────────────
router.post('/register', authLimiter, (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const hashed = crypto.hashPassword(password);
    const user   = userStore.create({
      id:           uuid(),
      email:        email.toLowerCase().trim(),
      name:         name || email.split('@')[0],
      passwordHash: hashed,
      files:        [],
      createdAt:    new Date().toISOString(),
    });

    const { accessToken, refreshToken } = makeTokens(user.id);

    res.status(201).json({
      message: 'Account created',
      user:    { id: user.id, email: user.email, name: user.name },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    if (err.message === 'Email already registered') {
      return res.status(409).json({ error: err.message });
    }
    console.error('[register]', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// ── POST /api/auth/login ─────────────────────────────────────────
router.post('/login', authLimiter, (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const user = userStore.findByEmail(email);
    if (!user || !crypto.verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const { accessToken, refreshToken } = makeTokens(user.id);

    res.json({
      user:   { id: user.id, email: user.email, name: user.name },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error('[login]', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// ── POST /api/auth/refresh ───────────────────────────────────────
router.post('/refresh', (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(401).json({ error: 'No refresh token' });

  try {
    const payload = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    const user    = userStore.findById(payload.userId);
    if (!user) return res.status(401).json({ error: 'User not found' });

    const tokens = makeTokens(user.id);
    res.json(tokens);
  } catch {
    res.status(401).json({ error: 'Invalid or expired refresh token' });
  }
});

module.exports = router;
