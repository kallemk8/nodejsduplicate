/**
 * 🔄 CALENDAR SETTINGS SYNC SERVICE
 * 
 * Handles synchronization between calendar settings and public booking meetings:
 * - Syncs availability settings with public booking system
 * - Applies buffer times and restrictions automatically
 * - Handles blocked dates and special scheduling rules
 * - Ensures consistent booking experience across all platforms
 */

const CalendarSettings = require('../models/CalendarSettings');
const MeetingType = require('../models/MeetingType');
const Meeting = require('../models/Meeting');
const moment = require('moment-timezone');

class CalendarSettingsSyncService {
    constructor() {
        this.isInitialized = false;
        this.syncQueue = new Map();
        this.syncInProgress = new Set();
    }

    /**
     * Initialize the calendar settings sync service
     */
    async initialize() {
        if (this.isInitialized) {
            return true;
        }

        try {
            console.log('🔄 Initializing Calendar Settings Sync Service...');

            // Start periodic sync every 5 minutes
            setInterval(() => {
                this.processSyncQueue();
            }, 5 * 60 * 1000);

            this.isInitialized = true;
            console.log('✅ Calendar Settings Sync Service initialized successfully');
            return true;
        } catch (error) {
            console.error('❌ Calendar Settings Sync Service initialization failed:', error);
            return false;
        }
    }

    /**
     * Queue a sync operation for a user's calendar settings
     */
    queueSync(userId, meetingTypeId = null, priority = 'normal') {
        const key = `${userId}-${meetingTypeId || 'global'}`;

        this.syncQueue.set(key, {
            userId,
            meetingTypeId,
            priority,
            timestamp: new Date(),
            retryCount: 0
        });

        console.log(`📋 Queued calendar settings sync for user: ${userId}, meetingType: ${meetingTypeId || 'global'}`);

        // Process immediately if high priority
        if (priority === 'high') {
            this.processSyncQueue();
        }
    }

    /**
     * Process the sync queue
     */
    async processSyncQueue() {
        if (this.syncQueue.size === 0) return;

        console.log(`🔄 Processing ${this.syncQueue.size} calendar settings sync operations...`);

        const sortedEntries = Array.from(this.syncQueue.entries())
            .sort(([, a], [, b]) => {
                // Priority: high > normal, then by timestamp (oldest first)
                if (a.priority === 'high' && b.priority !== 'high') return -1;
                if (b.priority === 'high' && a.priority !== 'high') return 1;
                return a.timestamp.getTime() - b.timestamp.getTime();
            });

        for (const [key, syncItem] of sortedEntries) {
            if (this.syncInProgress.has(key)) continue;

            try {
                this.syncInProgress.add(key);
                await this.syncCalendarSettings(syncItem.userId, syncItem.meetingTypeId);
                this.syncQueue.delete(key);
                console.log(`✅ Completed calendar settings sync for: ${key}`);
            } catch (error) {
                console.error(`❌ Failed calendar settings sync for: ${key}`, error);

                // Retry logic
                syncItem.retryCount = (syncItem.retryCount || 0) + 1;
                if (syncItem.retryCount >= 3) {
                    console.error(`❌ Max retries reached for calendar settings sync: ${key}`);
                    this.syncQueue.delete(key);
                } else {
                    console.log(`🔄 Retrying calendar settings sync for: ${key} (attempt ${syncItem.retryCount + 1})`);
                }
            } finally {
                this.syncInProgress.delete(key);
            }
        }
    }

