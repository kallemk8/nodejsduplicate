/**
 * 🗓️ TEMPORARY CALENDAR SETTINGS ROUTES - MINIMAL VERSION
 * Only includes the working API endpoints needed by the frontend
 */

const express = require('express');
const { body, param, query } = require('express-validator');
const calendarSettingsExtensions = require('../controllers/calendarSettingsControllerExtensions');
const auth = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// Blocked Dates Routes

// @route   GET /api/v1/calendar-settings/blocked-dates
// @desc    Get all blocked dates for authenticated user
// @access  Private
router.get(
    '/blocked-dates',
    auth,
    query('meetingTypeId').optional().isMongoId().withMessage('Meeting type ID must be valid'),
    handleValidationErrors,
    calendarSettingsExtensions.getBlockedDates
);

// Timezone Routes

// @route   GET /api/v1/calendar-settings/timezones
// @desc    Get list of supported timezones
// @access  Public
router.get(
    '/timezones',
    calendarSettingsExtensions.getSupportedTimezones
);

// @route   PATCH /api/v1/calendar-settings/timezone
// @desc    Update user's timezone
// @access  Private
router.patch(
    '/timezone',
    auth,
    body('timezone').isString().notEmpty().withMessage('Timezone is required'),
    handleValidationErrors,
    calendarSettingsExtensions.updateTimezone
);

// Sync Routes

// @route   POST /api/v1/calendar-settings/sync
// @desc    Trigger manual calendar sync
// @access  Private
router.post(
    '/sync',
    auth,
    calendarSettingsExtensions.triggerCalendarSync
);

module.exports = router;
