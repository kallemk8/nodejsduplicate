const mongoose = require('mongoose');

const userIntegrationsSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    integrationType: {
        type: String,
        required: true,
        enum: ['zoom', 'google_meet', 'outlook', 'gmail', 'vitelglobal', 'teams', 'video_conferencing']
    },
    connected: {
        type: Boolean,
        default: false
    },
    status: {
        type: String,
        enum: ['active', 'inactive', 'error'],
        default: 'inactive'
    },
    email: {
        type: String,
        validate: {
            validator: function (email) {
                if (!email) return true; // Optional field
                return /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/.test(email);
            },
            message: 'Please provide a valid email'
        }
    },
    accessToken: {
        type: String,
        select: false
    },
    refreshToken: {
        type: String,
        select: false
    },
    tokenExpiresAt: {
        type: Date
    },
    config: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    connectedAt: {
        type: Date
    },
    lastSync: {
        type: Date
    },
    lastError: {
        message: String,
        timestamp: Date,
        code: String
    }
}, {
    timestamps: true
});

// Compound index to ensure unique integration per user
userIntegrationsSchema.index({ userId: 1, integrationType: 1 }, { unique: true });

// Index for better query performance
userIntegrationsSchema.index({ userId: 1 });
userIntegrationsSchema.index({ status: 1 });
userIntegrationsSchema.index({ connected: 1 });

// Method to update connection status
userIntegrationsSchema.methods.updateConnectionStatus = function (connected, status = null) {
    this.connected = connected;
    if (status) this.status = status;
    if (connected) {
        this.connectedAt = new Date();
        this.lastError = undefined;
    }
    return this.save();
};

// Method to update tokens
userIntegrationsSchema.methods.updateTokens = function (accessToken, refreshToken = null, expiresIn = null) {
    this.accessToken = accessToken;
    if (refreshToken) this.refreshToken = refreshToken;
    if (expiresIn) {
        this.tokenExpiresAt = new Date(Date.now() + (expiresIn * 1000));
    }
    return this.save();
};

// Method to record error
userIntegrationsSchema.methods.recordError = function (error) {
    this.lastError = {
        message: error.message,
        timestamp: new Date(),
        code: error.code || 'UNKNOWN_ERROR'
    };
    this.status = 'error';
    return this.save();
};

// Method to update last sync
userIntegrationsSchema.methods.updateLastSync = function () {
    this.lastSync = new Date();
    return this.save();
};

// Static method to get user's integrations
userIntegrationsSchema.statics.getUserIntegrations = async function (userId) {
    const integrations = await this.find({ userId }).select('-accessToken -refreshToken');

    // Return all possible integrations with their status
    const allIntegrations = [
        {
            id: 'zoom',
            name: 'Zoom',
            type: 'video_conferencing',
            description: 'Create and manage Zoom meetings'
        },
        {
            id: 'google_meet',
            name: 'Google Meet',
            type: 'video_conferencing',
            description: 'Integrate with Google Meet and Calendar'
        },
        {
            id: 'outlook',
            name: 'Microsoft Outlook',
            type: 'calendar',
            description: 'Sync with Outlook Calendar'
        },
        {
            id: 'gmail',
            name: 'Gmail',
            type: 'email',
            description: 'Send emails through Gmail'
        },
        {
            id: 'vitelglobal',
            name: 'VitelGlobal Meet',
            type: 'video_conferencing',
            description: 'Professional video conferencing solution'
        },
        {
            id: 'teams',
            name: 'Microsoft Teams',
            type: 'video_conferencing',
            description: 'Create and manage Teams meetings'
        }
    ];

    return allIntegrations.map(integration => {
        const userIntegration = integrations.find(ui => ui.integrationType === integration.id);
        return {
            ...integration,
            connected: userIntegration ? userIntegration.connected : false,
            status: userIntegration ? userIntegration.status : 'available',
            email: userIntegration ? userIntegration.email : null,
            connectedAt: userIntegration ? userIntegration.connectedAt : null,
            lastSync: userIntegration ? userIntegration.lastSync : null,
            config: userIntegration ? userIntegration.config : {},
            lastError: userIntegration ? userIntegration.lastError : null
        };
    });
};

module.exports = mongoose.model('UserIntegrations', userIntegrationsSchema);
