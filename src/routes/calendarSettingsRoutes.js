/**
 * 🗓️ CALENDAR SETTINGS ROUTES
 * 
 * Complete API routes for calendar features:
 * - Weekly scheduling management
 * - Buffer time configurations
 * - Booking restrictions
 * - Blocked dates management
 * - Smart calendar controls
 * - Public booking integration
 */

const express = require('express');
const { body, param, query } = require('express-validator');
const calendarSettingsController = require('../controllers/calendarSettingsController');
const auth = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// Validation schemas
const timeValidation = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
const dateValidation = /^\d{4}-\d{2}-\d{2}$/;

// Validation for calendar settings update
const calendarSettingsValidation = [
    body('weeklySchedule').optional().isObject().withMessage('Weekly schedule must be an object'),
    body('weeklySchedule.*.enabled').optional().isBoolean().withMessage('Enabled must be boolean'),
    body('weeklySchedule.*.timeSlots').optional().isArray().withMessage('Time slots must be an array'),
    body('weeklySchedule.*.timeSlots.*.startTime')
        .optional()
        .matches(timeValidation)
        .withMessage('Start time must be in HH:MM format'),
    body('weeklySchedule.*.timeSlots.*.endTime')
        .optional()
        .matches(timeValidation)
        .withMessage('End time must be in HH:MM format'),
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
        .withMessage('Minimum notice hours must be between 1 and 168'),
    body('organizerTimezone')
        .optional()
        .isString()
        .withMessage('Organizer timezone must be a string')
];

// Validation for weekly schedule update
const weeklyScheduleValidation = [
    body('weeklySchedule').isObject().withMessage('Weekly schedule is required'),
    body('weeklySchedule.*.enabled').optional().isBoolean().withMessage('Enabled must be boolean'),
    body('weeklySchedule.*.timeSlots').optional().isArray().withMessage('Time slots must be an array'),
    body('weeklySchedule.*.timeSlots.*.startTime')
        .optional()
        .matches(timeValidation)
        .withMessage('Start time must be in HH:MM format'),
    body('weeklySchedule.*.timeSlots.*.endTime')
        .optional()
        .matches(timeValidation)
        .withMessage('End time must be in HH:MM format')
];

// Validation for blocked dates
const blockedDatesValidation = [
    body('dates').isArray({ min: 1 }).withMessage('At least one date is required'),
    body('dates.*').matches(dateValidation).withMessage('Dates must be in YYYY-MM-DD format'),
    body('reason').optional().isLength({ max: 200 }).withMessage('Reason cannot exceed 200 characters'),
    body('isRecurring').optional().isBoolean().withMessage('Is recurring must be boolean'),
    body('recurrencePattern')
        .optional()
        .isIn(['daily', 'weekly', 'monthly', 'yearly'])
        .withMessage('Invalid recurrence pattern'),
    body('recurrenceEnd')
        .optional()
        .isISO8601()
        .withMessage('Recurrence end must be a valid date')
];

// Validation for availability check
const availabilityCheckValidation = [
    body('userId').isMongoId().withMessage('Valid user ID is required'),
    body('dateTime').isISO8601().withMessage('Valid date time is required'),
    body('duration').optional().isInt({ min: 5, max: 480 }).withMessage('Duration must be between 5 and 480 minutes'),
    body('meetingTypeId').optional().isMongoId().withMessage('Meeting type ID must be valid')
];

// Validation for available slots query
const availableSlotsValidation = [
    query('userId').isMongoId().withMessage('Valid user ID is required'),
    query('date').matches(dateValidation).withMessage('Date must be in YYYY-MM-DD format'),
    query('duration').optional().isInt({ min: 5, max: 480 }).withMessage('Duration must be between 5 and 480 minutes'),
    query('timezone').optional().isString().withMessage('Timezone must be a string'),
    query('meetingTypeId').optional().isMongoId().withMessage('Meeting type ID must be valid')
];

// Calendar Settings Routes

