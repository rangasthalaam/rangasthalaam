// main/all/api/routes/events.js
const express = require('express');
const router = express.Router();

// Models
const Event = require('../models/Event'); // from routes/ -> ../models/Event

// -------- Uploads (multer) --------
const path = require('path');
const fs   = require('fs');
const multer = require('multer');

// ensure physical folder "upload images" exists -> main/all/upload images
const uploadsDir = path.join(__dirname, '..', '..', 'upload images');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// map common mime -> extension (fallback to originalname’s ext)
const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png' : '.png',
  'image/webp': '.webp',
  'image/gif' : '.gif',
  'image/avif': '.avif',
  'image/heic': '.heic',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const origExt = path.extname(file.originalname || '').toLowerCase();
    const mimeExt = MIME_TO_EXT[file.mimetype] || '';
    const ext = (origExt && /^\.\w{1,5}$/.test(origExt)) ? origExt : (mimeExt || '.jpg');
    const safeBase = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, safeBase + ext); // => keeps an extension on disk
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (!/^image\//i.test(file.mimetype)) return cb(new Error('Only image files are allowed'));
    cb(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

// Small auth helper
function requireAuth(req, res, next) {
  if (!req.session || !req.session.username) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
}

// POST /api/events/upload  (field name: "file")
router.post('/upload', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  // Public URL path stays '/uploads' even though physical folder has a space in its name
  const relPath = '/uploads/' + req.file.filename; // store this in Mongo
  const base = process.env.PUBLIC_BASE_URL || `http://${req.headers.host}`;
  res.json({
    url: `${base}${relPath}`, // absolute URL for preview
    path: relPath,            // relative path to save in DB
    filename: req.file.filename,
    size: req.file.size,
    mimetype: req.file.mimetype
  });
});

// -------- Events --------

// POST /api/events  (create pending_review event)
router.post('/', requireAuth, async (req, res) => {
  try {
    const username = req.session.username;
    const body = req.body || {};

    // minimal sanity checks
    if (!body.title || String(body.title).trim().length < 5) {
      return res.status(400).json({ error: 'Title must be 5+ chars' });
    }
    if (!body.startAt || !body.endAt) {
      return res.status(400).json({ error: 'Start & End required' });
    }
    if (new Date(body.startAt) >= new Date(body.endAt)) {
      return res.status(400).json({ error: 'End must be after Start' });
    }

    // Build doc; status/host enforced server-side
    const doc = new Event({
      ...body,
      status: 'pending_review',
      hostUsername: username
    });

    await doc.save();
    res.status(201).json({ id: String(doc._id), status: doc.status });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to create event' });
  }
});

// GET /api/events/mine — list my events
router.get('/mine', requireAuth, async (req, res) => {
  try {
    const username = req.session.username;
    const events = await Event.find({ hostUsername: username })
      .sort({ createdAt: -1 })
      .lean();
    res.json(events);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// GET /api/events/:id — fetch one event
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ error: 'Invalid event id' });
    }
    const doc = await Event.findById(id).lean();
    if (!doc) return res.status(404).json({ error: 'Event not found' });
    res.json(doc);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch event' });
  }
});

module.exports = router;
