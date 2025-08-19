const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

// Default settings for new users
const defaultSettings = {
    notifications: {
        emailNotifications: true,
        browserNotifications: true,
        reminderTime: 15,
        reminderTypes: ['email', 'browser'],
        emailFrequency: 'immediate',
        notificationChannels: ['email', 'browser', 'mobile']
    },
    calendar: {
        workingHours: {
            start: '09:00',
            end: '17:00',
            timezone: 'UTC-05:00'
        },
        bufferTime: 15,
        maxBookingsPerDay: 8,
        availableDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
        defaultDuration: 30,
        autoAcceptBookings: true,
        dateFormat: 'MM/DD/YYYY',
        timeFormat: '12h'
    },
    theme: {
        primaryColor: '#006bff',
        secondaryColor: '#6c757d',
        accentColor: '#28a745',
        darkMode: false,
        fontSize: 'medium',
        borderRadius: 'medium'
    },
    security: {
        twoFactorEnabled: false,
        sessionTimeout: 60,
        loginNotifications: true,
        allowedIPs: [],
        dataRetentionDays: 365
    },
    integrations: {
        autoCreateMeetings: true,
        defaultMeetingProvider: 'zoom',
        syncCalendar: true,
        autoSendInvites: true
    },
    emailTemplates: {
        welcomeTemplate: 'Welcome to our platform! We\'re excited to have you on board.',
        reminderTemplate: 'This is a friendly reminder about your upcoming meeting.',
        confirmationTemplate: 'Your meeting has been confirmed. We look forward to seeing you.',
        cancellationTemplate: 'Your meeting has been cancelled. Please reach out if you need to reschedule.'
    }
};

// Available color palettes
const colorPalettes = [
    { name: 'Default Blue', primary: '#0d6efd', secondary: '#6c757d', accent: '#28a745' },
    { name: 'Purple Pro', primary: '#6f42c1', secondary: '#6c757d', accent: '#fd7e14' },
    { name: 'Green Fresh', primary: '#198754', secondary: '#6c757d', accent: '#0dcaf0' },
    { name: 'Red Bold', primary: '#dc3545', secondary: '#6c757d', accent: '#ffc107' },
    { name: 'Orange Warm', primary: '#fd7e14', secondary: '#6c757d', accent: '#20c997' },
    { name: 'Indigo Cool', primary: '#6610f2', secondary: '#6c757d', accent: '#0dcaf0' },
    { name: 'Teal Ocean', primary: '#20c997', secondary: '#6c757d', accent: '#0d6efd' },
    { name: 'Pink Delight', primary: '#d63384', secondary: '#6c757d', accent: '#6f42c1' }
];

// Helper function to get user settings with defaults
const getUserSettingsWithDefaults = (user) => {
    const settings = user.settings || {};

    return {
        notifications: { ...defaultSettings.notifications, ...settings.notifications },
        calendar: { ...defaultSettings.calendar, ...settings.calendar },
        theme: { ...defaultSettings.theme, ...settings.theme },
        security: { ...defaultSettings.security, ...settings.security },
        integrations: { ...defaultSettings.integrations, ...settings.integrations },
        emailTemplates: { ...defaultSettings.emailTemplates, ...settings.emailTemplates }
    };
};

// =====================
// GENERAL SETTINGS CONTROLLERS
// =====================

// Get all user settings
const getAllSettings = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const settings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            data: {
                ...settings,
                profile: {
                    firstName: user.firstName,
                    lastName: user.lastName,
                    email: user.email,
                    phone: user.phone,
                    bio: user.bio,
                    avatar: user.avatar,
                    timezone: user.timezone,
                    language: user.language || 'en'
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// Update multiple settings at once
const updateSettings = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Merge settings with existing
        user.settings = {
            ...user.settings,
            ...req.body
        };

        await user.save();

        const updatedSettings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            message: 'Settings updated successfully',
            data: updatedSettings
        });
    } catch (error) {
        next(error);
    }
};

