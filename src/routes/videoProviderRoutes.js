/**
 * Video Provider Routes
 * API endpoints for managing video conferencing provider selection
 */

const express = require('express');
const router = express.Router();
const videoProviderManager = require('../services/videoProviderManager');
const auth = require('../middleware/auth');

/**
 * @route   GET /api/v1/video-provider/config
 * @desc    Get current video provider configuration
 * @access  Public
 */
router.get('/config', async (req, res) => {
    try {
        const config = videoProviderManager.getProviderConfig();
        const branding = videoProviderManager.getProviderBranding();

        res.json({
            success: true,
            data: {
                ...config,
                branding
            }
        });
    } catch (error) {
        console.error('Error getting provider config:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get provider configuration',
            error: error.message
        });
    }
});

/**
 * @route   GET /api/v1/video-provider/status
 * @desc    Get health status of current video provider
 * @access  Public
 */
router.get('/status', async (req, res) => {
    try {
        const status = await videoProviderManager.getHealthStatus();

        res.json({
            success: true,
            data: status
        });
    } catch (error) {
        console.error('Error getting provider status:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get provider status',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/video-provider/switch
 * @desc    Switch video provider (requires restart)
 * @access  Private (Admin only)
 */
router.post('/switch', auth, async (req, res) => {
    try {
        const { provider } = req.body;

        if (!provider) {
            return res.status(400).json({
                success: false,
                message: 'Provider is required'
            });
        }

        const success = videoProviderManager.setActiveProvider(provider);

        if (success) {
            res.json({
                success: true,
                message: `Provider switched to ${videoProviderManager.getDisplayName(provider)}. Server restart required to take effect.`,
                data: {
                    newProvider: provider,
                    restartRequired: true
                }
            });
        } else {
            res.status(400).json({
                success: false,
                message: 'Invalid provider. Supported providers: zoom, google'
            });
        }
    } catch (error) {
        console.error('Error switching provider:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to switch provider',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/video-provider/test-meeting
 * @desc    Create a test meeting with current provider
 * @access  Private
 */
router.post('/test-meeting', auth, async (req, res) => {
    try {
        const testMeetingData = {
            topic: 'Test Meeting - Provider Verification',
            summary: 'Test Meeting - Provider Verification',
            description: 'This is a test meeting to verify the video provider integration',
            startDateTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            duration: 30,
            timezone: 'UTC',
            attendees: [
                { email: 'test@example.com', name: 'Test User' }
            ]
        };

        const result = await videoProviderManager.createMeeting(testMeetingData);

        if (result.success) {
            res.json({
                success: true,
                message: 'Test meeting created successfully',
                data: {
                    provider: result.provider,
                    providerName: result.providerName,
                    meetingId: result.meetingId,
                    joinUrl: result.joinUrl,
                    meeting: result
                }
            });
        } else {
            res.status(400).json({
                success: false,
                message: 'Failed to create test meeting',
                error: result.error,
                fallback: result.fallbackInstructions
            });
        }
    } catch (error) {
        console.error('Error creating test meeting:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create test meeting',
            error: error.message
        });
    }
});

/**
 * @route   GET /api/v1/video-provider/branding
 * @desc    Get provider-specific branding information
 * @access  Public
 */
router.get('/branding', (req, res) => {
    try {
        const branding = videoProviderManager.getProviderBranding();

        res.json({
            success: true,
            data: branding
        });
    } catch (error) {
        console.error('Error getting branding:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get branding information',
            error: error.message
        });
    }
});

module.exports = router;
