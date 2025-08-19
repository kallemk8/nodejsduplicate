# Calendly Clone Backend API

A professional Node.js backend API built with Express.js and MongoDB, featuring **Google Meet integration** for automated meeting creation and scheduling.

## 🚀 Features

- 🚀 **Express.js** web framework
- 📦 **MongoDB** with Mongoose ODM
- 🔐 **JWT Authentication** & secure user management
- � **Google Meet Integration** - Automatic meeting creation with Google Calendar
- 📧 **Professional Email Templates** - Mobile-responsive with MeetSlot.ai branding (NEW! See EMAIL_SERVICE_UPGRADE_GUIDE.md)
- �🛡️ **Security middleware** (Helmet, CORS, Rate Limiting)
- ✅ **Input validation** with express-validator
- 📝 **Request logging** with Morgan
- 🗂️ **Modular folder structure**
- 🔧 **Environment configuration**
- 📊 **Comprehensive error handling**
- 🔄 **OAuth2 integration** for Google services

## 🎯 Google Meet Integration

This system automatically creates Google Meet links when customers book meetings:

- ✅ **Automatic Google Calendar events** with Meet links
- ✅ **Professional email notifications** with Google Meet branding
- ✅ **OAuth2 secure authorization**
- ✅ **Fallback Meet links** if API is unavailable
- ✅ **Guest management** and calendar invitations

## 🏁 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

Copy `.env.example` to `.env` and update the variables:

```bash
cp .env.example .env
```

**Required variables:**

- `MONGODB_URI` - Your MongoDB connection string
- `EMAIL_USER` & `EMAIL_PASS` - Gmail credentials for email notifications
- `JWT_SECRET` - Secret key for JWT tokens
- Google Meet integration is pre-configured

### 3. Google Meet Setup (One-time)

The system includes automated OAuth setup scripts:

```bash
# Step 1: Get Google authorization URL
setup-oauth-step1.bat

# Step 2: Set authorization code (after visiting the URL)
setup-oauth-step2.bat YOUR_AUTHORIZATION_CODE

# Step 3: Test the integration
test-google-meet.bat
```

Or manually via API:

```bash
# Get authorization URL
curl http://localhost:5000/api/v1/auth/google

# Set tokens after authorization
curl -X POST http://localhost:5000/api/v1/auth/google/callback \
  -H "Content-Type: application/json" \
  -d '{"code": "YOUR_AUTHORIZATION_CODE"}'
```

### 4. Start the Application

```bash
# Development with hot reload
npm run dev

# Production
npm start
```

## 📡 API Endpoints

### Public Meeting Booking (No Auth Required)

- `POST /api/v1/meetings/book` - Main booking endpoint with Google Meet
- `POST /api/v1/public-schedule` - Alternative booking endpoint
- `GET /api/v1/meetings/public/:id` - Get meeting type information

### Google Meet Integration

- `GET /api/v1/auth/google` - Get OAuth authorization URL
- `POST /api/v1/auth/google/callback` - Handle OAuth callback
- `GET /api/v1/auth/google/status` - Check OAuth configuration

### Authentication & User Management

- `POST /api/v1/auth/register` - Register user
- `POST /api/v1/auth/login` - Login user
- `GET /api/v1/auth/me` - Get current user
- `POST /api/v1/auth/refresh-token` - Refresh JWT token
- `POST /api/v1/auth/forgot-password` - Password reset

### Meeting Management (Protected)

- `GET /api/v1/meetings` - Get user's meetings
- `GET /api/v1/meetings/:id` - Get specific meeting
- `PUT /api/v1/meetings/:id` - Update meeting
- `DELETE /api/v1/meetings/:id` - Delete meeting

### Meeting Types

- `GET /api/v1/meeting-types` - Get meeting types
- `POST /api/v1/meeting-types` - Create meeting type
- `PUT /api/v1/meeting-types/:id` - Update meeting type

## 📊 Example Booking Request

```bash
curl -X POST http://localhost:5000/api/v1/meetings/book \
  -H "Content-Type: application/json" \
  -d '{
    "meetingTypeId": "meeting_type_id",
    "startTime": "2025-06-20T14:00:00Z",
    "guestInfo": {
      "name": "John Doe",
      "email": "john.doe@example.com",
      "phone": "+1234567890"
    },
    "timezone": "UTC"
  }'
```

**Response with Google Meet:**

```json
{
  "success": true,
  "message": "Meeting scheduled successfully!",
  "data": {
    "bookingId": "meeting_id",
    "confirmedDate": "2025-06-20",
    "confirmedTime": "14:00",
    "timezone": "UTC",
    "meetingName": "Meeting Name",
    "googleMeeting": {
      "joinUrl": "https://meet.google.com/abc-defg-hij",
      "meetingId": "abc-defg-hij",
      "htmlLink": "https://calendar.google.com/event?eid=...",
      "eventId": "google_calendar_event_id"
    }
  }
}
```

