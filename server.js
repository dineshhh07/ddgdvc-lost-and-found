import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import Database from 'better-sqlite3';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import multer from 'multer';
import sharp from 'sharp';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 5000;
const DB_PATH = path.resolve(
  __dirname,
  process.env.DB_PATH || path.join('data', 'lost-and-found.db')
);
const UPLOAD_DIR = path.resolve(
  __dirname,
  process.env.UPLOAD_DIR || 'uploads'
);
const DIST_DIR = path.join(__dirname, 'dist');
const ADMIN_KEY = (process.env.ADMIN_KEY || '').trim();
const ALLOWED_ORIGINS = [
  ...(
    process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:5000'
  )
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  ...(process.env.RENDER_EXTERNAL_URL
    ? [process.env.RENDER_EXTERNAL_URL.trim().replace(/\/+$/, '')]
    : []),
];

function parseTrustProxy(value) {
  if (!value || value === 'false') return false;
  if (value === 'true') return true;
  const num = Number(value);
  return Number.isInteger(num) && num >= 0 ? num : value;
}

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// --- SQLite Database Setup ---
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('lost', 'found')),
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('electronics', 'documents', 'keys', 'clothing', 'bags', 'id-cards', 'others')),
    date TEXT NOT NULL,
    location TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    contact TEXT NOT NULL,
    image_path TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
    manage_token_hash TEXT NOT NULL,
    archived_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_items_listing
    ON items (status, archived_at, created_at DESC);

  CREATE INDEX IF NOT EXISTS idx_items_filters
    ON items (type, category);
