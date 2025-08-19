const zoomService = require('./zoomService');
const UserIntegrations = require('../models/UserIntegrations');

class VideoConferencingService {
    constructor() {
        this.providers = {
            'zoom_meet': zoomService,  // Now using zoom service for Zoom Meet
            'zoom': zoomService
        };
    }

    /**
     * Get available video conferencing providers for a user
     */
    async getAvailableProviders(userId) {
        try {
            const integrations = await UserIntegrations.find({
                userId: userId,
                integrationType: { $in: ['zoom_meet', 'zoom'] },  // Removed google_meet
                connected: true,
                status: 'active'
            });

            return integrations.map(integration => ({
                id: integration.integrationType,
                name: integration.integrationType === 'zoom_meet' ? 'Zoom Meet' : 'Zoom',
                type: integration.integrationType,
                connected: integration.connected,
                status: integration.status,
                config: integration.config
            }));
        } catch (error) {
            console.error('❌ Failed to get available providers:', error);
            return [];
        }
    }

    /**
     * Check if a specific provider is enabled for a user
     */
    async isProviderEnabled(userId, providerType) {
        try {
            const integration = await UserIntegrations.findOne({
                userId: userId,
                integrationType: providerType,
                connected: true,
                status: 'active'
            });

            return !!integration;
        } catch (error) {
            console.error(`❌ Failed to check provider ${providerType}:`, error);
            return false;
        }
    }

    /**
     * Create a meeting using the specified provider
     */
    async createMeeting(userId, providerType, meetingData) {
        try {
            console.log(`🎯 Creating meeting using ${providerType} for user ${userId}`);

            // Check if provider is enabled
            const isEnabled = await this.isProviderEnabled(userId, providerType);
            if (!isEnabled) {
                throw new Error(`${providerType} is not enabled for this user`);
            }

            // Get the provider service
            const provider = this.providers[providerType];
            if (!provider) {
                throw new Error(`Unsupported provider: ${providerType}`);
            }

            // Create meeting using the provider
            let meetingResult;
            if (providerType === 'zoom_meet') {
                meetingResult = await provider.createMeeting(meetingData);
            } else if (providerType === 'zoom') {
                meetingResult = await provider.createMeeting(meetingData);
            }

            // Add provider information to result
            meetingResult.provider = providerType;
            meetingResult.providerName = providerType === 'zoom_meet' ? 'Zoom Meet' : 'Zoom';

            console.log(`✅ Meeting created successfully using ${providerType}`);
            return meetingResult;

        } catch (error) {
            console.error(`❌ Failed to create meeting using ${providerType}:`, error);
            throw error;
        }
    }

    /**
     * Update a meeting using the specified provider
     */
    async updateMeeting(userId, providerType, meetingId, updateData) {
        try {
            console.log(`🔄 Updating meeting ${meetingId} using ${providerType}`);

            // Check if provider is enabled
            const isEnabled = await this.isProviderEnabled(userId, providerType);
            if (!isEnabled) {
                throw new Error(`${providerType} is not enabled for this user`);
            }

            // Get the provider service
            const provider = this.providers[providerType];
            if (!provider) {
                throw new Error(`Unsupported provider: ${providerType}`);
            }

            // Update meeting using the provider
            let updateResult;
            if (providerType === 'google_meet') {
                updateResult = await provider.updateMeeting(meetingId, updateData);
            } else if (providerType === 'zoom') {
                updateResult = await provider.updateMeeting(meetingId, updateData);
            }

            console.log(`✅ Meeting updated successfully using ${providerType}`);
            return updateResult;

        } catch (error) {
            console.error(`❌ Failed to update meeting using ${providerType}:`, error);
            throw error;
        }
    }

    /**
     * Cancel/Delete a meeting using the specified provider
     */
    async cancelMeeting(userId, providerType, meetingId) {
        try {
            console.log(`🗑️ Canceling meeting ${meetingId} using ${providerType}`);

            // Check if provider is enabled
            const isEnabled = await this.isProviderEnabled(userId, providerType);
            if (!isEnabled) {
                throw new Error(`${providerType} is not enabled for this user`);
            }

            // Get the provider service
            const provider = this.providers[providerType];
            if (!provider) {
                throw new Error(`Unsupported provider: ${providerType}`);
            }

            // Cancel meeting using the provider
            let cancelResult;
            if (providerType === 'google_meet') {
                cancelResult = await provider.deleteMeeting(meetingId);
            } else if (providerType === 'zoom') {
                cancelResult = await provider.cancelMeeting(meetingId);
            }

            console.log(`✅ Meeting canceled successfully using ${providerType}`);
            return cancelResult;

        } catch (error) {
            console.error(`❌ Failed to cancel meeting using ${providerType}:`, error);
            throw error;
        }
    }

