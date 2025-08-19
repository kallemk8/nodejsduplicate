const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const eventsController = require('../controllers/eventsController');
const { query, param, body } = require('express-validator');

// Apply authentication middleware to all events routes
router.use(auth);

// Validation middleware for creating events
const validateCreateEvent = [
    body('title')
        .notEmpty()
        .withMessage('Event title is required')
        .isLength({ max: 200 })
        .withMessage('Title cannot exceed 200 characters')
        .trim(),
    body('description')
        .optional()
        .isLength({ max: 1000 })
        .withMessage('Description cannot exceed 1000 characters')
        .trim(),
    body('date')
        .notEmpty()
        .withMessage('Date is required')
        .matches(/^\d{4}-\d{2}-\d{2}$/)
        .withMessage('Date must be in YYYY-MM-DD format')
        .custom((value) => {
            const selectedDate = new Date(value);
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            if (selectedDate < today) {
                throw new Error('Date cannot be in the past');
            }
            return true;
        }),
    body('time')
        .notEmpty()
        .withMessage('Time is required')
        .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('Time must be in HH:MM format'),
    body('duration')
        .notEmpty()
        .withMessage('Duration is required')
        .isInt({ min: 5, max: 480 })
        .withMessage('Duration must be between 5 and 480 minutes'),
    body('timezone')
        .notEmpty()
        .withMessage('Timezone is required')
        .isString(),
    body('location.type')
        .notEmpty()
        .withMessage('Location type is required')
        .isIn(['video-call', 'in-person', 'phone-call'])
        .withMessage('Invalid location type'),
    body('location.address')
        .optional()
        .isString()
        .withMessage('Address must be a string'),
    body('location.phone')
        .optional()
        .isString()
        .withMessage('Phone must be a string'),
    body('attendees')
        .optional()
        .isArray()
        .withMessage('Attendees must be an array'),
    body('attendees.*.name')
        .optional()
        .isString()
        .withMessage('Attendee name must be a string'),
    body('attendees.*.email')
        .notEmpty()
        .withMessage('Attendee email is required')
        .isEmail()
        .withMessage('Attendee email must be valid')
        .normalizeEmail(),
    body('type')
        .optional()
        .isIn(['meeting', 'appointment', 'call', 'conference'])
        .withMessage('Invalid event type')
];

// Validation middleware
const validateEventFilters = [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('status').optional().isIn(['confirmed', 'pending', 'cancelled', 'completed', 'all']).withMessage('Invalid status'),
    query('view').optional().isIn(['day', 'week', 'month', 'year']).withMessage('Invalid view'),
    query('startDate').optional().isISO8601().withMessage('Invalid start date format'),
    query('endDate').optional().isISO8601().withMessage('Invalid end date format'),
    query('timezone').optional().isString().withMessage('Timezone must be a string'),
    query('search').optional().isString().withMessage('Search must be a string'),
    query('sortBy').optional().isIn(['scheduledAt', 'createdAt', 'title', 'status']).withMessage('Invalid sort field'),
    query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('Sort order must be asc or desc')
];

const validateAvailability = [
    param('meetingTypeId').isMongoId().withMessage('Invalid meeting type ID'),
    query('date').notEmpty().isDate().withMessage('Valid date is required'),
    query('timezone').optional().isString().withMessage('Timezone must be a string'),
    query('duration').optional().isInt({ min: 15, max: 480 }).withMessage('Duration must be between 15 and 480 minutes')
];

const validateEventId = [
    param('id').isMongoId().withMessage('Invalid event ID')
];

const validateStatusUpdate = [
    param('id').isMongoId().withMessage('Invalid event ID'),
    body('status').isIn(['confirmed', 'pending', 'cancelled', 'completed']).withMessage('Invalid status'),
    body('reason').optional().isString().withMessage('Reason must be a string')
];

const validateReschedule = [
    param('id').isMongoId().withMessage('Invalid event ID'),
    body('date').notEmpty().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be in YYYY-MM-DD format'),
    body('time').notEmpty().matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Time must be in HH:MM format'),
    body('timezone').optional().isString().withMessage('Timezone must be a string'),
    body('reason').optional().isString().withMessage('Reason must be a string')
];

const validateReminder = [
    param('id').isMongoId().withMessage('Invalid event ID'),
    body('message').optional().isString().withMessage('Message must be a string'),
    body('type').optional().isIn(['general', 'urgent', 'friendly']).withMessage('Invalid reminder type')
];

// Event creation route
router.post('/', validateCreateEvent, eventsController.createEvent);

// Dynamic events APIs
router.get('/', validateEventFilters, eventsController.getEvents);
router.get('/calendar', eventsController.getCalendarEvents);
router.get('/availability/:meetingTypeId', validateAvailability, eventsController.getAvailableTimeSlots);
router.get('/stats', eventsController.getEventStats);
router.get('/:id', validateEventId, eventsController.getEventById);
router.patch('/:id/status', validateStatusUpdate, eventsController.updateEventStatus);
router.patch('/:id/reschedule', validateReschedule, eventsController.rescheduleEvent);
router.post('/:id/remind', validateReminder, eventsController.sendReminder);
router.delete('/:id', validateEventId, eventsController.cancelEvent);

module.exports = router;