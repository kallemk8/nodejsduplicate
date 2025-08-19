const mongoose = require('mongoose');

// Notification Schema
const notificationSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    message: {
        type: String,
        required: true,
        trim: true
    },
    type: {
        type: String,
        required: true,
        enum: [
            'meeting_created',
            'meeting_booked',
            'meeting_cancelled',
            'meeting_rescheduled',
            'meeting_reminder',
            'event_created',
            'event_updated',
            'event_cancelled',
            'profile_updated',
            'integration_connected',
            'integration_disconnected',
            'meeting_type_created',
            'meeting_type_updated',
            'calendar_synced',
            'system_announcement',
            'booking_confirmation',
            'reminder_sent'
        ]
    },
    data: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    isRead: {
        type: Boolean,
        default: false,
        index: true
    },
    readAt: {
        type: Date,
        default: null
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high', 'urgent'],
        default: 'medium'
    },
    actionRequired: {
        type: Boolean,
        default: false
    },
    actionUrl: {
        type: String,
        trim: true
    },
    expiresAt: {
        type: Date,
        default: null,
        index: { expireAfterSeconds: 0 }
    },
    source: {
        type: String,
        default: 'system',
        enum: ['system', 'user', 'integration', 'email', 'calendar']
    }
}, {
    timestamps: true
});

// Indexes for performance
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ type: 1, createdAt: -1 });
notificationSchema.index({ priority: 1, createdAt: -1 });

// Virtual for formatted creation date
notificationSchema.virtual('formattedDate').get(function () {
    const moment = require('moment');
    return moment(this.createdAt).fromNow();
});

// Method to mark as read
notificationSchema.methods.markAsRead = function () {
    this.isRead = true;
    this.readAt = new Date();
    return this.save();
};

// Static method to mark all as read for a user
notificationSchema.statics.markAllAsReadForUser = function (userId) {
    return this.updateMany(
        { userId: userId, isRead: false },
        {
            isRead: true,
            readAt: new Date()
        }
    );
};

// Static method to get unread count for user
notificationSchema.statics.getUnreadCountForUser = function (userId) {
    return this.countDocuments({ userId: userId, isRead: false });
};

// Static method to clean up old read notifications
notificationSchema.statics.cleanupOldNotifications = function (daysOld = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    return this.deleteMany({
        isRead: true,
        readAt: { $lt: cutoffDate }
    });
};

// Pre-save middleware
notificationSchema.pre('save', function (next) {
    if (this.isRead && !this.readAt) {
        this.readAt = new Date();
    }
    next();
});

module.exports = mongoose.model('Notification', notificationSchema);
