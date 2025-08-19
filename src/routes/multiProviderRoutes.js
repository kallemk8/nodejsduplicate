/**
 * Multi-Provider Meeting Routes
 * Handles creating meetings across multiple video conferencing providers
 */

const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/config');
const User = require('../models/User');
const { createMultiProviderMeeting } = require('../controllers/multiProviderMeetingController');
const authMiddleware = require('../middleware/authMiddleware');

// Create optional auth middleware for endpoints that should work with or without auth
const optionalAuth = async (req, res, next) => {
    // Extract token without failing if not present
    let token = null;

    // Check Authorization header
    const authHeader = req.header('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.replace('Bearer ', '').trim();
    }

    // Check cookies
    if (!token && req.headers.cookie) {
        const cookies = {};
        req.headers.cookie.split(';').forEach(cookie => {
            const parts = cookie.trim().split('=');
            if (parts.length === 2) {
                cookies[parts[0]] = decodeURIComponent(parts[1]);
            }
        });

        if (cookies.authToken) {
            token = cookies.authToken.trim();
        }
    }

    // If no token, skip auth but continue
    if (!token) {
        console.log('🔍 No auth token found, continuing as unauthenticated request');
        req.user = null;
        return next();
    }

    try {
        // Try to verify token and find user
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await User.findById(decoded.id);

        if (user) {
            // Set authenticated user
            req.user = user;
            console.log(`👤 User authenticated: ${user.email}`);
        } else {
            // No user found, but continue as unauthenticated
            req.user = null;
            console.log('⚠️ Auth token valid but user not found');
        }
    } catch (error) {
        // Auth failed, but continue as unauthenticated
        req.user = null;
        console.log('⚠️ Optional auth failed:', error.message);
    }

    // Always continue to the next middleware
    next();
};

/**
 * @route   POST /api/v1/multi-provider/meetings
 * @desc    Create meeting across multiple providers
 * @access  Private
 */
router.post('/meetings',
    authMiddleware,
    [
        body('title').optional().trim(),
        body('description').optional().trim(),
        body('startTime').notEmpty().withMessage('Start time is required'),
        body('duration').optional().isInt({ min: 5 }).withMessage('Duration must be at least 5 minutes'),
        body('timezone').optional().trim(),
        body('organizerId').notEmpty().withMessage('Organizer ID is required'),
        body('meetingTypeId').optional(),
        body('attendees').optional().isArray().withMessage('Attendees must be an array'),
        body('attendees.*.email').optional().isEmail().withMessage('Valid attendee email is required'),
        body('attendees.*.name').optional().trim(),
        body('useSpecificProviders').optional().isBoolean(),
        body('providers').optional().isArray().withMessage('Providers must be an array')
    ],
    createMultiProviderMeeting
);

/**
 * @route   GET /api/v1/multi-provider/status
 * @desc    Get status of all connected providers
 * @access  Public (but shows more details when authenticated)
 */
router.get('/status',
    optionalAuth,
    async (req, res) => {
        try {
            const videoProviderManager = require('../services/videoProviderManager');
            const providerStatuses = await videoProviderManager.getAllProviderStatuses();

            // Provide less sensitive data for unauthenticated requests
            if (!req.user) {
                return res.json({
                    success: true,
                    data: {
                        activeProvider: videoProviderManager.getProviderConfig().activeProvider,
                        availableProviders: videoProviderManager.supportedProviders,
                        initialized: videoProviderManager.isInitialized
                    },
                    message: 'Authenticated users receive more detailed provider status information'
                });
            }

            // Provide full data for authenticated users
            res.json({
                success: true,
                data: {
                    providers: providerStatuses,
                    activeProvider: videoProviderManager.getProviderConfig().activeProvider,
                    connectedProviders: videoProviderManager.connectedProviders,
                    user: {
                        id: req.user._id,
                        email: req.user.email,
                        name: req.user.firstName + ' ' + req.user.lastName
                    }
                }
            });
        } catch (error) {
            console.error('Error getting provider statuses:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get provider statuses'
            });
        }
    }
);

/**
 * @route   GET /api/v1/multi-provider/example
 * @desc    Example endpoint showing multi-provider meeting creation
 * @access  Public
 */
router.get('/example', async (req, res) => {
    try {
        const videoProviderManager = require('../services/videoProviderManager');

        // Get sample meeting data from query params or use defaults
        const meetingData = {
            topic: req.query.topic || 'Example Multi-Provider Meeting',
            startTime: req.query.startTime || new Date(Date.now() + 60 * 60 * 1000).toISOString(), // 1 hour from now
            duration: parseInt(req.query.duration) || 30,
            timezone: req.query.timezone || 'UTC',
            attendees: [
                {
                    email: req.query.email || 'example@meetslot.ai',
                    name: req.query.name || 'Example Attendee'
                }
            ]
        };

        res.json({
            success: true,
            message: 'This is an example of the multi-provider meeting API',
            data: {
                endpoint: '/api/v1/multi-provider/meetings',
                method: 'POST',
                sampleRequest: {
                    title: meetingData.topic,
                    startTime: meetingData.startTime,
                    duration: meetingData.duration,
                    timezone: meetingData.timezone,
                    attendees: meetingData.attendees,
                    organizerId: '123456789012345678901234', // Replace with actual organizer ID
                },
                sampleResponse: {
                    success: true,
                    message: 'Meetings created successfully',
                    data: {
                        meeting: {
                            id: '123456789012345678901234',
                            title: meetingData.topic,
                            startTime: meetingData.startTime,
                            endTime: new Date(new Date(meetingData.startTime).getTime() + meetingData.duration * 60000).toISOString(),
                            duration: meetingData.duration,
                            attendees: meetingData.attendees
                        },
                        meetingLinks: [
                            {
                                provider: 'zoom',
                                providerName: 'Zoom',
                                joinUrl: 'https://zoom.us/j/1234567890',
                                eventId: 'abc123'
                            },
                            {
                                provider: 'google',
                                providerName: 'Google Meet',
                                joinUrl: 'https://meet.google.com/abc-defg-hij',
                                eventId: 'def456'
                            }
                        ],
                        primaryLink: 'https://zoom.us/j/1234567890'
                    }
                },
                note: 'Make a POST request to /api/v1/multi-provider/meetings with your actual meeting data'
            }
        });
    } catch (error) {
        console.error('Error in example endpoint:', error);
        res.status(500).json({
            success: false,
            message: 'Error in example endpoint'
        });
    }
});

module.exports = router;
