/**
 * Availability Settings Model - Comprehensive Organizer Availability Configuration
 * Supports flexible scheduling, weekday management, and calendar integration
 */

const mongoose = require('mongoose');

const timeSlotSchema = new mongoose.Schema({
    startTime: {
        type: String,
        required: true,
        match: [/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Start time must be in HH:MM format']
    },
    endTime: {
        type: String,
        required: true,
        match: [/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'End time must be in HH:MM format']
    },
    timezone: {
        type: String,
        default: 'UTC'
    }
}, { _id: false });

const weeklyScheduleSchema = new mongoose.Schema({
    monday: {
        enabled: { type: Boolean, default: true },
        timeSlots: [timeSlotSchema]
    },
    tuesday: {
        enabled: { type: Boolean, default: true },
        timeSlots: [timeSlotSchema]
    },
    wednesday: {
        enabled: { type: Boolean, default: true },
        timeSlots: [timeSlotSchema]
    },
    thursday: {
        enabled: { type: Boolean, default: true },
        timeSlots: [timeSlotSchema]
    },
    friday: {
        enabled: { type: Boolean, default: true },
        timeSlots: [timeSlotSchema]
    },
    saturday: {
        enabled: { type: Boolean, default: false },
        timeSlots: [timeSlotSchema]
    },
    sunday: {
        enabled: { type: Boolean, default: false },
        timeSlots: [timeSlotSchema]
    }
}, { _id: false });

const blockedDateSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true
    },
    reason: {
        type: String,
        maxlength: [200, 'Reason cannot exceed 200 characters'],
        default: 'Blocked date'
    },
    isRecurring: {
        type: Boolean,
        default: false
    },
    recurrencePattern: {
        type: String,
        enum: ['daily', 'weekly', 'monthly', 'yearly'],
        default: null
    },
    recurrenceEnd: {
        type: Date,
        default: null
    }
}, { timestamps: true });

const calendarIntegrationSchema = new mongoose.Schema({
    provider: {
        type: String,
        enum: ['google', 'outlook', 'apple'],
        required: true
    },
    enabled: {
        type: Boolean,
        default: false
    },
    accessToken: {
        type: String,
        select: false // Don't include in regular queries for security
    },
    refreshToken: {
        type: String,
        select: false
    },
    calendarId: {
        type: String,
        default: 'primary'
    },
    syncEnabled: {
        type: Boolean,
        default: true
    },
    lastSyncAt: {
        type: Date,
        default: null
    }
}, { _id: false });

const availabilitySettingsSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true,
        index: true
    },

    // Organizer's primary timezone for all scheduling operations
    organizerTimezone: {
        type: String,
        default: 'UTC',
        required: true,
        validate: {
            validator: function (v) {
                // Basic timezone validation - you can extend this with a full timezone list
                return typeof v === 'string' && v.length > 0;
            },
            message: 'Organizer timezone must be a valid timezone string'
        }
    },

    // Default availability settings (10 AM - 6 PM weekdays)
    defaultSchedule: {
        timeSlots: [{
            startTime: { type: String, default: '10:00' },
            endTime: { type: String, default: '18:00' },
            timezone: { type: String, default: 'UTC' }
        }],
        timezone: {
            type: String,
            default: 'UTC'
        }
    },

    // Custom weekly schedule
    weeklySchedule: {
        type: weeklyScheduleSchema,
        default: function () {
            const defaultSlot = {
                startTime: '10:00',
                endTime: '18:00',
                timezone: 'UTC'
            };
            return {
                monday: { enabled: true, timeSlots: [defaultSlot] },
                tuesday: { enabled: true, timeSlots: [defaultSlot] },
                wednesday: { enabled: true, timeSlots: [defaultSlot] },
                thursday: { enabled: true, timeSlots: [defaultSlot] },
                friday: { enabled: true, timeSlots: [defaultSlot] },
                saturday: { enabled: false, timeSlots: [] },
                sunday: { enabled: false, timeSlots: [] }
            };
        }
    },

    // Buffer times and meeting limits
    bufferSettings: {
        bufferTimeBefore: {
            type: Number,
            default: 0,
            min: 0,
            max: 60 // minutes
        },
        bufferTimeAfter: {
            type: Number,
            default: 0,
            min: 0,
            max: 60 // minutes
        },
        dailyMeetingLimit: {
            type: Number,
            default: 10,
            min: 1,
            max: 20
        }
    },

    // Booking restrictions
    bookingRestrictions: {
        maxAdvanceBookingDays: {
            type: Number,
            default: 30,
            min: 1,
            max: 365
        },
        minimumNoticeHours: {
            type: Number,
            default: 24,
            min: 1,
            max: 168 // 1 week
        },
        requireApproval: {
            type: Boolean,
            default: false
        },
        allowRescheduling: {
            type: Boolean,
            default: true
        },
        allowCancellation: {
            type: Boolean,
            default: true
        }
    },

    // Blocked dates and recurring patterns
    blockedDates: [blockedDateSchema],

    // Calendar integrations
    calendarIntegrations: [calendarIntegrationSchema],

    // Smart features
    smartFeatures: {
        autoTimezoneDetection: {
            type: Boolean,
            default: true
        },
        preventDoubleBooking: {
            type: Boolean,
            default: true
        },
        smartBufferAdjustment: {
            type: Boolean,
            default: false
        }
    },

    // System settings
    systemSettings: {
        isActive: {
            type: Boolean,
            default: true
        },
        lastUpdated: {
            type: Date,
            default: Date.now
        },
        version: {
            type: Number,
            default: 1
        }
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
availabilitySettingsSchema.index({ userId: 1 });
availabilitySettingsSchema.index({ 'blockedDates.date': 1 });
availabilitySettingsSchema.index({ 'systemSettings.isActive': 1 });

// Virtual for getting enabled weekdays
availabilitySettingsSchema.virtual('enabledWeekdays').get(function () {
    const days = [];
    const schedule = this.weeklySchedule;

    if (schedule.monday.enabled) days.push('monday');
    if (schedule.tuesday.enabled) days.push('tuesday');
    if (schedule.wednesday.enabled) days.push('wednesday');
    if (schedule.thursday.enabled) days.push('thursday');
    if (schedule.friday.enabled) days.push('friday');
    if (schedule.saturday.enabled) days.push('saturday');
    if (schedule.sunday.enabled) days.push('sunday');

    return days;
});

// Pre-save middleware
availabilitySettingsSchema.pre('save', function (next) {
    this.systemSettings.lastUpdated = new Date();
    next();
});

// Instance method to check if a specific date/time is available
availabilitySettingsSchema.methods.isTimeSlotAvailable = function (dateTime, duration = 30) {
    const date = new Date(dateTime);
    const dayName = date.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();

    // Check if the day is enabled
    if (!this.weeklySchedule[dayName]?.enabled) {
        return false;
    }

    // Check if date is blocked
    const isBlocked = this.blockedDates.some(blocked => {
        const blockedDate = new Date(blocked.date);
        return blockedDate.toDateString() === date.toDateString();
    });

    if (isBlocked) {
        return false;
    }

    // Check if time falls within available time slots
    const timeSlots = this.weeklySchedule[dayName].timeSlots;
    const requestTime = date.getHours() * 60 + date.getMinutes(); // Convert to minutes

    return timeSlots.some(slot => {
        const [startHour, startMin] = slot.startTime.split(':').map(Number);
        const [endHour, endMin] = slot.endTime.split(':').map(Number);

        const startTime = startHour * 60 + startMin;
        const endTime = endHour * 60 + endMin;

        return requestTime >= startTime && (requestTime + duration) <= endTime;
    });
};

// Instance method to get available slots for a specific date
availabilitySettingsSchema.methods.getAvailableSlotsForDate = function (date, duration = 30, existingBookings = []) {
    const targetDate = new Date(date);
    const dayName = targetDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();

    // Check if the day is enabled
    if (!this.weeklySchedule[dayName]?.enabled) {
        return [];
    }

    // Check if date is blocked
    const isBlocked = this.blockedDates.some(blocked => {
        const blockedDate = new Date(blocked.date);
        return blockedDate.toDateString() === targetDate.toDateString();
    });

    if (isBlocked) {
        return [];
    }

    const timeSlots = this.weeklySchedule[dayName].timeSlots;
    const availableSlots = [];

    timeSlots.forEach(slot => {
        const [startHour, startMin] = slot.startTime.split(':').map(Number);
        const [endHour, endMin] = slot.endTime.split(':').map(Number);

        let currentTime = startHour * 60 + startMin; // Convert to minutes
        const endTime = endHour * 60 + endMin;

        while (currentTime + duration <= endTime) {
            const slotDateTime = new Date(targetDate);
            slotDateTime.setHours(Math.floor(currentTime / 60), currentTime % 60, 0, 0);

            // Check if slot conflicts with existing bookings
            const hasConflict = existingBookings.some(booking => {
                const bookingStart = new Date(booking.startTime);
                const bookingEnd = new Date(booking.endTime);
                const slotEnd = new Date(slotDateTime.getTime() + duration * 60000);

                return (slotDateTime < bookingEnd && slotEnd > bookingStart);
            });

            if (!hasConflict) {
                availableSlots.push({
                    startTime: slotDateTime.toISOString(),
                    endTime: new Date(slotDateTime.getTime() + duration * 60000).toISOString(),
                    timezone: slot.timezone || 'UTC'
                });
            }

            // Move to next slot (considering buffer time)
            currentTime += duration + (this.bufferSettings.bufferTimeBefore || 0) + (this.bufferSettings.bufferTimeAfter || 0);
        }
    });

    return availableSlots;
};

// Static method to create default settings for a user
availabilitySettingsSchema.statics.createDefaultSettings = async function (userId) {
    const defaultSettings = new this({
        userId,
        // All other fields will use their default values
    });

    return await defaultSettings.save();
};

module.exports = mongoose.model('AvailabilitySettings', availabilitySettingsSchema);
