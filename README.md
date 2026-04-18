# 🔒 Vault App — Complete Setup Guide

## Project Structure
```
vault-app/
├── backend/
│   ├── server.js              ← Main entry point
│   ├── package.json
│   ├── .env.example           ← Copy to .env and fill values
│   ├── routes/
│   │   ├── auth.js            ← Login, Register, Refresh
│   │   ├── vault.js           ← Upload, Download, Delete
│   │   └── converter.js       ← Encrypt/Decrypt any file
│   ├── middleware/
│   │   └── auth.js            ← JWT verification
│   └── services/
│       ├── cryptoService.js   ← AES-256-GCM encryption
│       ├── driveService.js    ← Google Drive API
│       └── userStore.js       ← JSON file-based user DB
└── frontend/
    └── public/
        └── index.html         ← Complete UI (served by backend)
```

---

## ✅ STEP 1 — Install Node.js

Download from https://nodejs.org (choose LTS version)

Verify:
```bash
node --version   # should show v18 or higher
npm --version
```

---

## ✅ STEP 2 — Google Cloud Setup (15 minutes)

### 2a. Create Project
1. Go to https://console.cloud.google.com
2. Click **"Select a project"** → **"New Project"**
3. Name: `vault-app` → Click **Create**

### 2b. Enable Google Drive API
1. Go to **APIs & Services** → **Library**
2. Search: `Google Drive API`
3. Click → **Enable**

### 2c. Create Service Account
1. Go to **APIs & Services** → **Credentials**
2. Click **"+ Create Credentials"** → **"Service Account"**
3. Name: `vault-service` → Click **Create and Continue**
4. Skip role selection → Click **Done**

### 2d. Download JSON Key
1. Click on the service account you just created
2. Go to **"Keys"** tab
3. Click **"Add Key"** → **"Create new key"**
4. Choose **JSON** → Download
5. Open the downloaded `.json` file — you'll need this content

### 2e. Create Google Drive Folder
1. Go to https://drive.google.com
2. Create a new folder: **"VaultStorage"**
3. Right-click the folder → **Share**
4. Add the service account email (looks like: `vault-service@your-project.iam.gserviceaccount.com`)
5. Give it **Editor** permission
6. Copy the folder ID from the URL:
   `https://drive.google.com/drive/folders/`**`THIS_PART_IS_THE_ID`**

---

## ✅ STEP 3 — Configure Environment

```bash
cd vault-app/backend
cp .env.example .env
```

Open `.env` and fill in:

```env
PORT=3000
JWT_SECRET=<run: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))">
REFRESH_TOKEN_SECRET=<run above command again for a different value>

# Paste the ENTIRE content of your downloaded JSON key file (minified to one line)
GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"..."}

# The folder ID from Google Drive URL
GOOGLE_DRIVE_FOLDER_ID=1ABCdef_xxxxxxxxxxxxxxxxxxxxxxxx

FRONTEND_URL=http://localhost:3000
```

### Generate JWT secrets (run in terminal):
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```
Run this **twice** — use first output for `JWT_SECRET`, second for `REFRESH_TOKEN_SECRET`.

### Minify the JSON key (run in terminal):
```bash
cat /path/to/downloaded-key.json | tr -d '\n'
```
Copy the single-line output and paste as `GOOGLE_SERVICE_ACCOUNT_JSON` value.

---

## ✅ STEP 4 — Install & Run

```bash
cd vault-app/backend
npm install
npm start
```

You should see:
```
╔══════════════════════════════════════════╗
║   🔒  VAULT APP BACKEND — Running        ║
║   Port  : 3000                           ║
║   URL   : http://localhost:3000          ║
╚══════════════════════════════════════════╝
```

Open browser: **http://localhost:3000**

---

## ✅ STEP 5 — Test the App

1. **Register** a new account (any email + password)
2. Go to **Vault** → upload any file + enter a vault password
3. Check your **Google Drive** folder — you'll see the `.vault` file
4. Click **⬇** to download encrypted file
5. Click **🔓** to decrypt and download original
6. Go to **Encrypt Converter** → test standalone encrypt/decrypt

---

## 🌐 Deploy to Internet (Optional)

### Free hosting with Render.com:
1. Push code to GitHub
2. Go to https://render.com → New → Web Service
3. Connect GitHub repo
4. Root directory: `backend`
5. Build command: `npm install`
6. Start command: `node server.js`
7. Add all `.env` variables in Render's **Environment** section
8. Deploy → get your public URL

### Or use Railway.app / Fly.io (similar steps)

---

## 🔒 Security Notes

- `JWT_SECRET` and `REFRESH_TOKEN_SECRET` must be **long random strings** (64+ chars)
- Never commit `.env` to Git (add it to `.gitignore`)
- For production: add HTTPS (Render/Railway do this automatically)
- Vault password is **never stored** — used only during encryption/decryption, then discarded
- Encrypted files on Google Drive are **unreadable** without the correct password

---

## ❓ Troubleshooting

| Problem | Solution |
|---|---|
| `Cannot find module` | Run `npm install` in `backend/` folder |
| Google Drive error | Check service account email has Editor access to folder |
| JWT errors | Make sure `JWT_SECRET` is set in `.env` |
| Port already in use | Change `PORT=3001` in `.env` |
| File upload fails | Check file is under 50MB |
