// server.js — Vault App Backend Entry Point
require('dotenv').config();

const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const path       = require('path');
const rateLimit  = require('express-rate-limit');

const authRoutes      = require('./routes/auth');
const vaultRoutes     = require('./routes/vault');
const converterRoutes = require('./routes/converter');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Security headers ─────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false,  // We serve our own frontend
}));

// ── CORS ─────────────────────────────────────────────────────────
app.use(cors({
  origin:      process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// ── Body parsing ─────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Global rate limit ────────────────────────────────────────────
app.use(rateLimit({
  windowMs: 1 * 60 * 1000,   // 1 minute
  max:      100,              // 100 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
}));

// ── API Routes ───────────────────────────────────────────────────
app.use('/api/auth',      authRoutes);
app.use('/api/vault',     vaultRoutes);
app.use('/api/converter', converterRoutes);

// ── Health check ─────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status:  'ok',
    version: '1.0.0',
    time:    new Date().toISOString(),
  });
});

// ── Serve frontend (static files) ───────────────────────────────
app.use(express.static(path.join(__dirname, '../frontend/public')));

// Catch-all: serve index.html for any non-API route
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
  } else {
    res.status(404).json({ error: 'API route not found' });
  }
});

// ── Error handler ────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error('[ERROR]', err.stack);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message,
  });
});

// ── Start ─────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║   🔒  VAULT APP BACKEND — Running        ║
║   Port  : ${PORT}                           ║
║   Mode  : ${(process.env.NODE_ENV || 'development').padEnd(11)}                ║
║   URL   : http://localhost:${PORT}          ║
╚══════════════════════════════════════════╝
  `);
});

module.exports = app;
