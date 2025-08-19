/**
 * 🎯 FIXED OUTLOOK CALENDAR SYNC ROUTES
 * 
 * API endpoints to control and monitor Outlook calendar synchronization
 * Solves: "Accepted meetings not appearing in Calendar Events listing"
 * 
 * FIXES:
 * ✅ Using singleton pattern service
 * ✅ Better error handling
 * ✅ Improved user discovery
 * ✅ Enhanced debugging capabilities
 */

const express = require('express');
const router = express.Router();
const FixedOutlookCalendarSyncService = require('../services/fixedOutlookCalendarSyncService');

// Initialize the sync service (singleton pattern)
const outlookSyncService = new FixedOutlookCalendarSyncService();

// Initialize the service when the route is loaded
(async () => {
    console.log('🔄 Initializing Fixed Outlook Calendar Sync Service...');
    const initialized = await outlookSyncService.initialize();
    if (initialized) {
        console.log('✅ Fixed Outlook Calendar Sync Service ready');
    } else {
        console.error('❌ Failed to initialize Fixed Outlook Calendar Sync Service');
    }
})();

/**
 * POST /api/v1/calendar-sync/outlook/trigger
 * Manually trigger Outlook calendar sync for a specific user
 */
router.post('/outlook/trigger', async (req, res) => {
    try {
        const { userEmail } = req.body;

        if (!userEmail) {
            return res.status(400).json({
                success: false,
                message: 'userEmail is required'
            });
        }

        console.log(`🚀 API: Triggering Outlook sync for ${userEmail}`);

        const result = await outlookSyncService.triggerSyncForUser(userEmail);

        res.json({
            success: result.success,
            message: result.success ? 'Outlook calendar sync completed successfully' : 'Outlook calendar sync failed',
            data: result,
            userEmail: userEmail,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('❌ API: Outlook sync trigger failed:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to trigger Outlook calendar sync',
            error: error.message
        });
    }
});

/**
 * GET /api/v1/calendar-sync/outlook/status/:userEmail
 * Get sync status for a specific user
 */
router.get('/outlook/status/:userEmail', async (req, res) => {
    try {
        const { userEmail } = req.params;

        const status = await outlookSyncService.getSyncStatus(userEmail);

        res.json({
            success: true,
            data: status,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('❌ API: Failed to get sync status:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to get sync status',
            error: error.message
        });
    }
});

/**
 * POST /api/v1/calendar-sync/outlook/sync-all
 * Trigger sync for all users
 */
router.post('/outlook/sync-all', async (req, res) => {
    try {
        console.log('🚀 API: Triggering Outlook sync for all users');

        // This will run in the background
        outlookSyncService.syncAllUserCalendars();

        res.json({
            success: true,
            message: 'Outlook calendar sync started for all users',
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('❌ API: Failed to trigger sync for all users:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to trigger sync for all users',
            error: error.message
        });
    }
});

/**
 * GET /api/v1/calendar-sync/outlook/health
 * Check if the Outlook sync service is healthy with detailed status
 */
router.get('/outlook/health', async (req, res) => {
    try {
        const healthStatus = outlookSyncService.getHealthStatus();

        res.json({
            success: true,
            message: 'Fixed Outlook Calendar Sync Service Status',
            ...healthStatus,
            timestamp: new Date().toISOString(),
            version: 'Fixed-v2.0'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Outlook sync service health check failed',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

module.exports = router;
