// main/all/api/routes/users.js
const express = require('express');
const router = express.Router();
const Registration = require('../../RegistrationModel');

/* ---------- helpers ---------- */
function toDTO(sub) {
  return {
    id: String(sub._id),
    username: sub.username,
    firstName: sub.firstName || sub.username || '',
    lastName: sub.lastName || '',
    email: sub.email,
    phone: sub.mobile,
    dob: sub.dob,
    birthday: sub.dob,
    gender: sub.gender || '',
    married: sub.married || '',
    address: sub.address || {},
    emailVerified: !!sub.emailVerified,
    phoneVerified: !!sub.phoneVerified,
  };
}

function buildSet(body) {
  const set = {};
  if (body.username) set['user.$.username'] = body.username;
  if (body.firstName !== undefined) set['user.$.firstName'] = body.firstName;
  if (body.lastName  !== undefined) set['user.$.lastName']  = body.lastName;
  if (body.email)    set['user.$.email']    = body.email;
  if (body.phone)    set['user.$.mobile']   = body.phone;
  if (body.dob || body.birthday) set['user.$.dob'] = body.dob || body.birthday;
  if (body.gender  !== undefined) set['user.$.gender']  = body.gender;
  if (body.married !== undefined) set['user.$.married'] = body.married;
  if (body.address) {
    set['user.$.address'] = {
      pincode:  body.address.pincode  || '',
      addr1:    body.address.addr1    || '',
      addr2:    body.address.addr2    || '',
      landmark: body.address.landmark || '',
      city:     body.address.city     || '',
      state:    body.address.state    || '',
    };
  }
  return set;
}

function resolveUsername(req) {
  if (req.session && req.session.username) return req.session.username; // set by /login
  if (req.query && req.query.username) return req.query.username;       // dev fallback
  return null;
}

/* ---------- routes ---------- */
// GET /api/users/me
router.get('/me', async (req, res) => {
  try {
    const username = resolveUsername(req);
    if (!username) return res.status(401).json({ error: 'Not authenticated' });

    const doc = await Registration.findOne(
      { 'user.username': username },
      { 'user.$': 1 }
    ).lean();

    if (!doc || !doc.user?.length) return res.status(404).json({ error: 'User not found' });
    return res.json(toDTO(doc.user[0]));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/users/me
router.put('/me', async (req, res) => {
  try {
    const username = resolveUsername(req) || req.body.username;
    if (!username) return res.status(401).json({ error: 'Not authenticated' });

    const $set = buildSet(req.body || {});
    if (!Object.keys($set).length) return res.status(400).json({ error: 'Nothing to update' });

    // Update matched subdoc using positional operator
    const result = await Registration.updateOne(
      { 'user.username': username },
      { $set }
    );

    if (!result.matchedCount && !result.modifiedCount) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Re-fetch updated subdoc safely
    const fresh = await Registration.findOne(
      { 'user.username': username },
      { 'user.$': 1 }
    ).lean();

    if (!fresh || !fresh.user?.length) return res.status(404).json({ error: 'User not found' });
    return res.json(toDTO(fresh.user[0]));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router; // 🔑 IMPORTANT
