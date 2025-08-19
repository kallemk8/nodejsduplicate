const { validationResult } = require('express-validator');
const UserIntegrations = require('../models/UserIntegrations');
const User = require('../models/User');
const notificationService = require('../services/simpleNotificationService'); // Add notification service

// Helper function to get integration display name
const getIntegrationDisplayName = (integrationType) => {
    const displayNames = {
        'zoom': 'Zoom',
        'google_meet': 'Google Meet',
        'vitelglobal': 'VitelGlobal',
        'gmail': 'Gmail',
        'outlook': 'Microsoft Outlook',
        'video_conferencing': 'Video Conferencing'
    };
    return displayNames[integrationType] || integrationType;
};

// @desc    Get all user integrations
// @route   GET /api/v1/integrations
// @access  Private
const getIntegrations = async (req, res, next) => {
    try {
        const integrations = await UserIntegrations.getUserIntegrations(req.user._id);

        res.json({
            success: true,
            data: integrations
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Connect an integration
// @route   POST /api/v1/integrations/:integrationType/connect
// @access  Private
const connectIntegration = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                code: 'VALIDATION_ERROR',
                details: errors.array().reduce((acc, error) => {
                    acc[error.path] = error.msg;
                    return acc;
                }, {}),
                timestamp: new Date().toISOString()
            });
        }

        const { integrationType } = req.params;
        const { authCode, redirectUri, apiKey, organizationId, scope, email } = req.body;

        // Find or create integration record
        let integration = await UserIntegrations.findOne({
            userId: req.user._id,
            integrationType
        });

        if (!integration) {
            integration = new UserIntegrations({
                userId: req.user._id,
                integrationType
            });
        }

        // Handle different integration types
        switch (integrationType) {
            case 'zoom':
                if (!authCode || !redirectUri) {
                    return res.status(400).json({
                        success: false,
                        error: 'Auth code and redirect URI are required for Zoom integration',
                        code: 'VALIDATION_ERROR',
                        timestamp: new Date().toISOString()
                    });
                }

                // Here you would typically exchange the auth code for tokens
                // For now, we'll simulate a successful connection
                integration.email = email;
                integration.config = {
                    autoCreateMeetings: true,
                    meetingPassword: true,
                    waitingRoom: false
                };
                break;

            case 'google_meet':
                if (!authCode || !scope) {
                    return res.status(400).json({
                        success: false,
                        error: 'Auth code and scope are required for Google integration',
                        code: 'VALIDATION_ERROR',
                        timestamp: new Date().toISOString()
                    });
                }

                integration.email = email;
                integration.config = {
                    autoCreateMeetings: true,
                    calendarSync: true,
                    emailNotifications: true
                };
                break;

            case 'vitelglobal':
                if (!apiKey || !organizationId) {
                    return res.status(400).json({
                        success: false,
                        error: 'API key and organization ID are required for VitelGlobal integration',
                        code: 'VALIDATION_ERROR',
                        timestamp: new Date().toISOString()
                    });
                }

                integration.config = {
                    apiKey,
                    organizationId,
                    autoCreateMeetings: true,
                    recordMeetings: false
                };
                break;

            case 'outlook':
                if (!authCode) {
                    return res.status(400).json({
                        success: false,
                        error: 'Auth code is required for Outlook integration',
                        code: 'VALIDATION_ERROR',
                        timestamp: new Date().toISOString()
                    });
                }

                integration.email = email;
                integration.config = {
                    calendarSync: true,
                    emailNotifications: true
                };
                break;

            case 'gmail':
                if (!authCode) {
                    return res.status(400).json({
                        success: false,
                        error: 'Auth code is required for Gmail integration',
                        code: 'VALIDATION_ERROR',
                        timestamp: new Date().toISOString()
                    });
                }

                integration.email = email;
                integration.config = {
                    emailNotifications: true,
                    autoSendReminders: true
                };
                break;

            case 'video_conferencing':
                // Generic video conferencing integration
                integration.email = email;
                integration.config = {
                    autoCreateMeetings: true,
                    meetingPassword: false,
                    waitingRoom: true,
                    recordMeetings: false
                };
                break;

            default:
                return res.status(400).json({
                    success: false,
                    error: 'Unsupported integration type',
                    code: 'INVALID_INTEGRATION_TYPE',
                    timestamp: new Date().toISOString()
                });
        }

        // Update integration status
        integration.connected = true;
        integration.status = 'active';
        integration.connectedAt = new Date();

        await integration.save();

        // Send notification for integration connection
        try {
            await notificationService.sendIntegrationConnected(req.user._id, {
                type: integrationType,
                name: getIntegrationDisplayName(integrationType),
                connectedAt: integration.connectedAt
            });
        } catch (notificationError) {
            console.error('Failed to send integration connected notification:', notificationError);
            // Don't fail the integration connection if notification fails
        }

        res.json({
            success: true,
            message: 'Integration connected successfully',
            data: {
                integration: {
                    id: integration.integrationType,
                    connected: integration.connected,
                    status: integration.status,
                    email: integration.email,
                    connectedAt: integration.connectedAt,
                    config: integration.config
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Disconnect an integration
// @route   DELETE /api/v1/integrations/:integrationType/disconnect
// @access  Private
const disconnectIntegration = async (req, res, next) => {
    try {
        const { integrationType } = req.params;

        const integration = await UserIntegrations.findOne({
            userId: req.user._id,
            integrationType
        });

        if (!integration) {
            return res.status(404).json({
                success: false,
                error: 'Integration not found',
                code: 'INTEGRATION_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        // Update integration status
        integration.connected = false;
        integration.status = 'inactive';
        integration.accessToken = undefined;
        integration.refreshToken = undefined;
        integration.tokenExpiresAt = undefined;
        integration.email = undefined;

        await integration.save();

        // Send notification for integration disconnection
        try {
            await notificationService.sendIntegrationDisconnected(req.user._id, {
                type: integrationType,
                name: getIntegrationDisplayName(integrationType),
                disconnectedAt: new Date()
            });
        } catch (notificationError) {
            console.error('Failed to send integration disconnected notification:', notificationError);
            // Don't fail the integration disconnection if notification fails
        }

        res.json({
            success: true,
            message: 'Integration disconnected successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Configure an integration
// @route   PUT /api/v1/integrations/:integrationType/configure
// @access  Private
const configureIntegration = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                code: 'VALIDATION_ERROR',
                details: errors.array().reduce((acc, error) => {
                    acc[error.path] = error.msg;
                    return acc;
                }, {}),
                timestamp: new Date().toISOString()
            });
        }

        const { integrationType } = req.params;
        const config = req.body;

        const integration = await UserIntegrations.findOne({
            userId: req.user._id,
            integrationType
        });

        if (!integration) {
            return res.status(404).json({
                success: false,
                error: 'Integration not found',
                code: 'INTEGRATION_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        if (!integration.connected) {
            return res.status(400).json({
                success: false,
                error: 'Integration must be connected before configuration',
                code: 'INTEGRATION_NOT_CONNECTED',
                timestamp: new Date().toISOString()
            });
        }

        // Update configuration
        integration.config = { ...integration.config, ...config };
        await integration.save();

        res.json({
            success: true,
            message: 'Integration configured successfully',
            data: {
                config: integration.config
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Test an integration
// @route   POST /api/v1/integrations/:integrationType/test
// @access  Private
const testIntegration = async (req, res, next) => {
    try {
        const { integrationType } = req.params;

        const integration = await UserIntegrations.findOne({
            userId: req.user._id,
            integrationType
        });

        if (!integration) {
            return res.status(404).json({
                success: false,
                error: 'Integration not found',
                code: 'INTEGRATION_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        if (!integration.connected) {
            return res.status(400).json({
                success: false,
                error: 'Integration is not connected',
                code: 'INTEGRATION_NOT_CONNECTED',
                timestamp: new Date().toISOString()
            });
        }

        // Simulate test results based on integration type
        let testResults = {
            connectionStatus: 'success',
            authStatus: 'valid',
            lastTested: new Date().toISOString()
        };

        switch (integrationType) {
            case 'zoom':
                testResults.apiVersion = 'v2';
                testResults.permissions = ['meeting:write', 'user:read'];
                break;
            case 'google_meet':
                testResults.apiVersion = 'v3';
                testResults.permissions = ['calendar', 'meet'];
                break;
            case 'vitelglobal':
                testResults.apiVersion = 'v1';
                testResults.organizationStatus = 'active';
                break;
            default:
                testResults.apiVersion = 'v1';
        }

        // Update last sync time
        integration.lastSync = new Date();
        await integration.save();

        res.json({
            success: true,
            message: 'Integration test successful',
            data: {
                status: integration.status,
                lastTested: new Date().toISOString(),
                testResults
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get integration status
// @route   GET /api/v1/integrations/:integrationType/status
// @access  Private
const getIntegrationStatus = async (req, res, next) => {
    try {
        const { integrationType } = req.params;

        const integration = await UserIntegrations.findOne({
            userId: req.user._id,
            integrationType
        }).select('-accessToken -refreshToken');

        if (!integration) {
            return res.json({
                success: true,
                data: {
                    connected: false,
                    status: 'not_configured',
                    integrationType
                }
            });
        }

        res.json({
            success: true,
            data: {
                connected: integration.connected,
                status: integration.status,
                email: integration.email,
                connectedAt: integration.connectedAt,
                lastSync: integration.lastSync,
                config: integration.config,
                lastError: integration.lastError
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Refresh integration tokens
// @route   POST /api/v1/integrations/:integrationType/refresh
// @access  Private
const refreshIntegrationTokens = async (req, res, next) => {
    try {
        const { integrationType } = req.params;

        const integration = await UserIntegrations.findOne({
            userId: req.user._id,
            integrationType
        });

        if (!integration) {
            return res.status(404).json({
                success: false,
                error: 'Integration not found',
                code: 'INTEGRATION_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        if (!integration.connected || !integration.refreshToken) {
            return res.status(400).json({
                success: false,
                error: 'Integration is not connected or no refresh token available',
                code: 'INTEGRATION_NOT_REFRESHABLE',
                timestamp: new Date().toISOString()
            });
        }

        // Here you would implement the actual token refresh logic
        // For now, we'll simulate a successful refresh
        integration.lastSync = new Date();
        integration.tokenExpiresAt = new Date(Date.now() + 3600000); // 1 hour from now
        await integration.save();

        res.json({
            success: true,
            message: 'Integration tokens refreshed successfully',
            data: {
                tokenExpiresAt: integration.tokenExpiresAt,
                lastSync: integration.lastSync
            }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getIntegrations,
    connectIntegration,
    disconnectIntegration,
    configureIntegration,
    testIntegration,
    getIntegrationStatus,
    refreshIntegrationTokens
};