// @route   GET /api/v1/calendar-settings
// @desc    Get calendar settings for authenticated user
// @access  Private
router.get(
    '/',
    auth,
    query('meetingTypeId').optional().isMongoId().withMessage('Meeting type ID must be valid'),
    handleValidationErrors,
    calendarSettingsController.getCalendarSettings
);

// @route   PUT /api/v1/calendar-settings
// @desc    Update calendar settings
// @access  Private
router.put(
    '/',
    auth,
    calendarSettingsValidation,
    handleValidationErrors,
    calendarSettingsController.updateCalendarSettings
);

// @route   PATCH /api/v1/calendar-settings/weekly-schedule
// @desc    Update weekly schedule only
// @access  Private
router.patch(
    '/weekly-schedule',
    auth,
    weeklyScheduleValidation,
    handleValidationErrors,
    calendarSettingsController.updateWeeklySchedule
);

// @route   GET /api/v1/calendar-settings/summary
// @desc    Get calendar settings summary
// @access  Private
router.get(
    '/summary',
    auth,
    calendarSettingsController.getCalendarSettingsSummary
);

// Blocked Dates Routes

// @route   GET /api/v1/calendar-settings/blocked-dates
// @desc    Get all blocked dates for authenticated user
// @access  Private
router.get(
    '/blocked-dates',
    auth,
    query('meetingTypeId').optional().isMongoId().withMessage('Meeting type ID must be valid'),
    handleValidationErrors,
    calendarSettingsController.getBlockedDates
);

// @route   POST /api/v1/calendar-settings/blocked-dates
// @desc    Add blocked dates
// @access  Private
router.post(
    '/blocked-dates',
    auth,
    blockedDatesValidation,
    handleValidationErrors,
    calendarSettingsController.addBlockedDates
);

// @route   DELETE /api/v1/calendar-settings/blocked-dates/:dateIndex
// @desc    Remove a blocked date
// @access  Private
router.delete(
    '/blocked-dates/:dateIndex',
    auth,
    param('dateIndex').isInt({ min: 0 }).withMessage('Date index must be a non-negative integer'),
    query('meetingTypeId').optional().isMongoId().withMessage('Meeting type ID must be valid'),
    handleValidationErrors,
    calendarSettingsController.removeBlockedDate
);

// @route   DELETE /api/v1/calendar-settings/blocked-dates/bulk
// @desc    Remove multiple blocked dates
// @access  Private
router.delete(
    '/blocked-dates/bulk',
    auth,
    body('dateIds').isArray({ min: 1 }).withMessage('At least one date ID is required'),
    body('dateIds.*').isString().withMessage('Date IDs must be strings'),
    handleValidationErrors,
    calendarSettingsController.bulkRemoveBlockedDates
);

// Timezone Routes

// @route   GET /api/v1/calendar-settings/timezones
// @desc    Get list of supported timezones
// @access  Public
router.get(
    '/timezones',
    calendarSettingsController.getSupportedTimezones
);

// @route   PATCH /api/v1/calendar-settings/timezone
// @desc    Update user's timezone
// @access  Private
router.patch(
    '/timezone',
    auth,
    body('timezone').isString().notEmpty().withMessage('Timezone is required'),
    handleValidationErrors,
    calendarSettingsController.updateTimezone
);

// Sync Routes

// @route   POST /api/v1/calendar-settings/sync
// @desc    Trigger manual calendar sync
// @access  Private
router.post(
    '/sync',
    auth,
    calendarSettingsController.triggerCalendarSync
);

// @route   GET /api/v1/calendar-settings/sync-status
// @desc    Get calendar sync status
// @access  Private
router.get(
    '/sync-status',
    auth,
    calendarSettingsController.getSyncStatus
);

