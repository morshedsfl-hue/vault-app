// services/userStore.js
// Simple JSON file-based user storage (no database required)
// For production, replace with PostgreSQL/MongoDB

const fs   = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../data/users.json');

// Ensure data directory exists
function ensureDir() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, JSON.stringify([]));
}

function readAll() {
  ensureDir();
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function writeAll(users) {
  ensureDir();
  fs.writeFileSync(DB_PATH, JSON.stringify(users, null, 2));
}

module.exports = {
  findByEmail(email) {
    return readAll().find(u => u.email === email.toLowerCase()) || null;
  },

  findById(id) {
    return readAll().find(u => u.id === id) || null;
  },

  create(user) {
    const users = readAll();
    if (users.find(u => u.email === user.email)) {
      throw new Error('Email already registered');
    }
    users.push(user);
    writeAll(users);
    return user;
  },

  // File metadata operations
  addFile(userId, fileMeta) {
    const users = readAll();
    const idx   = users.findIndex(u => u.id === userId);
    if (idx === -1) throw new Error('User not found');
    if (!users[idx].files) users[idx].files = [];
    users[idx].files.push(fileMeta);
    writeAll(users);
    return fileMeta;
  },

  getFiles(userId) {
    const user = this.findById(userId);
    return user ? (user.files || []) : [];
  },

  getFile(userId, fileId) {
    const files = this.getFiles(userId);
    return files.find(f => f.id === fileId) || null;
  },

  deleteFile(userId, fileId) {
    const users = readAll();
    const idx   = users.findIndex(u => u.id === userId);
    if (idx === -1) return false;
    const before = (users[idx].files || []).length;
    users[idx].files = (users[idx].files || []).filter(f => f.id !== fileId);
    writeAll(users);
    return users[idx].files.length < before;
  }
};