    /**
     * Get default provider for a user (prioritizes Zoom when both are enabled)
     */
    async getDefaultProvider(userId) {
        try {
            const availableProviders = await this.getAvailableProviders(userId);

            if (availableProviders.length === 0) {
                return null;
            }

            // Get user preferences
            const User = require('../models/User');
            const user = await User.findById(userId);
            const userPreferences = user?.preferences?.videoConferencing;

            // Filter available providers based on user's enabled preferences
            const enabledProviders = availableProviders.filter(provider => {
                if (provider.type === 'google_meet') {
                    return userPreferences?.enableZoomMeet === true;
                } else if (provider.type === 'zoom') {
                    return userPreferences?.enableZoom === true;
                }
                return false;
            });

            console.log(`🔍 Default provider selection for user ${userId}:`, {
                availableProviders: availableProviders.map(p => p.type),
                enabledProviders: enabledProviders.map(p => p.type),
                userPreferences: {
                    enableZoomMeet: userPreferences?.enableZoomMeet,
                    enableZoom: userPreferences?.enableZoom,
                    defaultProvider: userPreferences?.defaultProvider
                }
            });

            if (enabledProviders.length === 0) {
                console.log('❌ No enabled providers found');
                return null;
            }

            // If user has a specific preference and that provider is enabled, use it
            if (userPreferences?.defaultProvider) {
                const preferredProvider = enabledProviders.find(p => p.type === userPreferences.defaultProvider);
                if (preferredProvider) {
                    console.log(`✅ Using user's preferred provider: ${preferredProvider.type}`);
                    return preferredProvider;
                }
            }

            // Dynamic priority logic: If both are enabled, prefer Zoom
            const zoomProvider = enabledProviders.find(p => p.type === 'zoom');
            const googleMeetProvider = enabledProviders.find(p => p.type === 'google_meet');

            if (zoomProvider && googleMeetProvider) {
                // Both enabled: prefer Zoom (as per requirement)
                console.log(`✅ Both providers enabled, preferring Zoom`);
                return zoomProvider;
            } else if (zoomProvider) {
                // Only Zoom enabled
                console.log(`✅ Only Zoom enabled, using Zoom`);
                return zoomProvider;
            } else if (googleMeetProvider) {
                // Only Zoom Meet enabled
                console.log(`✅ Only Zoom Meet enabled, using Zoom Meet`);
                return googleMeetProvider;
            }

            // Fallback: return first enabled provider
            console.log(`✅ Using first enabled provider: ${enabledProviders[0].type}`);
            return enabledProviders[0];
        } catch (error) {
            console.error('❌ Failed to get default provider:', error);
            return null;
        }
    }

    /**
     * Create meetings for multiple providers simultaneously based on user preferences
     */
    async createMeetingsForAllProviders(userId, meetingData) {
        try {
            console.log(`🎯 Creating meetings for enabled providers for user ${userId}`);

            // Get user preferences to determine which providers should be used
            const User = require('../models/User');
            const user = await User.findById(userId);
            const userPreferences = user?.preferences?.videoConferencing;

            const availableProviders = await this.getAvailableProviders(userId);

            if (availableProviders.length === 0) {
                throw new Error('No video conferencing providers are enabled');
            }

            // Filter providers based on user preferences - ONLY include explicitly enabled providers
            const enabledProviders = availableProviders.filter(provider => {
                if (provider.type === 'google_meet') {
                    // Only include Zoom Meet if explicitly enabled
                    return userPreferences?.enableZoomMeet === true;
                } else if (provider.type === 'zoom') {
                    // Only include Zoom if explicitly enabled
                    return userPreferences?.enableZoom === true;
                }
                return false; // Don't enable unknown providers by default
            });

            console.log(`🔍 User preferences for video conferencing:`, {
                enableZoomMeet: userPreferences?.enableZoomMeet,
                enableZoom: userPreferences?.enableZoom,
                defaultProvider: userPreferences?.defaultProvider
            });

            if (enabledProviders.length === 0) {
                console.log('❌ No providers enabled in user preferences');
                throw new Error('No video conferencing providers are enabled in user preferences');
            }

            console.log(`📊 Creating meetings for ${enabledProviders.length} enabled providers:`,
                enabledProviders.map(p => p.type));

            const results = [];
            const errors = [];

            // Create meetings for each enabled provider
            for (const provider of enabledProviders) {
                try {
                    console.log(`🔄 Creating meeting for ${provider.type}`);
                    const meetingResult = await this.createMeeting(userId, provider.type, meetingData);
                    results.push({
                        provider: provider.type,
                        providerName: provider.name,
                        success: true,
                        meeting: meetingResult
                    });
                    console.log(`✅ Successfully created ${provider.type} meeting`);
                } catch (error) {
                    console.error(`❌ Failed to create ${provider.type} meeting:`, error);
                    errors.push({
                        provider: provider.type,
                        providerName: provider.name,
                        success: false,
                        error: error.message
                    });
                }
            }

            return {
                success: results.length > 0,
                results: results,
                errors: errors,
                totalProviders: enabledProviders.length,
                successfulProviders: results.length,
                failedProviders: errors.length,
                userPreferences: userPreferences
            };

        } catch (error) {
            console.error('❌ Failed to create meetings for all providers:', error);
            throw error;
        }
    }

