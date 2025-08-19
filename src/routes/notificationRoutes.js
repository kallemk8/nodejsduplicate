const express = require('express');
const router = express.Router();
const notificationService = require('../services/notificationService');
const auth = require('../middleware/auth');
const { body, validationResult, query } = require('express-validator');

// @desc    Get user notifications
// @route   GET /api/v1/notifications
// @access  Private
router.get('/',
    auth,
    [
        query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
        query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
        query('isRead').optional().isBoolean().withMessage('isRead must be boolean'),
        query('type').optional().isString().withMessage('Type must be string'),
        query('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority')
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const {
                page = 1,
                limit = 10,
                isRead,
                type,
                priority
            } = req.query;

            const options = {
                page: parseInt(page),
                limit: parseInt(limit)
            };

            if (isRead !== undefined) {
                options.isRead = isRead === 'true';
            }
            if (type) options.type = type;
            if (priority) options.priority = priority;

            const result = await notificationService.getNotifications(req.user._id, options);

            res.json({
                success: true,
                data: result.notifications,
                pagination: result.pagination,
                unreadCount: result.unreadCount
            });

        } catch (error) {
            next(error);
        }
    }
);

// @desc    Create notification
// @route   POST /api/v1/notifications
// @access  Private
router.post('/',
    auth,
    [
        body('title').trim().notEmpty().withMessage('Title is required'),
        body('message').trim().notEmpty().withMessage('Message is required'),
        body('type').isIn([
            'meeting_created', 'meeting_booked', 'meeting_cancelled', 'meeting_rescheduled',
            'meeting_reminder', 'event_created', 'event_updated', 'event_cancelled',
            'profile_updated', 'integration_connected', 'integration_disconnected',
            'meeting_type_created', 'meeting_type_updated', 'calendar_synced',
            'system_announcement', 'booking_confirmation', 'reminder_sent'
        ]).withMessage('Invalid notification type'),
        body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
        body('actionUrl').optional().isString().withMessage('Action URL must be string'),
        body('data').optional().isObject().withMessage('Data must be object')
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const notificationData = {
                userId: req.user._id,
                ...req.body,
                source: 'user'
            };

            const notification = await notificationService.createNotification(notificationData);

            res.status(201).json({
                success: true,
                message: 'Notification created successfully',
                data: notification
            });

        } catch (error) {
            next(error);
        }
    }
);

// @desc    Mark notification as read
// @route   PUT /api/v1/notifications/:id/read
// @access  Private
router.put('/:id/read',
    auth,
    async (req, res, next) => {
        try {
            const notification = await notificationService.markAsRead(req.params.id, req.user._id);

            res.json({
                success: true,
                message: 'Notification marked as read',
                data: notification
            });

        } catch (error) {
            if (error.message === 'Notification not found') {
                return res.status(404).json({
                    success: false,
                    message: 'Notification not found'
                });
            }
            next(error);
        }
    }
);

// @desc    Mark all notifications as read
// @route   PUT /api/v1/notifications/mark-all-read
// @access  Private
router.put('/mark-all-read',
    auth,
    async (req, res, next) => {
        try {
            await notificationService.markAllAsRead(req.user._id);

            res.json({
                success: true,
                message: 'All notifications marked as read'
            });

        } catch (error) {
            next(error);
        }
    }
);

// @desc    Delete notification
// @route   DELETE /api/v1/notifications/:id
// @access  Private
router.delete('/:id',
    auth,
    async (req, res, next) => {
        try {
            await notificationService.deleteNotification(req.params.id, req.user._id);

            res.json({
                success: true,
                message: 'Notification deleted successfully'
            });

        } catch (error) {
            if (error.message === 'Notification not found') {
                return res.status(404).json({
                    success: false,
                    message: 'Notification not found'
                });
            }
            next(error);
        }
    }
);

// @desc    Get notification statistics
// @route   GET /api/v1/notifications/stats
// @access  Private
router.get('/stats',
    auth,
    async (req, res, next) => {
        try {
            const stats = await notificationService.getNotificationStats(req.user._id);

            res.json({
                success: true,
                data: stats
            });

        } catch (error) {
            next(error);
        }
    }
);

// @desc    Get unread count
// @route   GET /api/v1/notifications/unread-count
// @access  Private
router.get('/unread-count',
    auth,
    async (req, res, next) => {
        try {
            const count = await notificationService.getNotifications(req.user._id, {
                page: 1,
                limit: 1,
                isRead: false
            });

            res.json({
                success: true,
                unreadCount: count.unreadCount
            });

        } catch (error) {
            next(error);
        }
    }
);