// Reset settings to default
const resetSettings = async (req, res, next) => {
    try {
        const { type = 'all' } = req.body;

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        if (type === 'all') {
            user.settings = defaultSettings;
        } else if (defaultSettings[type]) {
            user.settings = {
                ...user.settings,
                [type]: defaultSettings[type]
            };
        } else {
            return res.status(400).json({
                success: false,
                message: 'Invalid settings type to reset'
            });
        }

        await user.save();

        const updatedSettings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            message: `${type === 'all' ? 'All settings' : type + ' settings'} reset to default successfully`,
            data: updatedSettings
        });
    } catch (error) {
        next(error);
    }
};

// Export user settings
const exportSettings = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const settings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            data: {
                exported_at: new Date().toISOString(),
                user_id: user._id,
                settings: settings
            }
        });
    } catch (error) {
        next(error);
    }
};

// Import user settings
const importSettings = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const { settings } = req.body;
        if (!settings) {
            return res.status(400).json({
                success: false,
                message: 'Settings data is required'
            });
        }

        // Validate and merge settings
        user.settings = {
            ...user.settings,
            ...settings
        };

        await user.save();

        const updatedSettings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            message: 'Settings imported successfully',
            data: updatedSettings
        });
    } catch (error) {
        next(error);
    }
};

// =====================
// ACCOUNT SETTINGS CONTROLLERS
// =====================

// Get account settings
const getAccountSettings = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json({
            success: true,
            data: {
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                phone: user.phone,
                bio: user.bio,
                avatar: user.avatar,
                timezone: user.timezone,
                language: user.language || 'en',
                emailVerified: user.emailVerified,
                createdAt: user.createdAt,
                lastLogin: user.lastLogin
            }
        });
    } catch (error) {
        next(error);
    }
};

// Update account settings
const updateAccountSettings = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Check if email is being changed and if it's already in use
        if (req.body.email && req.body.email !== user.email) {
            const existingUser = await User.findOne({ email: req.body.email });
            if (existingUser) {
                return res.status(400).json({
                    success: false,
                    message: 'Email address is already in use'
                });
            }
            // If email is changed, mark as unverified
            user.emailVerified = false;
        }

        // Update allowed fields
        const allowedFields = ['firstName', 'lastName', 'email', 'phone', 'bio', 'timezone', 'language'];
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                user[field] = req.body[field];
            }
        });

        await user.save();

        res.json({
            success: true,
            message: 'Account settings updated successfully',
            data: {
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                phone: user.phone,
                bio: user.bio,
                avatar: user.avatar,
                timezone: user.timezone,
                language: user.language,
                emailVerified: user.emailVerified
            }
        });
    } catch (error) {
        next(error);
    }
};

// Update password
const updatePassword = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { currentPassword, newPassword } = req.body;

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Verify current password
        const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
        if (!isPasswordValid) {
            return res.status(400).json({
                success: false,
                message: 'Current password is incorrect'
            });
        }

        // Hash new password
        const saltRounds = 12;
        const hashedNewPassword = await bcrypt.hash(newPassword, saltRounds);

        user.password = hashedNewPassword;
        user.passwordChangedAt = new Date();
        await user.save();

        res.json({
            success: true,
            message: 'Password updated successfully'
        });
    } catch (error) {
        next(error);
    }
};

// Get security settings
const getSecuritySettings = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const settings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            data: {
                ...settings.security,
                passwordChangedAt: user.passwordChangedAt,
                lastLogin: user.lastLogin,
                accountCreated: user.createdAt
            }
        });
    } catch (error) {
        next(error);
    }
};

// Update security settings
const updateSecuritySettings = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        user.settings = {
            ...user.settings,
            security: {
                ...user.settings?.security,
                ...req.body
            }
        };

        await user.save();

        const updatedSettings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            message: 'Security settings updated successfully',
            data: updatedSettings.security
        });
    } catch (error) {
        next(error);
    }
};

// =====================
// NOTIFICATION SETTINGS CONTROLLERS
// =====================

// Get notification settings
const getNotificationSettings = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const settings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            data: settings.notifications
        });
    } catch (error) {
        next(error);
    }
};

// Update notification settings
const updateNotificationSettings = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        user.settings = {
            ...user.settings,
            notifications: {
                ...user.settings?.notifications,
                ...req.body
            }
        };

        await user.save();

        const updatedSettings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            message: 'Notification settings updated successfully',
            data: updatedSettings.notifications
        });
    } catch (error) {
        next(error);
    }
};

