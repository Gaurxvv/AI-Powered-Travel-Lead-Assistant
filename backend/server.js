const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Explicitly load .env from backend directory regardless of cwd
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();

// Secure headers
app.use(helmet());

// Configure CORS to allow local dev origins (3000, 5173) and configured ALLOWED_ORIGINS
const defaultOrigins = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
  : defaultOrigins;

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser calls (like postman/curl) or allowed origins or dev mode
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  })
);

app.use(express.json());

// API Rate Limiting to prevent brute-force / DDoS / API quota exhaustion
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests from this IP, please try again after 15 minutes.',
  },
});

// Apply rate limiter specifically to API endpoints
app.use('/api', apiLimiter);

const chatRoutes = require('./routes/chatRoutes');
app.use('/api', chatRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    mongoUriConfigured: Boolean(process.env.MONGODB_URI),
    time: new Date(),
  });
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  const mongoUri = process.env.MONGODB_URI;

  if (mongoUri) {
    console.log('Connecting to MongoDB Atlas at:', mongoUri.substring(0, 35) + '...');
    try {
      await mongoose.connect(mongoUri);
      console.log('✅ MongoDB Atlas connected successfully to database: travel_leads');
    } catch (err) {
      console.error('❌ MongoDB Atlas connection error:', err.message);
    }
  } else {
    console.log('⚠️ No MONGODB_URI found in environment.');
  }

  app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`Travel Assistant Backend Server running on port ${PORT}`);
    console.log(`Endpoint: http://localhost:${PORT}/api/chat`);
    console.log(`DB Connection State: ${mongoose.connection.readyState === 1 ? 'CONNECTED' : 'DISCONNECTED'}`);
    console.log(`====================================================`);
  });
}

startServer();
