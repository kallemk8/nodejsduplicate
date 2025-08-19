/**
 * Provider Connection Routes
 * API endpoints for managing video provider connections and authentication
 */

const express = require('express');
const router = express.Router();
const videoProviderManager = require('../services/videoProviderManager');
const zoomService = require('../services/zoomService');
const googleMeetService = require('../services/googleMeetService');
const outlookService = require('../services/outlookService');
const providerDetectionService = require('../services/providerDetectionService');
const auth = require('../middleware/auth');

/**
 * @route   GET /api/v1/provider-connections/status
 * @desc    Get connection status for all supported providers (Public - no auth required)
 * @access  Public
 */
router.get('/status', async (req, res) => {
    try {
        const connections = {
            zoom: {
                connected: false,
                status: 'disconnected',
                message: '',
                lastChecked: new Date().toISOString()
            },
            google: {
                connected: false,
                status: 'disconnected',
                message: '',
                lastChecked: new Date().toISOString()
            },
            outlook: {
                connected: false,
                status: 'disconnected',
                message: '',
                lastChecked: new Date().toISOString()
            }
        };

        // Check Zoom connection
        try {
            const zoomStatus = await zoomService.checkConnection();
            connections.zoom = {
                connected: zoomStatus.connected,
                status: zoomStatus.connected ? 'connected' : 'error',
                message: zoomStatus.message || 'Zoom API connection verified',
                credentials: zoomStatus.hasCredentials,
                lastChecked: new Date().toISOString()
            };
        } catch (error) {
            connections.zoom.message = error.message;
            connections.zoom.status = 'error';
        }

        // Check Google Meet connection
        try {
            const googleStatus = await googleMeetService.checkConnection();
            connections.google = {
                connected: googleStatus.connected,
                status: googleStatus.connected ? 'connected' : 'error',
                message: googleStatus.message || 'Google Meet API connection verified',
                credentials: googleStatus.hasCredentials,
                lastChecked: new Date().toISOString()
            };
        } catch (error) {
            connections.google.message = error.message;
            connections.google.status = 'error';
        }

        // Check Outlook connection
        try {
            const outlookStatus = await outlookService.checkConnection();
            connections.outlook = {
                connected: outlookStatus.connected,
                status: outlookStatus.connected ? 'connected' : (outlookStatus.hasCredentials ? 'disconnected' : 'not_configured'),
                message: outlookStatus.message || 'Outlook API connection status checked',
                credentials: outlookStatus.hasCredentials,
                lastChecked: new Date().toISOString()
            };
        } catch (error) {
            console.error('Outlook connection check error:', error);
            connections.outlook = {
                connected: false,
                status: 'error',
                message: error.message || 'Failed to check Outlook connection',
                credentials: false,
                lastChecked: new Date().toISOString()
            };
        }

        // Get active provider from video provider manager
        const activeProvider = videoProviderManager.getProviderConfig().activeProvider;

        // Get connected providers
        const connectedProviders = [];
        for (const provider in connections) {
            if (connections[provider].connected) {
                connectedProviders.push(provider);
            }
        }

        const canSwitch = connectedProviders.length > 0;

        // Get proper display name for active provider
        const getDisplayName = (provider) => {
            switch (provider) {
                case 'zoom': return 'Zoom';
                case 'google': return 'Google Meet';
                case 'outlook': return 'Microsoft Teams';
                default: return 'Unknown Provider';
            }
        };

        res.json({
            success: true,
            data: {
                connections,
                activeProvider: activeProvider,
                connectedProviders,
                activeDisplayName: getDisplayName(activeProvider),
                canSwitch: canSwitch,
                summary: {
                    totalProviders: Object.keys(connections).length,
                    connectedProviders: connectedProviders.length,
                    activeProviderConnected: connections[activeProvider]?.connected || false
                }
            }
        });
    } catch (error) {
        console.error('Error checking provider connections:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to check provider connections',
            error: error.message
        });
    }
});

/**
 * @route   GET /api/v1/provider-connections/status-detailed
 * @desc    Get detailed connection status for all supported providers (requires auth)
 * @access  Private
 */
/**
 * @route   GET /api/v1/provider-connections/status-detailed
 * @desc    Get detailed connection status for all supported providers (requires auth)
 * @access  Private
 */
