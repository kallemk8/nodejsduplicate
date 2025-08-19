const express = require('express');
const router = express.Router();

// Import route modules
const userRoutes = require('./userRoutes');
const authRoutes = require('./authRoutes');
const profileRoutes = require('./profileRoutes');
const settingsRoutes = require('./settingsRoutes');
const integrationsRoutes = require('./integrationsRoutes');
const meetingTypeRoutes = require('./meetingTypeRoutes');
const meetingRoutes = require('./meetingRoutes');
const eventsRoutes = require('./eventsRoutes');
const calendarRoutes = require('./calendarRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const timezoneRoutes = require('./timezoneRoutes');
const contactRoutes = require('./contactRoutes');
const newsletterRoutes = require('./newsletterRoutes');

// Import new meeting scheduling system routes
const availabilityRoutes = require('./availabilityRoutes');
const bookingRoutes = require('./bookingRoutes');

// Import enhanced calendar features routes
const calendarSettingsRoutes = require('./calendarSettingsRoutes');
const enhancedPublicScheduleRoutes = require('./enhancedPublicScheduleRoutes');

// Use routes with proper middleware
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/profile', profileRoutes);
router.use('/settings', settingsRoutes);
router.use('/integrations', integrationsRoutes);
router.use('/meeting-types', meetingTypeRoutes);
router.use('/meetings', meetingRoutes);
router.use('/events', eventsRoutes);
router.use('/calendar', calendarRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/timezones', timezoneRoutes);
router.use('/contact', contactRoutes);
router.use('/newsletter', newsletterRoutes);

// New meeting scheduling system routes
router.use('/availability', availabilityRoutes);
router.use('/booking', bookingRoutes);

// Enhanced calendar features routes
router.use('/calendar-settings', calendarSettingsRoutes);
router.use('/public', enhancedPublicScheduleRoutes);

// API documentation endpoint
router.get('/', (req, res) => {
  res.json({
    status: 'success',
    message: 'ScheduleMe Backend API is running!',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: {
        register: 'POST /api/v1/auth/register',
        login: 'POST /api/v1/auth/login',
        logout: 'POST /api/v1/auth/logout',
        refreshToken: 'POST /api/v1/auth/refresh-token',
        forgotPassword: 'POST /api/v1/auth/forgot-password',
        resetPassword: 'POST /api/v1/auth/reset-password',
        verifyEmail: 'POST /api/v1/auth/verify-email',
        sendVerificationEmail: 'POST /api/v1/auth/send-verification-email',
        me: 'GET /api/v1/auth/me',
        updateProfile: 'PUT /api/v1/auth/update-profile',
        changePassword: 'PUT /api/v1/auth/change-password'
      },
      profile: {
        getProfile: 'GET /api/v1/profile',
        updateProfile: 'PUT /api/v1/profile',
        uploadAvatar: 'POST /api/v1/profile/avatar',
        deleteAvatar: 'DELETE /api/v1/profile/avatar',
        getUserStats: 'GET /api/v1/profile/stats',
        uploadDocuments: 'POST /api/v1/profile/documents',
        getDocuments: 'GET /api/v1/profile/documents',
        deleteDocument: 'DELETE /api/v1/profile/documents/:id',
        deleteAccount: 'DELETE /api/v1/profile',
        getDashboardStats: 'GET /api/v1/profile/dashboard-stats'
      },
      integrations: {
        getAll: 'GET /api/v1/integrations',
        getStatus: 'GET /api/v1/integrations/:type/status',
        connect: 'POST /api/v1/integrations/:type/connect',
        disconnect: 'DELETE /api/v1/integrations/:type/disconnect',
        configure: 'PUT /api/v1/integrations/:type/configure',
        test: 'POST /api/v1/integrations/:type/test',
        refresh: 'POST /api/v1/integrations/:type/refresh'
      },
      events: {
        getAll: 'GET /api/v1/events',
        getCalendar: 'GET /api/v1/events/calendar',
        getAvailability: 'GET /api/v1/events/availability/:meetingTypeId',
        getStats: 'GET /api/v1/events/stats',
        getById: 'GET /api/v1/events/:id',
        updateStatus: 'PATCH /api/v1/events/:id/status',
        reschedule: 'PATCH /api/v1/events/:id/reschedule',
        sendReminder: 'POST /api/v1/events/:id/remind',
        cancel: 'DELETE /api/v1/events/:id'
      },
      meetingTypes: {
        getAll: 'GET /api/v1/meeting-types',
        getStats: 'GET /api/v1/meeting-types/stats',
        getById: 'GET /api/v1/meeting-types/:id',
        create: 'POST /api/v1/meeting-types',
        update: 'PUT /api/v1/meeting-types/:id',
        delete: 'DELETE /api/v1/meeting-types/:id',
        toggleStatus: 'PATCH /api/v1/meeting-types/:id/toggle-status',
        duplicate: 'POST /api/v1/meeting-types/:id/duplicate',
        updateSettings: 'PATCH /api/v1/meeting-types/:id/settings',
        getBookings: 'GET /api/v1/meeting-types/:id/bookings',
        bulkUpdate: 'POST /api/v1/meeting-types/bulk-update'
      }, meetings: {
        getAll: 'GET /api/v1/meetings',
        getTodays: 'GET /api/v1/meetings/today',
        getTomorrows: 'GET /api/v1/meetings/tomorrow',
        getUpcoming: 'GET /api/v1/meetings/upcoming',
        getById: 'GET /api/v1/meetings/:id',
        create: 'POST /api/v1/meetings',
        update: 'PUT /api/v1/meetings/:id',
        delete: 'DELETE /api/v1/meetings/:id',
        updateStatus: 'PATCH /api/v1/meetings/:id/status',
        // Public booking endpoints (no auth required)
        bookMeeting: 'POST /api/v1/meetings/book',
        getMeetingType: 'GET /api/v1/meetings/public/:meetingTypeId'
      },
      users: {
        getAll: 'GET /api/v1/users',
        getById: 'GET /api/v1/users/:id',
        update: 'PUT /api/v1/users/:id',
        delete: 'DELETE /api/v1/users/:id'
      },
      calendar: {
        getAllEvents: 'GET /api/v1/calendar/events',
        createEvent: 'POST /api/v1/calendar/events',
        updateEvent: 'PUT /api/v1/calendar/events/:eventId',
        deleteEvent: 'DELETE /api/v1/calendar/events/:eventId',
        getEventsByDateRange: 'GET /api/v1/calendar/events/date-range',
        getTodaysEvents: 'GET /api/v1/calendar/events/today',
        getUpcomingEvents: 'GET /api/v1/calendar/events/upcoming',
        searchEvents: 'GET /api/v1/calendar/events/search',
        updateEventStatus: 'PATCH /api/v1/calendar/events/:eventId/status',
        addAttendees: 'POST /api/v1/calendar/events/:eventId/attendees',
        removeAttendee: 'DELETE /api/v1/calendar/events/:eventId/attendees/:attendeeEmail',
        getCalendarStats: 'GET /api/v1/calendar/stats'
      },
      // 🗓️ NEW: Comprehensive Meeting Scheduling System
      availability: {
        // Private endpoints (require authentication)
        getSettings: 'GET /api/v1/availability',
        updateSettings: 'POST /api/v1/availability',
        updateWeekdays: 'PATCH /api/v1/availability/weekdays',
        addBlockedDates: 'POST /api/v1/availability/blocked-dates',
        removeBlockedDate: 'DELETE /api/v1/availability/blocked-dates/:dateId',
        connectCalendar: 'POST /api/v1/availability/calendar/connect',
        getCalendarStatus: 'GET /api/v1/availability/calendar/sync-status',
        // Public endpoints (no authentication)
        getOrganizerAvailability: 'GET /api/v1/availability/:organizerId',
        getAvailableSlots: 'GET /api/v1/availability/slots/available',
        validateBooking: 'POST /api/v1/availability/validate-booking'
      },
      booking: {
        // Public booking endpoints (no authentication required)
        bookMeeting: 'POST /api/v1/booking',
        getConfirmation: 'GET /api/v1/booking/confirmation/:id',
        cancelBooking: 'POST /api/v1/booking/:id/cancel',
        rescheduleBooking: 'POST /api/v1/booking/:id/reschedule'
      },
      dashboard: {
        getStats: 'GET /api/v1/dashboard/stats',
        getRecentActivity: 'GET /api/v1/dashboard/recent-activity'
      },
      timezones: {
        getAll: 'GET /api/v1/timezones'
      }
    },
    instructions: {
      authentication: 'Most endpoints require Authorization header with Bearer token',
      pagination: 'Use ?page=1&limit=10 for paginated results',
      filtering: 'Use ?status=active&sortBy=name&sortOrder=asc for filtering and sorting'
    }
  });
});

// Health check with detailed status
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: '1.0.0',
    routes: {
      auth: 'Available',
      profile: 'Available',
      meetingTypes: 'Available',
      meetings: 'Available',
      users: 'Available',
      calendar: 'Available',
      dashboard: 'Available',
      timezones: 'Available'
    }
  });
});

module.exports = router;