    /**
     * Create meeting with automatic provider selection
     */
    async createMeetingWithAutoProvider(userId, meetingData, preferredProvider = null) {
        try {
            console.log(`🎯 Creating meeting with auto provider selection for user ${userId}`);

            let providerToUse = preferredProvider;

            // If no preferred provider, use the default
            if (!providerToUse) {
                const defaultProvider = await this.getDefaultProvider(userId);
                if (!defaultProvider) {
                    throw new Error('No video conferencing providers are enabled');
                }
                providerToUse = defaultProvider.type;
            }

            return await this.createMeeting(userId, providerToUse, meetingData);

        } catch (error) {
            console.error('❌ Failed to create meeting with auto provider:', error);
            throw error;
        }
    }

    /**
     * Get provider settings for a user
     */
    async getProviderSettings(userId, providerType) {
        try {
            const integration = await UserIntegrations.findOne({
                userId: userId,
                integrationType: providerType
            });

            if (!integration) {
                return null;
            }

            return {
                connected: integration.connected,
                status: integration.status,
                config: integration.config,
                email: integration.email,
                connectedAt: integration.connectedAt,
                lastSync: integration.lastSync
            };
        } catch (error) {
            console.error(`❌ Failed to get provider settings for ${providerType}:`, error);
            return null;
        }
    }

    /**
     * Update provider settings for a user
     */
    async updateProviderSettings(userId, providerType, settings) {
        try {
            const integration = await UserIntegrations.findOne({
                userId: userId,
                integrationType: providerType
            });

            if (!integration) {
                throw new Error(`${providerType} integration not found`);
            }

            // Update configuration
            integration.config = { ...integration.config, ...settings.config };
            if (settings.email) integration.email = settings.email;

            await integration.save();

            console.log(`✅ Provider settings updated for ${providerType}`);
            return integration;

        } catch (error) {
            console.error(`❌ Failed to update provider settings for ${providerType}:`, error);
            throw error;
        }
    }

    /**
     * Synchronize user preferences with actual provider connections
     */
    async syncUserPreferences(userId) {
        try {
            console.log(`🔄 Synchronizing user preferences for user ${userId}`);

            const User = require('../models/User');
            const user = await User.findById(userId);
            const availableProviders = await this.getAvailableProviders(userId);

            const googleMeetConnected = availableProviders.some(p => p.type === 'google_meet' && p.connected && p.status === 'active');
            const zoomConnected = availableProviders.some(p => p.type === 'zoom' && p.connected && p.status === 'active');

            // Initialize preferences if not exist
            if (!user.preferences) {
                user.preferences = {};
            }

            if (!user.preferences.videoConferencing) {
                user.preferences.videoConferencing = {};
            }

            const currentPrefs = user.preferences.videoConferencing;
            let updated = false;

            // Update enabled status based on actual connections
            if (currentPrefs.enableZoomMeet !== googleMeetConnected) {
                currentPrefs.enableZoomMeet = googleMeetConnected;
                updated = true;
            }

            if (currentPrefs.enableZoom !== zoomConnected) {
                currentPrefs.enableZoom = zoomConnected;
                updated = true;
            }

            // Update default provider logic: Prefer Zoom if both are connected
            let newDefaultProvider = null; // Start with null
            if (googleMeetConnected && zoomConnected) {
                newDefaultProvider = 'zoom'; // Prefer Zoom when both available
            } else if (zoomConnected) {
                newDefaultProvider = 'zoom';
            } else if (googleMeetConnected) {
                newDefaultProvider = 'google_meet';
            }
            // If no providers connected, keep as null

            if (currentPrefs.defaultProvider !== newDefaultProvider) {
                currentPrefs.defaultProvider = newDefaultProvider;
                updated = true;
            }

            if (updated) {
                await user.save();
                console.log(`✅ User preferences synchronized for user ${userId}`);
            }

            return {
                synchronized: updated,
                preferences: currentPrefs,
                connections: {
                    googleMeetConnected,
                    zoomConnected
                }
            };

        } catch (error) {
            console.error(`❌ Failed to sync user preferences for user ${userId}:`, error);
            throw error;
        }
    }

    /**
     * Test provider connection
     */
    async testProviderConnection(userId, providerType) {
        try {
            console.log(`🔍 Testing connection for ${providerType}`);

            const isEnabled = await this.isProviderEnabled(userId, providerType);
            if (!isEnabled) {
                return {
                    success: false,
                    message: `${providerType} is not enabled`
                };
            }

            const provider = this.providers[providerType];
            if (!provider) {
                return {
                    success: false,
                    message: `Unsupported provider: ${providerType}`
                };
            }

            // Test connection using provider's health check
            let testResult;
            if (providerType === 'google_meet') {
                testResult = await provider.isConfigured();
            } else if (providerType === 'zoom') {
                testResult = await provider.healthCheck();
            }

            return {
                success: testResult === true || testResult?.status === 'healthy',
                message: testResult === true ? 'Connection successful' : testResult?.error || 'Connection failed',
                details: testResult
            };

        } catch (error) {
            console.error(`❌ Failed to test connection for ${providerType}:`, error);
            return {
                success: false,
                message: error.message,
                error: error
            };
        }
    }
}

module.exports = new VideoConferencingService();