router.get('/status-detailed', auth, async (req, res) => {
    try {
        const connections = {
            zoom: {
                connected: false,
                status: 'disconnected',
                message: '',
                lastChecked: new Date().toISOString()
            },
            google: {
                connected: false,
                status: 'disconnected',
                message: '',
                lastChecked: new Date().toISOString()
            }
        };

        // Check Zoom connection
        try {
            const zoomStatus = await zoomService.checkConnection();
            connections.zoom = {
                connected: zoomStatus.connected,
                status: zoomStatus.connected ? 'connected' : 'error',
                message: zoomStatus.message || 'Zoom API connection verified',
                credentials: zoomStatus.hasCredentials,
                lastChecked: new Date().toISOString()
            };
        } catch (error) {
            connections.zoom.message = error.message;
            connections.zoom.status = 'error';
        }

        // Check Google Meet connection
        try {
            const googleStatus = await googleMeetService.checkConnection();
            connections.google = {
                connected: googleStatus.connected,
                status: googleStatus.connected ? 'connected' : 'error',
                message: googleStatus.message || 'Google Meet API connection verified',
                credentials: googleStatus.hasCredentials,
                lastChecked: new Date().toISOString()
            };
        } catch (error) {
            connections.google.message = error.message;
            connections.google.status = 'error';
        }

        res.json({
            success: true,
            data: {
                connections,
                activeProvider: videoProviderManager.getProviderConfig().activeProvider,
                canSwitch: Object.values(connections).some(conn => conn.connected)
            }
        });
    } catch (error) {
        console.error('Error checking provider connections:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to check provider connections',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/provider-connections/zoom/connect
 * @desc    Connect to Zoom with provided credentials
 * @access  Public
 */
router.post('/zoom/connect', async (req, res) => {
    try {
        const { accountId, clientId, clientSecret } = req.body;

        if (!accountId || !clientId || !clientSecret) {
            return res.status(400).json({
                success: false,
                message: 'Missing required Zoom credentials (accountId, clientId, clientSecret)'
            });
        }

        // Temporarily set credentials for testing
        const originalAccountId = process.env.ZOOM_ACCOUNT_ID;
        const originalClientId = process.env.ZOOM_CLIENT_ID;
        const originalClientSecret = process.env.ZOOM_CLIENT_SECRET;

        process.env.ZOOM_ACCOUNT_ID = accountId;
        process.env.ZOOM_CLIENT_ID = clientId;
        process.env.ZOOM_CLIENT_SECRET = clientSecret;

        try {
            const connection = await zoomService.testConnection();

            if (connection.success) {
                // Automatically set Zoom as active provider upon successful connection
                await videoProviderManager.setActiveProvider('zoom');

                res.json({
                    success: true,
                    message: 'Zoom connected successfully and set as active provider',
                    data: {
                        provider: 'zoom',
                        connected: true,
                        accountInfo: connection.accountInfo,
                        activeProvider: 'zoom'
                    }
                });
            } else {
                // Restore original credentials on failure
                process.env.ZOOM_ACCOUNT_ID = originalAccountId;
                process.env.ZOOM_CLIENT_ID = originalClientId;
                process.env.ZOOM_CLIENT_SECRET = originalClientSecret;

                res.status(400).json({
                    success: false,
                    message: 'Failed to connect to Zoom',
                    error: connection.error
                });
            }
        } catch (error) {
            // Restore original credentials on error
            process.env.ZOOM_ACCOUNT_ID = originalAccountId;
            process.env.ZOOM_CLIENT_ID = originalClientId;
            process.env.ZOOM_CLIENT_SECRET = originalClientSecret;

            throw error;
        }
    } catch (error) {
        console.error('Error connecting to Zoom:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to connect to Zoom',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/provider-connections/google/connect
 * @desc    Start Google OAuth flow or connect with credentials
 * @access  Public
 */
router.post('/google/connect', async (req, res) => {
    try {
        const { clientId, clientSecret, redirectUri } = req.body;

        if (!clientId || !clientSecret) {
            return res.status(400).json({
                success: false,
                message: 'Missing required Google credentials (clientId, clientSecret)'
            });
        }

        // Temporarily set credentials
        const originalClientId = process.env.GOOGLE_CLIENT_ID;
        const originalClientSecret = process.env.GOOGLE_CLIENT_SECRET;

        process.env.GOOGLE_CLIENT_ID = clientId;
        process.env.GOOGLE_CLIENT_SECRET = clientSecret;

        try {
            const authUrl = await googleMeetService.getAuthUrl(redirectUri);

            res.json({
                success: true,
                message: 'Google OAuth URL generated',
                data: {
                    provider: 'google',
                    authUrl: authUrl,
                    instructions: 'Visit the auth URL to complete Google OAuth setup'
                }
            });
        } catch (error) {
            // Restore original credentials on error
            process.env.GOOGLE_CLIENT_ID = originalClientId;
            process.env.GOOGLE_CLIENT_SECRET = originalClientSecret;

            throw error;
        }
    } catch (error) {
        console.error('Error setting up Google connection:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to setup Google connection',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/provider-connections/google/oauth-callback
 * @desc    Handle Google OAuth callback
 * @access  Private
 */
router.post('/google/oauth-callback', auth, async (req, res) => {
    try {
        const { code, redirectUri } = req.body;

        if (!code) {
            return res.status(400).json({
                success: false,
                message: 'Missing OAuth authorization code'
            });
        }

        const connection = await googleMeetService.handleOAuthCallback(code, redirectUri);

        if (connection.success) {
            // Automatically set Google Meet as active provider upon successful connection
            await videoProviderManager.setActiveProvider('google');

            res.json({
                success: true,
                message: 'Google Meet connected successfully and set as active provider',
                data: {
                    provider: 'google',
                    connected: true,
                    userInfo: connection.userInfo,
                    activeProvider: 'google'
                }
            });
        } else {
            res.status(400).json({
                success: false,
                message: 'Failed to complete Google OAuth',
                error: connection.error
            });
        }
    } catch (error) {
        console.error('Error handling Google OAuth callback:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to handle Google OAuth callback',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/provider-connections/outlook/connect
 * @desc    Start Outlook OAuth flow with user credentials
 * @access  Public
 */
router.post('/outlook/connect', async (req, res) => {
    try {
        const { clientId, clientSecret, tenantId, redirectUri } = req.body;

        if (!clientId || !clientSecret || !tenantId) {
            return res.status(400).json({
                success: false,
                message: 'Missing required Outlook credentials (clientId, clientSecret, tenantId)'
            });
        }

        try {
            const userCredentials = {
                clientId,
                clientSecret,
                tenantId,
                redirectUri: redirectUri || process.env.OUTLOOK_REDIRECT_URI
            };

            // Generate authorization URL with user credentials
            const authUrl = outlookService.getAuthorizationUrl(userCredentials);

            res.json({
                success: true,
                message: 'Outlook OAuth URL generated',
                data: {
                    provider: 'outlook',
                    authUrl: authUrl,
                    instructions: 'Visit the auth URL to complete Outlook OAuth setup',
                    userCredentials: {
                        clientId: userCredentials.clientId,
                        tenantId: userCredentials.tenantId,
                        redirectUri: userCredentials.redirectUri
                    }
                }
            });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: 'Failed to generate Outlook OAuth URL',
                error: error.message
            });
        }
    } catch (error) {
        console.error('Error setting up Outlook connection:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to setup Outlook connection',
            error: error.message
        });
    }
});

/**
 * @route   GET /api/v1/provider-connections/outlook/callback
 * @desc    Handle direct GET request from Microsoft OAuth redirect
 * @access  Public
 */
router.get('/outlook/callback', async (req, res) => {
    try {
        console.log('📥 Direct GET Outlook Callback: Received request from Microsoft');
        const { code, state, error, error_description } = req.query;

        // Log what we received
        console.log('📥 Direct GET Outlook Callback: Request query params:', {
            hasCode: !!code,
            codeLength: code?.length || 0,
            state: state || 'NULL',
            error: error || 'NULL'
        });

        // Handle error case
        if (error) {
            console.error('❌ Direct GET Outlook Callback: OAuth error:', error, error_description);
            return res.status(400).send(`
                <html>
                <head><title>Microsoft OAuth Error</title></head>
                <body>
                    <h2>Microsoft OAuth Error</h2>
                    <p>${error_description || error}</p>
                    <p>Please close this window and try again.</p>
                </body>
                </html>
            `);
        }

        if (!code) {
            return res.status(400).send(`
                <html>
                <head><title>Microsoft OAuth Error</title></head>
                <body>
                    <h2>Microsoft OAuth Error</h2>
                    <p>No authorization code received</p>
                    <p>Please close this window and try again.</p>
                </body>
                </html>
            `);
        }

        // Import PKCE middleware to get the code_verifier
        const pkceMiddleware = require('../middleware/pkceMiddleware');
        const codeVerifier = pkceMiddleware.getCodeVerifier(state);

        if (!codeVerifier) {
            console.error('❌ Direct GET Outlook Callback: No code_verifier found for state:', state);
            return res.status(400).send(`
                <html>
                <head><title>Microsoft OAuth Error</title></head>
                <body>
                    <h2>Microsoft OAuth Error</h2>
                    <p>Authentication session expired. Please try again.</p>
                    <p>This can happen if you took too long to complete the authorization or the server restarted.</p>
                </body>
                </html>
            `);
        }

        // Get the config for credentials
        const config = require('../config/config');

        // Use system credentials
        const userCredentials = {
            clientId: process.env.OUTLOOK_CLIENT_ID || config.OUTLOOK_CLIENT_ID,
            clientSecret: process.env.OUTLOOK_CLIENT_SECRET || config.OUTLOOK_CLIENT_SECRET,
            tenantId: process.env.OUTLOOK_TENANT_ID || config.OUTLOOK_TENANT_ID,
            // IMPORTANT: Use the actual URL the browser used for the callback, not the configured one
            // This ensures the token exchange uses the exact same redirect_uri that was used for authorization
            redirectUri: `http://localhost:5000/api/v1/provider-connections/outlook/callback`
        };

        // Log credentials for debugging (safely)
        console.log('📥 Direct GET Outlook Callback: Using credentials:', {
            clientIdLength: userCredentials.clientId?.length || 0,
            clientSecretLength: userCredentials.clientSecret?.length || 0,
            tenantId: userCredentials.tenantId,
            redirectUri: userCredentials.redirectUri,
            codeVerifierLength: codeVerifier?.length || 0
        });

        // Exchange the code for tokens directly
        const tokenResult = await outlookService.exchangeCodeForTokens(code, userCredentials, codeVerifier);

        if (tokenResult.success) {
            // Show success page
            return res.send(`
                <html>
                <head>
                    <title>Microsoft Teams Connected</title>
                    <style>
                        body { font-family: Arial, sans-serif; text-align: center; padding: 40px; line-height: 1.6; }
                        .success-container { max-width: 500px; margin: 0 auto; padding: 20px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
                        .success-icon { font-size: 48px; margin-bottom: 20px; color: #28a745; }
                    </style>
                </head>
                <body>
                    <div class="success-container">
                        <div class="success-icon">✅</div>
                        <h2>Microsoft Teams Connected Successfully!</h2>
                        <p>You have successfully connected to Microsoft Teams.</p>
                        <p>You can now close this window and return to the application.</p>
                    </div>
                </body>
                </html>
            `);
        } else {
            // Show error page
            return res.status(400).send(`
                <html>
                <head><title>Connection Error</title></head>
                <body>
                    <h2>Connection Error</h2>
                    <p>Failed to complete the connection to Microsoft Teams.</p>
                    <p>Error: ${tokenResult.error || 'Unknown error'}</p>
                    <p>Please close this window and try again.</p>
                </body>
                </html>
            `);
        }
    } catch (error) {
        console.error('❌ Direct GET Outlook Callback Error:', error);
        res.status(500).send(`
            <html>
            <head><title>Server Error</title></head>
            <body>
                <h2>Server Error</h2>
                <p>An unexpected error occurred. Please try again later.</p>
                <p>${error.message}</p>
            </body>
            </html>
        `);
    }
});

/**
 * @route   POST /api/v1/provider-connections/outlook/callback
 * @desc    Handle Outlook OAuth callback
 * @access  Public
 */
router.post('/outlook/callback', async (req, res) => {
    try {
        console.log('📥 Outlook Callback: Received request');
        const { code, userCredentials } = req.body;

        // Log what we received (safely - no full secrets)
        console.log('📥 Outlook Callback: Request data:', {
            hasCode: !!code,
            codeLength: code?.length || 0,
            codePrefix: code ? code.substring(0, 5) + '...' : 'NULL',
            hasUserCredentials: !!userCredentials,
            credentialsKeys: userCredentials ? Object.keys(userCredentials) : [],
            clientIdLength: userCredentials?.clientId?.length || 0,
            clientSecretLength: userCredentials?.clientSecret?.length || 0,
            tenantId: userCredentials?.tenantId || 'NULL',
            redirectUri: userCredentials?.redirectUri || 'NULL'
        });

        if (!code) {
            console.log('❌ Outlook Callback: Missing authorization code');
            return res.status(400).json({
                success: false,
                message: 'Missing OAuth authorization code'
            });
        }

        if (!userCredentials || !userCredentials.clientId || !userCredentials.clientSecret || !userCredentials.tenantId) {
            console.log('❌ Outlook Callback: Missing required credentials:', {
                hasUserCredentials: !!userCredentials,
                hasClientId: !!userCredentials?.clientId,
                hasClientSecret: !!userCredentials?.clientSecret,
                hasTenantId: !!userCredentials?.tenantId
            });
            return res.status(400).json({
                success: false,
                message: 'Missing user credentials for token exchange'
            });
        }

        const tokenResult = await outlookService.exchangeCodeForTokens(code, userCredentials);

        if (tokenResult.success) {
            // Test the connection to get user info
            const connectionTest = await outlookService.testConnection(tokenResult.accessToken);

            if (connectionTest.success) {
                // Automatically set Outlook as active provider upon successful connection
                await videoProviderManager.setActiveProvider('outlook');

                res.json({
                    success: true,
                    message: 'Outlook connected successfully and set as active provider',
                    data: {
                        provider: 'outlook',
                        connected: true,
                        userInfo: connectionTest.user,
                        activeProvider: 'outlook',
                        tokens: {
                            accessToken: tokenResult.accessToken,
                            refreshToken: tokenResult.refreshToken,
                            expiresIn: tokenResult.expiresIn
                        }
                    }
                });
            } else {
                res.status(400).json({
                    success: false,
                    message: 'Token obtained but connection test failed',
                    error: connectionTest.message
                });
            }
        } else {
            res.status(400).json({
                success: false,
                message: 'Failed to complete Outlook OAuth',
                error: tokenResult.error,
                errorDetails: tokenResult.errorDetails
            });
        }
    } catch (error) {
        console.error('Error handling Outlook OAuth callback:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to handle Outlook OAuth callback',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/provider-connections/set-active
 * @desc    Set the active video provider (requires authentication)
 * @access  Private
 */
router.post('/set-active', auth, async (req, res) => {
    try {
        const { provider } = req.body;

        if (!provider) {
            return res.status(400).json({
                success: false,
                message: 'Provider is required'
            });
        }

        // Check if the provider is connected
        let isConnected = false;
        if (provider === 'zoom') {
            const zoomStatus = await zoomService.checkConnection();
            isConnected = zoomStatus.connected;
        } else if (provider === 'google') {
            const googleStatus = await googleMeetService.checkConnection();
            isConnected = googleStatus.connected;
        } else if (provider === 'outlook') {
            const outlookStatus = await outlookService.checkConnection();
            isConnected = outlookStatus.connected;
        }

        if (!isConnected) {
            return res.status(400).json({
                success: false,
                message: `Cannot set ${provider} as active provider. Please connect to ${provider} first.`
            });
        }

        const success = videoProviderManager.setActiveProvider(provider);

        if (success) {
            // Reinitialize with new provider
            await videoProviderManager.initialize();

            res.json({
                success: true,
                message: `Active provider switched to ${videoProviderManager.getDisplayName(provider)}`,
                data: {
                    activeProvider: provider,
                    displayName: videoProviderManager.getDisplayName(provider),
                    restartRequired: false
                }
            });
        } else {
            res.status(400).json({
                success: false,
                message: 'Failed to set active provider'
            });
        }
    } catch (error) {
        console.error('Error setting active provider:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/provider-connections/set-active-public
 * @desc    Set the active video provider (public endpoint - no auth required)
 * @access  Public
 */
router.post('/set-active-public', async (req, res) => {
    try {
        const { provider } = req.body;

        if (!provider) {
            return res.status(400).json({
                success: false,
                message: 'Provider is required'
            });
        }

        // Check if the provider is connected
        let isConnected = false;
        if (provider === 'zoom') {
            const zoomStatus = await zoomService.checkConnection();
            isConnected = zoomStatus.connected;
        } else if (provider === 'google') {
            const googleStatus = await googleMeetService.checkConnection();
            isConnected = googleStatus.connected;
        } else if (provider === 'outlook') {
            const outlookStatus = await outlookService.checkConnection();
            isConnected = outlookStatus.connected;
        }

        if (!isConnected) {
            return res.status(400).json({
                success: false,
                message: `Cannot set ${provider} as active provider. Please connect to ${provider} first.`
            });
        }

        const success = videoProviderManager.setActiveProvider(provider);

        if (success) {
            // Reinitialize with new provider
            await videoProviderManager.initialize();

            res.json({
                success: true,
                message: `Active provider switched to ${videoProviderManager.getDisplayName(provider)}`,
                data: {
                    activeProvider: provider,
                    displayName: videoProviderManager.getDisplayName(provider),
                    restartRequired: false
                }
            });
        } else {
            res.status(400).json({
                success: false,
                message: 'Failed to set active provider'
            });
        }
    } catch (error) {
        console.error('Error setting active provider (public):', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/provider-connections/:provider/disconnect
 * @desc    Disconnect from a video provider
 * @access  Public
 */
router.post('/:provider/disconnect', async (req, res) => {
    try {
        const { provider } = req.params;

        if (!['zoom', 'google', 'outlook'].includes(provider)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid provider. Supported providers: zoom, google, outlook'
            });
        }

        // Clear provider credentials
        if (provider === 'zoom') {
            delete process.env.ZOOM_ACCOUNT_ID;
            delete process.env.ZOOM_CLIENT_ID;
            delete process.env.ZOOM_CLIENT_SECRET;
        } else if (provider === 'google') {
            delete process.env.GOOGLE_CLIENT_ID;
            delete process.env.GOOGLE_CLIENT_SECRET;
            await googleMeetService.clearTokens();
        } else if (provider === 'outlook') {
            await outlookService.disconnect();
        }

        res.json({
            success: true,
            message: `Successfully disconnected from ${videoProviderManager.getDisplayName(provider)}`,
            data: {
                provider: provider,
                connected: false
            }
        });
    } catch (error) {
        console.error(`Error disconnecting from ${provider}:`, error);
        res.status(500).json({
            success: false,
            message: `Failed to disconnect from ${provider}`,
            error: error.message
        });
    }
});

/**
 * @route   GET /api/v1/provider-connections/calendar-preferences
 * @desc    Get user's preferred calendar based on connected providers
 * @access  Public
 */
router.get('/calendar-preferences', async (req, res) => {
    try {
        const preferredCalendar = await providerDetectionService.getPreferredCalendar();
        const allCalendarOptions = await providerDetectionService.getAllCalendarOptions();

        res.json({
            success: true,
            data: {
                preferred: preferredCalendar,
                options: allCalendarOptions
            }
        });
    } catch (error) {
        console.error('Error getting calendar preferences:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get calendar preferences',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/provider-connections/generate-calendar-url
 * @desc    Generate calendar URL for adding meeting to specific provider
 * @access  Public
 */
router.post('/generate-calendar-url', async (req, res) => {
    try {
        const { meetingData, provider } = req.body;

        if (!meetingData) {
            return res.status(400).json({
                success: false,
                message: 'Meeting data is required'
            });
        }

        const calendarUrl = providerDetectionService.generateCalendarUrl(meetingData, provider);
        const calendarInfo = providerDetectionService.getCalendarInfo(provider || 'google');

        res.json({
            success: true,
            data: {
                calendarUrl,
                calendarInfo
            }
        });
    } catch (error) {
        console.error('Error generating calendar URL:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate calendar URL',
            error: error.message
        });
    }
});

module.exports = router;
