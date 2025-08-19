/**
 * 🚀 CALENDAR FEATURES SERVICE INITIALIZER
 * 
 * Initializes all calendar-related services when the server starts
 */

const calendarSettingsSyncService = require('./calendarSettingsSyncService');

class CalendarFeaturesInitializer {
    constructor() {
        this.services = {
            calendarSettingsSync: calendarSettingsSyncService
        };
        this.initialized = false;
    }

    /**
     * Initialize all calendar services
     */
    async initialize() {
        if (this.initialized) {
            console.log('📅 Calendar features already initialized');
            return true;
        }

        try {
            console.log('🚀 Initializing Calendar Features...');

            // Initialize calendar settings sync service
            const syncInitialized = await this.services.calendarSettingsSync.initialize();
            if (!syncInitialized) {
                throw new Error('Failed to initialize calendar settings sync service');
            }

            this.initialized = true;
            console.log('✅ Calendar Features initialized successfully');

            // Log service status
            this.logServiceStatus();

            return true;
        } catch (error) {
            console.error('❌ Calendar Features initialization failed:', error);
            return false;
        }
    }

    /**
     * Get status of all calendar services
     */
    getStatus() {
        return {
            initialized: this.initialized,
            services: {
                calendarSettingsSync: this.services.calendarSettingsSync.getStatus()
            },
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Log service status to console
     */
    logServiceStatus() {
        const status = this.getStatus();
        console.log('📊 Calendar Features Status:');
        console.log(`   - Initialized: ${status.initialized ? '✅' : '❌'}`);
        console.log(`   - Calendar Settings Sync: ${status.services.calendarSettingsSync.initialized ? '✅' : '❌'}`);
        console.log(`   - Sync Queue Size: ${status.services.calendarSettingsSync.queueSize}`);
        console.log(`   - Syncs in Progress: ${status.services.calendarSettingsSync.syncInProgress}`);
    }

    /**
     * Queue a calendar settings sync for a user
     */
    queueCalendarSync(userId, meetingTypeId = null, priority = 'normal') {
        if (!this.initialized) {
            console.warn('⚠️ Calendar features not initialized, cannot queue sync');
            return false;
        }

        this.services.calendarSettingsSync.queueSync(userId, meetingTypeId, priority);
        return true;
    }

    /**
     * Validate a booking request using calendar settings
     */
    async validateBookingRequest(userId, meetingTypeId, date, time, duration, timezone) {
        if (!this.initialized) {
            console.warn('⚠️ Calendar features not initialized, cannot validate booking');
            return { valid: false, reason: 'Calendar system not available' };
        }

        return await this.services.calendarSettingsSync.validateBookingRequest(
            userId,
            meetingTypeId,
            date,
            time,
            duration,
            timezone
        );
    }

    /**
     * Get available time slots for public booking
     */
    async getPublicBookingSlots(userId, meetingTypeId, date, duration, timezone) {
        if (!this.initialized) {
            console.warn('⚠️ Calendar features not initialized, cannot get booking slots');
            return [];
        }

        return await this.services.calendarSettingsSync.getAvailableTimeSlotsForPublicBooking(
            userId,
            meetingTypeId,
            date,
            duration,
            timezone
        );
    }

    /**
     * Shutdown all calendar services gracefully
     */
    async shutdown() {
        try {
            console.log('🛑 Shutting down Calendar Features...');

            // Add any cleanup logic here if needed

            this.initialized = false;
            console.log('✅ Calendar Features shutdown complete');
        } catch (error) {
            console.error('❌ Error during Calendar Features shutdown:', error);
        }
    }
}

// Export singleton instance
const calendarFeatures = new CalendarFeaturesInitializer();

module.exports = calendarFeatures;
