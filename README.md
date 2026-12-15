# DDGDVC Campus Lost & Found

Public, no-login Lost & Found portal for **Dwaraka Doss Goverdhan Doss Vaishnav College (DDGDVC)**, Arumbakkam, Chennai. Built with **Vite + plain JavaScript** on the frontend and **Express 5 + SQLite (`better-sqlite3`)** on the backend.

## Features

- **Open access without accounts**: Anyone on campus can browse, search, and post Lost or Found items without registering or logging in.
- **One-time manage links**: Creating a report returns a secret manage URL (`/#/manage/:id?token=...`). Only its SHA-256 hash is stored in SQLite, verified with `crypto.timingSafeEqual`.
- **Contact protection**: Contact information is never returned by list or detail endpoints. Visitors must click **Show contact** (`POST /api/items/:id/contact`), which is strictly rate-limited.
- **Safe image uploads**: Optional JPEG, PNG, and WebP photos (max 3 MB) are verified by magic bytes, resized/compressed with `sharp`, stripped of EXIF/GPS metadata, and served with `nosniff` and `Content-Security-Policy: default-src 'none'`.
- **Abuse & spam defenses**: `helmet` CSP, `zod` strict schema validation, hidden honeypot + minimum submission time check, URL-spam/profanity filtering, and tiered `express-rate-limit` rules.
- **Auto-archiving**: Listings older than 90 days are automatically archived on startup and every 24 hours.
- **Hidden moderation console**: Optional `/admin` view protected by `ADMIN_KEY` (disabled completely if `ADMIN_KEY` is blank).

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   On Windows PowerShell:
   ```powershell
   Copy-Item .env.example .env
   ```
3. Update `SITE_CONFIG` at the top of `src/main.js` with your real campus Security/Admin Desk location, hours, phone, email, and optional social links, and set `<link rel="canonical">` in `index.html`.
4. Run in development (API on `:5000` + Vite on `:5173` with `/api` and `/uploads` proxy):
   ```bash
   npm run dev
   ```
5. Lint and build for production:
   ```bash
   npm run lint
   npm run build
   npm start
   ```

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | Express server port |
| `NODE_ENV` | `development` | Set to `production` in deployment |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:5000` | Comma-separated CORS allowlist (include your production domain, e.g. `https://lostandfound.example.edu`) |
| `TRUST_PROXY` | `false` | Set to `1` behind a reverse proxy (Render, Railway, Nginx) so rate limits use client IPs |
| `DB_PATH` | `./data/lost-and-found.db` | SQLite database file path |
| `UPLOAD_DIR` | `./uploads` | Directory for processed item photos |
| `ADMIN_KEY` | *(empty)* | Secret key for `/admin` and `/api/admin/*`. Leave blank to disable admin routes completely |

## Hidden Admin Moderation

- Navigate directly to `/admin` (or `/#/admin`). It is intentionally not linked anywhere in the public UI and disallowed in `public/robots.txt`.
- Enter your `ADMIN_KEY` (sent in the `X-Admin-Key` header and compared in constant time).
- From the console you can view all items (including resolved and archived) and mark items resolved or delete spam (which also deletes uploaded images from disk).

## Deployment

### Render / Railway / VPS (Persistent Disk)

1. Attach a persistent disk/volume and mount it for both SQLite and uploads (for example `/var/data`), then set:
   - `NODE_ENV=production`
   - `TRUST_PROXY=1`
   - `ALLOWED_ORIGINS=https://your-domain.example`
   - `DB_PATH=/var/data/lost-and-found.db`
   - `UPLOAD_DIR=/var/data/uploads`
   - `ADMIN_KEY=<strong-random-secret>`
2. Build command: `npm ci && npm run build`
3. Start command: `npm start`

### Docker

```bash
docker build -t ddgdvc-lost-and-found .
docker run -d \
  --name ddgdvc-laf \
  -p 5000:5000 \
  -e ALLOWED_ORIGINS=https://your-domain.example \
  -e TRUST_PROXY=1 \
  -e ADMIN_KEY=your-strong-random-secret \
  -v laf_data:/app/data \
  -v laf_uploads:/app/uploads \
  ddgdvc-lost-and-found
```

## SQLite Backups

Because SQLite runs in WAL mode, create safe online backups using SQLite's `.backup` command or copy during downtime:

```bash
sqlite3 ./data/lost-and-found.db ".backup './data/backup-$(date +%F).db'"
```
