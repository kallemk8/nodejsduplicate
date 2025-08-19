const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const auth = require('../middleware/auth');
const settingsController = require('../controllers/settingsController');

// Apply authentication middleware to all settings routes
router.use(auth);

// Validation middleware for different setting types
const accountSettingsValidation = [
    body('firstName')
        .optional()
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('First name must be between 2 and 50 characters'),
    body('lastName')
        .optional()
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('Last name must be between 2 and 50 characters'),
    body('email')
        .optional()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('phone')
        .optional()
        .matches(/^[\+]?[1-9][\d]{0,15}$/)
        .withMessage('Please provide a valid phone number'),
    body('timezone')
        .optional()
        .isString()
        .withMessage('Timezone must be a string'),
    body('language')
        .optional()
        .isIn(['en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'zh', 'ja', 'ko'])
        .withMessage('Invalid language code'),
    body('bio')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Bio cannot exceed 500 characters')
];

const passwordSettingsValidation = [
    body('currentPassword')
        .notEmpty()
        .withMessage('Current password is required'),
    body('newPassword')
        .isLength({ min: 8 })
        .withMessage('New password must be at least 8 characters long')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
    body('confirmPassword')
        .custom((value, { req }) => {
            if (value !== req.body.newPassword) {
                throw new Error('Password confirmation does not match new password');
            }
            return true;
        })
];

const notificationSettingsValidation = [
    body('emailNotifications')
        .optional()
        .isBoolean()
        .withMessage('Email notifications must be a boolean'),
    body('browserNotifications')
        .optional()
        .isBoolean()
        .withMessage('Browser notifications must be a boolean'),
    body('reminderTime')
        .optional()
        .isInt({ min: 5, max: 120 })
        .withMessage('Reminder time must be between 5 and 120 minutes'),
    body('reminderTypes')
        .optional()
        .isArray()
        .withMessage('Reminder types must be an array'),
    body('emailFrequency')
        .optional()
        .isIn(['immediate', 'hourly', 'daily', 'weekly'])
        .withMessage('Invalid email frequency'),
    body('notificationChannels')
        .optional()
        .isArray()
        .withMessage('Notification channels must be an array')
];

const calendarSettingsValidation = [
    body('workingHours.start')
        .optional()
        .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('Start time must be in HH:MM format'),
    body('workingHours.end')
        .optional()
        .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('End time must be in HH:MM format'),
    body('workingHours.timezone')
        .optional()
        .isString()
        .withMessage('Timezone must be a string'),
    body('bufferTime')
        .optional()
        .isInt({ min: 0, max: 60 })
        .withMessage('Buffer time must be between 0 and 60 minutes'),
    body('maxBookingsPerDay')
        .optional()
        .isInt({ min: 1, max: 24 })
        .withMessage('Max bookings per day must be between 1 and 24'),
    body('availableDays')
        .optional()
        .isArray()
        .withMessage('Available days must be an array'),
    body('defaultDuration')
        .optional()
        .isInt({ min: 15, max: 480 })
        .withMessage('Default duration must be between 15 and 480 minutes'),
    body('autoAcceptBookings')
        .optional()
        .isBoolean()
        .withMessage('Auto accept bookings must be a boolean')
];

const themeSettingsValidation = [
    body('primaryColor')
        .optional()
        .matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
        .withMessage('Primary color must be a valid hex color'),
    body('secondaryColor')
        .optional()
        .matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
        .withMessage('Secondary color must be a valid hex color'),
    body('accentColor')
        .optional()
        .matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
        .withMessage('Accent color must be a valid hex color'),
    body('darkMode')
        .optional()
        .isBoolean()
        .withMessage('Dark mode must be a boolean'),
    body('fontSize')
        .optional()
        .isIn(['small', 'medium', 'large'])
        .withMessage('Font size must be small, medium, or large'),
    body('borderRadius')
        .optional()
        .isIn(['none', 'small', 'medium', 'large'])
        .withMessage('Border radius must be none, small, medium, or large')
];

const securitySettingsValidation = [
    body('twoFactorEnabled')
        .optional()
        .isBoolean()
        .withMessage('Two factor authentication must be a boolean'),
    body('sessionTimeout')
        .optional()
        .isInt({ min: 15, max: 1440 })
        .withMessage('Session timeout must be between 15 and 1440 minutes'),
    body('loginNotifications')
        .optional()
        .isBoolean()
        .withMessage('Login notifications must be a boolean'),
    body('allowedIPs')
        .optional()
        .isArray()
        .withMessage('Allowed IPs must be an array'),
    body('dataRetentionDays')
        .optional()
        .isInt({ min: 30, max: 2555 })
        .withMessage('Data retention must be between 30 and 2555 days')
];

// =====================
// GENERAL SETTINGS ROUTES
// =====================

// @route   GET /api/v1/settings
// @desc    Get all user settings
// @access  Private
router.get('/', settingsController.getAllSettings);

// @route   PUT /api/v1/settings
// @desc    Update multiple settings at once
// @access  Private
router.put('/', settingsController.updateSettings);

// @route   POST /api/v1/settings/reset
// @desc    Reset settings to default
// @access  Private
router.post('/reset', [
    body('type')
        .optional()
        .isIn(['all', 'account', 'notifications', 'calendar', 'theme', 'security'])
        .withMessage('Invalid settings type to reset')
], settingsController.resetSettings);

// @route   GET /api/v1/settings/export
// @desc    Export user settings
// @access  Private
router.get('/export', settingsController.exportSettings);

// @route   POST /api/v1/settings/import
// @desc    Import user settings
// @access  Private
router.post('/import', settingsController.importSettings);

// =====================
// ACCOUNT SETTINGS ROUTES
// =====================

// @route   GET /api/v1/settings/account
// @desc    Get account settings
// @access  Private
router.get('/account', settingsController.getAccountSettings);

// @route   PUT /api/v1/settings/account
// @desc    Update account settings
// @access  Private
router.put('/account', accountSettingsValidation, settingsController.updateAccountSettings);

// @route   PUT /api/v1/settings/password
// @desc    Update password
// @access  Private
router.put('/password', passwordSettingsValidation, settingsController.updatePassword);

// @route   GET /api/v1/settings/security
// @desc    Get security settings
// @access  Private
router.get('/security', settingsController.getSecuritySettings);

// @route   PUT /api/v1/settings/security
// @desc    Update security settings
// @access  Private
router.put('/security', securitySettingsValidation, settingsController.updateSecuritySettings);

// =====================
// NOTIFICATION SETTINGS ROUTES
// =====================

// @route   GET /api/v1/settings/notifications
// @desc    Get notification settings
// @access  Private
router.get('/notifications', settingsController.getNotificationSettings);

// @route   PUT /api/v1/settings/notifications
// @desc    Update notification settings
// @access  Private
router.put('/notifications', notificationSettingsValidation, settingsController.updateNotificationSettings);

// @route   GET /api/v1/settings/notifications/email-templates
// @desc    Get email notification templates
// @access  Private
router.get('/notifications/email-templates', settingsController.getEmailTemplates);

// @route   PUT /api/v1/settings/notifications/email-templates
// @desc    Update email notification templates
// @access  Private
router.put('/notifications/email-templates', [
    body('welcomeTemplate')
        .optional()
        .isLength({ max: 5000 })
        .withMessage('Welcome template cannot exceed 5000 characters'),
    body('reminderTemplate')
        .optional()
        .isLength({ max: 5000 })
        .withMessage('Reminder template cannot exceed 5000 characters'),
    body('confirmationTemplate')
        .optional()
        .isLength({ max: 5000 })
        .withMessage('Confirmation template cannot exceed 5000 characters'),
    body('cancellationTemplate')
        .optional()
        .isLength({ max: 5000 })
        .withMessage('Cancellation template cannot exceed 5000 characters')
], settingsController.updateEmailTemplates);

// =====================
// CALENDAR SETTINGS ROUTES
// =====================

// @route   GET /api/v1/settings/calendar
// @desc    Get calendar settings
// @access  Private
router.get('/calendar', settingsController.getCalendarSettings);

// @route   PUT /api/v1/settings/calendar
// @desc    Update calendar settings
// @access  Private
router.put('/calendar', calendarSettingsValidation, settingsController.updateCalendarSettings);

// @route   GET /api/v1/settings/calendar/working-hours
// @desc    Get working hours
// @access  Private
router.get('/calendar/working-hours', settingsController.getWorkingHours);

// @route   PUT /api/v1/settings/calendar/working-hours
// @desc    Update working hours
// @access  Private
router.put('/calendar/working-hours', [
    body('monday').optional().isObject().withMessage('Monday must be an object'),
    body('tuesday').optional().isObject().withMessage('Tuesday must be an object'),
    body('wednesday').optional().isObject().withMessage('Wednesday must be an object'),
    body('thursday').optional().isObject().withMessage('Thursday must be an object'),
    body('friday').optional().isObject().withMessage('Friday must be an object'),
    body('saturday').optional().isObject().withMessage('Saturday must be an object'),
    body('sunday').optional().isObject().withMessage('Sunday must be an object'),
], settingsController.updateWorkingHours);

// =====================
// THEME SETTINGS ROUTES
// =====================

// @route   GET /api/v1/settings/theme
// @desc    Get theme settings
// @access  Private
router.get('/theme', settingsController.getThemeSettings);

// @route   PUT /api/v1/settings/theme
// @desc    Update theme settings
// @access  Private
router.put('/theme', themeSettingsValidation, settingsController.updateThemeSettings);

// @route   GET /api/v1/settings/theme/palettes
// @desc    Get available color palettes
// @access  Private
router.get('/theme/palettes', settingsController.getColorPalettes);

// @route   GET /api/v1/settings/integrations
// @desc    Get user's integration settings
// @access  Private
router.get('/integrations', settingsController.getIntegrations);

// @route   PUT /api/v1/settings/integrations
// @desc    Update integration settings
// @access  Private
router.put('/integrations', settingsController.updateIntegrations);

module.exports = router;
