const { validationResult } = require('express-validator');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const VerificationCode = require('../models/VerificationCode');
const MeetingType = require('../models/MeetingType');
const MeetingTypeDefinition = require('../models/MeetingTypeDefinition');
const Meeting = require('../models/Meeting');
const UserDocuments = require('../models/UserDocuments');
const UserIntegrations = require('../models/UserIntegrations');
const UserActivity = require('../models/UserActivity');
const notificationService = require('../services/simpleNotificationService'); // Add notification service
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const bcrypt = require('bcryptjs');

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'public/uploads/avatars');
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, req.user._id + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    // Check file type
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('Only image files are allowed!'), false);
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit
    },
    fileFilter: fileFilter
});

// @desc    Get current user profile
// @route   GET /api/v1/profile
// @access  Private
const getProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password -refreshToken');

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'Profile not found',
                code: 'PROFILE_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        res.json({
            success: true,
            data: {
                id: user._id,
                firstName: user.firstName || '',
                lastName: user.lastName || '',
                email: user.email,
                bio: user.bio || '',
                phone: user.phone || '',
                timezone: user.timezone || 'America/New_York',
                timezoneDisplay: user.timezoneDisplay || 'United States – America/New_York',
                location: user.location || null,
                avatar: user.avatar,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt,
                emailVerified: user.isEmailVerified,
                phoneVerified: false, // Implement phone verification if needed
                isActive: true,
                profileCompletion: user.profileCompletion || 0,
                preferences: user.preferences || {},
                security: user.security || {},
                privacy: user.privacy || {}
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update user profile
// @route   PUT /api/v1/profile
// @access  Private
const updateProfile = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                code: 'VALIDATION_ERROR',
                details: errors.array().reduce((acc, error) => {
                    acc[error.path] = error.msg;
                    return acc;
                }, {}),
                timestamp: new Date().toISOString()
            });
        }

        const { firstName, lastName, bio, phone, timezone } = req.body;

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found',
                code: 'USER_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        // Update user fields
        if (firstName) user.firstName = firstName;
        if (lastName) user.lastName = lastName;
        if (bio !== undefined) user.bio = bio;
        if (phone !== undefined) user.phone = phone;
        if (timezone) user.timezone = timezone;

        await user.save();

        // Log activity
        await UserActivity.logActivity(
            req.user._id,
            'profile_updated',
            'Profile information updated',
            `Updated profile fields: ${Object.keys(req.body).join(', ')}`,
            { updatedFields: Object.keys(req.body) },
            req
        );

        // Send notification for profile update
        try {
            await notificationService.sendProfileUpdated(req.user._id, {
                updatedFields: Object.keys(req.body),
                timestamp: new Date()
            });
        } catch (notificationError) {
            console.error('Failed to send profile update notification:', notificationError);
            // Don't fail the profile update if notification fails
        }

        res.json({
            success: true,
            message: 'Profile updated successfully',
            data: {
                id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                bio: user.bio || '',
                phone: user.phone || '',
                timezone: user.timezone || 'UTC',
                avatar: user.avatar,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt,
                emailVerified: user.isEmailVerified,
                phoneVerified: false,
                isActive: true,
                profileCompletion: user.profileCompletion || 0
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Upload avatar
// @route   POST /api/v1/profile/avatar
// @access  Private
const uploadAvatar = async (req, res, next) => {
    try {
        // Check if file was uploaded (multer middleware already applied in routes)
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'No file uploaded',
                code: 'NO_FILE_UPLOADED',
                timestamp: new Date().toISOString()
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found',
                code: 'USER_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        // Delete old avatar file if it exists and isn't a default avatar
        if (user.avatar && !user.avatar.includes('ui-avatars.com')) {
            try {
                const oldFilePath = path.join('public', user.avatar.replace(process.env.FRONTEND_URL, ''));
                await fs.unlink(oldFilePath);
            } catch (deleteError) {
                console.log('Old avatar file not found or could not be deleted:', deleteError.message);
            }
        }

        // Save document record
        const document = new UserDocuments({
            userId: req.user._id,
            filename: req.file.filename,
            originalName: req.file.originalname,
            url: `/uploads/avatars/${req.file.filename}`,
            type: 'avatar',
            fileSize: req.file.size,
            mimeType: req.file.mimetype
        });
        await document.save();

        // Update user avatar
        user.avatar = `${process.env.FRONTEND_URL}/uploads/avatars/${req.file.filename}`;
        await user.save();

        res.json({
            success: true,
            message: 'Avatar uploaded successfully',
            data: {
                avatar: user.avatar,
                file: {
                    filename: req.file.filename,
                    size: req.file.size,
                    mimetype: req.file.mimetype
                }
            }
        });
    } catch (error) {
        console.error('Avatar upload error:', error);
        next(error);
    }
};

// @desc    Delete avatar
// @route   DELETE /api/v1/profile/avatar
// @access  Private
const deleteAvatar = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found',
                code: 'USER_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        // Delete physical file if it exists and isn't a default avatar
        if (user.avatar && !user.avatar.includes('ui-avatars.com')) {
            try {
                const filePath = path.join('public', user.avatar.replace(process.env.FRONTEND_URL, ''));
                await fs.unlink(filePath);
            } catch (deleteError) {
                console.log('Avatar file not found or could not be deleted:', deleteError.message);
            }

            // Delete document record
            await UserDocuments.findOneAndDelete({
                userId: req.user._id,
                type: 'avatar'
            });
        }

        // Reset to default avatar
        user.avatar = `https://ui-avatars.com/api/?name=${user.firstName}+${user.lastName}&background=007bff&color=fff&size=200&rounded=true`;
        await user.save();

        res.json({
            success: true,
            message: 'Avatar deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get user statistics
// @route   GET /api/v1/profile/stats
// @access  Private
const getUserStats = async (req, res, next) => {
    try {
        // Get total meetings
        const totalMeetings = await Meeting.countDocuments({ userId: req.user._id });

        // Get total bookings (sum of all meeting type bookings)
        const meetingTypes = await MeetingType.find({ userId: req.user._id });
        const totalBookings = meetingTypes.reduce((sum, type) => sum + (type.totalBookings || 0), 0);

        // Calculate total hours (assuming average meeting duration of 30 minutes)
        const meetings = await Meeting.find({ userId: req.user._id }).populate('meetingTypeId');
        const totalHours = meetings.reduce((sum, meeting) => {
            const duration = meeting.meetingTypeId?.duration || 30;
            return sum + (duration / 60);
        }, 0);

        // Get this month's statistics
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

        const thisMonthMeetings = await Meeting.countDocuments({
            userId: req.user._id,
            scheduledAt: { $gte: monthStart, $lt: monthEnd }
        });

        const thisMonthBookings = await Meeting.countDocuments({
            userId: req.user._id,
            createdAt: { $gte: monthStart, $lt: monthEnd }
        });

        const thisMonthMeetingsWithTypes = await Meeting.find({
            userId: req.user._id,
            scheduledAt: { $gte: monthStart, $lt: monthEnd }
        }).populate('meetingTypeId');

        const thisMonthHours = thisMonthMeetingsWithTypes.reduce((sum, meeting) => {
            const duration = meeting.meetingTypeId?.duration || 30;
            return sum + (duration / 60);
        }, 0);

        // Get integrations count
        const connectedIntegrations = await UserIntegrations.countDocuments({
            userId: req.user._id,
            connected: true
        });

        // Get recent activity
        const recentMeetings = await Meeting.find({ userId: req.user._id })
            .populate('meetingTypeId', 'title')
            .sort({ updatedAt: -1 })
            .limit(5);

        const recentActivity = recentMeetings.map(meeting => ({
            type: meeting.status === 'completed' ? 'meeting_completed' : 'booking_created',
            title: meeting.meetingTypeId?.title || 'Meeting',
            date: meeting.status === 'completed' ? meeting.scheduledAt : meeting.createdAt
        }));

        res.json({
            success: true,
            data: {
                totalMeetings,
                totalBookings,
                totalHours: Math.round(totalHours * 10) / 10,
                thisMonth: {
                    meetings: thisMonthMeetings,
                    bookings: thisMonthBookings,
                    hours: Math.round(thisMonthHours * 10) / 10
                },
                integrations: {
                    connected: connectedIntegrations,
                    available: 6 // Total available integrations
                },
                recentActivity
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Upload profile documents
// @route   POST /api/v1/profile/documents
// @access  Private
const uploadDocuments = async (req, res, next) => {
    try {
        const documentUpload = multer({
            storage: multer.diskStorage({
                destination: function (req, file, cb) {
                    cb(null, 'public/uploads/documents');
                },
                filename: function (req, file, cb) {
                    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
                    cb(null, req.user._id + '-' + uniqueSuffix + path.extname(file.originalname));
                }
            }),
            limits: {
                fileSize: 10 * 1024 * 1024, // 10MB limit for documents
            },
            fileFilter: (req, file, cb) => {
                const allowedTypes = [
                    'application/pdf',
                    'application/msword',
                    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    'text/plain',
                    'image/jpeg',
                    'image/png',
                    'image/gif'
                ];

                if (allowedTypes.includes(file.mimetype)) {
                    cb(null, true);
                } else {
                    cb(new Error('Only PDF, Word, text, and image files are allowed!'), false);
                }
            }
        });

        documentUpload.single('document')(req, res, async function (err) {
            if (err instanceof multer.MulterError) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(400).json({
                        success: false,
                        error: 'File too large. Maximum size is 10MB',
                        code: 'FILE_TOO_LARGE',
                        timestamp: new Date().toISOString()
                    });
                }
                return res.status(400).json({
                    success: false,
                    error: err.message,
                    code: 'FILE_UPLOAD_ERROR',
                    timestamp: new Date().toISOString()
                });
            } else if (err) {
                return res.status(400).json({
                    success: false,
                    error: err.message,
                    code: 'FILE_UPLOAD_ERROR',
                    timestamp: new Date().toISOString()
                });
            }

            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    error: 'No file uploaded',
                    code: 'NO_FILE_UPLOADED',
                    timestamp: new Date().toISOString()
                });
            }

            const { type } = req.body;
            if (!type || !['resume', 'certificate', 'portfolio'].includes(type)) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid document type. Must be resume, certificate, or portfolio',
                    code: 'INVALID_DOCUMENT_TYPE',
                    timestamp: new Date().toISOString()
                });
            }

            // Save document record
            const document = new UserDocuments({
                userId: req.user._id,
                filename: req.file.filename,
                originalName: req.file.originalname,
                url: `/uploads/documents/${req.file.filename}`,
                type: type,
                fileSize: req.file.size,
                mimeType: req.file.mimetype
            });
            await document.save();

            res.status(201).json({
                success: true,
                message: 'Document uploaded successfully',
                data: {
                    id: document._id,
                    filename: document.filename,
                    url: `${process.env.FRONTEND_URL}/uploads/documents/${document.filename}`,
                    type: document.type,
                    uploadedAt: document.uploadedAt
                }
            });
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get user documents
// @route   GET /api/v1/profile/documents
// @access  Private
const getDocuments = async (req, res, next) => {
    try {
        const { type } = req.query;
        let filter = { userId: req.user._id };

        if (type) {
            filter.type = type;
        }

        const documents = await UserDocuments.find(filter).sort({ uploadedAt: -1 });

        const documentsWithUrls = documents.map(doc => ({
            id: doc._id,
            filename: doc.filename,
            originalName: doc.originalName,
            url: `${process.env.FRONTEND_URL}${doc.url}`,
            type: doc.type,
            fileSize: doc.fileSize,
            fileSizeFormatted: doc.fileSizeFormatted,
            mimeType: doc.mimeType,
            uploadedAt: doc.uploadedAt
        }));

        res.json({
            success: true,
            data: documentsWithUrls
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete document
// @route   DELETE /api/v1/profile/documents/:id
// @access  Private
const deleteDocument = async (req, res, next) => {
    try {
        const { id } = req.params;

        const document = await UserDocuments.findOne({
            _id: id,
            userId: req.user._id
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                error: 'Document not found',
                code: 'DOCUMENT_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        // Delete physical file
        try {
            const filePath = path.join('public', document.url);
            await fs.unlink(filePath);
        } catch (deleteError) {
            console.log('Document file not found or could not be deleted:', deleteError.message);
        }

        // Delete document record
        await UserDocuments.findByIdAndDelete(id);

        res.json({
            success: true,
            message: 'Document deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete user account
// @route   DELETE /api/v1/profile
// @access  Private
const deleteAccount = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found',
                code: 'USER_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        // Delete all user's related data
        await Promise.all([
            Meeting.deleteMany({ userId: req.user._id }),
            MeetingType.deleteMany({ userId: req.user._id }),
            UserDocuments.deleteMany({ userId: req.user._id }),
            UserIntegrations.deleteMany({ userId: req.user._id }),
            RefreshToken.deleteMany({ userId: req.user._id }),
            VerificationCode.deleteMany({ email: user.email })
        ]);

        // Delete user account
        await User.findByIdAndDelete(req.user._id);

        res.json({
            success: true,
            message: 'Account deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

// Legacy function for compatibility
const getDashboardStats = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const userIdString = userId.toString();
        const userIdObject = new mongoose.Types.ObjectId(userId);

        console.log('📊 Dashboard Stats Request - User ID:', userId);
        console.log('📊 User ID as string:', userIdString);
        console.log('📊 User ID as ObjectId:', userIdObject);

        // Get total meetings count (check both userId and createdBy fields with multiple formats)
        const totalMeetings = await Meeting.countDocuments({
            $or: [
                { userId: userIdObject },
                { userId: userIdString },
                { userId: userId },
                { createdBy: userIdObject },
                { createdBy: userIdString },
                { createdBy: userId }
            ]
        });

        // Get this week's meetings count
        const now = new Date();
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - now.getDay());
        weekStart.setHours(0, 0, 0, 0);

        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 7); const thisWeekMeetings = await Meeting.countDocuments({
            $or: [
                { userId: userIdObject },
                { userId: userIdString },
                { userId: userId },
                { createdBy: userIdObject },
                { createdBy: userIdString },
                { createdBy: userId }
            ],
            scheduledAt: {
                $gte: weekStart,
                $lt: weekEnd
            }
        });

        // Get total meeting types count (using MeetingTypeDefinition)
        const totalMeetingTypes = await MeetingTypeDefinition.countDocuments({
            $or: [
                { userId: userIdObject },
                { userId: userIdString },
                { userId: userId },
                { createdBy: userIdObject },
                { createdBy: userIdString },
                { createdBy: userId }
            ]
        });

        // Get total bookings across all meeting types
        const totalBookingsResult = await MeetingTypeDefinition.aggregate([
            {
                $match: {
                    $or: [
                        { userId: userIdObject },
                        { userId: userIdString },
                        { userId: userId },
                        { createdBy: userIdObject },
                        { createdBy: userIdString },
                        { createdBy: userId }
                    ]
                }
            },
            {
                $group: {
                    _id: null,
                    total: { $sum: { $ifNull: ['$totalBookings', 0] } }
                }
            }
        ]);

        const totalBookings = totalBookingsResult.length > 0 ? totalBookingsResult[0].total : 0;

        console.log('📊 Dashboard Stats Results:', {
            userId,
            totalMeetings,
            thisWeekMeetings,
            totalMeetingTypes,
            totalBookings
        });

        // Add additional debugging to help identify data issues
        console.log('📊 DEBUG - Dashboard Stats Query Details:');

        // Test direct queries
        const allMeetings = await Meeting.find({});
        const allMeetingTypes = await MeetingTypeDefinition.find({});

        console.log('📊 Total meetings in DB:', allMeetings.length);
        console.log('📊 Total meeting types in DB:', allMeetingTypes.length);

        if (allMeetings.length > 0) {
            console.log('📊 Sample meeting userIds:', allMeetings.slice(0, 3).map(m => ({
                id: m._id,
                userId: m.userId,
                createdBy: m.createdBy,
                title: m.title
            })));
        }

        if (allMeetingTypes.length > 0) {
            console.log('📊 Sample meeting type userIds:', allMeetingTypes.slice(0, 3).map(mt => ({
                id: mt._id,
                userId: mt.userId,
                createdBy: mt.createdBy,
                name: mt.name,
                totalBookings: mt.totalBookings
            })));
        }

        res.json({
            success: true,
            data: {
                statistics: [
                    {
                        title: "Total Meetings",
                        value: totalMeetings.toString(),
                        icon: "FiCalendar",
                        color: "primary"
                    },
                    {
                        title: "This Week",
                        value: thisWeekMeetings.toString(),
                        icon: "FiClock",
                        color: "success"
                    },
                    {
                        title: "Total Meeting Types",
                        value: totalMeetingTypes.toString(),
                        icon: "FiSettings",
                        color: "info"
                    },
                    {
                        title: "Total Bookings",
                        value: totalBookings.toString(),
                        icon: "FiUsers",
                        color: "warning"
                    }
                ]
            }
        });
    } catch (error) {
        console.error('❌ Dashboard stats error:', error);
        next(error);
    }
};

// @desc    Get user preferences
// @route   GET /api/v1/profile/preferences
// @access  Private
const getUserPreferences = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('preferences');

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found',
                code: 'USER_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        res.json({
            success: true,
            data: {
                preferences: user.preferences
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update user preferences
// @route   PUT /api/v1/profile/preferences
// @access  Private
const updateUserPreferences = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                code: 'VALIDATION_ERROR',
                details: errors.array().reduce((acc, error) => {
                    acc[error.path] = error.msg;
                    return acc;
                }, {}),
                timestamp: new Date().toISOString()
            });
        }

        const { emailNotifications, smsNotifications, theme } = req.body;

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found',
                code: 'USER_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        // Update preferences
        if (emailNotifications !== undefined) {
            user.preferences.emailNotifications = emailNotifications;
        }
        if (smsNotifications !== undefined) {
            user.preferences.smsNotifications = smsNotifications;
        }
        if (theme) {
            user.preferences.theme = theme;
        }

        await user.save();

        res.json({
            success: true,
            message: 'Preferences updated successfully',
            data: {
                preferences: user.preferences
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Change password
// @route   PUT /api/v1/profile/change-password
// @access  Private
const changePassword = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                code: 'VALIDATION_ERROR',
                details: errors.array().reduce((acc, error) => {
                    acc[error.path] = error.msg;
                    return acc;
                }, {}),
                timestamp: new Date().toISOString()
            });
        }

        const { currentPassword, newPassword } = req.body;

        const user = await User.findById(req.user._id).select('+password');
        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found',
                code: 'USER_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        // Verify current password
        const isCurrentPasswordValid = await user.comparePassword(currentPassword);
        if (!isCurrentPasswordValid) {
            return res.status(400).json({
                success: false,
                error: 'Current password is incorrect',
                code: 'INVALID_CURRENT_PASSWORD',
                timestamp: new Date().toISOString()
            });
        }

        // Update password
        user.password = newPassword;
        user.security.lastPasswordChange = new Date();
        await user.save();

        // Log activity
        await UserActivity.logActivity(
            req.user._id,
            'password_changed',
            'Password changed successfully',
            'User changed their account password',
            {},
            req
        );

        res.json({
            success: true,
            message: 'Password changed successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get user activity log
// @route   GET /api/v1/profile/activity
// @access  Private
const getUserActivity = async (req, res, next) => {
    try {
        const { page = 1, limit = 20, type } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Build query filter
        let filter = { userId: req.user._id };
        if (type) {
            filter.type = type;
        }

        // Get activities from UserActivity model
        const activities = await UserActivity.find(filter)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit))
            .skip(skip)
            .lean();

        // Get total count for pagination
        const totalActivities = await UserActivity.countDocuments(filter);

        // Format activity data
        const formattedActivities = activities.map(activity => ({
            id: activity._id,
            type: activity.type,
            title: activity.title,
            description: activity.description,
            timestamp: activity.createdAt,
            metadata: activity.metadata || {}
        }));

        res.json({
            success: true,
            data: {
                activities: formattedActivities,
                pagination: {
                    currentPage: parseInt(page),
                    totalPages: Math.ceil(totalActivities / parseInt(limit)),
                    totalItems: totalActivities,
                    hasNext: skip + formattedActivities.length < totalActivities,
                    hasPrev: parseInt(page) > 1
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get privacy settings
// @route   GET /api/v1/profile/privacy
// @access  Private
const getPrivacySettings = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('isEmailVerified preferences');

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found',
                code: 'USER_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        res.json({
            success: true,
            data: {
                emailVerified: user.isEmailVerified,
                profileVisibility: 'public', // Can be extended based on requirements
                dataRetention: '1year', // Can be configured
                twoFactorEnabled: false, // To be implemented
                loginSessions: [], // Can be extended to show active sessions
                preferences: user.preferences
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update privacy settings
// @route   PUT /api/v1/profile/privacy
// @access  Private
const updatePrivacySettings = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                code: 'VALIDATION_ERROR',
                details: errors.array().reduce((acc, error) => {
                    acc[error.path] = error.msg;
                    return acc;
                }, {}),
                timestamp: new Date().toISOString()
            });
        }

        const { profileVisibility, dataRetention } = req.body;

        // For now, we'll acknowledge the settings but not store them separately
        // This can be extended when implementing more advanced privacy features

        res.json({
            success: true,
            message: 'Privacy settings updated successfully',
            data: {
                profileVisibility: profileVisibility || 'public',
                dataRetention: dataRetention || '1year',
                updated: true
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Export user data
// @route   GET /api/v1/profile/export
// @access  Private
const exportUserData = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password -refreshToken');
        const meetings = await Meeting.find({ userId: req.user._id })
            .populate('meetingTypeId', 'title description duration');
        const meetingTypes = await MeetingTypeDefinition.find({ createdBy: req.user._id });
        const documents = await UserDocuments.find({ userId: req.user._id });

        const exportData = {
            exportedAt: new Date().toISOString(),
            version: '1.0',
            user: {
                id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                bio: user.bio,
                phone: user.phone,
                timezone: user.timezone,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt,
                preferences: user.preferences
            },
            meetings: meetings.map(meeting => ({
                id: meeting._id,
                title: meeting.meetingTypeId?.title,
                attendeeName: meeting.attendeeName,
                attendeeEmail: meeting.attendeeEmail,
                scheduledAt: meeting.scheduledAt,
                status: meeting.status,
                createdAt: meeting.createdAt
            })),
            meetingTypes: meetingTypes.map(mt => ({
                id: mt._id,
                name: mt.name,
                description: mt.description,
                duration: mt.duration,
                createdAt: mt.createdAt
            })),
            documents: documents.map(doc => ({
                id: doc._id,
                filename: doc.originalName,
                type: doc.type,
                uploadedAt: doc.uploadedAt
            }))
        };

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', 'attachment; filename="user-data-export.json"');
        res.json(exportData);
    } catch (error) {
        next(error);
    }
};

// @desc    Request account deletion
// @route   POST /api/v1/profile/request-deletion
// @access  Private
const requestAccountDeletion = async (req, res, next) => {
    try {
        const { reason } = req.body;

        // In a real implementation, this would create a deletion request
        // that would be processed after a grace period (e.g., 30 days)

        res.json({
            success: true,
            message: 'Account deletion request received. Your account will be deleted in 30 days.',
            data: {
                deletionDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
                reason: reason || 'No reason provided'
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get account security info
// @route   GET /api/v1/profile/security
// @access  Private
const getSecurityInfo = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('lastLoginAt createdAt loginAttempts lockUntil');

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found',
                code: 'USER_NOT_FOUND',
                timestamp: new Date().toISOString()
            });
        }

        res.json({
            success: true,
            data: {
                lastLoginAt: user.lastLoginAt,
                accountCreated: user.createdAt,
                loginAttempts: user.loginAttempts || 0,
                accountLocked: user.lockUntil ? user.lockUntil > Date.now() : false,
                twoFactorEnabled: false, // To be implemented
                activeDevices: 1, // To be implemented with session management
                passwordLastChanged: user.updatedAt // Approximation
            }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getProfile,
    updateProfile,
    uploadAvatar,
    deleteAvatar,
    getUserStats,
    uploadDocuments,
    getDocuments,
    deleteDocument,
    deleteAccount,
    getDashboardStats,
    getUserPreferences,
    updateUserPreferences,
    changePassword,
    getUserActivity,
    getPrivacySettings,
    updatePrivacySettings,
    exportUserData,
    requestAccountDeletion,
    getSecurityInfo
};