// @route   DELETE /api/v1/calendar-settings/clear-sync
// @desc    Clear calendar sync data
// @access  Private
router.delete(
    '/clear-sync',
    auth,
    [
        body('provider').optional().isIn(['google', 'microsoft', 'outlook', 'all']).withMessage('Provider must be google, microsoft, outlook, or all'),
        body('meetingIds').optional().isArray().withMessage('Meeting IDs must be an array'),
        body('meetingIds.*').optional().isMongoId().withMessage('Invalid meeting ID format'),
        body('deleteFromCalendar').optional().isBoolean().withMessage('deleteFromCalendar must be boolean'),
        body('searchQuery').optional().isString().withMessage('Search query must be a string'),
        body('timeMin').optional().isISO8601().withMessage('timeMin must be a valid ISO 8601 date'),
        body('timeMax').optional().isISO8601().withMessage('timeMax must be a valid ISO 8601 date')
    ],
    handleValidationErrors,
    calendarSettingsController.clearCalendarSyncData
);

// Validation Routes

// @route   POST /api/v1/calendar-settings/validate
// @desc    Validate calendar settings before saving
// @access  Private
router.post(
    '/validate',
    auth,
    calendarSettingsValidation,
    handleValidationErrors,
    calendarSettingsController.validateCalendarSettings
);

// Availability Routes (Public)

// @route   GET /api/v1/calendar-settings/available-slots
// @desc    Get available time slots for a specific date (Public for booking)
// @access  Public
router.get(
    '/available-slots',
    availableSlotsValidation,
    handleValidationErrors,
    calendarSettingsController.getAvailableSlots
);

// @route   POST /api/v1/calendar-settings/check-availability
// @desc    Check if a specific time slot is available (Public for booking)
// @access  Public
router.post(
    '/check-availability',
    availabilityCheckValidation,
    handleValidationErrors,
    calendarSettingsController.checkTimeSlotAvailability
);

// Bulk Operations Routes

// @route   POST /api/v1/calendar-settings/bulk-block-dates
// @desc    Block multiple date ranges at once
// @access  Private
router.post('/bulk-block-dates', auth, [
    body('dateRanges').isArray({ min: 1 }).withMessage('At least one date range is required'),
    body('dateRanges.*.startDate').matches(dateValidation).withMessage('Start date must be in YYYY-MM-DD format'),
    body('dateRanges.*.endDate').matches(dateValidation).withMessage('End date must be in YYYY-MM-DD format'),
    body('reason').optional().isLength({ max: 200 }).withMessage('Reason cannot exceed 200 characters')
], handleValidationErrors, async (req, res, next) => {
    try {
        const userId = req.user._id;
        const { dateRanges, reason = 'Bulk blocked dates', meetingTypeId } = req.body;

        // Generate all dates in the ranges
        const allDates = [];
        dateRanges.forEach(range => {
            const startDate = new Date(range.startDate);
            const endDate = new Date(range.endDate);

            for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
                allDates.push(new Date(date).toISOString().split('T')[0]);
            }
        });

        // Use the existing addBlockedDates controller with the generated dates
        req.body = { dates: allDates, reason, meetingTypeId };
        await calendarSettingsController.addBlockedDates(req, res, next);
    } catch (error) {
        next(error);
    }
});

// @route   POST /api/v1/calendar-settings/copy-settings
// @desc    Copy calendar settings from one meeting type to another
// @access  Private
router.post('/copy-settings', auth, [
    body('fromMeetingTypeId').optional().isMongoId().withMessage('Source meeting type ID must be valid'),
    body('toMeetingTypeId').isMongoId().withMessage('Target meeting type ID is required and must be valid')
], handleValidationErrors, async (req, res, next) => {
    try {
        const userId = req.user._id;
        const { fromMeetingTypeId, toMeetingTypeId } = req.body;

        // Get source settings (global if fromMeetingTypeId is null)
        const sourceSettings = await require('../models/CalendarSettings').findOne({
            userId: userId,
            meetingTypeId: fromMeetingTypeId || null
        });

        if (!sourceSettings) {
            return res.status(404).json({
                success: false,
                message: 'Source calendar settings not found'
            });
        }

        // Copy to target meeting type
        let targetSettings = await require('../models/CalendarSettings').findOne({
            userId: userId,
            meetingTypeId: toMeetingTypeId
        });

        if (!targetSettings) {
            targetSettings = new (require('../models/CalendarSettings'))({
                userId: userId,
                meetingTypeId: toMeetingTypeId,
                isGlobal: false
            });
        }

        // Copy relevant settings
        targetSettings.weeklySchedule = sourceSettings.weeklySchedule;
        targetSettings.bufferSettings = sourceSettings.bufferSettings;
        targetSettings.bookingRestrictions = sourceSettings.bookingRestrictions;
        targetSettings.smartFeatures = sourceSettings.smartFeatures;
        targetSettings.organizerTimezone = sourceSettings.organizerTimezone;

        await targetSettings.save();

        res.status(200).json({
            success: true,
            message: 'Calendar settings copied successfully',
            data: {
                settings: targetSettings
            }
        });
    } catch (error) {
        next(error);
    }
});

