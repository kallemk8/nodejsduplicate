/**
 * Enhanced Mistral AI Chatbot Controller
 * Professional implementation with advanced features and persistent chat history
 */

const axios = require('axios');

// Try to load ChatHistory model, but don't fail if MongoDB isn't available
let ChatHistory = null;
try {
    ChatHistory = require('../models/ChatHistory');
    // Silent success - model loaded
} catch (error) {
    console.warn('⚠️ ChatHistory model not available (MongoDB might not be connected):', error.message);
}

class MistralAIChatbotController {
    constructor() {
        this.apiKey = process.env.MISTRAL_API_KEY;
        this.baseURL = 'https://api.mistral.ai/v1';
        this.defaultModel = 'mistral-small-latest';

        if (!this.apiKey) {
            console.warn('⚠️ MISTRAL_API_KEY not found in environment variables');
        }
    }

    // Enhanced message processing with Mistral AI
    sendMessage = async (req, res) => {
        try {
            const {
                message,
                context = {},
                conversationHistory = [],
                features = {}
            } = req.body;

            // Validate input
            if (!message || typeof message !== 'string' || message.trim().length === 0) {
                return res.status(400).json({
                    success: false,
                    error: 'Message is required and must be a non-empty string'
                });
            }

            if (!this.apiKey) {
                return res.status(500).json({
                    success: false,
                    error: 'Mistral AI API key not configured'
                });
            }

            const startTime = Date.now();

            // Build enhanced context for better responses
            const systemContext = this.buildSystemContext(context);

            // Prepare conversation history
            const messages = [
                { role: 'system', content: systemContext },
                ...conversationHistory.slice(-8), // Keep last 8 messages for context
                { role: 'user', content: message.trim() }
            ];

            // Configure request parameters
            const requestConfig = {
                model: features.model || this.defaultModel,
                messages: messages,
                temperature: features.temperature || 0.7,
                max_tokens: features.maxTokens || 1024,
                top_p: features.topP || 0.95
            };

            // Make request to Mistral AI
            const response = await axios.post(
                `${this.baseURL}/chat/completions`,
                requestConfig,
                {
                    headers: {
                        'Authorization': `Bearer ${this.apiKey}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 30000
                }
            );

            const aiResponse = response.data.choices[0].message.content;
            const responseTime = Date.now() - startTime;

            // Save conversation to database if userId and conversationId are provided and ChatHistory is available
            if (ChatHistory && context.userId && context.conversationId) {
                try {
                    const chatHistory = await ChatHistory.findOrCreateConversation(
                        context.userId,
                        context.conversationId
                    );

                    // Add user message and AI response
                    await chatHistory.addMessage('user', message);
                    await chatHistory.addMessage('assistant', aiResponse, requestConfig.model);

                    console.log('💾 Conversation saved to database');
                } catch (dbError) {
                    console.warn('⚠️ Failed to save conversation to database:', dbError.message);
                }
            } else if (context.userId && context.conversationId) {
                console.log('📝 Database not available, conversation not saved');
            }

            // Generate smart suggestions and quick actions
            const suggestions = await this.generateSuggestions(message, aiResponse, context);
            const quickActions = this.generateQuickActions(message, context);

            return res.json({
                success: true,
                data: {
                    message: aiResponse,
                    suggestions: suggestions,
                    quickActions: quickActions,
                    model: requestConfig.model,
                    responseTime: responseTime,
                    timestamp: new Date().toISOString(),
                    conversationId: context.conversationId || 'default'
                }
            });

        } catch (error) {
            console.error('❌ Mistral AI Chat Error:', error.message);

            let errorMessage = 'Failed to process your message. Please try again.';
            let statusCode = 500;

            if (error.response) {
                statusCode = error.response.status;
                if (error.response.status === 401) {
                    errorMessage = 'Invalid API key configuration';
                } else if (error.response.status === 429) {
                    errorMessage = 'Rate limit exceeded. Please wait a moment and try again.';
                } else if (error.response.data?.error?.message) {
                    errorMessage = error.response.data.error.message;
                }
            } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
                errorMessage = 'Unable to connect to Mistral AI service';
            }

            return res.status(statusCode).json({
                success: false,
                error: errorMessage,
                timestamp: new Date().toISOString()
            });
        }
    };

    // Enhanced health check with Mistral AI connectivity test
    healthCheck = async (req, res) => {
        try {
            const startTime = Date.now();

            // Basic service health
            const healthData = {
                service: 'Enhanced Mistral AI Chatbot',
                status: 'operational',
                timestamp: new Date().toISOString(),
                hasApiKey: !!this.apiKey,
                features: [
                    'Context-aware responses',
                    'Smart suggestions',
                    'Quick actions',
                    'Conversation history',
                    'Multi-model support',
                    'Advanced analytics',
                    'Professional UI',
                    'Export functionality'
                ]
            };

            // Test AI service connectivity if API key is available
            if (this.apiKey) {
                try {
                    const testResponse = await axios.get(
                        `${this.baseURL}/models`,
                        {
                            headers: {
                                'Authorization': `Bearer ${this.apiKey}`,
                                'Content-Type': 'application/json'
                            },
                            timeout: 10000
                        }
                    );

                    healthData.aiServiceStatus = 'connected';
                    healthData.availableModels = testResponse.data.data?.length || 0;
                } catch (error) {
                    healthData.aiServiceStatus = 'disconnected';
                    healthData.aiServiceError = error.message;
                }
            } else {
                healthData.aiServiceStatus = 'not_configured';
            }

            healthData.responseTime = `${Date.now() - startTime}ms`;

            return res.json({
                success: true,
                data: healthData
            });

        } catch (error) {
            console.error('❌ Health check error:', error.message);
            return res.status(500).json({
                success: false,
                error: 'Health check failed',
                details: error.message
            });
        }
    };

    // Get available models and configurations
    getModels = async (req, res) => {
        try {
            const models = {
                defaultModel: this.defaultModel,
                availableModels: [
                    {
                        name: 'mistral-small-latest',
                        description: 'Fast and efficient for most conversations'
                    },
                    {
                        name: 'mistral-medium-latest',
                        description: 'Balanced performance and capability'
                    },
                    {
                        name: 'mistral-large-latest',
                        description: 'Most capable model for complex tasks'
                    }
                ],
                features: {
                    maxTokens: { min: 1, max: 4096, default: 1024 },
                    temperature: { min: 0, max: 1, default: 0.7 },
                    topP: { min: 0, max: 1, default: 0.95 }
                }
            };

            return res.json({
                success: true,
                data: models
            });

        } catch (error) {
            console.error('❌ Get models error:', error.message);
            return res.status(500).json({
                success: false,
                error: 'Failed to get model information'
            });
        }
    };

    // Build enhanced system context
    buildSystemContext(context) {
        const baseContext = `You are an intelligent AI assistant for MeetSlot.ai, a professional meeting scheduling platform. 
You help users with scheduling meetings, managing calendars, and providing helpful information about the platform.

Be helpful, professional, and concise. Always aim to provide actionable solutions.`;

        let enhancedContext = baseContext;

        if (context.page) {
            enhancedContext += `\n\nCurrent page: ${context.page}`;
        }

        if (context.userRole) {
            enhancedContext += `\nUser role: ${context.userRole}`;
        }

        if (context.timezone) {
            enhancedContext += `\nUser timezone: ${context.timezone}`;
        }

        enhancedContext += `\n\nCurrent time: ${new Date().toISOString()}`;

        return enhancedContext;
    }

    // Generate smart suggestions for follow-up
    async generateSuggestions(userMessage, aiResponse, context) {
        const suggestions = [];

        const message = userMessage.toLowerCase();

        if (message.includes('schedule') || message.includes('meeting')) {
            suggestions.push(
                'How do I set up calendar integration?',
                'What time zones are supported?',
                'Can I schedule recurring meetings?'
            );
        } else if (message.includes('calendar')) {
            suggestions.push(
                'How do I sync with Google Calendar?',
                'Can I import existing events?',
                'How do I handle conflicts?'
            );
        } else if (message.includes('help') || message.includes('how')) {
            suggestions.push(
                'Show me the quick start guide',
                'What features are available?',
                'How do I invite attendees?'
            );
        } else {
            suggestions.push(
                'Tell me about MeetSlot.ai features',
                'How do I get started?',
                'Schedule a demo meeting'
            );
        }

        return suggestions.slice(0, 3); // Return top 3 suggestions
    }

    // Generate quick action buttons
    generateQuickActions(message, context) {
        const actions = [];

        const msg = message.toLowerCase();

        if (msg.includes('schedule') || msg.includes('meeting')) {
            actions.push(
                { text: '📅 Schedule Now', action: 'schedule' },
                { text: '👥 Invite Others', action: 'invite' }
            );
        }

        if (msg.includes('calendar') || msg.includes('sync')) {
            actions.push(
                { text: '🔗 Connect Calendar', action: 'connect_calendar' }
            );
        }

        if (msg.includes('help') || actions.length === 0) {
            actions.push(
                { text: '📚 View Guide', action: 'guide' },
                { text: '🎯 Quick Tour', action: 'tour' }
            );
        }

        return actions.slice(0, 2); // Return top 2 actions
    }

    // Get conversation history for a user
    getConversationHistory = async (req, res) => {
        try {
            const { userId } = req.params;

            if (!userId) {
                return res.status(400).json({
                    success: false,
                    error: 'User ID is required'
                });
            }

            if (!ChatHistory) {
                return res.json({
                    success: true,
                    data: {
                        conversationId: null,
                        messages: [],
                        messageCount: 0,
                        note: 'Database not available, no history stored'
                    }
                });
            }

            // Find the most recent active conversation for this user
            const conversation = await ChatHistory.findOne({
                userId,
                isActive: true
            }).sort({ lastUpdated: -1 });

            if (!conversation) {
                return res.json({
                    success: true,
                    data: {
                        conversationId: null,
                        messages: [],
                        messageCount: 0
                    }
                });
            }

            return res.json({
                success: true,
                data: {
                    conversationId: conversation.conversationId,
                    messages: conversation.messages,
                    messageCount: conversation.messages.length,
                    lastUpdated: conversation.lastUpdated
                }
            });

        } catch (error) {
            console.error('❌ Get conversation history error:', error.message);
            return res.status(500).json({
                success: false,
                error: 'Failed to retrieve conversation history'
            });
        }
    };

    // Save conversation history
    saveConversationHistory = async (req, res) => {
        try {
            const { userId, conversationId, messages, lastUpdated } = req.body;

            if (!userId || !conversationId) {
                return res.status(400).json({
                    success: false,
                    error: 'User ID and conversation ID are required'
                });
            }

            if (!ChatHistory) {
                return res.json({
                    success: true,
                    data: {
                        conversationId: conversationId,
                        messageCount: 0,
                        lastUpdated: new Date().toISOString(),
                        note: 'Database not available, history not saved'
                    }
                });
            }

            const conversation = await ChatHistory.findOrCreateConversation(userId, conversationId);

            if (messages && Array.isArray(messages)) {
                conversation.messages = messages;
                await conversation.save();
            }

            return res.json({
                success: true,
                data: {
                    conversationId: conversation.conversationId,
                    messageCount: conversation.messages.length,
                    lastUpdated: conversation.lastUpdated
                }
            });

        } catch (error) {
            console.error('❌ Save conversation history error:', error.message);
            return res.status(500).json({
                success: false,
                error: 'Failed to save conversation history'
            });
        }
    };

    // Clear conversation history for a user
    clearConversationHistory = async (req, res) => {
        try {
            const { userId } = req.params;

            if (!userId) {
                return res.status(400).json({
                    success: false,
                    error: 'User ID is required'
                });
            }

            if (!ChatHistory) {
                return res.json({
                    success: true,
                    data: {
                        message: 'Database not available, no history to clear',
                        clearedConversations: 0
                    }
                });
            }

            // Find and clear all active conversations for this user
            const conversations = await ChatHistory.find({
                userId,
                isActive: true
            });

            for (const conversation of conversations) {
                await conversation.clearConversation();
            }

            console.log(`🗑️ Cleared conversation history for user: ${userId}`);

            return res.json({
                success: true,
                data: {
                    message: 'Conversation history cleared successfully',
                    clearedConversations: conversations.length
                }
            });

        } catch (error) {
            console.error('❌ Clear conversation history error:', error.message);
            return res.status(500).json({
                success: false,
                error: 'Failed to clear conversation history'
            });
        }
    };
}
// Create and export controller instance
const chatbotController = new MistralAIChatbotController();

module.exports = {
    sendMessage: chatbotController.sendMessage,
    healthCheck: chatbotController.healthCheck,
    getModels: chatbotController.getModels,
    getConversationHistory: chatbotController.getConversationHistory,
    saveConversationHistory: chatbotController.saveConversationHistory,
    clearConversationHistory: chatbotController.clearConversationHistory
};
