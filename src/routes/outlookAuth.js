/**
 * Outlook OAuth Setup Routes
 * Add these routes to handle the delegated authentication flow
 */

const express = require('express');
const router = express.Router();
const OutlookDelegatedCalendarService = require('../services/outlookDelegatedCalendarService');

// Initialize the service
const outlookService = new OutlookDelegatedCalendarService();

/**
 * Step 1: Redirect user to Microsoft for authorization
 * GET /auth/outlook/authorize
 */
router.get('/authorize', (req, res) => {
    try {
        const authUrl = outlookService.getAuthorizationUrl();
        console.log('🔐 Redirecting to Outlook authorization...');
        res.redirect(authUrl);
    } catch (error) {
        console.error('❌ Authorization redirect failed:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to initiate Outlook authorization',
            error: error.message
        });
    }
});

/**
 * Step 2: Handle callback from Microsoft
 * GET /auth/outlook/callback?code=...
 */
router.get('/callback', async (req, res) => {
    try {
        const { code, error, error_description } = req.query;

        if (error) {
            console.error('❌ OAuth error:', error, error_description);
            return res.status(400).json({
                success: false,
                message: 'Authorization failed',
                error: error_description || error
            });
        }

        if (!code) {
            return res.status(400).json({
                success: false,
                message: 'No authorization code received'
            });
        }

        console.log('🔄 Exchanging authorization code for tokens...');
        const tokenResult = await outlookService.exchangeCodeForToken(code);

        if (tokenResult.success) {
            console.log('🎉 SUCCESS: Outlook authorization complete!');

            // Store tokens securely (in production, use database or secure storage)
            // For now, we'll just log them for setup
            console.log('✅ Access Token obtained (valid for calendar access)');
            console.log('✅ Refresh Token obtained (for token renewal)');

            // Test calendar access immediately
            try {
                const testResult = await testCalendarAccess(outlookService);

                res.json({
                    success: true,
                    message: 'Outlook authorization successful!',
                    calendarAccess: testResult.success,
                    accessToken: tokenResult.accessToken.substring(0, 20) + '...', // Partial token for verification
                    expiresIn: tokenResult.expiresIn,
                    setupComplete: true
                });
            } catch (testError) {
                console.log('⚠️ Calendar access test failed:', testError.message);
                res.json({
                    success: true,
                    message: 'Authorization successful, but calendar access needs verification',
                    accessToken: tokenResult.accessToken.substring(0, 20) + '...',
                    expiresIn: tokenResult.expiresIn,
                    setupComplete: false,
                    testError: testError.message
                });
            }
        } else {
            throw new Error('Token exchange failed');
        }

    } catch (error) {
        console.error('❌ Callback processing failed:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to process authorization callback',
            error: error.message
        });
    }
});

/**
 * Test calendar access with current token
 * GET /auth/outlook/test
 */
router.get('/test', async (req, res) => {
    try {
        const testResult = await testCalendarAccess(outlookService);
        res.json(testResult);
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Calendar access test failed',
            error: error.message
        });
    }
});

/**
 * Create a test meeting to verify setup
 * POST /auth/outlook/test-meeting
 */
router.post('/test-meeting', async (req, res) => {
    try {
        const testMeetingData = {
            title: "Outlook Integration Test Meeting",
            description: "Test meeting to verify Outlook calendar integration",
            startDateTime: new Date(Date.now() + 5 * 60 * 1000).toISOString(), // 5 minutes from now
            duration: 15,
            timezone: 'UTC',
            organizer: {
                name: 'Test Organizer',
                email: process.env.EMAIL_FROM || 'test@calendit.ai'
            },
            attendees: [
                { name: 'Test Attendee', email: 'test@example.com' }
            ],
            meetingUrl: 'https://zoom.us/j/test123456'
        };

        const result = await outlookService.createOutlookMeetingInvitation(testMeetingData);

        res.json({
            success: true,
            message: 'Test meeting creation completed',
            result: result,
            calendarAccess: result.method.includes('Direct') ? 'full' : 'fallback'
        });

    } catch (error) {
        console.error('❌ Test meeting creation failed:', error.message);
        res.status(500).json({
            success: false,
            message: 'Test meeting creation failed',
            error: error.message
        });
    }
});

/**
 * Helper function to test calendar access
 */
async function testCalendarAccess(service) {
    try {
        if (!service.accessToken) {
            return {
                success: false,
                message: 'No access token available',
                requiresAuth: true,
                authUrl: service.getAuthorizationUrl()
            };
        }

        // Try to access user's calendars
        const axios = require('axios');
        const response = await axios.get('https://graph.microsoft.com/v1.0/me/calendars', {
            headers: {
                'Authorization': `Bearer ${service.accessToken}`
            },
            timeout: 10000
        });

        if (response.status === 200) {
            return {
                success: true,
                message: 'Calendar access confirmed',
                calendarsFound: response.data.value?.length || 0,
                permissions: ['Calendars.ReadWrite', 'User.Read']
            };
        }

        throw new Error(`Unexpected response: ${response.status}`);

    } catch (error) {
        return {
            success: false,
            message: 'Calendar access test failed',
            error: error.response?.data?.error?.message || error.message,
            requiresAuth: error.response?.status === 401
        };
    }
}

module.exports = router;