    /**
     * Sync calendar settings for a specific user and meeting type
     */
    async syncCalendarSettings(userId, meetingTypeId = null) {
        try {
            console.log(`🔄 Syncing calendar settings for user: ${userId}, meetingType: ${meetingTypeId || 'global'}`);

            // Get calendar settings
            const calendarSettings = await CalendarSettings.findOne({
                userId: userId,
                meetingTypeId: meetingTypeId
            });

            if (!calendarSettings) {
                console.log(`⚠️ No calendar settings found for user: ${userId}, creating defaults...`);
                await CalendarSettings.getOrCreateDefaultSettings(userId, meetingTypeId);
                return;
            }

            // Sync with meeting types
            if (meetingTypeId) {
                await this.syncWithSpecificMeetingType(meetingTypeId, calendarSettings);
            } else {
                await this.syncWithAllMeetingTypes(userId, calendarSettings);
            }

            // Update public booking availability
            await this.updatePublicBookingAvailability(userId, meetingTypeId, calendarSettings);

            console.log(`✅ Calendar settings synced successfully for user: ${userId}`);
        } catch (error) {
            console.error(`❌ Error syncing calendar settings:`, error);
            throw error;
        }
    }

    /**
     * Sync calendar settings with a specific meeting type
     */
    async syncWithSpecificMeetingType(meetingTypeId, calendarSettings) {
        try {
            const meetingType = await MeetingType.findById(meetingTypeId);
            if (!meetingType) {
                throw new Error(`Meeting type not found: ${meetingTypeId}`);
            }

            // Update meeting type settings
            meetingType.settings = {
                ...meetingType.settings,
                bufferTimeBefore: calendarSettings.bufferSettings.bufferTimeBefore,
                bufferTimeAfter: calendarSettings.bufferSettings.bufferTimeAfter,
                allowRescheduling: calendarSettings.bookingRestrictions.allowRescheduling,
                allowCancellation: calendarSettings.bookingRestrictions.allowCancellation,
                requireApproval: calendarSettings.bookingRestrictions.requireApproval,
                maxAdvanceBooking: calendarSettings.bookingRestrictions.maxAdvanceBookingDays
            };

            // Add availability settings
            meetingType.availability = {
                weeklySchedule: calendarSettings.weeklySchedule,
                timezone: calendarSettings.organizerTimezone,
                blockedDates: calendarSettings.blockedDates.map(date => ({
                    date: date.date,
                    reason: date.reason
                }))
            };

            await meetingType.save();
            console.log(`✅ Synced calendar settings with meeting type: ${meetingType.name}`);
        } catch (error) {
            console.error(`❌ Error syncing with meeting type:`, error);
            throw error;
        }
    }

    /**
     * Sync calendar settings with all user's meeting types
     */
    async syncWithAllMeetingTypes(userId, calendarSettings) {
        try {
            const meetingTypes = await MeetingType.find({
                userId: userId,
                isActive: true
            });

            let syncedCount = 0;
            for (const meetingType of meetingTypes) {
                // Check if this meeting type has its own calendar settings
                const specificSettings = await CalendarSettings.findOne({
                    userId: userId,
                    meetingTypeId: meetingType._id
                });

                // Only sync global settings if no specific settings exist
                if (!specificSettings) {
                    await this.syncWithSpecificMeetingType(meetingType._id, calendarSettings);
                    syncedCount++;
                }
            }

            console.log(`✅ Synced global calendar settings with ${syncedCount} meeting types`);
        } catch (error) {
            console.error(`❌ Error syncing with all meeting types:`, error);
            throw error;
        }
    }

    /**
     * Update public booking availability based on calendar settings
     */
    async updatePublicBookingAvailability(userId, meetingTypeId, calendarSettings) {
        try {
            // This method integrates with the existing public booking system
            // to ensure that available time slots match the calendar settings

            const availabilityData = {
                userId: userId,
                meetingTypeId: meetingTypeId,
                weeklySchedule: calendarSettings.weeklySchedule,
                blockedDates: calendarSettings.blockedDates,
                bufferSettings: calendarSettings.bufferSettings,
                bookingRestrictions: calendarSettings.bookingRestrictions,
                timezone: calendarSettings.organizerTimezone
            };

            // Store availability data for quick access by public booking system
            await this.cacheAvailabilityData(availabilityData);

            console.log(`✅ Updated public booking availability for user: ${userId}`);
        } catch (error) {
            console.error(`❌ Error updating public booking availability:`, error);
            throw error;
        }
    }

