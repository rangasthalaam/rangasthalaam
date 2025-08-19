// main/all/server.js
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const bcrypt = require('bcrypt');
const path = require('path');
const fs = require('fs');
const { body, validationResult } = require('express-validator');

const Registration = require('./RegistrationModel');
const Seat = require('./SeatModel');

const app = express();
const PORT = process.env.PORT || 5000;

/* -------------------------------------------------------------------------- */
/*                               Core Middleware                               */
/* -------------------------------------------------------------------------- */
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname)));

// sessions
app.use(session({
  name: 'sid',
  secret: 'your-secret-key',     // TODO: move to ENV
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,               // set true only when HTTPS + trust proxy
  },
}));

// tiny debug
app.get('/whoami', (req, res) => {
  res.json({
    loggedIn: !!(req.session && req.session.username),
    username: req.session?.username || null,
    userId:   req.session?.userId   || null,
  });
});

/* -------------------------------------------------------------------------- */
/*                              Database Connection                            */
/* -------------------------------------------------------------------------- */
mongoose.connect('mongodb://localhost:27017/ranga')
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

/* -------------------------------------------------------------------------- */
/*                                Static uploads                               */
/* -------------------------------------------------------------------------- */
// Ensure uploads dir exists and serve it statically once
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

/* -------------------------------------------------------------------------- */
/*                                Users API (me)                               */
/* -------------------------------------------------------------------------- */
const usersRouter = require('./api/routes/users'); // must export an Express Router
app.use('/api/users', usersRouter);

/* -------------------------------------------------------------------------- */
/*                                Events API                                   */
/* -------------------------------------------------------------------------- */
const eventsRouter = require('./api/routes/events'); // uses its own multer, saves with extensions
app.use('/api/events', eventsRouter);

/* -------------------------------------------------------------------------- */
/*                               Static Endpoints                              */
/* -------------------------------------------------------------------------- */
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'homepage.html'));
});

app.get('/payment.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'movies running/swag/payment.html'));
});

// File name is "conformation.html" in your project
app.get('/conformation.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'movies running/swag/conformation.html'));
});

/* -------------------------------------------------------------------------- */
/*                               Auth: Register                                */
/* -------------------------------------------------------------------------- */
app.post('/register', [
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(e => e.msg).join(' ');
    return res.status(400).json({ message: errorMessages });
  }

  const { username, email, dob, mobile, password } = req.body;
  console.log('Registration attempt:', { username, email, dob, mobile });

  try {
    const existingUser = await Registration.findOne({
      $or: [
        { 'user.email': email },
        { 'user.mobile': mobile },
        { 'user.username': username },
      ],
    });

    if (existingUser?.user?.length) {
      const u = existingUser.user[0];
      if (u.email === email)   return res.status(400).json({ message: 'Email already registered.' });
      if (u.mobile === mobile) return res.status(400).json({ message: 'Mobile number already registered.' });
      if (u.username === username) return res.status(400).json({ message: 'Username already taken.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new Registration({
      user: [{ username, email, dob, mobile, password: hashedPassword }],
    });

    await newUser.save();
    console.log(`User registered successfully: ${username}`);
    res.status(201).json({ message: 'User registered successfully' });
  } catch (error) {
    console.error('Error during registration:', error);
    res.status(500).json({ message: 'Registration failed. Please try again.' });
  }
});

/* -------------------------------------------------------------------------- */
/*                                 Auth: Login                                 */
/* -------------------------------------------------------------------------- */
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  console.log(`Login attempt with username: ${username}`);

  try {
    const doc = await Registration.findOne({ 'user.username': username });
    if (!doc || !doc.user[0]) {
      console.log(`Username not found: ${username}`);
      return res.status(400).json({ message: 'Invalid username or password' });
    }

    const dbUser = doc.user[0];
    const isMatch = await bcrypt.compare(password, dbUser.password);
    if (!isMatch) {
      console.log(`Password is invalid for username: ${username}`);
      return res.status(400).json({ message: 'Invalid username or password' });
    }

    // set session for subsequent /api/users/me & /api/events calls
    req.session.username = dbUser.username || username;
    req.session.userId = dbUser._id?.toString?.(); // optional

    // safe payload
    const safeUser = {
      id: String(dbUser._id),
      username: dbUser.username,
      email: dbUser.email,
      dob: dbUser.dob,
      mobile: dbUser.mobile,
      firstName: dbUser.firstName || '',
      lastName: dbUser.lastName || '',
      gender: dbUser.gender || '',
      married: dbUser.married || '',
      address: dbUser.address || {},
      emailVerified: !!dbUser.emailVerified,
      phoneVerified: !!dbUser.phoneVerified,
    };

    console.log(`Password is valid for username: ${username}`);
    return res.status(200).json({ message: 'Login successful', user: safeUser });
  } catch (error) {
    console.error('Error during login:', error);
    return res.status(500).json({ message: 'Login failed. Please try again.' });
  }
});