// ===== DATE-BASED WEEKLY SCHEDULE ROUTES =====

// @route   PUT /api/v1/calendar-settings/weekly-schedule/date-based
// @desc    Create or update date-based weekly schedule configuration
// @access  Private
router.put('/weekly-schedule/date-based', [
    auth,
    body('timezone').notEmpty().withMessage('Timezone is required'),
    body('effectiveDate').matches(dateValidation).withMessage('Effective date must be in YYYY-MM-DD format'),
    body('weeklySchedule').isObject().withMessage('Weekly schedule must be an object'),
    handleValidationErrors
], calendarSettingsController.updateDateBasedWeeklySchedule);

// @route   GET /api/v1/calendar-settings/weekly-schedule/date-based
// @desc    Get all date-based weekly schedule configurations
// @access  Private
router.get('/weekly-schedule/date-based', auth, calendarSettingsController.getDateBasedWeeklySchedules);

// @route   DELETE /api/v1/calendar-settings/weekly-schedule/date-based/:configId
// @desc    Delete a date-based weekly schedule configuration
// @access  Private
router.delete('/weekly-schedule/date-based/:configId', [
    auth,
    param('configId').notEmpty().withMessage('Configuration ID is required')
], calendarSettingsController.deleteDateBasedWeeklySchedule);

// Debug Routes (Development only)
if (process.env.NODE_ENV === 'development') {
    // @route   POST /api/v1/calendar-settings/debug/reset
    // @desc    Reset calendar settings to default (Development only)
    // @access  Private
    router.post('/debug/reset', auth, async (req, res, next) => {
        try {
            const userId = req.user._id;
            const { meetingTypeId } = req.body;

            await require('../models/CalendarSettings').findOneAndDelete({
                userId: userId,
                meetingTypeId: meetingTypeId || null
            });

            const newSettings = await require('../models/CalendarSettings').getOrCreateDefaultSettings(
                userId,
                meetingTypeId || null
            );

            res.status(200).json({
                success: true,
                message: 'Calendar settings reset to default',
                data: { settings: newSettings }
            });
        } catch (error) {
            next(error);
        }
    });

    // @route   GET /api/v1/calendar-settings/debug/all
    // @desc    Get all calendar settings for debugging (Development only)
    // @access  Private
    router.get('/debug/all', auth, async (req, res, next) => {
        try {
            const userId = req.user._id;

            const allSettings = await require('../models/CalendarSettings').find({ userId: userId })
                .populate('meetingTypeId', 'name color');

            res.status(200).json({
                success: true,
                message: 'All calendar settings retrieved',
                data: { settings: allSettings }
            });
        } catch (error) {
            next(error);
        }
    });
}

// ===== PUBLIC ROUTES (NO AUTHENTICATION) =====
// These routes are used by the public booking system

// @route   GET /api/v1/calendar-settings/public
// @desc    Get public calendar settings for booking system
// @access  Public
router.get('/public', [
    query('userId').isMongoId().withMessage('Valid user ID is required'),
    query('meetingTypeId').optional().isMongoId().withMessage('Meeting type ID must be valid if provided'),
    handleValidationErrors
], calendarSettingsController.getPublicCalendarSettings);

