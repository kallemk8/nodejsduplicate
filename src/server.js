const app = require('./app');
const connectDB = require('./config/database');
const { PORT } = require('./config/config');
const videoProviderManager = require('./services/videoProviderManager');
const outlookService = require('./services/outlookService');
const calendarFeatures = require('./services/calendarFeatures');
const http = require('http');
const socketIo = require('socket.io');
const notificationService = require('./services/notificationService');
// Professional startup banner
console.log('🚀 MeetSlot.ai Starting...');
console.log('========================');
// Connect to MongoDB
connectDB();
// Initialize the selected video provider
(async () => {
  try {
    await videoProviderManager.initialize();
  } catch (error) {
    console.log('⚠️  Video conferencing service may not be available');
  }
})();
// Initialize Outlook service
(async () => {
  try {
    await outlookService.initialize();
  } catch (error) {
    console.log('⚠️  Outlook service may not be available');
  }
})();

// Initialize Calendar Features
(async () => {
  try {
    await calendarFeatures.initialize();
  } catch (error) {
    console.log('⚠️  Calendar features may not be available');
  }
})();
// Create HTTP server
const server = http.createServer(app);
// Initialize Socket.io with expanded CORS support
const io = socketIo(server, {
  cors: {
    origin: process.env.NODE_ENV !== 'production'
      ? true // Allow all origins in development
      : [
        process.env.FRONTEND_URL,
        process.env.DEV_FRONTEND_URL,
        'https://calendit.ai/',
        'https://calendit.ai/'
      ].filter(Boolean), // Filter out undefined/null values
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true
  }
});
// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`📡 Client connected: ${socket.id}`);
  // Handle user authentication
  socket.on('authenticate', (data) => {
    const { userId, token } = data;
    if (userId && token) {
      socket.userId = userId;
      socket.join(`user_${userId}`); // Join user-specific room
      console.log(`🔐 User ${userId} authenticated and joined room`);
    }
  });
  // Handle disconnect
  socket.on('disconnect', () => {
    console.log(`📡 Client disconnected: ${socket.id}`);
  });
});
// Make io instance available globally for notification service
global.io = io;
// Start server
server.listen(PORT, async () => {
  console.log('✅ Server: Running on port ' + PORT);
  console.log('📡 WebSocket: Ready');
  // Video provider status
  const providerConfig = videoProviderManager.getProviderConfig();
  console.log(`🎥 Video Provider: ${providerConfig.displayName} ${providerConfig.isInitialized ? '✅' : '⚠️'}`);
  // Outlook service status
  try {
    const outlookStatus = await outlookService.checkConnection();
    console.log(`📧 Outlook Service: ${outlookStatus.hasCredentials ? '✅ Ready' : '⚠️  Not configured'}`);
  } catch (error) {
    console.log('📧 Outlook Service: ⚠️  Not available');
  }
  // Email service status
  try {
    const robustEmailService = require('./services/robustEmailService');
    const emailStatus = robustEmailService.getStatus();
    console.log(`📧 Email Service: ${emailStatus.isConfigured ? '✅ Ready' : '⚠️  Not configured'}`);
  } catch (error) {
    console.log('📧 Email Service: ⚠️  Not available');
  }

  // Calendar features status
  try {
    const calendarStatus = calendarFeatures.getStatus();
    console.log(`📅 Calendar Features: ${calendarStatus.isInitialized ? '✅ Ready' : '⚠️  Not initialized'}`);
  } catch (error) {
    console.log('📅 Calendar Features: ⚠️  Not available');
  }
  console.log('========================');
  console.log('🎯 MeetSlot.ai Ready!');
});// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
  console.log(`Error: ${err.message}`);
  server.close(() => {
    process.exit(1);
  });
});
// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.log(`Error: ${err.message}`);
  process.exit(1);
});