// Get email templates
const getEmailTemplates = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const settings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            data: settings.emailTemplates
        });
    } catch (error) {
        next(error);
    }
};

// Update email templates
const updateEmailTemplates = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        user.settings = {
            ...user.settings,
            emailTemplates: {
                ...user.settings?.emailTemplates,
                ...req.body
            }
        };

        await user.save();

        const updatedSettings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            message: 'Email templates updated successfully',
            data: updatedSettings.emailTemplates
        });
    } catch (error) {
        next(error);
    }
};

// =====================
// CALENDAR SETTINGS CONTROLLERS
// =====================

// Get calendar settings
const getCalendarSettings = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const settings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            data: settings.calendar
        });
    } catch (error) {
        next(error);
    }
};

// Update calendar settings
const updateCalendarSettings = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        user.settings = {
            ...user.settings,
            calendar: {
                ...user.settings?.calendar,
                ...req.body
            }
        };

        await user.save();

        const updatedSettings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            message: 'Calendar settings updated successfully',
            data: updatedSettings.calendar
        });
    } catch (error) {
        next(error);
    }
};

// Get working hours
const getWorkingHours = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const settings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            data: settings.calendar.workingHours
        });
    } catch (error) {
        next(error);
    }
};

// Update working hours
const updateWorkingHours = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        user.settings = {
            ...user.settings,
            calendar: {
                ...user.settings?.calendar,
                workingHours: {
                    ...user.settings?.calendar?.workingHours,
                    ...req.body
                }
            }
        };

        await user.save();

        const updatedSettings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            message: 'Working hours updated successfully',
            data: updatedSettings.calendar.workingHours
        });
    } catch (error) {
        next(error);
    }
};

// =====================
// THEME SETTINGS CONTROLLERS
// =====================

// Get theme settings
const getThemeSettings = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const settings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            data: settings.theme
        });
    } catch (error) {
        next(error);
    }
};

// Update theme settings
const updateThemeSettings = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        user.settings = {
            ...user.settings,
            theme: {
                ...user.settings?.theme,
                ...req.body
            }
        };

        await user.save();

        const updatedSettings = getUserSettingsWithDefaults(user);

        res.json({
            success: true,
            message: 'Theme settings updated successfully',
            data: updatedSettings.theme
        });
    } catch (error) {
        next(error);
    }
};

// Get color palettes
const getColorPalettes = async (req, res, next) => {
    try {
        res.json({
            success: true,
            data: colorPalettes
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get integration settings
// @route   GET /api/v1/settings/integrations
// @access  Private
const getIntegrations = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('settings');

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const integrations = user.settings?.integrations || defaultSettings.integrations;

        res.json({
            success: true,
            data: integrations
        });
    } catch (error) {
        console.error('Error getting integrations:', error);
        next(error);
    }
};

// @desc    Update integration settings
// @route   PUT /api/v1/settings/integrations
// @access  Private
const updateIntegrations = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        if (!user.settings) {
            user.settings = { ...defaultSettings };
        }

        user.settings.integrations = {
            ...user.settings.integrations,
            ...req.body
        };

        await user.save();

        res.json({
            success: true,
            message: 'Integration settings updated successfully',
            data: user.settings.integrations
        });
    } catch (error) {
        console.error('Error updating integrations:', error);
        next(error);
    }
};

module.exports = {
    // General settings
    getAllSettings,
    updateSettings,
    resetSettings,
    exportSettings,
    importSettings,

    // Account settings
    getAccountSettings,
    updateAccountSettings,
    updatePassword,
    getSecuritySettings,
    updateSecuritySettings,

    // Notification settings
    getNotificationSettings,
    updateNotificationSettings,
    getEmailTemplates,
    updateEmailTemplates,

    // Calendar settings
    getCalendarSettings,
    updateCalendarSettings,
    getWorkingHours,
    updateWorkingHours,

    // Theme settings
    getThemeSettings,
    updateThemeSettings,
    getColorPalettes,

    // Integration settings
    getIntegrations,
    updateIntegrations
};
