# AuditAI — Audit Bisnis UMKM

PWA audit bisnis UMKM berbasis multi-agent AI. Interview conversational → 5 AI agent analisis paralel → dashboard hasil lengkap.

## Stack
- React 18 + Vite
- Groq API (llama-3.3-70b-versatile)
- Vercel Serverless Function (proxy key)

## Struktur File
```
umkm-audit/
├── api/
│   └── groq.js          ← Vercel proxy (Groq key aman di sini)
├── public/
│   └── manifest.json    ← PWA manifest
├── src/
│   ├── main.jsx
│   └── App.jsx          ← App utama
├── index.html
├── vite.config.js
├── vercel.json
└── package.json
```

## Deploy ke Vercel

### 1. Install dependencies
```bash
npm install
```

### 2. Test lokal
```bash
npm run dev
```
> Catatan: endpoint `/api/groq` tidak akan jalan di dev mode tanpa Vercel CLI.
> Untuk dev lokal pakai Vercel CLI:
> ```bash
> npm i -g vercel
> vercel dev
> ```

### 3. Push ke GitHub
```bash
git init
git add .
git commit -m "init: umkm audit ai"
git remote add origin https://github.com/USERNAME/umkm-audit.git
git push -u origin main
```

### 4. Deploy di Vercel
1. Buka [vercel.com](https://vercel.com) → New Project
2. Import repo GitHub tadi
3. **Settings → Environment Variables**, tambahkan:
   - Key: `GROQ_API_KEY`
   - Value: `gsk_xxxxxxxxxxxxxxxx` (dari console.groq.com)
4. Klik **Deploy**

### 5. PWA
Setelah deploy, buka di HP → browser akan offer "Add to Home Screen" otomatis.
Tambahkan icon (192x192 dan 512x512 PNG) ke folder `public/` untuk tampilan PWA yang proper.

## Agent Architecture
```
Interview Agent  →  Scoring Agent
                →  Health Agent       (paralel)
                →  AI Mapping Agent   (paralel)
                →  Pitch Agent        (paralel)
                →  Roadmap Agent      (paralel)
```
