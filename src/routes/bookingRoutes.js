/**
 * Booking Routes - Customer Meeting Booking API
 * Handles booking, confirmation, cancellation, and rescheduling
 */

const express = require('express');
const router = express.Router();
const { body, param } = require('express-validator');
const bookingController = require('../controllers/bookingController');

// Validation middleware
const validateBooking = [
    body('organizerId').isMongoId().withMessage('Valid organizer ID is required'),
    body('meetingTypeId').isMongoId().withMessage('Valid meeting type ID is required'),
    body('startTime').isISO8601().withMessage('Valid start time is required'),
    body('timezone').optional().isString().withMessage('Timezone must be a string'),
    body('guestName')
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Guest name must be between 2 and 100 characters'),
    body('guestEmail')
        .isEmail()
        .normalizeEmail()
        .withMessage('Valid email address is required'),
    body('guestPhone')
        .optional()
        .isMobilePhone()
        .withMessage('Valid phone number is required'),
    body('guestMessage')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Message cannot exceed 500 characters'),
    body('additionalInfo')
        .optional()
        .isObject()
        .withMessage('Additional info must be an object')
];

const validateCancellation = [
    body('guestEmail')
        .isEmail()
        .normalizeEmail()
        .withMessage('Valid email address is required'),
    body('reason')
        .optional()
        .isLength({ max: 200 })
        .withMessage('Reason cannot exceed 200 characters')
];

const validateReschedule = [
    body('newStartTime').isISO8601().withMessage('Valid new start time is required'),
    body('timezone').optional().isString().withMessage('Timezone must be a string'),
    body('guestEmail')
        .isEmail()
        .normalizeEmail()
        .withMessage('Valid email address is required'),
    body('reason')
        .optional()
        .isLength({ max: 200 })
        .withMessage('Reason cannot exceed 200 characters')
];

// @route   POST /api/v1/booking
// @desc    Book a meeting with intelligent availability checking
// @access  Public
router.post('/', validateBooking, bookingController.bookMeeting);

// @route   GET /api/v1/booking/confirmation/:id
// @desc    Get booking confirmation details
// @access  Public
router.get('/confirmation/:id',
    param('id').isMongoId().withMessage('Valid booking ID is required'),
    bookingController.getBookingConfirmation
);

// @route   POST /api/v1/booking/:id/cancel
// @desc    Cancel a booking
// @access  Public
router.post('/:id/cancel',
    param('id').isMongoId().withMessage('Valid booking ID is required'),
    validateCancellation,
    bookingController.cancelBooking
);

// @route   POST /api/v1/booking/:id/reschedule
// @desc    Reschedule a booking
// @access  Public
router.post('/:id/reschedule',
    param('id').isMongoId().withMessage('Valid booking ID is required'),
    validateReschedule,
    bookingController.rescheduleBooking
);

// Helper route for booking system documentation
router.get('/docs/endpoints', (req, res) => {
    res.json({
        success: true,
        message: 'Customer Booking System - API Documentation',
        version: '1.0.0',
        endpoints: {
            public: {
                bookMeeting: 'POST /api/v1/booking',
                getConfirmation: 'GET /api/v1/booking/confirmation/:id',
                cancelBooking: 'POST /api/v1/booking/:id/cancel',
                rescheduleBooking: 'POST /api/v1/booking/:id/reschedule'
            }
        },
        features: [
            'Intelligent availability checking',
            'Real-time conflict detection',
            'Buffer time enforcement',
            'Daily meeting limits',
            'Minimum notice requirements',
            'Maximum advance booking limits',
            'Email notifications',
            'Booking approval workflow',
            'Cancellation and rescheduling',
            'Alternative time suggestions'
        ],
        bookingFlow: {
            steps: [
                '1. Validate organizer and meeting type',
                '2. Check availability settings',
                '3. Validate time slot availability',
                '4. Check minimum notice and advance booking limits',
                '5. Detect conflicts with existing bookings',
                '6. Enforce daily meeting limits',
                '7. Create meeting record',
                '8. Send confirmation emails',
                '9. Return booking confirmation'
            ]
        },
        validation: {
            required: [
                'organizerId (MongoDB ObjectId)',
                'meetingTypeId (MongoDB ObjectId)',
                'startTime (ISO8601 format)',
                'guestName (2-100 characters)',
                'guestEmail (valid email)'
            ],
            optional: [
                'timezone (string)',
                'guestPhone (valid phone number)',
                'guestMessage (max 500 characters)',
                'additionalInfo (object)'
            ]
        },
        responses: {
            success: {
                code: 201,
                message: 'Meeting booked successfully',
                data: {
                    meeting: 'Meeting details with confirmation',
                    bookingDetails: 'Booking metadata and settings'
                }
            },
            errors: [
                '400 - Validation failed',
                '400 - Time slot not available',
                '400 - Minimum notice not met',
                '400 - Advance booking limit exceeded',
                '400 - Daily meeting limit reached',
                '404 - Organizer or meeting type not found'
            ]
        }
    });
});

module.exports = router;
