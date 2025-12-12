const express = require('express');
const router = express.Router();
const RegisteredEvent = require('../models/RegisteredEvent');

function requireAuth(req, res, next){
  if (!req.session || !req.session.username){
    console.warn('Registration blocked: no session');
    return res.status(401).json({ error: 'Not authenticated. Please sign in at /signin.html and try again.' });
  }
  next();
}

// POST /api/registrations  create a registration
router.post('/', requireAuth, async (req, res) => {
  try{
    const { email, mobile, firstName, lastName, gender, instituteName, eventId, eventTitle } = req.body || {};
    if (!email || !mobile || !firstName || !lastName){
      console.warn('Registration validation failed', { email: !!email, mobile: !!mobile, firstName: !!firstName, lastName: !!lastName });
      return res.status(400).json({ error: 'Missing required fields (email, mobile, first name, last name).' });
    }

    const doc = new RegisteredEvent({
      userUsername: req.session.username,
      userId: req.session.userId || null,
      email, mobile, firstName, lastName, gender, instituteName,
      eventId: eventId || null,
      eventTitle: eventTitle || 'Event'
    });
    await doc.save();
    console.log('Registration saved', { id: String(doc._id), user: req.session.username, eventTitle: doc.eventTitle });
    res.status(201).json({ id: String(doc._id) });
  }catch(e){
    console.error('Registration error:', e);
    res.status(500).json({ error: 'Failed to register: ' + (e?.message || 'unknown') });
  }
});

// GET /api/registrations/mine  list registrations for current user
router.get('/mine', requireAuth, async (req, res) => {
  try{
    const rows = await RegisteredEvent.find({ userUsername: req.session.username }).sort({ createdAt: -1 }).lean();
    res.json(rows);
  }catch(e){
    console.error(e);
    res.status(500).json({ error: 'Failed to load registrations' });
  }
});

module.exports = router;