`);

function hashSha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function timingSafeHexEqual(hexA, hexB) {
  if (typeof hexA !== 'string' || typeof hexB !== 'string') return false;
  if (hexA.length !== hexB.length || hexA.length === 0) return false;
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function daysAgoDate(days) {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function seedSampleItems() {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM items').get();
  if (count > 0) return;

  const insert = db.prepare(`
    INSERT INTO items (
      id, type, title, category, date, location, description,
      contact, image_path, status, manage_token_hash, archived_at, created_at, updated_at
    ) VALUES (
      @id, @type, @title, @category, @date, @location, @description,
      @contact, @image_path, @status, @manage_token_hash, NULL, @created_at, @updated_at
    )
  `);

  const now = Date.now();
  const samples = [
    {
      id: crypto.randomUUID(),
      type: 'lost',
      title: 'Blue Leather Wallet',
      category: 'others',
      date: daysAgoDate(3),
      location: 'Central Library, 2nd Floor',
      description: 'Contains a library card and bus pass (no cash). Please reach out if found.',
      contact: '9000000001',
      image_path: null,
      status: 'open',
      manage_token_hash: hashSha256Hex(crypto.randomBytes(32).toString('hex')),
      created_at: new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString(),
      updated_at: new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: crypto.randomUUID(),
      type: 'found',
      title: 'Wireless Earbuds Case',
      category: 'electronics',
      date: daysAgoDate(2),
      location: 'Canteen Area',
      description: 'Found near the coffee counter. White charging case with a small scratch on the lid.',
      contact: 'security.desk@example.edu',
      image_path: null,
      status: 'open',
      manage_token_hash: hashSha256Hex(crypto.randomBytes(32).toString('hex')),
      created_at: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
      updated_at: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: crypto.randomUUID(),
      type: 'lost',
      title: 'Python Lab Notebook',
      category: 'documents',
      date: daysAgoDate(4),
      location: 'Block D, Room 402',
      description: 'Spiral-bound notebook with initials "A.B." on the cover. Needed for practical exams.',
      contact: 'student.demo@example.edu',
      image_path: null,
      status: 'open',
      manage_token_hash: hashSha256Hex(crypto.randomBytes(32).toString('hex')),
      created_at: new Date(now - 4 * 24 * 60 * 60 * 1000).toISOString(),
      updated_at: new Date(now - 4 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: crypto.randomUUID(),
      type: 'found',
      title: 'Silver Two-Wheeler Keys',
      category: 'keys',
      date: daysAgoDate(1),
      location: 'Parking Lot B',
      description: 'Found near the exit gate with a black braided keychain. Handed to gate security.',
      contact: '9000000002',
      image_path: null,
      status: 'open',
      manage_token_hash: hashSha256Hex(crypto.randomBytes(32).toString('hex')),
      created_at: new Date(now - 1 * 24 * 60 * 60 * 1000).toISOString(),
      updated_at: new Date(now - 1 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];

  const tx = db.transaction((rows) => {
    for (const row of rows) insert.run(row);
  });
  tx(samples);
}

seedSampleItems();

function archiveExpiredItems() {
  const nowIso = new Date().toISOString();
  const cutoffIso = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const info = db
    .prepare(
      `UPDATE items
       SET archived_at = ?, updated_at = ?
       WHERE archived_at IS NULL AND created_at < ?`
    )
    .run(nowIso, nowIso, cutoffIso);
  if (info.changes > 0) {
    console.log(`Archived ${info.changes} item(s) older than 90 days.`);
  }
}

archiveExpiredItems();
const archiveTimer = setInterval(archiveExpiredItems, 24 * 60 * 60 * 1000);
archiveTimer.unref();

// --- Helpers & Validation ---
const CATEGORIES = [
  'electronics',
  'documents',
  'keys',
  'clothing',
  'bags',
  'id-cards',
  'others',
];
const TYPES = ['lost', 'found'];
const STATUSES = ['open', 'resolved'];

const PUBLIC_COLUMNS =
  'id, type, title, category, date, location, description, image_path, status, created_at, updated_at';

const PROFANITY_REGEX =
  /\b(fuck|shit|bitch|asshole|bastard|dick|porn|xxx|slut|whore|cunt|nigger|faggot|scam|casino|betting|crypto\s*giveaway)\b/i;
const URL_REGEX = /(?:https?:\/\/|www\.)\S+/gi;
const INDIAN_PHONE_REGEX = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isValidCalendarDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() + 1 !== m ||
    dt.getUTCDate() !== d
  ) {
    return false;
  }
  return dateStr <= getTodayIST() && dateStr >= '2020-01-01';
}

function isValidContact(value) {
  const cleanedPhone = value.replace(/[\s()-]/g, '');
  if (INDIAN_PHONE_REGEX.test(cleanedPhone)) return true;
  if (EMAIL_REGEX.test(value)) return true;
  return false;
}

function countUrls(text) {
  const matches = text.match(URL_REGEX);
  return matches ? matches.length : 0;
}

const createItemSchema = z
  .object({
    type: z.enum(TYPES, {
      errorMap: () => ({ message: 'Type must be lost or found.' }),
    }),
    title: z
      .string()
      .trim()
      .min(2, 'Title must be at least 2 characters.')
      .max(80, 'Title must be at most 80 characters.'),
    category: z.enum(CATEGORIES, {
      errorMap: () => ({ message: 'Please choose a valid category.' }),
    }),
    date: z
      .string()
      .trim()
      .refine(isValidCalendarDate, {
        message: 'Date must be a valid date and not in the future.',
      }),
    location: z
      .string()
      .trim()
      .min(2, 'Location must be at least 2 characters.')
      .max(120, 'Location must be at most 120 characters.'),
    description: z
      .string()
      .trim()
      .max(1000, 'Description must be at most 1000 characters.')
      .optional()
      .default(''),
    contact: z
      .string()
      .trim()
      .min(5, 'Contact info is required.')
      .max(120, 'Contact info must be at most 120 characters.')
      .refine(isValidContact, {
        message:
          'Enter a valid 10-digit Indian mobile number or a valid email address.',
      }),
    website: z.string().optional().default(''),
    form_started_at: z.preprocess(
      (val) => (val === undefined || val === '' ? NaN : Number(val)),
      z.number().finite()
    ),
  })
  .strict();

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  type: z.enum(['', ...TYPES]).optional().default(''),
  category: z.enum(['', ...CATEGORIES]).optional().default(''),
  status: z.enum(STATUSES).optional().default('open'),
  sort: z.enum(['newest', 'oldest', 'date_desc', 'date_asc']).optional().default('newest'),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});

function formatZodErrors(zodError) {
  const details = {};
  for (const issue of zodError.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : 'form';
    if (!details[key]) {
      details[key] = issue.message;
    }
  }
  return details;
}

function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function deleteUploadIfPresent(imagePath) {
  if (!imagePath || !imagePath.startsWith('/uploads/')) return;
  const filename = path.basename(imagePath);
  const fullPath = path.join(UPLOAD_DIR, filename);
  if (fullPath.startsWith(UPLOAD_DIR) && fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
}

function escapeLike(str) {
  return str.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

// --- Express App & Security Middleware ---
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY));

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error('Origin not allowed by CORS policy');
      err.status = 403;
      return callback(err);
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Manage-Token', 'X-Admin-Key'],
  })
);

app.use(express.json({ limit: '100kb' }));

const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

const postItemLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Posting limit reached. You can submit up to 5 reports per hour.',
  },
});

const contactRevealLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many contact reveal requests. Please try again in 15 minutes.',
  },
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many admin requests. Try again later.' },
});

app.use('/api', globalApiLimiter);

// Safe static serving for uploaded images
app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    dotfiles: 'deny',
    index: false,
    fallthrough: false,
    setHeaders(res) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      res.setHeader('Cache-Control', 'public, max-age=86400');
    },
  })
);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 3 * 1024 * 1024,
    files: 1,
  },
});

// --- API Routes ---
app.get('/api/health', (_req, res) => {
  db.prepare('SELECT 1').get();
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/stats', (_req, res) => {
  const row = db
    .prepare(
      `SELECT
         SUM(CASE WHEN status = 'open' AND type = 'lost' AND archived_at IS NULL THEN 1 ELSE 0 END) AS openLost,
         SUM(CASE WHEN status = 'open' AND type = 'found' AND archived_at IS NULL THEN 1 ELSE 0 END) AS openFound,
         SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolved,
         COUNT(*) AS totalReported
       FROM items`
    )
    .get();

  const openLost = row.openLost || 0;
  const openFound = row.openFound || 0;
  const resolved = row.resolved || 0;
  const totalReported = row.totalReported || 0;

  res.json({
    openLost,
    openFound,
    openTotal: openLost + openFound,
    resolved,
    totalReported,
  });
});

app.get('/api/items', (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid query parameters.',
      details: formatZodErrors(parsed.error),
    });
  }

  const { search, type, category, status, sort, page, limit } = parsed.data;
  const conditions = ['archived_at IS NULL', 'status = ?'];
  const params = [status];

  if (type) {
    conditions.push('type = ?');
    params.push(type);
  }
  if (category) {
    conditions.push('category = ?');
    params.push(category);
  }
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    conditions.push(
      "(title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR location LIKE ? ESCAPE '\\')"
    );
    params.push(pattern, pattern, pattern);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const orderMap = {
    newest: 'created_at DESC',
    oldest: 'created_at ASC',
    date_desc: 'date DESC, created_at DESC',
    date_asc: 'date ASC, created_at ASC',
  };
  const orderBy = orderMap[sort] || 'created_at DESC';

  const countRow = db
    .prepare(`SELECT COUNT(*) AS total FROM items ${whereClause}`)
    .get(...params);
  const total = countRow.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;

  const rows = db
    .prepare(
      `SELECT ${PUBLIC_COLUMNS}
       FROM items
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return res.json({
    items: rows,
    total,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages,
  });
});

