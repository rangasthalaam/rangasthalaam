const express = require('express');
const router = express.Router();
const Event = require('../models/Event'); // correct path from routes/ to models/

// POST /api/events  (create pending_review event)
router.post('/', async (req, res) => {
  try {
    const username = req.session?.username;
    if (!username) return res.status(401).json({ error: 'Not authenticated' });

    const body = req.body || {};
    // minimal sanity checks
    if (!body.title || String(body.title).trim().length < 5)
      return res.status(400).json({ error: 'Title must be 5+ chars' });
    if (!body.startAt || !body.endAt)
      return res.status(400).json({ error: 'Start & End required' });
    if (new Date(body.startAt) >= new Date(body.endAt))
      return res.status(400).json({ error: 'End must be after Start' });

    // force trusted fields
    const doc = new Event({
      ...body,
      status: 'pending_review',
      hostUsername: username,
    });

    await doc.save();
    res.status(201).json({ id: String(doc._id), status: doc.status });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to create event' });
  }
});

// GET /api/events/mine — list my events
router.get('/mine', async (req, res) => {
  try {
    const username = req.session?.username;
    if (!username) return res.status(401).json({ error: 'Not authenticated' });
    const events = await Event.find({ hostUsername: username }).sort({ createdAt: -1 }).lean();
    res.json(events);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

module.exports = router;
