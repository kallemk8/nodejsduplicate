// routes/advancedIntegrationRoutes.js
const express = require('express');
const router = express.Router();
const controller = require('../controllers/advancedIntegrationController');

// Create or update by service
router.post('/connect', controller.createOrUpdateIntegration);

// Update by ID
router.put('/:id', controller.updateIntegration);

// Get all integrations for a user
router.get('/user/:userId', controller.getUserIntegrations);

// Initialize default integrations for a user
router.post('/user/:userId/initialize', controller.initializeDefaultIntegrations);

// Bulk initialize default integrations for all users
router.post('/admin/bulk-initialize', controller.bulkInitializeDefaultIntegrations);

// Toggle isActive
router.patch('/status/:id', controller.toggleIntegrationStatus);

router.get('/user/:userId/active', controller.getActiveIntegrations);

router.delete('/user/:userId/integration/:service', controller.deleteIntegrationHandler);

router.post('/zoom/meeting', controller.createZoomMeeting);
router.post('/google/meet', controller.createGoogleMeet);

// Google OAuth routes
router.post('/google/oauth/initiate', controller.initiateGoogleMeetOAuth);
router.post('/google/oauth/complete', controller.completeGoogleMeetOAuth);
router.get('/google/callback', controller.handleGoogleMeetCallback);  // Handle OAuth callback

// Teams OAuth routes
router.post('/teams/oauth/initiate', controller.initiateTeamsOAuth);
router.post('/teams/oauth/complete', controller.completeTeamsOAuth);
router.get('/teams/callback', controller.handleTeamsCallback);  // Handle OAuth callback

 

module.exports = router;
