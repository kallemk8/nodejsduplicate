const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const integrationsController = require('../controllers/integrationsController');
const { param, body } = require('express-validator');

// Apply authentication middleware to all integration routes
router.use(auth);

// Validation middleware
const validateIntegrationType = [
    param('integrationType').isIn([
        'zoom',
        'google_meet',
        'google-meet',
        'outlook',
        'gmail',
        'vitelglobal',
        'teams',
        'video_conferencing'  // Add support for video_conferencing
    ]).withMessage('Invalid integration type')
];

const validateConnectIntegration = [
    ...validateIntegrationType,
    body('authCode').optional().isString().withMessage('Auth code must be a string'),
    body('redirectUri').optional().isURL().withMessage('Redirect URI must be a valid URL'),
    body('apiKey').optional().isString().withMessage('API key must be a string'),
    body('organizationId').optional().isString().withMessage('Organization ID must be a string'),
    body('scope').optional().isArray().withMessage('Scope must be an array'),
    body('email').optional().isEmail().withMessage('Email must be valid')
];

const validateConfigureIntegration = [
    ...validateIntegrationType,
    body('autoCreateMeetings').optional().isBoolean().withMessage('Auto create meetings must be a boolean'),
    body('meetingPassword').optional().isBoolean().withMessage('Meeting password must be a boolean'),
    body('defaultDuration').optional().isInt({ min: 15, max: 480 }).withMessage('Default duration must be between 15 and 480 minutes'),
    body('waitingRoom').optional().isBoolean().withMessage('Waiting room must be a boolean'),
    body('recordMeetings').optional().isBoolean().withMessage('Record meetings must be a boolean'),
    body('calendarSync').optional().isBoolean().withMessage('Calendar sync must be a boolean'),
    body('emailNotifications').optional().isBoolean().withMessage('Email notifications must be a boolean'),
    body('autoSendReminders').optional().isBoolean().withMessage('Auto send reminders must be a boolean')
];

// Integration routes
router.get('/', integrationsController.getIntegrations);
router.get('/:integrationType/status', validateIntegrationType, integrationsController.getIntegrationStatus);
router.post('/:integrationType/connect', validateConnectIntegration, integrationsController.connectIntegration);
router.delete('/:integrationType/disconnect', validateIntegrationType, integrationsController.disconnectIntegration);
router.put('/:integrationType/configure', validateConfigureIntegration, integrationsController.configureIntegration);
router.post('/:integrationType/test', validateIntegrationType, integrationsController.testIntegration);
router.post('/:integrationType/refresh', validateIntegrationType, integrationsController.refreshIntegrationTokens);

module.exports = router;
