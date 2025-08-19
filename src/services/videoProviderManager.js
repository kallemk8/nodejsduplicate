/**
 * Video Provider Manager
 * Centralized service to manage video conferencing providers (Zoom/Google Meet)
 * Ensures only one provider is active at a time based on configuration
 */

const googleMeetService = require('./googleMeetService');
const zoomService = require('./zoomService');
const outlookService = require('./outlookService');

class VideoProviderManager {
    constructor() {
        this.activeProvider = process.env.VIDEO_PROVIDER?.toLowerCase() || 'zoom';
        this.supportedProviders = ['zoom', 'google', 'outlook'];
        this.isInitialized = false;
        this.activeProviderService = null;

        // NEW: Track all connected providers for multi-platform support
        this.connectedProviders = {
            zoom: false,
            google: false,
            outlook: false
        };

        // NEW: Services for each provider
        this.providerServices = {
            zoom: null,
            google: null,
            outlook: null
        };

        // Validate provider selection
        if (!this.supportedProviders.includes(this.activeProvider)) {
            console.warn(`⚠️  Invalid VIDEO_PROVIDER: ${this.activeProvider}. Defaulting to 'zoom'`);
            this.activeProvider = 'zoom';
        }

        // Log current configuration on startup
        console.log(`🎥 Video Provider Manager: Active provider set to ${this.getDisplayName(this.activeProvider)}`);
        console.log(`🔧 Environment VIDEO_PROVIDER: ${process.env.VIDEO_PROVIDER || 'not set'}`);
    }

    /**
     * Initialize all available video providers with priority to the active one
     */
    async initialize() {
        try {
            console.log(`🎥 Initializing video providers with ${this.getDisplayName(this.activeProvider)} as primary...`);

            // Initialize all provider services
            this.providerServices = {
                zoom: zoomService,
                google: googleMeetService,
                outlook: outlookService
            };

            // Set active service based on active provider
            this.activeProviderService = this.providerServices[this.activeProvider];

            if (!this.activeProviderService) {
                throw new Error(`Unsupported provider: ${this.activeProvider}`);
            }

            // Try to initialize all providers, but only require the active one to succeed
            const initResults = await Promise.allSettled([
                // Initialize active provider first (required)
                this.activeProviderService.initialize()
                    .then(success => {
                        this.connectedProviders[this.activeProvider] = success;
                        return success;
                    }),

                // Initialize other providers if possible (not required)
                ...this.supportedProviders
                    .filter(p => p !== this.activeProvider)
                    .map(provider =>
                        this.providerServices[provider].initialize()
                            .then(success => {
                                this.connectedProviders[provider] = success;
                                return success;
                            })
                            .catch(err => {
                                console.log(`ℹ️ ${this.getDisplayName(provider)}: Not available - ${err.message}`);
                                return false;
                            })
                    )
            ]);

            const activeProviderSuccess = initResults[0].status === 'fulfilled' && initResults[0].value;

            if (activeProviderSuccess) {
                console.log(`✅ ${this.getDisplayName(this.activeProvider)}: Ready and initialized as primary provider`);
                this.isInitialized = true;

                // Log status of all providers
                console.log(`🔍 Provider status summary:`);
                for (const provider of this.supportedProviders) {
                    const status = this.connectedProviders[provider];
                    console.log(`  ${status ? '✅' : '❌'} ${this.getDisplayName(provider)}: ${status ? 'Connected' : 'Not connected'}`);
                }
            } else {
                console.log(`❌ ${this.getDisplayName(this.activeProvider)}: Failed to initialize primary provider`);
                this.isInitialized = false;
            }

            return activeProviderSuccess;
        } catch (error) {
            console.error(`❌ Failed to initialize ${this.getDisplayName(this.activeProvider)}:`, error.message);
            this.isInitialized = false;
            return false;
        }
    }

    /**
     * Get the active provider service instance
     */
    getActiveService() {
        if (!this.isInitialized || !this.activeProviderService) {
            throw new Error(`${this.getDisplayName(this.activeProvider)} is not initialized`);
        }
        return this.activeProviderService;
    }

    /**
     * Get the active provider name
     */
    getActiveProvider() {
        return this.activeProvider;
    }

    /**
     * Get all connected provider services
     */
    getConnectedProviders() {
        const connected = {};

        for (const provider of this.supportedProviders) {
            if (this.connectedProviders[provider]) {
                connected[provider] = this.providerServices[provider];
            }
        }

        return connected;
    }