// @route   GET /api/v1/calendar-settings/available-slots
// @desc    Get available time slots for public booking (already exists but ensure it's public)
// @access  Public
router.get('/available-slots', [
    query('userId').isMongoId().withMessage('Valid user ID is required'),
    query('date').matches(dateValidation).withMessage('Date must be in YYYY-MM-DD format'),
    query('timezone').optional().isString().withMessage('Timezone must be a string'),
    query('duration').optional().isInt({ min: 15, max: 480 }).withMessage('Duration must be between 15 and 480 minutes'),
    query('meetingTypeId').optional().isMongoId().withMessage('Meeting type ID must be valid if provided'),
    handleValidationErrors
], calendarSettingsController.getAvailableSlots);

// @route   POST /api/v1/calendar-settings/check-availability
// @desc    Check if a specific time slot is available for public booking
// @access  Public
router.post('/check-availability', [
    body('userId').isMongoId().withMessage('Valid user ID is required'),
    body('date').matches(dateValidation).withMessage('Date must be in YYYY-MM-DD format'),
    body('time').matches(timeValidation).withMessage('Time must be in HH:MM format'),
    body('timezone').optional().isString().withMessage('Timezone must be a string'),
    body('duration').optional().isInt({ min: 15, max: 480 }).withMessage('Duration must be between 15 and 480 minutes'),
    body('meetingTypeId').optional().isMongoId().withMessage('Meeting type ID must be valid if provided'),
    handleValidationErrors
], calendarSettingsController.checkTimeSlotAvailability);

// 🔧 TEMPORARY ADMIN ROUTE - Fix specific calendar settings issue
// @route   POST /api/v1/calendar-settings/admin-fix-specific
// @desc    Fix the specific calendar settings issue where all weekdays show enabled
// @access  Public (temporary - remove after fix)
router.post('/admin-fix-specific', async (req, res) => {
    try {
        console.log('🔧 ADMIN FIX: Updating specific calendar settings...');

        const CalendarSettings = require('../models/CalendarSettings');
        const userId = '688a368e5376d5826e2f8fcf';
        const meetingTypeId = '688a36bf5376d5826e2f8ff7';

        // Find the record
        const existingSettings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId
        });

        if (!existingSettings) {
            return res.status(404).json({
                success: false,
                message: 'Calendar settings not found'
            });
        }

        console.log('📝 BEFORE UPDATE:');
        const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
        weekdays.forEach(day => {
            const dayConfig = existingSettings.weeklySchedule[day];
            const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
            console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
        });

        // Update the record - ONLY Thursday should be enabled
        existingSettings.weeklySchedule = {
            monday: { enabled: false, timeSlots: [] },
            tuesday: { enabled: false, timeSlots: [] },
            wednesday: { enabled: false, timeSlots: [] },
            thursday: {
                enabled: true,
                timeSlots: [{
                    startTime: '14:00',
                    endTime: '18:00',
                    timezone: 'Asia/Kolkata'
                }]
            },
            friday: { enabled: false, timeSlots: [] },
            saturday: { enabled: false, timeSlots: [] },
            sunday: { enabled: false, timeSlots: [] }
        };

        // Save the changes
        await existingSettings.save();

        console.log('✅ AFTER UPDATE:');
        weekdays.forEach(day => {
            const dayConfig = existingSettings.weeklySchedule[day];
            const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
            console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
        });

        res.json({
            success: true,
            message: 'Calendar settings fixed successfully! PublicScheduling API should now show only Thursday enabled.',
            data: {
                userId: userId,
                meetingTypeId: meetingTypeId,
                fixedWeeklySchedule: existingSettings.weeklySchedule
            }
        });

    } catch (error) {
        console.error('❌ Admin fix error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fix calendar settings',
            error: error.message
        });
    }
});

module.exports = router;
