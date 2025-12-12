// main/all/server.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const bcrypt = require('bcrypt');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { body, validationResult } = require('express-validator');
const MongoStore = require('connect-mongo');

// Load environment variables with defaults
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/rangasthlaam';
const SESSION_SECRET = process.env.SESSION_SECRET || 'your-secret-key-please-change-this';

// Initialize express app
const app = express();

const Registration = require('./RegistrationModel');
const Seat = require('./SeatModel');

/* -------------------------------------------------------------------------- */
/*                               Core Middleware                               */
/* -------------------------------------------------------------------------- */

// Security middleware (relax CSP to allow inline scripts used by signin.html)
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? 'https://your-production-domain.com' 
    : 'http://localhost:3000',
  credentials: true
}));

// Request logging
app.use(morgan('dev'));

// Body parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Static files
app.use(express.static(path.join(__dirname), {
  setHeaders: (res) => {
    res.set('Cache-Control', 'public, max-age=31536000');
  }
}));

// Session configuration (persist to Mongo so login survives server restarts)
const sessionConfig = {
  name: 'sid',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: MONGODB_URI,
    collectionName: 'sessions',
    ttl: 60 * 60 * 24 * 7, // 7 days in seconds
    autoRemove: 'native',
  }),
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24 * 7, // 1 week
  },
};

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1); // Trust first proxy
  sessionConfig.cookie.secure = true; // Serve secure cookies
}

app.use(session(sessionConfig));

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
const connectDB = async () => {
  console.log('🔄 Attempting to connect to MongoDB...');
  try {
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      connectTimeoutMS: 10000,
    });
    console.log('✅ Successfully connected to MongoDB');
    console.log(`📊 Using database: ${mongoose.connection.name}`);
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    console.log('\nTroubleshooting steps:');
    console.log('1. Make sure MongoDB is installed and running');
    console.log('2. Try running "mongod" in a new terminal');
    console.log('3. Check if MongoDB service is running (services.msc)');
    console.log('4. Verify the connection string: ', MONGODB_URI);
    process.exit(1);
  }
};

// Handle MongoDB connection events
mongoose.connection.on('connected', () => {
  console.log('📡 MongoDB connected successfully');  
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.log('⚠️  MongoDB disconnected. Attempting to reconnect...');
  setTimeout(() => connectDB(), 5000); // Retry after 5 seconds
});

// Initialize database connection
connectDB();

/* -------------------------------------------------------------------------- */
/*                                Static uploads                               */
/* -------------------------------------------------------------------------- */
// Ensure uploads dir exists and serve it statically once
const uploadsDir = path.join(__dirname, 'upload images');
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
const registrationsRouter = require('./api/routes/registrations');
app.use('/api/registrations', registrationsRouter);

/* -------------------------------------------------------------------------- */
/*                               Static Endpoints                              */
/* -------------------------------------------------------------------------- */
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'homepage.html'));
});

// Compatibility redirect: if any page tries to open startup/sample.html, serve the real aura sample
app.get('/events/startup/sample.html', (req, res) => {
  res.redirect(301, '/events/aura/sample.html');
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
// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    status: 'error',
    message: 'Something went wrong!',
    ...(process.env.NODE_ENV === 'development' && { error: err.message })
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    status: 'fail',
    message: `Can't find ${req.originalUrl} on this server!`
  });
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`🌐 http://localhost:${PORT}`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('UNHANDLED REJECTION! 💥 Shutting down...');
  console.error(err.name, err.message);
  server.close(() => {
    process.exit(1);
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION! 💥 Shutting down...');
  console.error(err.name, err.message);
  server.close(() => {
    process.exit(1);
  });
});
