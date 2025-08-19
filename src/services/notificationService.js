const Notification = require('../models/Notification');
const { EventEmitter } = require('events');
const mongoose = require('mongoose');

class NotificationService extends EventEmitter {
    constructor() {
        super();
    }

    // Send real-time notification to connected clients via Socket.io
    sendRealTimeNotification(userId, notification) {
        try {
            // Use global io instance if available
            if (global.io) {
                // Send to user-specific room
                global.io.to(`user_${userId}`).emit('newNotification', notification);
                console.log(`📨 Real-time notification sent to user ${userId} via Socket.io`);
            } else {
                console.warn('⚠️ Socket.io not available for real-time notification');
            }
        } catch (error) {
            console.error('❌ Failed to send real-time notification:', error);
        }
    }

    // Create and send notification
    async createNotification(data) {
        try {
            const notification = new Notification(data);
            await notification.save();

            // Send real-time notification
            this.sendRealTimeNotification(data.userId, notification);

            // Emit event for other services
            this.emit('notificationCreated', notification);

            console.log(`✅ Notification created: ${notification.title} for user ${data.userId}`);
            return notification;
        } catch (error) {
            console.error('❌ Error creating notification:', error);
            throw error;
        }
    }

    // Get notifications for user
    async getNotifications(userId, options = {}) {
        const {
            page = 1,
            limit = 10,
            isRead = undefined,
            type = undefined,
            priority = undefined
        } = options;

        const query = { userId };

        if (isRead !== undefined) {
            query.isRead = isRead;
        }
        if (type) {
            query.type = type;
        }
        if (priority) {
            query.priority = priority;
        }

        const notifications = await Notification.find(query)
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .lean();

        const total = await Notification.countDocuments(query);
        const unreadCount = await Notification.getUnreadCountForUser(userId);

        return {
            notifications,
            pagination: {
                current: page,
                pages: Math.ceil(total / limit),
                total,
                limit
            },
            unreadCount
        };
    }

    // Mark notification as read
    async markAsRead(notificationId, userId) {
        const notification = await Notification.findOne({
            _id: notificationId,
            userId: userId
        });

        if (!notification) {
            throw new Error('Notification not found');
        }

        if (!notification.isRead) {
            await notification.markAsRead();

            // Send real-time update
            this.sendRealTimeNotification(userId, {
                type: 'notification_read',
                notificationId: notificationId
            });
        }

        return notification;
    }

    // Mark all notifications as read for user
    async markAllAsRead(userId) {
        await Notification.markAllAsReadForUser(userId);

        // Send real-time update
        this.sendRealTimeNotification(userId, {
            type: 'all_notifications_read'
        });

        return { success: true };
    }

    // Delete notification
    async deleteNotification(notificationId, userId) {
        const result = await Notification.deleteOne({
            _id: notificationId,
            userId: userId
        });

        if (result.deletedCount === 0) {
            throw new Error('Notification not found');
        }

        // Send real-time update
        this.sendRealTimeNotification(userId, {
            type: 'notification_deleted',
            notificationId: notificationId
        });

        return { success: true };
    }

    // Activity-specific notification methods
    async sendMeetingCreated(userId, meetingData) {
        return this.createNotification({
            userId,
            type: 'meeting_created',
            title: 'Meeting Created Successfully! 🎉',
            message: `Your meeting "${meetingData.title}" has been created and is ready for bookings.`,
            data: {
                meetingId: meetingData._id,
                meetingTitle: meetingData.title,
                date: meetingData.date,
                time: meetingData.time,
                duration: meetingData.duration
            },
            actionUrl: `/meetings/${meetingData._id}`,
            priority: 'medium'
        });
    }

    async sendMeetingBooked(userId, bookingData) {
        return this.createNotification({
            userId,
            type: 'meeting_booked',
            title: 'New Meeting Booked! 📅',
            message: `${bookingData.guestName} has booked a meeting: "${bookingData.meetingTitle}"`,
            data: {
                meetingId: bookingData.meetingId,
                guestName: bookingData.guestName,
                guestEmail: bookingData.guestEmail,
                scheduledAt: bookingData.scheduledAt
            },
            priority: 'high',
            actionRequired: true,
            actionUrl: `/meetings/${bookingData.meetingId}`,
            source: 'user'
        });
    }

    async sendMeetingCancelled(userId, cancellationData) {
        return this.createNotification({
            userId,
            type: 'meeting_cancelled',
            title: 'Meeting Cancelled ❌',
            message: `Meeting "${cancellationData.meetingTitle}" has been cancelled.`,
            data: {
                meetingId: cancellationData.meetingId,
                reason: cancellationData.reason,
                cancelledBy: cancellationData.cancelledBy
            },
            priority: 'high',
            actionUrl: `/meetings`,
            source: 'user'
        });
    }

    async sendMeetingRescheduled(userId, rescheduleData) {
        return this.createNotification({
            userId,
            type: 'meeting_rescheduled',
            title: 'Meeting Rescheduled 🔄',
            message: `Meeting "${rescheduleData.meetingTitle}" has been rescheduled.`,
            data: {
                meetingId: rescheduleData.meetingId,
                oldDate: rescheduleData.oldDate,
                newDate: rescheduleData.newDate,
                reason: rescheduleData.reason
            },
            priority: 'high',
            actionUrl: `/dashboard/meetings/${rescheduleData.meetingId}`,
            source: 'user'
        });
    }

