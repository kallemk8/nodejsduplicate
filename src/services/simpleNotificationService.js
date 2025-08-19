// Simple notification service that wraps the comprehensive notification service
// This maintains backward compatibility while adding full notification functionality

const notificationService = require('./notificationService');

class SimpleNotificationService {
    // Meeting created notification
    async sendMeetingCreated(userId, meetingData) {
        try {
            return await notificationService.sendMeetingCreated(userId, meetingData);
        } catch (error) {
            console.error('Error sending meeting created notification:', error);
            return null;
        }
    }

    // Meeting type created notification
    async sendMeetingTypeCreated(userId, meetingTypeData) {
        try {
            return await notificationService.sendMeetingTypeCreated(userId, meetingTypeData);
        } catch (error) {
            console.error('Error sending meeting type created notification:', error);
            return null;
        }
    }

    // User created notification (for backward compatibility)
    async sendUserCreatedNotification(userId, userData) {
        try {
            return await notificationService.createNotification({
                userId,
                type: 'system_announcement',
                title: 'Welcome to Calendit.ai! 🎉',
                message: 'Your account has been created successfully. Start by creating your first meeting type.',
                data: {
                    userName: userData.name || userData.firstName,
                    userEmail: userData.email
                },
                priority: 'medium',
                actionUrl: '/meetings',
                source: 'system'
            });
        } catch (error) {
            console.error('Error sending user created notification:', error);
            return null;
        }
    }

    // Meeting booked notification
    async sendMeetingBooked(userId, bookingData) {
        try {
            return await notificationService.sendMeetingBooked(userId, bookingData);
        } catch (error) {
            console.error('Error sending meeting booked notification:', error);
            return null;
        }
    }

    // Event created notification
    async sendEventCreated(userId, eventData) {
        try {
            return await notificationService.sendEventCreated(userId, eventData);
        } catch (error) {
            console.error('Error sending event created notification:', error);
            return null;
        }
    }

    // Profile updated notification
    async sendProfileUpdated(userId, updateData) {
        try {
            return await notificationService.sendProfileUpdated(userId, updateData);
        } catch (error) {
            console.error('Error sending profile updated notification:', error);
            return null;
        }
    }

    // Integration connected notification
    async sendIntegrationConnected(userId, integrationData) {
        try {
            return await notificationService.sendIntegrationConnected(userId, integrationData);
        } catch (error) {
            console.error('Error sending integration connected notification:', error);
            return null;
        }
    }

    // Integration disconnected notification
    async sendIntegrationDisconnected(userId, integrationData) {
        try {
            return await notificationService.sendIntegrationDisconnected(userId, integrationData);
        } catch (error) {
            console.error('Error sending integration disconnected notification:', error);
            return null;
        }
    }

    // Login success notification
    async sendLoginSuccess(userId, loginData) {
        try {
            return await notificationService.sendLoginSuccess(userId, loginData);
        } catch (error) {
            console.error('Error sending login success notification:', error);
            return null;
        }
    }

    // Expose main service methods for advanced usage
    get mainService() {
        return notificationService;
    }
}

module.exports = new SimpleNotificationService();