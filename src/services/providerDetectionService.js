/**
 * Provider Detection Service
 * Handles detection of connected providers and routing calendar actions
 */

const videoProviderManager = require('./videoProviderManager');

class ProviderDetectionService {
    constructor() {
        this.calendarUrls = {
            google: 'https://calendar.google.com/calendar/render',
            outlook: 'https://outlook.live.com/calendar/0/deeplink/compose',
            office365: 'https://outlook.office.com/calendar/deeplink/compose'
        };
    }

    /**
     * Get user's connected providers
     * @returns {Array} List of connected provider names
     */
    async getConnectedProviders() {
        try {
            const config = videoProviderManager.getProviderConfig();
            return config.connectedProvidersList || [];
        } catch (error) {
            console.error('Error getting connected providers:', error);
            return [];
        }
    }

    /**
     * Get primary provider (the active one)
     * @returns {String} Primary provider name
     */
    async getPrimaryProvider() {
        try {
            const config = videoProviderManager.getProviderConfig();
            return config.activeProvider;
        } catch (error) {
            console.error('Error getting primary provider:', error);
            return null;
        }
    }

    /**
     * Determine which calendar to show based on connected providers
     * Priority: Primary provider > First connected provider > Google (fallback)
     * @returns {Object} Calendar information
     */
    async getPreferredCalendar() {
        try {
            const connectedProviders = await this.getConnectedProviders();
            const primaryProvider = await this.getPrimaryProvider();

            // If no providers connected, fallback to Google
            if (connectedProviders.length === 0) {
                return {
                    provider: 'google',
                    displayName: 'Google Calendar',
                    calendarUrl: this.calendarUrls.google,
                    icon: '📅',
                    color: '#4285f4'
                };
            }

            // Use primary provider if connected
            if (primaryProvider && connectedProviders.includes(primaryProvider)) {
                return this.getCalendarInfo(primaryProvider);
            }

            // Use first connected provider
            return this.getCalendarInfo(connectedProviders[0]);

        } catch (error) {
            console.error('Error determining preferred calendar:', error);
            // Fallback to Google
            return this.getCalendarInfo('google');
        }
    }

    /**
     * Get calendar information for a specific provider
     * @param {String} provider - Provider name
     * @returns {Object} Calendar information
     */
    getCalendarInfo(provider) {
        const calendarInfo = {
            google: {
                provider: 'google',
                displayName: 'Google Calendar',
                calendarUrl: this.calendarUrls.google,
                icon: '📅',
                color: '#4285f4',
                buttonText: 'Add to Google Calendar'
            },
            outlook: {
                provider: 'outlook',
                displayName: 'Outlook Calendar',
                calendarUrl: this.calendarUrls.outlook,
                icon: '📧',
                color: '#0078d4',
                buttonText: 'Add to Outlook Calendar'
            },
            zoom: {
                provider: 'zoom',
                displayName: 'Zoom Calendar',
                calendarUrl: this.calendarUrls.google, // Zoom uses Google Calendar integration
                icon: '🎥',
                color: '#2d8cff',
                buttonText: 'Add to Calendar'
            }
        };

        return calendarInfo[provider] || calendarInfo.google;
    }

    /**
     * Generate calendar URL for adding an event
     * @param {Object} meetingData - Meeting information
     * @param {String} provider - Target provider
     * @returns {String} Calendar URL
     */
    generateCalendarUrl(meetingData, provider = null) {
        // If no provider specified, use preferred
        if (!provider) {
            const preferred = this.getPreferredCalendar();
            provider = preferred.provider;
        }

        const { title, startTime, endTime, description, location } = meetingData;

        switch (provider) {
            case 'outlook':
                return this.generateOutlookCalendarUrl({
                    title,
                    startTime,
                    endTime,
                    description,
                    location
                });
            case 'google':
            default:
                return this.generateGoogleCalendarUrl({
                    title,
                    startTime,
                    endTime,
                    description,
                    location
                });
        }
    }

    /**
     * Generate Google Calendar URL
     * @param {Object} eventData - Event information
     * @returns {String} Google Calendar URL
     */
    generateGoogleCalendarUrl(eventData) {
        const { title, startTime, endTime, description, location } = eventData;

        const formatDate = (date) => {
            return new Date(date).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
        };

        const params = new URLSearchParams({
            action: 'TEMPLATE',
            text: title || 'Meeting',
            dates: `${formatDate(startTime)}/${formatDate(endTime)}`,
            details: description || '',
            location: location || ''
        });

        return `${this.calendarUrls.google}?${params.toString()}`;
    }

    /**
     * Generate Outlook Calendar URL
     * @param {Object} eventData - Event information
     * @returns {String} Outlook Calendar URL
     */
    generateOutlookCalendarUrl(eventData) {
        const { title, startTime, endTime, description, location } = eventData;

        const formatDate = (date) => {
            return new Date(date).toISOString();
        };

        const params = new URLSearchParams({
            path: '/calendar/action/compose',
            rru: 'addevent',
            subject: title || 'Meeting',
            startdt: formatDate(startTime),
            enddt: formatDate(endTime),
            body: description || '',
            location: location || ''
        });

        return `${this.calendarUrls.outlook}?${params.toString()}`;
    }

    /**
     * Get all calendar options for user's connected providers
     * @returns {Array} Array of calendar options
     */
    async getAllCalendarOptions() {
        try {
            const connectedProviders = await this.getConnectedProviders();
            const primaryProvider = await this.getPrimaryProvider();

            const options = connectedProviders.map(provider => {
                const info = this.getCalendarInfo(provider);
                return {
                    ...info,
                    isPrimary: provider === primaryProvider,
                    isConnected: true
                };
            });

            // If no providers connected, show Google as fallback
            if (options.length === 0) {
                options.push({
                    ...this.getCalendarInfo('google'),
                    isPrimary: false,
                    isConnected: false
                });
            }

            return options;
        } catch (error) {
            console.error('Error getting calendar options:', error);
            return [{
                ...this.getCalendarInfo('google'),
                isPrimary: false,
                isConnected: false
            }];
        }
    }

    /**
     * Get provider-specific branding for UI
     * @param {String} provider - Provider name
     * @returns {Object} Branding information
     */
    getProviderBranding(provider) {
        const branding = {
            zoom: {
                primaryColor: '#2d8cff',
                backgroundColor: '#e6f3ff',
                icon: '🎥',
                name: 'Zoom'
            },
            google: {
                primaryColor: '#4285f4',
                backgroundColor: '#e8f0fe',
                icon: '📹',
                name: 'Google Meet'
            },
            outlook: {
                primaryColor: '#0078d4',
                backgroundColor: '#e6f3ff',
                icon: '📧',
                name: 'Microsoft Teams'
            }
        };

        return branding[provider] || branding.google;
    }
}

module.exports = new ProviderDetectionService();
