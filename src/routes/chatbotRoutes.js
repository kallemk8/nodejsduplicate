/**
 * Enhanced Chatbot Routes - Mistral AI Backend API endpoints with persistent history
 */

const express = require('express');
const router = express.Router();
const chatbotController = require('../controllers/chatbotController');

// POST /api/v1/chatbot/message - Send message to Mistral AI
router.post('/message', chatbotController.sendMessage);

// GET /api/v1/chatbot/health - Enhanced health check with Mistral AI connectivity
router.get('/health', chatbotController.healthCheck);

// GET /api/v1/chatbot/models - Get available AI models and configurations
router.get('/models', chatbotController.getModels);

// GET /api/v1/chatbot/history/:userId - Get conversation history for a user
router.get('/history/:userId', chatbotController.getConversationHistory);

// POST /api/v1/chatbot/history - Save conversation history
router.post('/history', chatbotController.saveConversationHistory);

// DELETE /api/v1/chatbot/history/:userId - Clear conversation history for a user
router.delete('/history/:userId', chatbotController.clearConversationHistory);

module.exports = router;
