const mongoose = require('mongoose');

const newsletterSchema = new mongoose.Schema({
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
    },
    name: {
        type: String,
        trim: true,
        maxlength: [100, 'Name cannot exceed 100 characters']
    },
    preferences: {
        type: [String],
        default: ['weekly_tips', 'feature_updates'],
        enum: ['weekly_tips', 'feature_updates', 'product_news', 'case_studies', 'webinars']
    },
    subscribedAt: {
        type: Date,
        default: Date.now
    },
    resubscribedAt: {
        type: Date
    },
    unsubscribedAt: {
        type: Date
    },
    isActive: {
        type: Boolean,
        default: true
    },
    source: {
        type: String,
        default: 'Website',
        enum: ['Website', 'API', 'Import', 'Registration']
    },
    emailVerified: {
        type: Boolean,
        default: false
    },
    verificationToken: {
        type: String
    },
    lastEmailSent: {
        type: Date
    },
    emailsSent: {
        type: Number,
        default: 0
    },
    openRate: {
        type: Number,
        default: 0
    },
    clickRate: {
        type: Number,
        default: 0
    },
    tags: [{
        type: String,
        trim: true
    }],
    metadata: {
        userAgent: String,
        ipAddress: String,
        referrer: String
    }
}, {
    timestamps: true
});

// Index for better query performance
newsletterSchema.index({ email: 1, isActive: 1 });
newsletterSchema.index({ subscribedAt: -1 });
newsletterSchema.index({ preferences: 1 });

// Virtual for subscription status
newsletterSchema.virtual('subscriptionStatus').get(function () {
    if (this.isActive) {
        return 'active';
    }
    return 'unsubscribed';
});

// Method to generate verification token
newsletterSchema.methods.generateVerificationToken = function () {
    const crypto = require('crypto');
    this.verificationToken = crypto.randomBytes(32).toString('hex');
    return this.verificationToken;
};

// Method to verify email
newsletterSchema.methods.verifyEmail = function () {
    this.emailVerified = true;
    this.verificationToken = undefined;
    return this.save();
};

// Method to update preferences
newsletterSchema.methods.updatePreferences = function (newPreferences) {
    this.preferences = newPreferences;
    return this.save();
};

// Method to track email activity
newsletterSchema.methods.trackEmailSent = function () {
    this.emailsSent += 1;
    this.lastEmailSent = new Date();
    return this.save();
};

// Static method to get active subscribers
newsletterSchema.statics.getActiveSubscribers = function () {
    return this.find({ isActive: true, emailVerified: true });
};

// Static method to get subscribers by preference
newsletterSchema.statics.getSubscribersByPreference = function (preference) {
    return this.find({
        isActive: true,
        emailVerified: true,
        preferences: preference
    });
};

module.exports = mongoose.model('Newsletter', newsletterSchema);