    /**
     * Cache availability data for quick access
     */
    async cacheAvailabilityData(availabilityData) {
        try {
            // In a production environment, this could use Redis or another caching system
            // For now, we'll implement a simple in-memory cache with database backup

            const cacheKey = `availability_${availabilityData.userId}_${availabilityData.meetingTypeId || 'global'}`;

            // Here you would implement caching logic
            // This is a placeholder for the actual caching implementation
            console.log(`📋 Cached availability data: ${cacheKey}`);
        } catch (error) {
            console.error(`❌ Error caching availability data:`, error);
        }
    }

    /**
     * Get available time slots for public booking
     */
    async getAvailableTimeSlotsForPublicBooking(userId, meetingTypeId, date, duration, timezone) {
        try {
            // Get calendar settings
            const calendarSettings = await CalendarSettings.findOne({
                userId: userId,
                meetingTypeId: meetingTypeId
            }) || await CalendarSettings.findOne({
                userId: userId,
                meetingTypeId: null // Fall back to global settings
            });

            if (!calendarSettings) {
                return [];
            }

            // Convert date to target timezone
            const targetDate = moment.tz(date, timezone);

            // Check if the date is available
            const dayName = targetDate.format('dddd').toLowerCase();
            const daySchedule = calendarSettings.weeklySchedule[dayName];

            if (!daySchedule || !daySchedule.enabled) {
                return [];
            }

            // Check for blocked dates
            const isBlocked = calendarSettings.blockedDates.some(blockedDate => {
                return moment(blockedDate.date).format('YYYY-MM-DD') === targetDate.format('YYYY-MM-DD');
            });

            if (isBlocked) {
                return [];
            }

            // Get existing bookings for the date
            const existingBookings = await Meeting.find({
                meetingOwnerId: userId,
                date: targetDate.format('YYYY-MM-DD'),
                status: { $in: ['scheduled', 'confirmed'] }
            });

            // Generate available slots
            const availableSlots = [];

            for (const timeSlot of daySchedule.timeSlots) {
                const slots = this.generateTimeSlotsFromRange(
                    timeSlot.startTime,
                    timeSlot.endTime,
                    duration,
                    calendarSettings.bufferSettings.bufferTimeAfter,
                    existingBookings,
                    targetDate
                );
                availableSlots.push(...slots);
            }

            // Apply minimum notice requirement
            const now = moment().tz(timezone);
            const minimumNoticeHours = calendarSettings.bookingRestrictions.minimumNoticeHours;
            const earliestBookingTime = now.clone().add(minimumNoticeHours, 'hours');

            const filteredSlots = availableSlots.filter(slot => {
                const slotDateTime = moment.tz(`${targetDate.format('YYYY-MM-DD')} ${slot.time}`, timezone);
                return slotDateTime.isAfter(earliestBookingTime);
            });

            return filteredSlots;
        } catch (error) {
            console.error(`❌ Error getting available time slots:`, error);
            return [];
        }
    }

    /**
     * Generate time slots from a time range
     */
    generateTimeSlotsFromRange(startTime, endTime, duration, bufferTime, existingBookings, date) {
        const slots = [];
        const [startHour, startMin] = startTime.split(':').map(Number);
        const [endHour, endMin] = endTime.split(':').map(Number);

        let currentTime = startHour * 60 + startMin; // Convert to minutes
        const endTimeMinutes = endHour * 60 + endMin;

        while (currentTime + duration <= endTimeMinutes) {
            const timeString = `${String(Math.floor(currentTime / 60)).padStart(2, '0')}:${String(currentTime % 60).padStart(2, '0')}`;

            // Check if this time conflicts with existing bookings
            const hasConflict = existingBookings.some(booking => {
                const bookingTime = booking.time;
                const bookingDuration = booking.duration || duration;
                const bookingStartMinutes = this.timeStringToMinutes(bookingTime);
                const bookingEndMinutes = bookingStartMinutes + bookingDuration;

                return (
                    (currentTime >= bookingStartMinutes && currentTime < bookingEndMinutes) ||
                    (currentTime + duration > bookingStartMinutes && currentTime + duration <= bookingEndMinutes) ||
                    (currentTime < bookingStartMinutes && currentTime + duration > bookingEndMinutes)
                );
            });

            if (!hasConflict) {
                slots.push({
                    time: timeString,
                    available: true,
                    dateTime: moment(`${date.format('YYYY-MM-DD')} ${timeString}`, 'YYYY-MM-DD HH:mm').toISOString()
                });
            }

            // Move to next slot (duration + buffer time)
            currentTime += duration + bufferTime;
        }

        return slots;
    }