    async sendEventCreated(userId, eventData) {
        return this.createNotification({
            userId,
            type: 'event_created',
            title: 'Event Created Successfully! 🎯',
            message: `Your event "${eventData.title}" has been created with ${eventData.attendees?.length || 0} attendees.`,
            data: {
                eventId: eventData._id,
                eventTitle: eventData.title,
                eventDate: eventData.date,
                attendeesCount: eventData.attendees?.length || 0
            },
            priority: 'medium',
            actionUrl: `/dashboard/events/${eventData._id}`,
            source: 'user'
        });
    }

    async sendProfileUpdated(userId, updateData) {
        return this.createNotification({
            userId,
            type: 'profile_updated',
            title: 'Profile Updated Successfully! ✅',
            message: 'Your profile information has been updated.',
            data: {
                updatedFields: updateData.updatedFields || [],
                timestamp: new Date()
            },
            priority: 'low',
            actionUrl: '/profile',
            source: 'user'
        });
    }

    async sendIntegrationConnected(userId, integrationData) {
        return this.createNotification({
            userId,
            type: 'integration_connected',
            title: `${integrationData.name} Connected! 🔗`,
            message: `Your ${integrationData.name} integration is now active and ready to use.`,
            data: {
                integrationType: integrationData.type,
                integrationName: integrationData.name,
                connectedAt: new Date()
            },
            priority: 'medium',
            actionUrl: '/profile#integrations',
            source: 'integration'
        });
    }

    async sendIntegrationDisconnected(userId, integrationData) {
        return this.createNotification({
            userId,
            type: 'integration_disconnected',
            title: `${integrationData.name} Disconnected 🔌`,
            message: `Your ${integrationData.name} integration has been disconnected.`,
            data: {
                integrationType: integrationData.type,
                integrationName: integrationData.name,
                disconnectedAt: new Date()
            },
            priority: 'medium',
            actionUrl: '/profile#integrations',
            source: 'integration'
        });
    }

    async sendMeetingTypeCreated(userId, meetingTypeData) {
        return this.createNotification({
            userId,
            type: 'meeting_type_created',
            title: 'Meeting Type Created! 🎉',
            message: `"${meetingTypeData.name}" is now available for booking.`,
            data: {
                meetingTypeId: meetingTypeData._id,
                meetingTypeName: meetingTypeData.name,
                duration: meetingTypeData.defaultDuration || meetingTypeData.duration,
                bookingLink: meetingTypeData.bookingLink
            },
            priority: 'medium',
            actionUrl: `/meetings/${meetingTypeData._id}`,
            source: 'user'
        });
    }

    async sendMeetingReminder(userId, reminderData) {
        return this.createNotification({
            userId,
            type: 'meeting_reminder',
            title: `Meeting Reminder: ${reminderData.meetingTitle} ⏰`,
            message: `Your meeting is starting in ${reminderData.timeUntil}.`,
            data: {
                meetingId: reminderData.meetingId,
                meetingTitle: reminderData.meetingTitle,
                scheduledAt: reminderData.scheduledAt,
                meetingLink: reminderData.meetingLink
            },
            priority: 'urgent',
            actionRequired: true,
            actionUrl: reminderData.meetingLink || `/dashboard/meetings/${reminderData.meetingId}`,
            expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000), // Expire in 2 hours
            source: 'system'
        });
    }

    async sendCalendarSynced(userId, syncData) {
        return this.createNotification({
            userId,
            type: 'calendar_synced',
            title: 'Calendar Synced Successfully! 📅',
            message: `${syncData.eventsCount} events synced with your ${syncData.provider} calendar.`,
            data: {
                provider: syncData.provider,
                eventsCount: syncData.eventsCount,
                syncedAt: new Date()
            },
            priority: 'low',
            actionUrl: '/dashboard/calendar',
            source: 'integration'
        });
    }

    async sendSystemAnnouncement(userId, announcementData) {
        return this.createNotification({
            userId,
            type: 'system_announcement',
            title: announcementData.title,
            message: announcementData.message,
            data: announcementData.data || {},
            priority: announcementData.priority || 'medium',
            actionUrl: announcementData.actionUrl,
            expiresAt: announcementData.expiresAt,
            source: 'system'
        });
    }

    async sendLoginSuccess(userId, loginData) {
        return this.createNotification({
            userId,
            type: 'system_announcement',
            title: '👋 Welcome Back!',
            message: 'You have successfully logged in to Calendit.AI',
            data: {
                ipAddress: loginData.ipAddress,
                userAgent: loginData.userAgent,
                timestamp: loginData.timestamp
            },
            priority: 'low',
            source: 'system'
        });
    }

    // Cleanup old notifications (run as cron job)
    async cleanupOldNotifications(daysOld = 30) {
        try {
            const result = await Notification.cleanupOldNotifications(daysOld);
            console.log(`🧹 Cleaned up ${result.deletedCount} old notifications`);
            return result;
        } catch (error) {
            console.error('❌ Error cleaning up notifications:', error);
            throw error;
        }
    }

    // Get notification statistics
    async getNotificationStats(userId) {
        const stats = await Notification.aggregate([
            { $match: { userId: mongoose.Types.ObjectId(userId) } },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    unread: { $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] } },
                    byType: {
                        $push: {
                            type: '$type',
                            count: 1,
                            isRead: '$isRead'
                        }
                    },
                    byPriority: {
                        $push: {
                            priority: '$priority',
                            count: 1,
                            isRead: '$isRead'
                        }
                    }
                }
            }
        ]);

        return stats[0] || { total: 0, unread: 0, byType: [], byPriority: [] };
    }
}

// Export singleton instance
module.exports = new NotificationService();
