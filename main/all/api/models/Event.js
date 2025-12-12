const mongoose = require('mongoose');

const VenueSchema = new mongoose.Schema({
  name: String, room: String, building: String,
  addr1: String, addr2: String, city: String, state: String, pincode: String,
}, { _id: false });

const OnlineSchema = new mongoose.Schema({
  meetingLink: String
}, { _id: false });

const PaymentSchema = new mongoose.Schema({
  method: { type: String, enum: ['free', 'external-link', 'onsite'], default: 'free' },
  externalLink: String,
  onsiteNotes: String
}, { _id: false });

const EventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  category: String,
  description: String,
  longDescription: String,
  coverImageUrl: String,
  coverImagePath: String,

  type: { type: String, enum: ['in-person', 'online'], default: 'in-person' },
  startAt: Date,
  endAt: Date,
  timezone: String,

  capacity: { type: Number, default: 1 },
  price: { type: Number, default: 0 },
  registrationDeadline: Date,

  venue: VenueSchema,
  online: OnlineSchema,

  audience: { type: String, enum: ['college-only', 'open'], default: 'open' },
  allowedEmailDomain: String,
  prerequisites: String,

  payment: PaymentSchema,

  organizer: {
    club: String, name: String, email: String, phone: String
  },

  hostUsername: { type: String, required: true }, // from session
  status: { type: String, enum: ['draft', 'pending_review', 'published', 'rejected'], default: 'pending_review' },
}, { timestamps: true, collection: 'events' });

module.exports = mongoose.model('Event', EventSchema);