    /**
     * Convert time string to minutes
     */
    timeStringToMinutes(timeString) {
        const [hours, minutes] = timeString.split(':').map(Number);
        return hours * 60 + minutes;
    }

    /**
     * Check if a specific booking request is valid based on calendar settings
     */
    async validateBookingRequest(userId, meetingTypeId, date, time, duration, timezone) {
        try {
            // Get calendar settings
            const calendarSettings = await CalendarSettings.findOne({
                userId: userId,
                meetingTypeId: meetingTypeId
            }) || await CalendarSettings.findOne({
                userId: userId,
                meetingTypeId: null
            });

            if (!calendarSettings) {
                return { valid: false, reason: 'Calendar settings not found' };
            }

            // Convert to target timezone
            const requestDateTime = moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone);
            const dayName = requestDateTime.format('dddd').toLowerCase();

            // Check if day is enabled
            if (!calendarSettings.weeklySchedule[dayName]?.enabled) {
                return { valid: false, reason: 'Day is not available for booking' };
            }

            // Check if time slot is available
            const isTimeSlotAvailable = calendarSettings.isTimeSlotAvailable(requestDateTime.toDate(), duration);
            if (!isTimeSlotAvailable) {
                return { valid: false, reason: 'Time slot is outside available hours' };
            }

            // Check blocked dates
            const isBlocked = calendarSettings.blockedDates.some(blockedDate => {
                return moment(blockedDate.date).format('YYYY-MM-DD') === requestDateTime.format('YYYY-MM-DD');
            });

            if (isBlocked) {
                return { valid: false, reason: 'Date is blocked' };
            }

            // Check minimum notice requirement
            const now = moment().tz(timezone);
            const minimumNoticeHours = calendarSettings.bookingRestrictions.minimumNoticeHours;
            const earliestBookingTime = now.clone().add(minimumNoticeHours, 'hours');

            if (requestDateTime.isBefore(earliestBookingTime)) {
                return {
                    valid: false,
                    reason: `Minimum ${minimumNoticeHours} hours notice required`
                };
            }

            // Check maximum advance booking
            const maxAdvanceDays = calendarSettings.bookingRestrictions.maxAdvanceBookingDays;
            const latestBookingDate = now.clone().add(maxAdvanceDays, 'days');

            if (requestDateTime.isAfter(latestBookingDate)) {
                return {
                    valid: false,
                    reason: `Cannot book more than ${maxAdvanceDays} days in advance`
                };
            }

            // Check for existing bookings
            const existingBooking = await Meeting.findOne({
                meetingOwnerId: userId,
                date: requestDateTime.format('YYYY-MM-DD'),
                time: requestDateTime.format('HH:mm'),
                status: { $in: ['scheduled', 'confirmed'] }
            });

            if (existingBooking) {
                return { valid: false, reason: 'Time slot is already booked' };
            }

            return { valid: true };
        } catch (error) {
            console.error(`❌ Error validating booking request:`, error);
            return { valid: false, reason: 'Validation error occurred' };
        }
    }

    /**
     * Get sync service status
     */
    getStatus() {
        return {
            initialized: this.isInitialized,
            queueSize: this.syncQueue.size,
            syncInProgress: this.syncInProgress.size,
            timestamp: new Date().toISOString()
        };
    }
}

// Export singleton instance
const calendarSettingsSyncService = new CalendarSettingsSyncService();

module.exports = calendarSettingsSyncService;