app.get('/api/items/:id', (req, res) => {
  const item = db
    .prepare(`SELECT ${PUBLIC_COLUMNS} FROM items WHERE id = ?`)
    .get(req.params.id);

  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }
  return res.json({ item });
});

app.post('/api/items/:id/contact', contactRevealLimiter, (req, res) => {
  const row = db
    .prepare('SELECT id, contact, status, archived_at FROM items WHERE id = ?')
    .get(req.params.id);

  if (!row || row.archived_at) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  return res.json({
    contact: row.contact,
    status: row.status,
  });
});

app.post('/api/items', postItemLimiter, upload.single('image'), async (req, res, next) => {
  try {
    const parsed = createItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed.',
        details: formatZodErrors(parsed.error),
      });
    }

    const data = parsed.data;

    // Honeypot and minimum-time-to-submit anti-bot checks
    if (data.website && data.website.trim().length > 0) {
      return res.status(400).json({
        error: 'Submission rejected.',
        details: { form: 'Automated submissions are not allowed.' },
      });
    }

    const elapsedMs = Date.now() - data.form_started_at;
    if (
      !Number.isFinite(elapsedMs) ||
      elapsedMs < 1500 ||
      elapsedMs > 24 * 60 * 60 * 1000
    ) {
      return res.status(400).json({
        error: 'Please take a moment to review the form before submitting.',
        details: { form: 'Form timing check failed. Please try submitting again.' },
      });
    }

    // URL spam & profanity checks
    if (countUrls(data.title) > 0 || countUrls(data.location) > 0) {
      return res.status(400).json({
        error: 'Links are not allowed in the title or location.',
        details: { title: 'Remove web links from title and location.' },
      });
    }
    if (countUrls(data.description) > 1) {
      return res.status(400).json({
        error: 'Too many links in description (maximum 1 allowed).',
        details: { description: 'At most 1 link is allowed in the description.' },
      });
    }
    if (
      PROFANITY_REGEX.test(data.title) ||
      PROFANITY_REGEX.test(data.location) ||
      PROFANITY_REGEX.test(data.description)
    ) {
      return res.status(400).json({
        error: 'Your submission contains disallowed language.',
        details: { form: 'Please remove inappropriate or spam words.' },
      });
    }

    let imagePath = null;
    if (req.file) {
      const detectedType = detectImageType(req.file.buffer);
      if (!detectedType) {
        return res.status(400).json({
          error: 'Invalid image file. Only JPEG, PNG, and WebP images are allowed.',
          details: { image: 'Unsupported or corrupted image file.' },
        });
      }

      const filename = `${crypto.randomUUID()}.${detectedType === 'jpeg' ? 'jpg' : detectedType}`;
      const destination = path.join(UPLOAD_DIR, filename);

      // Auto-orient from EXIF then re-encode, stripping all EXIF/GPS metadata
      const pipeline = sharp(req.file.buffer)
        .rotate()
        .resize({
          width: 1200,
          height: 1200,
          fit: 'inside',
          withoutEnlargement: true,
        });

      if (detectedType === 'jpeg') {
        await pipeline.jpeg({ quality: 82 }).toFile(destination);
      } else if (detectedType === 'png') {
        await pipeline.png({ compressionLevel: 8 }).toFile(destination);
      } else {
        await pipeline.webp({ quality: 82 }).toFile(destination);
      }

      imagePath = `/uploads/${filename}`;
    }

    const id = crypto.randomUUID();
    const manageToken = crypto.randomBytes(24).toString('hex');
    const manageTokenHash = hashSha256Hex(manageToken);
    const nowIso = new Date().toISOString();

    db.prepare(
      `INSERT INTO items (
        id, type, title, category, date, location, description,
        contact, image_path, status, manage_token_hash, archived_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, NULL, ?, ?)`
    ).run(
      id,
      data.type,
      data.title,
      data.category,
      data.date,
      data.location,
      data.description,
      data.contact,
      imagePath,
      manageTokenHash,
      nowIso,
      nowIso
    );

    const createdItem = db
      .prepare(`SELECT ${PUBLIC_COLUMNS} FROM items WHERE id = ?`)
      .get(id);

    return res.status(201).json({
      item: createdItem,
      manageToken,
    });
  } catch (err) {
    return next(err);
  }
});