    /**
     * Create a meeting using the active provider
     */
    async createMeeting(meetingData) {
        try {
            if (!this.isInitialized) {
                return {
                    success: false,
                    error: 'Video provider not initialized',
                    fallbackInstructions: 'Please contact support to resolve the video conferencing setup issue.'
                };
            }

            const service = this.getActiveService();
            const result = await service.createMeeting(meetingData);

            // Add provider metadata to result
            if (result.success) {
                result.provider = this.activeProvider;
                result.providerName = this.getDisplayName(this.activeProvider);
            }

            return result;
        } catch (error) {
            console.error(`Error creating meeting with ${this.getDisplayName(this.activeProvider)}:`, error);
            return {
                success: false,
                error: error.message,
                provider: this.activeProvider,
                fallbackInstructions: 'Please try again or contact support if the issue persists.'
            };
        }
    }

    /**
     * Create meetings across all connected providers or use the specified providers
     * @param {Object} meetingData - Data needed to create the meeting
     * @param {Array} [providers] - Optional array of specific providers to use
     * @returns {Object} - Results from all providers
     */
    async createMeetingAcrossProviders(meetingData, providers = null) {
        try {
            if (!this.isInitialized) {
                return {
                    success: false,
                    error: 'Video provider not initialized',
                    meetings: [],
                    fallbackInstructions: 'Please contact support to resolve the video conferencing setup issue.'
                };
            }

            // Determine which providers to use
            let providerServices = {};
            if (providers && Array.isArray(providers) && providers.length > 0) {
                // Use specified providers if they're connected
                providers.forEach(provider => {
                    if (this.connectedProviders[provider]) {
                        providerServices[provider] = this.providerServices[provider];
                    }
                });
            } else {
                // Use all connected providers
                providerServices = this.getConnectedProviders();
            }

            // If no providers are connected, return error
            if (Object.keys(providerServices).length === 0) {
                return {
                    success: false,
                    error: 'No video providers are connected',
                    meetings: [],
                    fallbackInstructions: 'Please connect at least one video conferencing provider.'
                };
            }

            // Create meetings using each connected provider
            const results = [];
            const providerPromises = Object.entries(providerServices).map(async ([provider, service]) => {
                try {
                    const result = await service.createMeeting(meetingData);

                    // Add provider metadata to result
                    if (result.success) {
                        result.provider = provider;
                        result.providerName = this.getDisplayName(provider);
                    }

                    results.push(result);
                    return result;
                } catch (error) {
                    console.error(`Error creating meeting with ${provider}:`, error);
                    results.push({
                        success: false,
                        provider: provider,
                        providerName: this.getDisplayName(provider),
                        error: `Failed to create meeting with ${this.getDisplayName(provider)}`
                    });
                }
            });

            // Wait for all providers to create meetings
            await Promise.allSettled(providerPromises);

            // Return combined results
            const successfulMeetings = results.filter(result => result.success);

            return {
                success: successfulMeetings.length > 0,
                meetings: results,
                primaryMeeting: successfulMeetings.length > 0 ? successfulMeetings[0] : null
            };
        } catch (error) {
            console.error('Error creating meetings across providers:', error);
            return {
                success: false,
                error: 'Failed to create meetings',
                meetings: [],
                fallbackInstructions: 'Please try again later or use a different video conferencing option.'
            };
        }
    }

    /**
     * Switch the active provider and reinitialize immediately
     */
    setActiveProvider(provider) {
        if (!this.supportedProviders.includes(provider)) {
            console.error(`❌ Unsupported provider: ${provider}`);
            return false;
        }

        const previousProvider = this.activeProvider;

        try {
            // Update the active provider
            this.activeProvider = provider;
            this.isInitialized = false;
            this.activeProviderService = null;

            // Update environment variable for persistence
            process.env.VIDEO_PROVIDER = provider;

            console.log(`� Switching from ${this.getDisplayName(previousProvider)} to ${this.getDisplayName(provider)}`);

            return true;
        } catch (error) {
            console.error(`❌ Failed to switch provider:`, error);
            // Revert to previous provider on error
            this.activeProvider = previousProvider;
            return false;
        }
    }

    /**
     * Check if a specific provider is connected
     */
    isProviderConnected(provider) {
        return this.connectedProviders[provider] || false;
    }

    /**
     * Get list of all connected providers
     */
    getConnectedProvidersList() {
        return Object.keys(this.connectedProviders).filter(p => this.connectedProviders[p]);
    }

    /**
     * Get provider configuration information with connected providers
     */
    getProviderConfig() {
        return {
            activeProvider: this.activeProvider,
            supportedProviders: this.supportedProviders,
            connectedProviders: this.connectedProviders,
            connectedProvidersList: Object.keys(this.connectedProviders).filter(p => this.connectedProviders[p]),
            isInitialized: this.isInitialized,
            displayName: this.getDisplayName(this.activeProvider)
        };
    }

    /**
     * Get display name for a provider
     */
    getDisplayName(provider) {
        const names = {
            zoom: 'Zoom',
            google: 'Google Meet',
            outlook: 'Microsoft Teams'
        };
        return names[provider] || provider;
    }

