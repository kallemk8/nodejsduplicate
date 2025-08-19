/**
 * Availability Routes - Comprehensive Meeting Scheduling API
 * Handles organizer availability configuration, customer booking, and calendar integration
 */

const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const auth = require('../middleware/auth');
const availabilityController = require('../controllers/availabilityController');

// Validation middleware
const validateAvailabilityUpdate = [
    body('weeklySchedule').optional().isObject().withMessage('Weekly schedule must be an object'),
    body('bufferSettings.bufferTimeBefore')
        .optional()
        .isInt({ min: 0, max: 60 })
        .withMessage('Buffer time before must be between 0 and 60 minutes'),
    body('bufferSettings.bufferTimeAfter')
        .optional()
        .isInt({ min: 0, max: 60 })
        .withMessage('Buffer time after must be between 0 and 60 minutes'),
    body('bufferSettings.dailyMeetingLimit')
        .optional()
        .isInt({ min: 1, max: 20 })
        .withMessage('Daily meeting limit must be between 1 and 20'),
    body('bookingRestrictions.maxAdvanceBookingDays')
        .optional()
        .isInt({ min: 1, max: 365 })
        .withMessage('Max advance booking days must be between 1 and 365'),
    body('bookingRestrictions.minimumNoticeHours')
        .optional()
        .isInt({ min: 1, max: 168 })
        .withMessage('Minimum notice hours must be between 1 and 168')
];

const validateWeekdayUpdate = [
    body('weekdays').isObject().withMessage('Weekdays configuration is required'),
    body('weekdays.*.enabled').optional().isBoolean().withMessage('Enabled must be boolean'),
    body('weekdays.*.timeSlots').optional().isArray().withMessage('Time slots must be an array'),
    body('weekdays.*.timeSlots.*.startTime')
        .optional()
        .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('Start time must be in HH:MM format'),
    body('weekdays.*.timeSlots.*.endTime')
        .optional()
        .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('End time must be in HH:MM format')
];

const validateBlockedDates = [
    body('dates').isArray({ min: 1 }).withMessage('At least one date is required'),
    body('dates.*').isISO8601().withMessage('Dates must be in valid ISO format'),
    body('reason').optional().isLength({ max: 200 }).withMessage('Reason cannot exceed 200 characters'),
    body('isRecurring').optional().isBoolean().withMessage('Is recurring must be boolean'),
    body('recurrencePattern')
        .optional()
        .isIn(['daily', 'weekly', 'monthly', 'yearly'])
        .withMessage('Invalid recurrence pattern'),
    body('recurrenceEnd').optional().isISO8601().withMessage('Recurrence end must be in valid ISO format')
];

const validateCalendarConnection = [
    body('provider')
        .isIn(['google', 'outlook', 'apple'])
        .withMessage('Provider must be google, outlook, or apple'),
    body('accessToken').notEmpty().withMessage('Access token is required'),
    body('refreshToken').optional().isString(),
    body('calendarId').optional().isString()
];

const validateBookingRequest = [
    body('organizerId').isMongoId().withMessage('Valid organizer ID is required'),
    body('startTime').isISO8601().withMessage('Valid start time is required'),
    body('duration').isInt({ min: 5, max: 480 }).withMessage('Duration must be between 5 and 480 minutes'),
    body('timezone').optional().isString().withMessage('Timezone must be a string')
];

const validateAvailabilityQuery = [
    query('organizerId').isMongoId().withMessage('Valid organizer ID is required'),
    query('date').isISO8601().withMessage('Valid date is required'),
    query('duration').optional().isInt({ min: 5, max: 480 }).withMessage('Duration must be between 5 and 480 minutes'),
    query('timezone').optional().isString().withMessage('Timezone must be a string'),
    query('meetingTypeId').optional().isMongoId().withMessage('Meeting type ID must be valid')
];

// Private routes (require authentication)

// @route   GET /api/v1/availability
// @desc    Get current user's availability settings
// @access  Private
router.get('/', auth, availabilityController.getAvailabilitySettings);

