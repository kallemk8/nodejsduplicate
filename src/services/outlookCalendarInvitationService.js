/**
 * Outlook Calendar Invitation Service - Direct Integration Wrapper
 * Uses the new OutlookCalendarService for proper Microsoft Graph API integration
 */

const OutlookCalendarService = require('./outlookCalendarService');

class OutlookCalendarInvitationService {
    constructor() {
        this.outlookService = new OutlookCalendarService();
        this.isInitialized = false;
    }

    async initialize() {
        try {
            this.isInitialized = await this.outlookService.initialize();
            return this.isInitialized;
        } catch (error) {
            console.error('❌ OutlookCalendarInvitationService initialization failed:', error.message);
            this.isInitialized = false;
            return false;
        }
    }

    /**
     * Create a calendar event with Zoom integration using proper Outlook API
     */
    async createCalendarEventWithZoomAndNotifications(eventData) {
        try {
            console.log('📅 Creating Outlook Calendar invitation using Microsoft Graph API...');

            // Ensure service is initialized
            if (!this.isInitialized) {
                await this.initialize();
            }

            // Use the proper Outlook service for direct calendar integration
            const result = await this.outlookService.createCalendarEventWithZoomAndNotifications(eventData);

            if (result.success) {
                console.log('✅ Outlook Calendar event created successfully via Graph API');
                console.log(`📅 Event ID: ${result.eventId}`);
                console.log(`📧 Notifications sent to ${result.attendeeCount} attendees`);
                return result;
            } else {
                console.log('⚠️ Outlook API failed, using fallback ICS method...');
                return result; // This will contain the ICS fallback
            }
        } catch (error) {
            console.error('❌ Outlook Calendar invitation failed:', error.message);

            // Fallback to ICS if Graph API fails
            console.log('🔄 Falling back to ICS attachment method...');
            return this.outlookService.createFallbackInvitation(eventData);
        }
    }

    /**
     * Alternative method for better compatibility
     */
    async createEventWithGuaranteedNotifications(eventData) {
        return await this.createCalendarEventWithZoomAndNotifications(eventData);
    }

    /**
     * Method for creating calendar events with invitations
     */
    async createCalendarEventWithInvitations(eventData) {
        return await this.createCalendarEventWithZoomAndNotifications(eventData);
    }

    /**
     * Create fallback invitation when Outlook API is not available
     */
    createFallbackInvitation(eventData) {
        return this.outlookService.createFallbackInvitation(eventData);
    }
}

module.exports = OutlookCalendarInvitationService;
