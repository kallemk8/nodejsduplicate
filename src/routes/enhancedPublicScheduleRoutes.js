/**
 * 🗓️ ENHANCED PUBLIC SCHEDULE ROUTES
 * 
 * Public API routes that integrate with calendar settings:
 * - Calendar settings-aware availability checking
 * - Buffer time and restriction enforcement
 * - Blocked dates handling
 * - Smart booking validation
 */

const express = require('express');
const { body, param, query } = require('express-validator');
const enhancedPublicScheduleController = require('../controllers/enhancedPublicScheduleController');
const { handleValidationErrors } = require('../middleware/validation');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Rate limiting for public booking endpoints
const bookingRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit each IP to 5 booking attempts per windowMs
    message: {
        success: false,
        message: 'Too many booking attempts, please try again later'
    },
    standardHeaders: true,
    legacyHeaders: false
});

const availabilityRateLimit = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 30, // Limit each IP to 30 availability checks per minute
    message: {
        success: false,
        message: 'Too many availability requests, please try again later'
    },
    standardHeaders: true,
    legacyHeaders: false
});

// Validation schemas
const timeValidation = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
const dateValidation = /^\d{4}-\d{2}-\d{2}$/;
const emailValidation = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Validation for meeting type ID parameter
const meetingTypeIdValidation = [
    param('meetingTypeId').isMongoId().withMessage('Invalid meeting type ID format')
];

// Validation for available dates query
const availableDatesValidation = [
    ...meetingTypeIdValidation,
    query('timezone')
        .optional()
        .isString()
        .withMessage('Timezone must be a string'),
    query('months')
        .optional()
        .isInt({ min: 1, max: 12 })
        .withMessage('Months must be between 1 and 12')
];

// Validation for available slots query
const availableSlotsValidation = [
    ...meetingTypeIdValidation,
    query('date')
        .matches(dateValidation)
        .withMessage('Date must be in YYYY-MM-DD format'),
    query('timezone')
        .optional()
        .isString()
        .withMessage('Timezone must be a string')
];

// Validation for booking creation
const createBookingValidation = [
    ...meetingTypeIdValidation,
    body('date')
        .matches(dateValidation)
        .withMessage('Date must be in YYYY-MM-DD format'),
    body('time')
        .matches(timeValidation)
        .withMessage('Time must be in HH:MM format'),
    body('timezone')
        .optional()
        .isString()
        .withMessage('Timezone must be a string'),
    body('duration')
        .optional()
        .isInt({ min: 5, max: 480 })
        .withMessage('Duration must be between 5 and 480 minutes'),
    body('guestInfo.name')
        .isLength({ min: 2, max: 100 })
        .withMessage('Name must be between 2 and 100 characters'),
    body('guestInfo.email')
        .matches(emailValidation)
        .withMessage('Valid email address is required'),
    body('guestInfo.phone')
        .optional()
        .isLength({ max: 20 })
        .withMessage('Phone number cannot exceed 20 characters'),
    body('notes')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Notes cannot exceed 500 characters')
];

// Validation for availability check
const checkAvailabilityValidation = [
    ...meetingTypeIdValidation,
    body('date')
        .matches(dateValidation)
        .withMessage('Date must be in YYYY-MM-DD format'),
    body('time')
        .matches(timeValidation)
        .withMessage('Time must be in HH:MM format'),
    body('timezone')
        .optional()
        .isString()
        .withMessage('Timezone must be a string'),
    body('duration')
        .optional()
        .isInt({ min: 5, max: 480 })
        .withMessage('Duration must be between 5 and 480 minutes')
];

// Public Routes

// @route   GET /api/v1/public/meeting-types/:meetingTypeId
// @desc    Get meeting type details for public booking
// @access  Public
router.get(
    '/meeting-types/:meetingTypeId',
    meetingTypeIdValidation,
    handleValidationErrors,
    enhancedPublicScheduleController.getPublicMeetingTypeDetails
);

// @route   GET /api/v1/public/meeting-types/:meetingTypeId/available-dates
// @desc    Get available dates for booking based on calendar settings
// @access  Public
router.get(
    '/meeting-types/:meetingTypeId/available-dates',
    availabilityRateLimit,
    availableDatesValidation,
    handleValidationErrors,
    enhancedPublicScheduleController.getAvailableDates
);

// @route   GET /api/v1/public/meeting-types/:meetingTypeId/available-slots
// @desc    Get available time slots for a specific date
// @access  Public
router.get(
    '/meeting-types/:meetingTypeId/available-slots',
    availabilityRateLimit,
    availableSlotsValidation,
    handleValidationErrors,
    enhancedPublicScheduleController.getAvailableTimeSlots
);

// @route   POST /api/v1/public/meeting-types/:meetingTypeId/check-availability
// @desc    Check if a specific time slot is available
// @access  Public
router.post(
    '/meeting-types/:meetingTypeId/check-availability',
    availabilityRateLimit,
    checkAvailabilityValidation,
    handleValidationErrors,
    enhancedPublicScheduleController.checkTimeSlotAvailability
);

// @route   POST /api/v1/public/meeting-types/:meetingTypeId/book
// @desc    Create a new booking with calendar settings validation
// @access  Public
router.post(
    '/meeting-types/:meetingTypeId/book',
    bookingRateLimit,
    createBookingValidation,
    handleValidationErrors,
    enhancedPublicScheduleController.createPublicBooking
);

// Additional utility routes

// @route   GET /api/v1/public/timezones
// @desc    Get list of supported timezones
// @access  Public
router.get('/timezones', (req, res) => {
    // Common timezones list
    const timezones = [
        { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
        { value: 'America/New_York', label: 'Eastern Time (US & Canada)' },
        { value: 'America/Chicago', label: 'Central Time (US & Canada)' },
        { value: 'America/Denver', label: 'Mountain Time (US & Canada)' },
        { value: 'America/Los_Angeles', label: 'Pacific Time (US & Canada)' },
        { value: 'Europe/London', label: 'London (GMT/BST)' },
        { value: 'Europe/Paris', label: 'Central European Time' },
        { value: 'Europe/Berlin', label: 'Central European Time (Germany)' },
        { value: 'Asia/Tokyo', label: 'Japan Standard Time' },
        { value: 'Asia/Shanghai', label: 'China Standard Time' },
        { value: 'Asia/Kolkata', label: 'India Standard Time' },
        { value: 'Australia/Sydney', label: 'Australian Eastern Time' },
        { value: 'Pacific/Auckland', label: 'New Zealand Standard Time' }
    ];

    res.status(200).json({
        success: true,
        message: 'Supported timezones retrieved successfully',
        data: { timezones }
    });
});

// @route   GET /api/v1/public/health
// @desc    Health check endpoint for public booking system
// @access  Public
router.get('/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Enhanced public booking system is operational',
        timestamp: new Date().toISOString(),
        features: {
            calendarSettings: true,
            weeklyScheduling: true,
            bufferTimes: true,
            blockedDates: true,
            smartValidation: true,
            publicBooking: true
        }
    });
});

// Error handling middleware specific to public routes
router.use((error, req, res, next) => {
    console.error('❌ Public booking error:', error);

    // Don't expose internal errors to public users
    const isDevelopment = process.env.NODE_ENV === 'development';

    res.status(error.status || 500).json({
        success: false,
        message: error.message || 'An error occurred while processing your request',
        ...(isDevelopment && { stack: error.stack })
    });
});

module.exports = router;