// @route   POST /api/v1/availability
// @desc    Create or update availability settings
// @access  Private
router.post('/', auth, validateAvailabilityUpdate, availabilityController.createOrUpdateAvailability);

// @route   PATCH /api/v1/availability/weekdays
// @desc    Update weekday availability
// @access  Private
router.patch('/weekdays', auth, validateWeekdayUpdate, availabilityController.updateWeekdayAvailability);

// @route   POST /api/v1/availability/blocked-dates
// @desc    Add blocked dates or recurring patterns
// @access  Private
router.post('/blocked-dates', auth, validateBlockedDates, availabilityController.addBlockedDates);

// @route   DELETE /api/v1/availability/blocked-dates/:dateId
// @desc    Remove blocked date
// @access  Private
router.delete('/blocked-dates/:dateId', auth,
    param('dateId').isMongoId().withMessage('Valid date ID is required'),
    availabilityController.removeBlockedDate
);

// @route   POST /api/v1/availability/calendar/connect
// @desc    Connect calendar integration
// @access  Private
router.post('/calendar/connect', auth, validateCalendarConnection, availabilityController.connectCalendar);

// @route   GET /api/v1/availability/calendar/sync-status
// @desc    Get calendar sync status
// @access  Private
router.get('/calendar/sync-status', auth, availabilityController.getCalendarSyncStatus);

// Public routes (no authentication required)

// @route   GET /api/v1/availability/:organizerId
// @desc    Get organizer's public availability settings
// @access  Public
router.get('/:organizerId',
    param('organizerId').isMongoId().withMessage('Valid organizer ID is required'),
    availabilityController.getOrganizerAvailability
);

// @route   GET /api/v1/availability/slots/available
// @desc    Get available time slots for booking
// @access  Public
router.get('/slots/available', validateAvailabilityQuery, availabilityController.getAvailableTimeSlots);

// @route   POST /api/v1/availability/validate-booking
// @desc    Validate booking request against availability
// @access  Public
router.post('/validate-booking', validateBookingRequest, availabilityController.validateBookingRequest);

// Helper route for development - get availability documentation
router.get('/docs/endpoints', (req, res) => {
    res.json({
        success: true,
        message: 'Meeting Scheduling System - Availability API Documentation',
        version: '1.0.0',
        endpoints: {
            private: {
                getSettings: 'GET /api/v1/availability',
                updateSettings: 'POST /api/v1/availability',
                updateWeekdays: 'PATCH /api/v1/availability/weekdays',
                addBlockedDates: 'POST /api/v1/availability/blocked-dates',
                removeBlockedDate: 'DELETE /api/v1/availability/blocked-dates/:dateId',
                connectCalendar: 'POST /api/v1/availability/calendar/connect',
                getCalendarStatus: 'GET /api/v1/availability/calendar/sync-status'
            },
            public: {
                getOrganizerAvailability: 'GET /api/v1/availability/:organizerId',
                getAvailableSlots: 'GET /api/v1/availability/slots/available',
                validateBooking: 'POST /api/v1/availability/validate-booking'
            }
        },
        features: [
            'Flexible weekly schedule configuration',
            'Weekday management (Monday-Sunday)',
            'Buffer time settings between meetings',
            'Daily meeting limits',
            'Blocked dates and recurring patterns',
            'Calendar integration (Google, Outlook, Apple)',
            'Real-time availability checking',
            'Booking validation and conflict detection',
            'Timezone support',
            'Smart booking restrictions'
        ],
        calendarIntegration: {
            supportedProviders: ['google', 'outlook', 'apple'],
            features: [
                'Instant synchronization',
                'Conflict prevention',
                'Two-way sync',
                'Multiple calendar support'
            ]
        },
        bookingRestrictions: {
            minimumNotice: '1-168 hours',
            maxAdvanceBooking: '1-365 days',
            bufferTime: '0-60 minutes',
            dailyLimit: '1-20 meetings'
        }
    });
});

module.exports = router;