function verifyManageToken(req, res) {
  const token = (req.get('X-Manage-Token') || '').trim();
  if (!token) {
    res.status(401).json({ error: 'Missing manage token.' });
    return null;
  }

  const row = db
    .prepare('SELECT id, image_path, status, manage_token_hash FROM items WHERE id = ?')
    .get(req.params.id);

  if (!row) {
    res.status(404).json({ error: 'Item not found.' });
    return null;
  }

  const incomingHash = hashSha256Hex(token);
  if (!timingSafeHexEqual(incomingHash, row.manage_token_hash)) {
    res.status(403).json({ error: 'Invalid manage token.' });
    return null;
  }

  return row;
}

app.patch('/api/items/:id/resolve', (req, res) => {
  const row = verifyManageToken(req, res);
  if (!row) return;

  if (row.status === 'resolved') {
    const existing = db
      .prepare(`SELECT ${PUBLIC_COLUMNS} FROM items WHERE id = ?`)
      .get(row.id);
    return res.json({ item: existing });
  }

  const nowIso = new Date().toISOString();
  db.prepare("UPDATE items SET status = 'resolved', updated_at = ? WHERE id = ?").run(
    nowIso,
    row.id
  );

  const updated = db
    .prepare(`SELECT ${PUBLIC_COLUMNS} FROM items WHERE id = ?`)
    .get(row.id);
  return res.json({ item: updated });
});

app.delete('/api/items/:id', (req, res) => {
  const row = verifyManageToken(req, res);
  if (!row) return;

  db.prepare('DELETE FROM items WHERE id = ?').run(row.id);
  deleteUploadIfPresent(row.image_path);

  return res.json({ deleted: true, id: row.id });
});

