const mongoose = require('mongoose');

const userActivitySchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    type: {
        type: String,
        required: true,
        enum: [
            'profile_updated',
            'avatar_changed',
            'password_changed',
            'meeting_scheduled',
            'meeting_completed',
            'meeting_cancelled',
            'meeting_rescheduled',
            'integration_connected',
            'integration_disconnected',
            'settings_updated',
            'document_uploaded',
            'document_deleted',
            'login',
            'logout',
            'password_reset_requested',
            'email_verified',
            'phone_verified'
        ]
    },
    title: {
        type: String,
        required: true,
        maxlength: 200
    },
    description: {
        type: String,
        maxlength: 500
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    ipAddress: {
        type: String
    },
    userAgent: {
        type: String
    },
    location: {
        country: String,
        city: String,
        region: String
    }
}, {
    timestamps: true
});

// Indexes for better query performance
userActivitySchema.index({ userId: 1, createdAt: -1 });
userActivitySchema.index({ type: 1 });
userActivitySchema.index({ createdAt: -1 });

// TTL index to automatically delete old activities after 6 months
userActivitySchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });

// Static method to log activity
userActivitySchema.statics.logActivity = async function (userId, type, title, description = '', metadata = {}, req = null) {
    try {
        const activityData = {
            userId,
            type,
            title,
            description,
            metadata
        };

        // Extract request information if available
        if (req) {
            activityData.ipAddress = req.ip || req.connection.remoteAddress;
            activityData.userAgent = req.get('User-Agent');

            // You can integrate with a geolocation service here
            // For now, we'll leave location empty
        }

        const activity = new this(activityData);
        await activity.save();
        return activity;
    } catch (error) {
        console.error('Error logging user activity:', error);
        // Don't throw error to avoid breaking the main flow
        return null;
    }
};

// Static method to get user activity summary
userActivitySchema.statics.getActivitySummary = async function (userId, days = 30) {
    try {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        const summary = await this.aggregate([
            {
                $match: {
                    userId: mongoose.Types.ObjectId(userId),
                    createdAt: { $gte: startDate }
                }
            },
            {
                $group: {
                    _id: '$type',
                    count: { $sum: 1 },
                    lastActivity: { $max: '$createdAt' }
                }
            },
            {
                $sort: { count: -1 }
            }
        ]);

        return summary;
    } catch (error) {
        console.error('Error getting activity summary:', error);
        return [];
    }
};

module.exports = mongoose.model('UserActivity', userActivitySchema);