/* -------------------------------------------------------------------------- */
/*                                 Auth: Logout                                */
/* -------------------------------------------------------------------------- */
app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('sid');
    res.json({ message: 'Logged out' });
  });
});

/* -------------------------------------------------------------------------- */
/*                               Booking Endpoints                             */
/* -------------------------------------------------------------------------- */
app.post('/book-seats', async (req, res) => {
  const { seatIds, userId, email, mobile } = req.body;
  console.log(`Seat booking attempt:`, { seatIds, userId, email, mobile });

  try {
    const convertedSeatNumbers = (seatIds || [])
      .map(seatId => parseInt(seatId.match(/\d+/)?.[0], 10))
      .filter(num => !isNaN(num));

    const alreadyBookedSeats = await Seat.find({
      seatNumber: { $in: convertedSeatNumbers },
      status: 'booked',
    });

    if (alreadyBookedSeats.length > 0) {
      const bookedSeatNumbers = alreadyBookedSeats.map(seat => seat.seatNumber).join(', ');
      return res.status(400).json({
        message: `The following seats are already booked: ${bookedSeatNumbers}.`,
      });
    }

    const availableSeats = await Seat.find({
      seatNumber: { $in: convertedSeatNumbers },
      status: 'available',
    });

    if (availableSeats.length !== convertedSeatNumbers.length) {
      return res.status(400).json({ message: 'Some of the requested seats are not available for booking.' });
    }

    const bookedBy = userId && mongoose.Types.ObjectId.isValid(userId)
      ? new mongoose.Types.ObjectId(userId)
      : null;

    await Seat.updateMany(
      { seatNumber: { $in: convertedSeatNumbers }, status: 'available' },
      { $set: { status: 'booked', bookedBy } },
    );

    req.session.bookingDetails = {
      seatIds,
      email,
      mobile,
      section: availableSeats[0].section,
      amount: availableSeats.reduce((total, seat) => total + seat.price, 0),
      date: 'Thu, 24 Oct 2024',
      time: '08:00 AM',
    };

    console.log(`Seats booked successfully for user: ${userId || 'guest'}`);
    res.status(200).json({
      message: 'Seats booked successfully.',
      redirectUrl: '/conformation.html',
    });
  } catch (error) {
    console.error('Error booking seats:', error);
    res.status(500).json({ message: 'Booking failed due to a server error. Please try again later.' });
  }
});

app.get('/booked-seats/:showId', async (req, res) => {
  const { showId } = req.params;

  try {
    if (!mongoose.Types.ObjectId.isValid(showId)) {
      return res.status(400).json({ message: 'Invalid show ID' });
    }

    const objectId = new mongoose.Types.ObjectId(showId);

    const bookedSeats = await Seat.find({
      showId: objectId,
      status: 'booked',
    });

    console.log('Booked Seats:', bookedSeats);
    res.status(200).json(bookedSeats);
  } catch (error) {
    console.error('Error fetching booked seats:', error);
    res.status(500).json({ message: 'Failed to fetch booked seats' });
  }
});

/* -------------------------------------------------------------------------- */
/*                         Booking confirmation endpoint                       */
/* -------------------------------------------------------------------------- */
app.get('/get-booking-details', (req, res) => {
  if (req.session.bookingDetails) {
    res.status(200).json(req.session.bookingDetails);
  } else {
    res.status(404).json({ message: 'No booking details found.' });
  }
});

/* -------------------------------------------------------------------------- */
/*                                   Start                                    */
/* -------------------------------------------------------------------------- */
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