## 🏗️ Project Structure

```
src/
├── config/                    # Configuration files
│   ├── config.js             # Environment configuration
│   ├── database.js           # MongoDB connection
│   └── google-credentials.json # Google OAuth credentials
├── controllers/               # Route controllers
│   ├── authController.js     # Authentication logic
│   ├── meetingController.js  # Meeting management
│   └── publicScheduleController.js # Public booking
├── middleware/               # Custom middleware
│   ├── auth.js              # JWT authentication
│   └── errorHandler.js      # Error handling
├── models/                  # Database models
│   ├── User.js             # User model
│   ├── Meeting.js          # Meeting model (with Google Meet fields)
│   └── MeetingType.js      # Meeting type definitions
├── routes/                 # Route definitions
│   ├── authRoutes.js       # Auth & Google OAuth routes
│   ├── meetingRoutes.js    # Meeting endpoints
│   └── publicScheduleRoutes.js # Public booking routes
├── services/               # Business logic services
│   ├── googleMeetService.js # Google Meet integration
│   └── emailService.js     # Email notifications
├── app.js                 # Express app setup
└── server.js              # Server entry point
```

## 🔧 Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon
- `npm test` - Run tests
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint errors
- `setup-oauth-step1.bat` - Get Google OAuth URL
- `setup-oauth-step2.bat` - Set OAuth tokens
- `test-google-meet.bat` - Test Google Meet integration

## 🌐 Environment Variables

### Core Application

```env
PORT=5000
NODE_ENV=development
API_VERSION=v1
```

### Database

```env
MONGODB_URI=mongodb://localhost:27017/calendly_clone
# For Atlas: mongodb+srv://username:password@cluster.mongodb.net/database_name
```

### Authentication

```env
JWT_SECRET=your_super_secret_jwt_token_here
JWT_EXPIRE=1h
JWT_REFRESH_SECRET=your_refresh_token_secret
JWT_REFRESH_EXPIRE=7d
```

### Email Configuration (Gmail)

```env
EMAIL_FROM=your_email@gmail.com
EMAIL_SERVICE=gmail
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_gmail_app_password
EMAIL_USE_TLS=true
```

### Google Meet Integration

```env
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_PROJECT_ID=your_google_project_id
GOOGLE_ACCESS_TOKEN=your_google_access_token
GOOGLE_REFRESH_TOKEN=your_google_refresh_token
GOOGLE_CREDENTIALS_PATH=src/config/google-credentials.json
```

## 📚 Documentation

### 🎯 **Frontend Development**

- **[`GOOGLE_MEET_API_COMPLETE_GUIDE.md`](GOOGLE_MEET_API_COMPLETE_GUIDE.md)** - **🔥 COMPLETE API GUIDE** with all endpoints, examples, and frontend integration details
- **[`API_QUICK_REFERENCE.md`](API_QUICK_REFERENCE.md)** - Quick reference card with essential endpoints

### 🔧 **Setup & Configuration**

- **[`GOOGLE_MEET_INTEGRATION_GUIDE.md`](GOOGLE_MEET_INTEGRATION_GUIDE.md)** - Complete Google Meet setup guide
- **[`QUICK_START_SUMMARY.md`](QUICK_START_SUMMARY.md)** - Quick 5-minute setup guide

### 🧪 **Testing & Verification**

- **[`GOOGLE_MEET_TESTING_COMPLETE.md`](GOOGLE_MEET_TESTING_COMPLETE.md)** - Testing results and verification
- **[`GOOGLE_MEET_MIGRATION_COMPLETE.md`](GOOGLE_MEET_MIGRATION_COMPLETE.md)** - Migration summary and status
- **[`CURL_TEST_EXAMPLES_GOOGLE_MEET.md`](CURL_TEST_EXAMPLES_GOOGLE_MEET.md)** - cURL testing examples

## 🔒 Security Features

- ✅ **JWT Authentication** with refresh tokens
- ✅ **Rate limiting** to prevent abuse
- ✅ **Input validation** and sanitization
- ✅ **CORS configuration** for cross-origin requests
- ✅ **Helmet.js** for security headers
- ✅ **OAuth2 secure flow** for Google integration
- ✅ **Error handling** without exposing sensitive data

## 🚀 Production Ready

This backend is production-ready with:

- ✅ **Professional email templates**
- ✅ **Comprehensive error handling**
- ✅ **Detailed logging and monitoring**
- ✅ **Scalable architecture**
- ✅ **Security best practices**
- ✅ **Automated meeting creation**
- ✅ **Fallback mechanisms**

## 📞 Support

For issues or questions:

1. Check the documentation files
2. Review the setup scripts
3. Test with the provided cURL examples
4. Check server logs for detailed error information

---

**🎉 Your Calendly Clone is now powered by Google Meet!**
