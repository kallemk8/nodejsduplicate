const mongoose = require('mongoose');

const meetingTypeSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    name: {
        type: String,
        required: [true, 'Meeting type name is required'],
        trim: true,
        maxlength: [100, 'Meeting type name cannot exceed 100 characters']
    },
    description: {
        type: String,
        trim: true,
        maxlength: [500, 'Description cannot exceed 500 characters'],
        default: ''
    },
    duration: {
        type: Number,
        required: [true, 'Duration is required'],
        min: [5, 'Minimum duration is 5 minutes'],
        max: [480, 'Maximum duration is 8 hours (480 minutes)']
    },
    color: {
        type: String,
        required: true,
        default: '#006bff',
        validate: {
            validator: function (color) {
                return /^#([0-9A-F]{3}){1,2}$/i.test(color);
            },
            message: 'Color must be a valid hex color code'
        }
    },
    isActive: {
        type: Boolean,
        default: true
    },
    bookingLink: {
        type: String,
        unique: true,
        sparse: true
    },
    totalBookings: {
        type: Number,
        default: 0,
        min: 0
    },
    settings: {
        bufferTimeBefore: {
            type: Number,
            default: 0,
            min: 0,
            max: 60
        },
        bufferTimeAfter: {
            type: Number,
            default: 0,
            min: 0,
            max: 60
        },
        allowRescheduling: {
            type: Boolean,
            default: true
        },
        allowCancellation: {
            type: Boolean,
            default: true
        },
        requireApproval: {
            type: Boolean,
            default: false
        },
        maxAdvanceBooking: {
            type: Number,
            default: 30,
            min: 1
        }
    },

    // Calendar settings integration
    availability: {
        weeklySchedule: {
            type: Object,
            default: null // Will be populated from CalendarSettings
        },
        timezone: {
            type: String,
            default: 'UTC'
        },
        blockedDates: [{
            date: Date,
            reason: String
        }]
    },

    // Reference to calendar settings
    calendarSettingsId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'CalendarSettings',
        default: null
    }
}, {
    timestamps: true
});

// Index for efficient queries
meetingTypeSchema.index({ userId: 1, isActive: 1 });
meetingTypeSchema.index({ userId: 1, createdAt: -1 });
// Add compound index to ensure unique names per user (case-insensitive)
meetingTypeSchema.index({ userId: 1, name: 1 }, {
    unique: true,
    collation: { locale: 'en', strength: 2 } // Case-insensitive uniqueness
});

// Generate booking link before saving
meetingTypeSchema.pre('save', function (next) {
    if (!this.bookingLink) {
        const slug = this.name.toLowerCase()
            .replace(/[^a-z0-9\s]/g, '')
            .replace(/\s+/g, '-')
            .substring(0, 50);
        this.bookingLink = `scheduleme.com/${this.userId}/${slug}-${this._id.toString().slice(-6)}`;
    }
    next();
});

// Method to increment booking count
meetingTypeSchema.methods.incrementBookings = async function () {
    this.totalBookings += 1;
    return this.save();
};

// Method to decrement booking count
meetingTypeSchema.methods.decrementBookings = async function () {
    if (this.totalBookings > 0) {
        this.totalBookings -= 1;
        return this.save();
    }
};

// Method to sync with calendar settings
meetingTypeSchema.methods.syncWithCalendarSettings = async function () {
    try {
        const CalendarSettings = require('./CalendarSettings');
        const calendarSettings = await CalendarSettings.findOne({
            userId: this.userId,
            meetingTypeId: this._id
        }) || await CalendarSettings.findOne({
            userId: this.userId,
            meetingTypeId: null // Fall back to global settings
        });

        if (calendarSettings) {
            this.calendarSettingsId = calendarSettings._id;
            this.availability = {
                weeklySchedule: calendarSettings.weeklySchedule,
                timezone: calendarSettings.organizerTimezone,
                blockedDates: calendarSettings.blockedDates.map(date => ({
                    date: date.date,
                    reason: date.reason
                }))
            };

            // Update settings from calendar settings
            this.settings = {
                ...this.settings,
                bufferTimeBefore: calendarSettings.bufferSettings.bufferTimeBefore,
                bufferTimeAfter: calendarSettings.bufferSettings.bufferTimeAfter,
                allowRescheduling: calendarSettings.bookingRestrictions.allowRescheduling,
                allowCancellation: calendarSettings.bookingRestrictions.allowCancellation,
                requireApproval: calendarSettings.bookingRestrictions.requireApproval,
                maxAdvanceBooking: calendarSettings.bookingRestrictions.maxAdvanceBookingDays
            };

            await this.save();
            console.log(`✅ Synced meeting type ${this.name} with calendar settings`);
        }
    } catch (error) {
        console.error(`❌ Error syncing meeting type with calendar settings:`, error);
    }
};

// Post-save hook to trigger calendar sync
meetingTypeSchema.post('save', async function (doc) {
    try {
        // Queue calendar sync when meeting type is updated
        const calendarFeatures = require('../services/calendarFeatures');
        if (calendarFeatures && typeof calendarFeatures.queueCalendarSync === 'function') {
            calendarFeatures.queueCalendarSync(doc.userId, doc._id, 'normal');
        }
    } catch (error) {
        console.error('❌ Error queuing calendar sync after meeting type save:', error);
    }
});

module.exports = mongoose.model('MeetingType', meetingTypeSchema);
