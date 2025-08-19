const mongoose = require('mongoose');

const AddressSchema = new mongoose.Schema({
  pincode: String, addr1: String, addr2: String,
  landmark: String, city: String, state: String,
}, { _id: false });

const UserSubSchema = new mongoose.Schema({
  // basic signup
  username: { type: String, required: true },
  email:    { type: String, required: true },
  dob:      { type: String },
  mobile:   { type: String },
  password: { type: String },

  // post-sign-in completion
  firstName: String,
  lastName:  String,
  gender:    String,
  married:   String,
  address:   { type: AddressSchema, default: {} },
  emailVerified: { type: Boolean, default: false },
  phoneVerified: { type: Boolean, default: false },
}, { _id: true });

const RegistrationSchema = new mongoose.Schema({
  user: { type: [UserSubSchema], default: [] }
}, { collection: 'registration' });

module.exports = mongoose.model('Registration', RegistrationSchema);
