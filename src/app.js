const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
// Manual cookie parsing implemented in auth middleware - no dependency needed
// const cookieParser = require('cookie-parser');
// Removed rate limiting: const rateLimit = require('express-rate-limit');

const { API_VERSION } = require('./config/config');
const errorHandler = require('./middleware/errorHandler');
const routes = require('./routes');
const demoRoutes = require('./routes/demoRoutes');
const publicScheduleRoutes = require('./routes/publicScheduleRoutes');
const emailRoutes = require('./routes/emailRoutes'); // Add email routes
const notificationRoutes = require('./routes/notificationRoutes'); // Add notification routes
const chatbotRoutes = require('./routes/chatbotRoutes'); // Add chatbot routes

const advancedIntegrationRoutes = require('./routes/advancedIntegrationRoutes');
const app = express();

// Simple CORS pre-flight handler for OPTIONS requests
app.options('*', (req, res) => {
  const origin = req.headers.origin;

  // Set CORS headers
  res.header('Access-Control-Allow-Origin', origin || '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cache-Control, X-Requested-With, Accept, Origin, Pragma, Expires');
  res.header('Access-Control-Allow-Credentials', 'true');

  // Return 204 No Content
  res.status(204).end();
});

// Security middleware
app.use(helmet({
  // Adjust Cross-Origin policies to be compatible with our CORS settings
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }
}));

// Configure CORS with improved handling
const allowedOrigins = [];

// Add the frontend URL from environment variables
if (process.env.FRONTEND_URL) {
  // Parse URL to get only origin (protocol + hostname + port)
  try {
    const url = new URL(process.env.FRONTEND_URL);
    const origin = `${url.protocol}//${url.host}`;
    allowedOrigins.push(origin);
    allowedOrigins.push(process.env.FRONTEND_URL); // Also add the full URL for compatibility
  } catch (e) {
    // If it's not a valid URL, add it as is
    allowedOrigins.push(process.env.FRONTEND_URL);
  }
}

// Add development URLs if configured in environment variables
if (process.env.DEV_FRONTEND_URL) {
  try {
    const url = new URL(process.env.DEV_FRONTEND_URL);
    const origin = `${url.protocol}//${url.host}`;
    allowedOrigins.push(origin);
    allowedOrigins.push(process.env.DEV_FRONTEND_URL);
  } catch (e) {
    allowedOrigins.push(process.env.DEV_FRONTEND_URL);
  }
}

// Add localhost entries for development
if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.push('https://calendit.ai');
  allowedOrigins.push('https://calendit.ai');
  allowedOrigins.push('https://calendit.ai');
  allowedOrigins.push('https://calendit.ai/api');
}

// CORS configured silently - origins loaded

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, etc)
    if (!origin) return callback(null, true);

    // If no origins are configured or the array is empty, allow all origins in development
    if (!allowedOrigins.length || process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }

    // Check if the origin is in our allowed list
    if (allowedOrigins.indexOf(origin) !== -1 || allowedOrigins.some(allowed => origin.startsWith(allowed))) {
      return callback(null, true);
    }

    console.error(`❌ CORS: Blocking origin ${origin}`);
    const msg = `The CORS policy for this site does not allow access from the specified Origin: ${origin}`;
    return callback(new Error(msg), false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control', 'X-Requested-With', 'Accept', 'Origin', 'Pragma', 'Expires'],
  preflightContinue: false,
  optionsSuccessStatus: 204
}));

// Removed global rate limiting
// const limiter = rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 100, // limit each IP to 100 requests per windowMs
//   message: 'Too many requests from this IP, please try again later.'
// });
// app.use(limiter);

// Logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Cookie parsing handled manually in auth middleware - no dependency needed
// app.use(cookieParser());

// Compression middleware
app.use(compression());

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Server is running!',
    timestamp: new Date().toISOString()
  });
});

// API routes
app.use(`/api/${API_VERSION}`, routes);

// Add notification routes
app.use('/api/v1/notifications', notificationRoutes);

// Add demo routes for testing notifications  
app.use('/api/demo', demoRoutes);

// Add public schedule routes
app.use('/api/v1/public-schedule', publicScheduleRoutes);

// Add email testing and diagnostics routes
app.use('/api/v1/email', emailRoutes);

// Add secure chatbot routes
app.use('/api/v1/chatbot', chatbotRoutes);

// Add comprehensive meeting scheduling system routes
const availabilityRoutes = require('./routes/availabilityRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
app.use('/api/v1/availability', availabilityRoutes);
app.use('/api/v1/booking', bookingRoutes);

// Add Outlook calendar sync routes (fixes "accepted meetings not showing" issue)
const calendarSyncRoutes = require('./routes/calendarSyncRoutes');
app.use('/api/v1/calendar-sync', calendarSyncRoutes);
console.log('📅 Outlook Calendar Sync routes enabled');

// Add debug routes for development/testing only
if (process.env.NODE_ENV === 'development') {
  const debugRoutes = require('./routes/debugRoutes');
  const debugMeetingRoutes = require('./routes/debugMeetingRoutes');

  app.use('/api/v1/debug', debugRoutes);
  app.use('/api/v1/debug', debugMeetingRoutes);
  console.log('🔍 Debug routes enabled in development mode');
}

// Add dashboard refresh routes
const refreshRoutes = require('./routes/refreshRoutes');
app.use('/api/v1/refresh', refreshRoutes);

// Add video provider management routes
const videoProviderRoutes = require('./routes/videoProviderRoutes');
app.use('/api/v1/video-provider', videoProviderRoutes);

// Add provider connection management routes
const providerConnectionRoutes = require('./routes/providerConnectionRoutes');
app.use('/api/v1/provider-connections', providerConnectionRoutes);

// Add multi-provider meeting routes
const multiProviderRoutes = require('./routes/multiProviderRoutes');
app.use('/api/v1/multi-provider', multiProviderRoutes);

// Add direct OAuth callback routes
const oauthCallbackRoutes = require('./routes/oauthCallbackRoutes');
app.use('/auth', oauthCallbackRoutes);


app.use('/api/advancedintegrations', advancedIntegrationRoutes);

// Add calendar features routes
const calendarSettingsRoutes = require('./routes/calendarSettingsRoutes');
const enhancedPublicScheduleRoutes = require('./routes/enhancedPublicScheduleRoutes');
app.use('/api/v1/calendar-settings', calendarSettingsRoutes);
app.use('/api/v1/public', enhancedPublicScheduleRoutes);
console.log('📅 Calendar Features routes enabled');

// 404 handler
app.all('*', (req, res) => {
  res.status(404).json({
    status: 'error',
    message: `Route ${req.originalUrl} not found`
  });
});

// Global error handler
app.use(errorHandler);

module.exports = app;