// @desc    Send email notification for event update
// @route   POST /api/v1/notifications/email/event-update
// @access  Private
router.post('/email/event-update',
    auth,
    [
        body('type').equals('event_update').withMessage('Type must be event_update'),
        body('eventData').isObject().withMessage('Event data is required'),
        body('eventData.title').notEmpty().withMessage('Event title is required'),
        body('eventData.attendees').isArray().withMessage('Attendees must be an array'),
        body('changes').optional().isObject().withMessage('Changes must be an object')
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const { eventData, changes } = req.body;
            const userId = req.user._id;

            // Import email service
            const EmailService = require('../services/emailService');
            const emailService = new EmailService();

            // Prepare all email recipients (attendees + organizer)
            const allRecipients = [];

            // Add all attendees to recipients list
            if (eventData.attendees && eventData.attendees.length > 0) {
                eventData.attendees.forEach(attendee => {
                    const email = typeof attendee === 'string' ? attendee : attendee.email;
                    if (email) {
                        allRecipients.push({
                            email: email,
                            name: attendee.name || email.split('@')[0],
                            type: 'attendee'
                        });
                    }
                });
            }

            // Add organizer to recipients list
            allRecipients.push({
                email: req.user.email,
                name: req.user.name || 'Event Organizer',
                type: 'organizer'
            });

            // Send email notifications to all recipients (attendees + organizer)
            const emailPromises = allRecipients.map(async (recipient) => {
                try {
                    await emailService.sendEventUpdateNotification({
                        recipientEmail: recipient.email,
                        recipientName: recipient.name,
                        eventData,
                        changes,
                        organizerName: req.user.name || 'Event Organizer',
                        isOrganizer: recipient.type === 'organizer'
                    });
                    return { email: recipient.email, type: recipient.type, status: 'sent' };
                } catch (error) {
                    console.error(`Failed to send email to ${recipient.email} (${recipient.type}):`, error.message);
                    return { email: recipient.email, type: recipient.type, status: 'failed', error: error.message };
                }
            });

            const emailResults = await Promise.all(emailPromises);
            const successCount = emailResults.filter(r => r && r.status === 'sent').length;
            const failedCount = emailResults.filter(r => r && r.status === 'failed').length;
            const attendeeCount = emailResults.filter(r => r && r.type === 'attendee' && r.status === 'sent').length;
            const organizerNotified = emailResults.some(r => r && r.type === 'organizer' && r.status === 'sent');

            res.json({
                success: true,
                message: `Event update notifications sent to ${attendeeCount} attendees${organizerNotified ? ' and organizer' : ''}`,
                results: {
                    total: emailResults.filter(r => r).length,
                    sent: successCount,
                    failed: failedCount,
                    attendeesNotified: attendeeCount,
                    organizerNotified: organizerNotified,
                    details: emailResults.filter(r => r)
                }
            });

        } catch (error) {
            next(error);
        }
    }
);

// @desc    Send email notification for meeting type update
// @route   POST /api/v1/notifications/email/meeting-type-update
// @access  Private
router.post('/email/meeting-type-update',
    auth,
    [
        body('type').equals('meeting_type_update').withMessage('Type must be meeting_type_update'),
        body('meetingTypeData').isObject().withMessage('Meeting type data is required'),
        body('meetingTypeData.name').notEmpty().withMessage('Meeting type name is required'),
        body('changes').optional().isObject().withMessage('Changes must be an object')
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const { meetingTypeData, changes } = req.body;
            const userId = req.user._id;

            // Import email service
            const EmailService = require('../services/emailService');
            const emailService = new EmailService();

            // Send email notification to the organizer
            try {
                await emailService.sendMeetingTypeUpdateNotification({
                    recipientEmail: req.user.email,
                    recipientName: req.user.name || 'User',
                    meetingTypeData,
                    changes
                });

                res.json({
                    success: true,
                    message: 'Meeting type update notification sent successfully'
                });
            } catch (error) {
                console.error('Failed to send meeting type update email:', error.message);
                res.status(500).json({
                    success: false,
                    message: 'Failed to send email notification',
                    error: error.message
                });
            }

        } catch (error) {
            next(error);
        }
    }
);

// @desc    Send email notification for meeting type status change
// @route   POST /api/v1/notifications/email/meeting-type-status
// @access  Private
router.post('/email/meeting-type-status',
    auth,
    [
        body('type').equals('meeting_type_status_change').withMessage('Type must be meeting_type_status_change'),
        body('meetingTypeData').isObject().withMessage('Meeting type data is required'),
        body('meetingTypeData.name').notEmpty().withMessage('Meeting type name is required'),
        body('statusChange').isObject().withMessage('Status change data is required')
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const { meetingTypeData, statusChange } = req.body;
            const userId = req.user._id;

            // Import email service
            const EmailService = require('../services/emailService');
            const emailService = new EmailService();

            // Send email notification to the organizer
            try {
                await emailService.sendMeetingTypeStatusNotification({
                    recipientEmail: req.user.email,
                    recipientName: req.user.name || 'User',
                    meetingTypeData,
                    statusChange
                });

                res.json({
                    success: true,
                    message: `Meeting type ${statusChange.action} notification sent successfully`
                });
            } catch (error) {
                console.error('Failed to send meeting type status email:', error.message);
                res.status(500).json({
                    success: false,
                    message: 'Failed to send email notification',
                    error: error.message
                });
            }

        } catch (error) {
            next(error);
        }
    }
);

module.exports = router;
