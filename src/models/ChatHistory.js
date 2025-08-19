/**
 * Chat History Database Model
 * Stores persistent conversation history for chatbot
 */

const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema({
    role: {
        type: String,
        required: true,
        enum: ['user', 'assistant', 'system']
    },
    content: {
        type: String,
        required: true
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    model: {
        type: String,
        default: 'mistral-small-latest'
    }
});

const chatHistorySchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
        index: true
    },
    conversationId: {
        type: String,
        required: true,
        index: true
    },
    messages: [chatMessageSchema],
    createdAt: {
        type: Date,
        default: Date.now
    },
    lastUpdated: {
        type: Date,
        default: Date.now
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Indexes for better performance
chatHistorySchema.index({ userId: 1, conversationId: 1 });
chatHistorySchema.index({ lastUpdated: -1 });

// Update lastUpdated on save
chatHistorySchema.pre('save', function (next) {
    this.lastUpdated = new Date();
    next();
});

// Static method to find or create conversation
chatHistorySchema.statics.findOrCreateConversation = async function (userId, conversationId) {
    let conversation = await this.findOne({ userId, conversationId, isActive: true });

    if (!conversation) {
        conversation = new this({
            userId,
            conversationId,
            messages: []
        });
        await conversation.save();
    }

    return conversation;
};

// Method to add message
chatHistorySchema.methods.addMessage = async function (role, content, model = 'mistral-small-latest') {
    this.messages.push({
        role,
        content,
        timestamp: new Date(),
        model
    });

    // Keep only last 50 messages to prevent excessive storage
    if (this.messages.length > 50) {
        this.messages = this.messages.slice(-50);
    }

    await this.save();
    return this;
};

// Method to clear conversation
chatHistorySchema.methods.clearConversation = async function () {
    this.messages = [];
    this.isActive = false;
    await this.save();
    return this;
};

const ChatHistory = mongoose.model('ChatHistory', chatHistorySchema);

module.exports = ChatHistory;
