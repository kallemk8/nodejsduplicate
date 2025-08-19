/**
 * 🗓️ CALENDAR SETTINGS MODEL
 * 
 * Comprehensive calendar features model for:
 * - Weekly scheduling controls
 * - Buffer time settings
 * - Booking limits and restrictions
 * - Blocked dates management
 * - Smart calendar controls
 * 
 * This model works with MeetingType to provide complete calendar control.
 */

const mongoose = require('mongoose');

// Time slot schema for weekly availability
const timeSlotSchema = new mongoose.Schema({
    startTime: {
        type: String,
        required: true,
        match: [/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Time must be in HH:MM format']
    },
    endTime: {
        type: String,
        required: true,
        match: [/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Time must be in HH:MM format']
    },
    timezone: {
        type: String,
        default: 'UTC'
    }
}, { _id: false });

// Weekly schedule schema
const weeklyScheduleSchema = new mongoose.Schema({
    monday: {
        enabled: { type: Boolean, default: false }, // **FIXED**: Start disabled
        timeSlots: [timeSlotSchema]
    },
    tuesday: {
        enabled: { type: Boolean, default: false }, // **FIXED**: Start disabled
        timeSlots: [timeSlotSchema]
    },
    wednesday: {
        enabled: { type: Boolean, default: false }, // **FIXED**: Start disabled
        timeSlots: [timeSlotSchema]
    },
    thursday: {
        enabled: { type: Boolean, default: false }, // **FIXED**: Start disabled
        timeSlots: [timeSlotSchema]
    },
    friday: {
        enabled: { type: Boolean, default: false }, // **FIXED**: Start disabled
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

// Blocked date schema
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
        required: function () { return this.isRecurring; }
    },
    recurrenceEnd: {
        type: Date,
        required: function () { return this.isRecurring; }
    }
}, { _id: false });

// Main calendar settings schema
const calendarSettingsSchema = new mongoose.Schema({
    // Reference to user (organizer)
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true,
        index: true
    },

    // Reference to meeting type (optional - can be global or per meeting type)
    meetingTypeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'MeetingType',
        default: null,
        index: true
    },

    // Weekly scheduling settings
    weeklySchedule: {
        type: weeklyScheduleSchema,
        // **REMOVED PROBLEMATIC DEFAULT**: No schema-level defaults
        // Users must explicitly configure via getOrCreateDefaultSettings()
        // This prevents the "all weekdays enabled" issue
    },

    // Buffer time settings
    bufferSettings: {
        bufferTimeBefore: {
            type: Number,
            default: 0,
            min: 0,
            max: 60,
            description: 'Minutes before each meeting'
        },
        bufferTimeAfter: {
            type: Number,
            default: 0,
            min: 0,
            max: 60,
            description: 'Minutes after each meeting'
        },
        dailyMeetingLimit: {
            type: Number,
            default: 10,
            min: 1,
            max: 20,
            description: 'Maximum meetings per day'
        }
    },

    // Booking restrictions
    bookingRestrictions: {
        maxAdvanceBookingDays: {
            type: Number,
            default: 30,
            min: 1,
            max: 365,
            description: 'How far in advance can people book'
        },
        minimumNoticeHours: {
            type: Number,
            default: 24,
            min: 1,
            max: 168,
            description: 'Minimum notice required before booking'
        },
        requireApproval: {
            type: Boolean,
            default: false,
            description: 'Require manual approval for bookings'
        },
        allowRescheduling: {
            type: Boolean,
            default: true,
            description: 'Allow customers to reschedule meetings'
        },
        allowCancellation: {
            type: Boolean,
            default: true,
            description: 'Allow customers to cancel meetings'
        }
    },

    // Blocked dates
    blockedDates: [blockedDateSchema],

    // Date-based schedule configurations
    dateBasedSchedules: [{
        id: {
            type: String,
            required: true
        },
        timezone: {
            type: String,
            required: true,
            default: 'UTC'
        },
        effectiveDate: {
            type: String,
            required: true,
            match: [/^\d{4}-\d{2}-\d{2}$/, 'Effective date must be in YYYY-MM-DD format']
        },
        weeklySchedule: {
            type: weeklyScheduleSchema,
            required: true
        },
        meetingTypeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'MeetingType',
            default: null
        },
        createdAt: {
            type: Date,
            default: Date.now
        },
        isActive: {
            type: Boolean,
            default: true
        }
    }],

    // Smart calendar controls
    smartFeatures: {
        autoTimezoneDetection: {
            type: Boolean,
            default: true,
            description: 'Automatically detect customer timezone'
        },
        preventDoubleBooking: {
            type: Boolean,
            default: true,
            description: 'Prevent overlapping bookings'
        },
        smartBufferAdjustment: {
            type: Boolean,
            default: false,
            description: 'Automatically adjust buffer times based on patterns'
        },
        intelligentSlotSuggestions: {
            type: Boolean,
            default: false,
            description: 'Suggest optimal time slots based on booking history'
        }
    },

    // Timezone settings
    organizerTimezone: {
        type: String,
        default: 'UTC',
        description: 'Organizer\'s primary timezone'
    },

    // System settings
    isActive: {
        type: Boolean,
        default: true
    },
    isGlobal: {
        type: Boolean,
        default: true,
        description: 'If true, applies to all meeting types; if false, specific to meetingTypeId'
    },
    version: {
        type: Number,
        default: 1
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for efficient queries
calendarSettingsSchema.index({ userId: 1, meetingTypeId: 1 }, { unique: true });
calendarSettingsSchema.index({ userId: 1, isActive: 1 });
calendarSettingsSchema.index({ isGlobal: 1, isActive: 1 });

// Virtual for enabled weekdays
calendarSettingsSchema.virtual('enabledWeekdays').get(function () {
    const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    return weekdays.filter(day => this.weeklySchedule[day]?.enabled);
});

// Instance method to check if a specific time slot is available
calendarSettingsSchema.methods.isTimeSlotAvailable = function (dateTime, duration = 30) {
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
    const requestTime = date.getHours() * 60 + date.getMinutes();

    return timeSlots.some(slot => {
        const [startHour, startMin] = slot.startTime.split(':').map(Number);
        const [endHour, endMin] = slot.endTime.split(':').map(Number);

        const startTime = startHour * 60 + startMin;
        const endTime = endHour * 60 + endMin;

        return requestTime >= startTime && (requestTime + duration) <= endTime;
    });
};

// Instance method to get available slots for a specific date
calendarSettingsSchema.methods.getAvailableSlotsForDate = function (date, duration = 30, existingBookings = []) {
    const targetDate = new Date(date);
    const dayName = targetDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();

    // **FIX**: Move actualDuration to function scope to avoid ReferenceError
    const actualDuration = parseInt(duration) || 30; // Fallback to 30 if invalid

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
    const bufferAfter = this.bufferSettings?.bufferTimeAfter || 0;

    console.log(`🔧 Generating slots with dynamic duration: ${actualDuration} minutes (+ ${bufferAfter}min buffer)`);

    timeSlots.forEach(slot => {
        const [startHour, startMin] = slot.startTime.split(':').map(Number);
        const [endHour, endMin] = slot.endTime.split(':').map(Number);

        let currentTime = startHour * 60 + startMin; // Convert to minutes
        const endTime = endHour * 60 + endMin;

        while (currentTime + actualDuration <= endTime) {
            const slotDateTime = new Date(targetDate);
            slotDateTime.setHours(Math.floor(currentTime / 60), currentTime % 60, 0, 0);

            // Check if slot conflicts with existing bookings
            const hasConflict = existingBookings.some(booking => {
                const bookingStart = new Date(booking.startTime);
                const bookingEnd = new Date(booking.endTime);

                return (
                    (slotDateTime >= bookingStart && slotDateTime < bookingEnd) ||
                    (new Date(slotDateTime.getTime() + actualDuration * 60000) > bookingStart &&
                        new Date(slotDateTime.getTime() + actualDuration * 60000) <= bookingEnd)
                );
            });

            if (!hasConflict) {
                availableSlots.push({
                    time: `${String(Math.floor(currentTime / 60)).padStart(2, '0')}:${String(currentTime % 60).padStart(2, '0')}`,
                    dateTime: slotDateTime,
                    available: true,
                    duration: actualDuration // **NEW**: Include actual duration in slot data
                });
            }

            // **DYNAMIC FIX**: Move to next slot using actual duration + buffer time (not hardcoded)
            currentTime += actualDuration + bufferAfter;
        }
    });

    console.log(`✅ Generated ${availableSlots.length} slots with ${actualDuration}-minute intervals`);
    return availableSlots;
};

// Static method to get or create default settings for a user
calendarSettingsSchema.statics.getOrCreateDefaultSettings = async function (userId, meetingTypeId = null, organizerTimezone = 'UTC') {
    try {
        let settings = await this.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId
        });

        if (!settings) {
            // **CRITICAL FIX**: Create minimal default settings with NO ENABLED DAYS
            // This forces users to explicitly configure their availability
            // and prevents the "all weekdays enabled" issue

            console.log(`🔧 Creating minimal default settings - all days disabled initially`);
            console.log(`   User/Meeting Type will need to explicitly enable desired days`);

            settings = new this({
                userId: userId,
                meetingTypeId: meetingTypeId,
                organizerTimezone: organizerTimezone,
                weeklySchedule: {
                    // **FIXED**: All days start DISABLED by default
                    // Users must explicitly enable and configure desired days
                    monday: { enabled: false, timeSlots: [] },
                    tuesday: { enabled: false, timeSlots: [] },
                    wednesday: { enabled: false, timeSlots: [] },
                    thursday: { enabled: false, timeSlots: [] },
                    friday: { enabled: false, timeSlots: [] },
                    saturday: { enabled: false, timeSlots: [] },
                    sunday: { enabled: false, timeSlots: [] }
                },
                // Default buffer and booking settings (conservative defaults)
                bufferSettings: {
                    bufferTimeBefore: 0,
                    bufferTimeAfter: 0,
                    dailyMeetingLimit: 10
                },
                bookingRestrictions: {
                    maxAdvanceBookingDays: 30,
                    minimumNoticeHours: 24,
                    requireApproval: false,
                    allowRescheduling: true,
                    allowCancellation: true
                },
                smartFeatures: {
                    preventDoubleBooking: true,
                    intelligentSlotSuggestions: false,
                    autoTimezoneDetection: false,
                    smartBufferAdjustment: false
                },
                blockedDates: [],
                isGlobal: meetingTypeId === null
            });

            await settings.save();
            console.log(`✅ Created minimal calendar settings with timezone: ${organizerTimezone}`);
            console.log(`   All weekdays are disabled - user must configure availability explicitly`);
        }

        return settings;
    } catch (error) {
        throw new Error(`Failed to get or create calendar settings: ${error.message}`);
    }
};

// Pre-save middleware to validate time slots
calendarSettingsSchema.pre('save', function (next) {
    // Validate that end time is after start time for each slot
    const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

    for (const day of weekdays) {
        if (this.weeklySchedule[day]?.enabled && this.weeklySchedule[day].timeSlots) {
            for (const slot of this.weeklySchedule[day].timeSlots) {
                const startMinutes = this._timeToMinutes(slot.startTime);
                const endMinutes = this._timeToMinutes(slot.endTime);

                if (endMinutes <= startMinutes) {
                    return next(new Error(`End time must be after start time for ${day}`));
                }
            }
        }
    }

    // Update version on changes
    if (this.isModified()) {
        this.version += 1;
    }

    next();
});

// Helper method to convert time string to minutes
calendarSettingsSchema.methods._timeToMinutes = function (timeString) {
    const [hours, minutes] = timeString.split(':').map(Number);
    return hours * 60 + minutes;
};

module.exports = mongoose.model('CalendarSettings', calendarSettingsSchema);