// --- Hidden Admin Moderation Routes (enabled only when ADMIN_KEY is set) ---
if (ADMIN_KEY.length > 0) {
  const adminKeyHash = hashSha256Hex(ADMIN_KEY);

  const requireAdmin = (req, res, next) => {
    const provided = (req.get('X-Admin-Key') || '').trim();
    if (!provided) {
      return res.status(401).json({ error: 'Admin key required.' });
    }
    const providedHash = hashSha256Hex(provided);
    if (!timingSafeHexEqual(providedHash, adminKeyHash)) {
      return res.status(403).json({ error: 'Invalid admin key.' });
    }
    return next();
  };

  app.get('/api/admin/items', adminLimiter, requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT id, type, title, category, date, location, description,
                contact, image_path, status, archived_at, created_at, updated_at
         FROM items
         ORDER BY created_at DESC`
      )
      .all();
    return res.json({ items: rows });
  });

  app.patch('/api/admin/items/:id/resolve', adminLimiter, requireAdmin, (req, res) => {
    const existing = db
      .prepare('SELECT id FROM items WHERE id = ?')
      .get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Item not found.' });
    }
    const nowIso = new Date().toISOString();
    db.prepare("UPDATE items SET status = 'resolved', updated_at = ? WHERE id = ?").run(
      nowIso,
      existing.id
    );
    const updated = db
      .prepare(`SELECT ${PUBLIC_COLUMNS} FROM items WHERE id = ?`)
      .get(existing.id);
    return res.json({ item: updated });
  });

  app.delete('/api/admin/items/:id', adminLimiter, requireAdmin, (req, res) => {
    const existing = db
      .prepare('SELECT id, image_path FROM items WHERE id = ?')
      .get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Item not found.' });
    }
    db.prepare('DELETE FROM items WHERE id = ?').run(existing.id);
    deleteUploadIfPresent(existing.image_path);
    return res.json({ deleted: true, id: existing.id });
  });
}

// Unknown API routes return JSON 404
app.all('/api/{*splat}', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// --- Production Static Serving & Friendly 404 ---
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { index: false }));

  app.get('/', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });

  if (ADMIN_KEY.length > 0) {
    app.get('/admin', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }
}

const NOT_FOUND_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Page Not Found | DDGDVC Lost &amp; Found</title>
  <style>
    body {
      margin: 0;
      font-family: 'Poppins', -apple-system, BlinkMacSystemFont, sans-serif;
      background: #f6f8f7;
      color: #4a5568;
      display: grid;
      place-items: center;
      min-height: 100vh;
      padding: 1.5rem;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      padding: 2.5rem 2rem;
      max-width: 440px;
      text-align: center;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05);
    }
    h1 { color: #2d3748; margin: 0 0 0.5rem; font-size: 2rem; }
    p { margin: 0 0 1.5rem; color: #596375; }
    a {
      display: inline-block;
      background: #3dc690;
      color: #14261f;
      font-weight: 700;
      text-decoration: none;
      padding: 0.75rem 1.5rem;
      border-radius: 50px;
    }
    a:hover { background: #32a87a; }
  </style>
</head>
<body>
  <main class="card">
    <h1>404 &mdash; Page Not Found</h1>
    <p>The page you requested could not be found on the DDGDVC Lost &amp; Found portal.</p>
    <a href="/">Back to Lost &amp; Found</a>
  </main>
</body>
</html>`;

app.get('/{*splat}', (_req, res) => {
  res.status(404).type('html').send(NOT_FOUND_HTML);
});

// --- Centralized Error Handler ---
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Image size must be 3 MB or less.'
        : 'Invalid file upload.';
    return res.status(400).json({
      error: message,
      details: { image: message },
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Malformed JSON request body.',
      details: {},
    });
  }

  if (err.status === 403) {
    return res.status(403).json({
      error: err.message || 'Forbidden.',
      details: {},
    });
  }

  console.error('Unhandled server error:', err.message);
  return res.status(500).json({
    error: 'An unexpected server error occurred. Please try again later.',
    details: {},
  });
});

// --- Start & Graceful Shutdown ---
const server = app.listen(PORT, () => {
  console.log(`DDGDVC Lost & Found server running on http://localhost:${PORT}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  clearInterval(archiveTimer);
  server.close(() => {
    try {
      db.close();
    } catch {
      // ignore close errors during shutdown
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