    /**
     * Get provider-specific branding information
     */
    getProviderBranding() {
        const branding = {
            zoom: {
                displayName: 'Zoom',
                description: 'Professional video conferencing with advanced features',
                primaryColor: '#2d8cff',
                backgroundColor: '#e6f3ff',
                icon: '🎥',
                joinText: 'Join Zoom Meeting',
                dashboardTitle: 'Zoom Sessions',
                emailSubject: 'Zoom Meeting Invitation',
                buttonText: 'Join Meeting',
                platform: 'Zoom'
            },
            google: {
                displayName: 'Google Meet',
                description: 'Seamless integration with Google Calendar and Workspace',
                primaryColor: '#34A853',
                backgroundColor: '#E8F5E8',
                icon: '📹',
                joinText: 'Join Google Meet',
                dashboardTitle: 'Google Meet Sessions',
                emailSubject: 'Google Meet Invitation',
                buttonText: 'Join Meet',
                platform: 'Google Meet'
            }
        };

        return branding[this.activeProvider] || branding.zoom;
    }

    /**
     * Get health status of current video provider
     */
    async getHealthStatus() {
        try {
            if (!this.activeProviderService) {
                return {
                    status: 'error',
                    message: 'No active provider configured',
                    provider: this.activeProvider,
                    timestamp: new Date().toISOString()
                };
            }

            // Test provider connectivity
            let providerStatus = 'healthy';
            let message = 'Provider is operational';

            try {
                // For Zoom, check if we can access basic API
                if (this.activeProvider === 'zoom' && this.activeProviderService.testConnection) {
                    await this.activeProviderService.testConnection();
                }
                // For Google, check OAuth token validity
                else if (this.activeProvider === 'google' && this.activeProviderService.checkTokenValidity) {
                    const tokenValid = await this.activeProviderService.checkTokenValidity();
                    if (!tokenValid) {
                        providerStatus = 'warning';
                        message = 'OAuth token needs refresh';
                    }
                }
            } catch (error) {
                providerStatus = 'error';
                message = error.message || 'Provider connectivity issue';
            }

            return {
                status: providerStatus,
                message: message,
                provider: this.activeProvider,
                providerName: this.getDisplayName(this.activeProvider),
                timestamp: new Date().toISOString(),
                configuration: {
                    hasCredentials: this.hasValidCredentials(),
                    environment: process.env.NODE_ENV || 'development'
                }
            };

        } catch (error) {
            console.error('Error checking provider health:', error);
            return {
                status: 'error',
                message: 'Failed to check provider health',
                provider: this.activeProvider,
                timestamp: new Date().toISOString(),
                error: error.message
            };
        }
    }

    /**
     * Check if current provider has valid credentials
     */
    hasValidCredentials() {
        if (this.activeProvider === 'zoom') {
            return !!(process.env.ZOOM_ACCOUNT_ID &&
                process.env.ZOOM_CLIENT_ID &&
                process.env.ZOOM_CLIENT_SECRET);
        } else if (this.activeProvider === 'google') {
            return !!(process.env.GOOGLE_CLIENT_ID &&
                process.env.GOOGLE_CLIENT_SECRET);
        }
        return false;
    }

    /**
     * Get current provider status for logging
     */
    getStatus() {
        return {
            provider: this.activeProvider,
            displayName: this.getDisplayName(this.activeProvider),
            initialized: this.isInitialized,
            hasCredentials: this.hasValidCredentials()
        };
    }

    /**
     * Get all provider connection statuses
     */
    async getAllProviderStatuses() {
        const statuses = {};

        for (const provider of this.supportedProviders) {
            try {
                if (provider === 'zoom') {
                    const zoomStatus = await zoomService.checkConnection();
                    statuses.zoom = {
                        connected: zoomStatus.connected,
                        status: zoomStatus.connected ? 'connected' : 'disconnected',
                        message: zoomStatus.message || 'Zoom API connection status',
                        hasCredentials: !!(process.env.ZOOM_ACCOUNT_ID &&
                            process.env.ZOOM_CLIENT_ID &&
                            process.env.ZOOM_CLIENT_SECRET)
                    };
                } else if (provider === 'google') {
                    const googleStatus = await googleMeetService.checkConnection();
                    statuses.google = {
                        connected: googleStatus.connected,
                        status: googleStatus.connected ? 'connected' : 'disconnected',
                        message: googleStatus.message || 'Google Meet API connection status',
                        hasCredentials: !!(process.env.GOOGLE_CLIENT_ID &&
                            process.env.GOOGLE_CLIENT_SECRET)
                    };
                }
            } catch (error) {
                statuses[provider] = {
                    connected: false,
                    status: 'error',
                    message: `Error checking ${provider}: ${error.message}`,
                    hasCredentials: false
                };
            }
        }

        return statuses;
    }
}

// Export singleton instance
module.exports = new VideoProviderManager();
