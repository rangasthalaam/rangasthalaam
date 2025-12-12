const mongoose = require('mongoose');

const RegisteredEventSchema = new mongoose.Schema({
  userUsername: { type: String, required: true },
  userId: { type: String },

  email: { type: String, required: true },
  mobile: { type: String, required: true },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  gender: { type: String },
  instituteName: { type: String },

  eventId: { type: String },
  eventTitle: { type: String, required: true },
}, { timestamps: true, collection: 'registered_events' });

module.exports = mongoose.model('RegisteredEvent', RegisteredEventSchema);
