const { validationResult } = require('express-validator');
const Meeting = require('../models/Meeting');
const MeetingTypeDefinition = require('../models/MeetingTypeDefinition'); // Fix: Use correct model
const notificationService = require('../services/simpleNotificationService'); // Add this

// @desc    Get all meetings for user
// @route   GET /api/v1/meetings
// @access  Private
const getMeetings = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const filter = { userId: req.user._id };

        // Add status filter if provided
        if (req.query.status) {
            filter.status = req.query.status;
        }

        // Add date range filter if provided
        if (req.query.startDate || req.query.endDate) {
            filter.scheduledAt = {};
            if (req.query.startDate) {
                filter.scheduledAt.$gte = new Date(req.query.startDate);
            }
            if (req.query.endDate) {
                filter.scheduledAt.$lte = new Date(req.query.endDate);
            }
        }

        const meetings = await Meeting.find(filter)
            .populate('meetingTypeId', 'name color duration')
            .sort({ scheduledAt: req.query.upcoming === 'true' ? 1 : -1 })
            .skip(skip)
            .limit(limit);

        const total = await Meeting.countDocuments(filter);
        const hasMore = skip + meetings.length < total;        // Format meetings for frontend
        const formattedMeetings = meetings.map(meeting => ({
            id: meeting._id,
            title: meeting.title,
            description: meeting.description,
            date: meeting.originalDate || meeting.date || meeting.formattedDate, // Use original date first, fallback to storage date
            time: meeting.originalTime || meeting.time || meeting.formattedTime, // Use original time first, fallback to storage time
            storageDate: meeting.date, // Include storage date for debugging
            storageTime: meeting.time, // Include storage time for debugging
            duration: meeting.duration,
            attendees: meeting.attendeeCount,
            confirmedAttendees: meeting.confirmedAttendeeCount,
            status: meeting.status,
            meetingType: meeting.meetingTypeId,
            location: meeting.location,
            notes: meeting.notes,
            timezone: meeting.timezone,
            guestInfo: meeting.guestInfo,
            createdAt: meeting.createdAt,
            updatedAt: meeting.updatedAt,
            // Video provider fields for frontend compatibility
            zoomJoinUrl: meeting.zoomJoinUrl,
            zoomMeetingId: meeting.zoomMeetingId,
            zoomPassword: meeting.zoomPassword,
            googleMeetJoinUrl: meeting.googleMeetJoinUrl,
            googleMeetHtmlLink: meeting.googleMeetHtmlLink,
            googleMeetId: meeting.googleMeetId,
            teamsJoinUrl: meeting.teamsJoinUrl,
            teamsMeetingId: meeting.teamsMeetingId,
            vitelGlobalJoinUrl: meeting.vitelGlobalJoinUrl,
            vitelGlobalMeetingId: meeting.vitelGlobalMeetingId,
            vitelGlobalHostKey: meeting.vitelGlobalHostKey,
            // Meeting type info
            meetingTypeName: meeting.meetingTypeId?.name,
            meetingTypeColor: meeting.meetingTypeId?.color
        }));

        res.json({
            success: true,
            data: {
                meetings: formattedMeetings,
                pagination: {
                    page,
                    limit,
                    total,
                    hasMore,
                    pages: Math.ceil(total / limit)
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get upcoming meetings
// @route   GET /api/v1/meetings/upcoming
// @access  Private
const getUpcomingMeetings = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        // Build filter object
        const filter = {
            $or: [
                { createdBy: req.user._id },
                { userId: req.user._id }
            ],
            scheduledAt: { $gte: new Date() },
            status: { $in: ['confirmed', 'pending', 'scheduled'] }
        };

        // Add additional filters
        if (req.query.status) {
            filter.status = req.query.status;
        }

        if (req.query.dateFrom) {
            filter.scheduledAt.$gte = new Date(req.query.dateFrom);
        }

        if (req.query.dateTo) {
            const dateTo = new Date(req.query.dateTo);
            dateTo.setHours(23, 59, 59, 999);
            filter.scheduledAt.$lte = dateTo;
        }

        if (req.query.meetingTypeId) {
            filter.meetingType = req.query.meetingTypeId;
        }

        const meetings = await Meeting.find(filter)
            .populate({
                path: 'meetingType',
                select: '_id name color'
            })
            .sort({ scheduledAt: 1 })
            .skip(skip)
            .limit(limit)
            .lean({ virtuals: true });

        const total = await Meeting.countDocuments(filter);
        const pages = Math.ceil(total / limit);
        const hasMore = page < pages;

        // Get current date for convenience calculations
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);

        // Format meetings according to specified structure
        const formattedMeetings = meetings.map(meeting => {
            const scheduledDate = new Date(meeting.scheduledAt);
            const scheduledDateString = scheduledDate.toISOString().split('T')[0];
            const scheduledTimeString = scheduledDate.toTimeString().slice(0, 5); // HH:MM format

            // Calculate convenience fields
            const meetingDateOnly = new Date(scheduledDate);
            meetingDateOnly.setHours(0, 0, 0, 0);

            const isToday = meetingDateOnly.getTime() === today.getTime();
            const isTomorrow = meetingDateOnly.getTime() === tomorrow.getTime();
            const daysFromNow = Math.ceil((meetingDateOnly - today) / (1000 * 60 * 60 * 24)); return {
                _id: meeting._id,
                title: meeting.title,
                description: meeting.description || '',
                duration: meeting.duration,
                scheduledDate: meeting.originalDate || meeting.date || scheduledDateString, // Use original date first
                scheduledTime: meeting.originalTime || meeting.time || scheduledTimeString, // Use original time first
                storageDate: meeting.date, // Include storage date for debugging
                storageTime: meeting.time, // Include storage time for debugging
                scheduledDateTime: meeting.scheduledAt.toISOString(),
                status: meeting.status,
                meetingType: meeting.meetingType ? {
                    _id: meeting.meetingType._id,
                    name: meeting.meetingType.name,
                    color: meeting.meetingType.color
                } : null,
                attendees: meeting.attendees.map(attendee => ({
                    name: attendee.name,
                    email: attendee.email,
                    status: attendee.status
                })),
                attendeeCount: meeting.attendees ? meeting.attendees.length : 0,
                meetingLink: meeting.meetingLink || null,
                guestInfo: meeting.guestInfo,
                timezone: meeting.timezone,
                createdAt: meeting.createdAt.toISOString(),
                updatedAt: meeting.updatedAt.toISOString(),
                isToday: isToday,
                isTomorrow: isTomorrow,
                daysFromNow: daysFromNow
            };
        });

        res.json({
            success: true,
            data: {
                meetings: formattedMeetings,
                pagination: {
                    page: page,
                    pages: pages,
                    total: total,
                    hasMore: hasMore,
                    limit: limit
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get single meeting
// @route   GET /api/v1/meetings/:id
// @access  Private
const getMeetingById = async (req, res, next) => {
    try {
        const meeting = await Meeting.findOne({
            _id: req.params.id,
            userId: req.user._id
        }).populate('meetingTypeId', 'name color duration');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Meeting not found'
            });
        }

        // Format meeting to ensure time field is included
        const formattedMeeting = {
            id: meeting._id,
            title: meeting.title,
            description: meeting.description,
            date: meeting.originalDate || meeting.date || meeting.formattedDate, // Use original date first
            time: meeting.originalTime || meeting.time || meeting.formattedTime, // Use original time first
            storageDate: meeting.date, // Include storage date for debugging
            storageTime: meeting.time, // Include storage time for debugging
            duration: meeting.duration,
            scheduledAt: meeting.scheduledAt,
            status: meeting.status,
            attendees: meeting.attendees,
            attendeeCount: meeting.attendeeCount,
            confirmedAttendeeCount: meeting.confirmedAttendeeCount,
            organizer: meeting.organizer,
            location: meeting.location,
            notes: meeting.notes,
            timezone: meeting.timezone,
            guestInfo: meeting.guestInfo,
            meetingType: meeting.meetingTypeId,
            createdAt: meeting.createdAt,
            updatedAt: meeting.updatedAt
        };

        res.json({
            success: true,
            data: { meeting: formattedMeeting }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Create new meeting
// @route   POST /api/v1/meetings
// @access  Private
const createMeeting = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        // Check if there's an error about duplicate meeting title
        // This gracefully handles MongoDB duplicate key errors if there's a unique index
        try {
            // Check for existing meeting with same title but ONLY for current user
            const existingMeetingWithTitle = await Meeting.findOne({
                title: req.body.title,
                userId: req.user._id  // This ensures we only check for duplicates within the user's own meetings
            });

            if (existingMeetingWithTitle) {
                return res.status(400).json({
                    success: false,
                    message: 'You already have a meeting with this title. Please use a different title.',
                    code: 'DUPLICATE_TITLE_FOR_USER'
                });
            }
        } catch (err) {
            console.log('Error checking for duplicate meeting title:', err);
            // Continue with the meeting creation even if there's an error checking for duplicates
        }

        // Fix: Use MeetingTypeDefinition instead of MeetingType
        const meetingType = await MeetingTypeDefinition.findOne({
            _id: req.body.meetingTypeId,
            createdBy: req.user._id
        });

        if (!meetingType) {
            return res.status(404).json({
                success: false,
                message: 'Meeting type not found'
            });
        }

        // Handle date and time combination
        let scheduledAt;
        let meetingDate;

        if (req.body.date && req.body.time) {
            // Combine date and time into a proper DateTime
            const dateStr = req.body.date; // Expected format: "2024-02-01"
            const timeStr = req.body.time; // Expected format: "14:30"

            meetingDate = dateStr; // Store the date separately

            // Use the meeting type's timezone or default to UTC
            const timezone = req.body.timezone || meetingType.timezone || 'UTC';

            // Create date in the specified timezone
            const moment = require('moment-timezone');
            scheduledAt = moment.tz(`${dateStr} ${timeStr}`, 'YYYY-MM-DD HH:mm', timezone).toDate();

            // Get current time in the same timezone for accurate comparison
            const currentTimeInTimezone = moment.tz(timezone);
            const scheduledTimeInTimezone = moment.tz(scheduledAt, timezone);

            // Validate the date and time is in the future (with 5-minute buffer)
            if (scheduledTimeInTimezone.isSameOrBefore(currentTimeInTimezone.add(5, 'minutes'))) {
                return res.status(400).json({
                    success: false,
                    message: `Meeting time must be at least 5 minutes in the future. Current time in ${timezone}: ${currentTimeInTimezone.format('YYYY-MM-DD HH:mm')}`,
                    currentTime: currentTimeInTimezone.format('YYYY-MM-DD HH:mm'),
                    requestedTime: scheduledTimeInTimezone.format('YYYY-MM-DD HH:mm'),
                    timezone: timezone
                });
            }
        } else if (req.body.scheduledAt) {
            // Use existing scheduledAt if provided
            scheduledAt = new Date(req.body.scheduledAt);
            meetingDate = scheduledAt.toISOString().split('T')[0]; // Extract date from scheduledAt

            // Validate the scheduled time is in the future (with 5-minute buffer)
            const currentTime = new Date();
            const fiveMinutesFromNow = new Date(currentTime.getTime() + 5 * 60 * 1000);

            if (scheduledAt <= fiveMinutesFromNow) {
                return res.status(400).json({
                    success: false,
                    message: 'Meeting time must be at least 5 minutes in the future',
                    currentTime: currentTime.toISOString(),
                    requestedTime: scheduledAt.toISOString()
                });
            }
        } else {
            return res.status(400).json({
                success: false,
                message: 'Either date/time or scheduledAt is required'
            });
        }

        const meetingCreateData = {
            ...req.body,
            userId: req.user._id,
            createdBy: req.user._id, // Use createdBy for consistency
            scheduledAt: scheduledAt,
            date: meetingDate,
            time: req.body.time, // Ensure time field is included
            duration: req.body.duration || meetingType.defaultDuration,
            organizer: {
                name: req.user.fullName || req.user.name || 'Unknown',
                email: req.user.email
            }
        };

        const meeting = await Meeting.create(meetingCreateData);

        // Increment booking count for meeting type
        await meetingType.incrementBookings();

        const populatedMeeting = await Meeting.findById(meeting._id)
            .populate('meetingType', 'name color defaultDuration availableDate'); // Fix: Populate correct fields        // 🎯 GOOGLE MEET INTEGRATION: Generate real Google Meet link
        let googleMeetData = null;
        let meetingLinkWarning = null;

        try {
            console.log('🎯 Creating Google Meet link for meeting...');
            const googleMeetService = require('../services/googleMeetService');

            // Prepare attendees: ORGANIZER FIRST (crucial for host privileges)
            const organizerEmail = req.user.email;
            const organizerName = req.user.fullName || req.user.name || `${req.user.firstName} ${req.user.lastName}` || 'Meeting Organizer';

            const attendees = [
                {
                    email: organizerEmail,
                    name: organizerName,
                    isOrganizer: true  // Mark as organizer for host privileges
                }
            ];

            // Add customer/attendee if provided
            if (req.body.attendeeEmail) {
                attendees.push({
                    email: req.body.attendeeEmail,
                    name: req.body.attendeeName || req.body.attendeeEmail.split('@')[0],
                    isOrganizer: false
                });
            }

            console.log('👥 Dashboard meeting attendees:', {
                organizer: `${organizerName} (${organizerEmail}) [HOST]`,
                guest: req.body.attendeeEmail ? `${req.body.attendeeName || 'Guest'} (${req.body.attendeeEmail}) [GUEST]` : 'None'
            });

            // Generate real Google Meet link
            googleMeetData = await googleMeetService.createMeeting({
                summary: meeting.title || 'Meeting',
                description: meeting.description || 'Scheduled meeting',
                startDateTime: `${meetingDate}T${req.body.time}`,
                duration: meeting.duration,
                attendees: attendees,
                timezone: req.body.timezone || 'UTC'
            });

            if (googleMeetData.success) {
                // Update meeting with Google Meet details
                await Meeting.findByIdAndUpdate(meeting._id, {
                    meetingUrl: googleMeetData.meetUrl,
                    calendarEventId: googleMeetData.calendarEventId,
                    location: `Google Meet: ${googleMeetData.meetUrl}`
                });

                console.log('✅ Google Meet link generated:', googleMeetData.meetUrl);
            }

        } catch (meetError) {
            console.error('❌ Google Meet creation failed:', meetError.message);
            meetingLinkWarning = 'Meeting created successfully, but Google Meet link generation failed. You can add a video conferencing link manually.';
        }

        // Format meeting data for notification
        const formattedMeeting = {
            _id: populatedMeeting._id,
            title: populatedMeeting.title,
            date: meetingDate || populatedMeeting.formattedDate, // Use stored date or virtual
            time: populatedMeeting.formattedTime,
            scheduledAt: populatedMeeting.scheduledAt, // Include full datetime
            duration: populatedMeeting.duration,
            attendeeCount: populatedMeeting.attendeeCount,
            meetingType: populatedMeeting.meetingType
        };

        // Send real-time notification
        try {
            notificationService.sendMeetingCreated(req.user._id, formattedMeeting);
        } catch (notificationError) {
            console.log('Notification error:', notificationError.message);
            // Don't fail the meeting creation if notification fails
        }

        // Send email notifications if attendee information is provided
        try {
            if (req.body.attendeeEmail && req.body.attendeeName) {
                const EmailService = require('../services/emailService');
                const emailService = new EmailService();

                // Send confirmation to attendee
                console.log('📧 Sending booking confirmation to attendee:', req.body.attendeeEmail);
                await emailService.sendBookingConfirmation({
                    guestEmail: req.body.attendeeEmail,
                    guestName: req.body.attendeeName,
                    hostName: req.user.fullName || req.user.name || 'Meeting Organizer',
                    meetingTitle: meeting.title,
                    scheduledAt: scheduledAt,
                    date: meetingDate,
                    time: req.body.time,
                    duration: meeting.duration,
                    meetingLink: googleMeetData?.meetUrl,
                    notes: meeting.description,
                    timezone: req.body.timezone || 'UTC'
                });

                // Send notification to organizer
                console.log('📧 Sending booking notification to organizer:', req.user.email);
                await emailService.sendBookingNotification({
                    hostEmail: req.user.email,
                    hostName: req.user.fullName || req.user.name || 'Meeting Organizer',
                    guestName: req.body.attendeeName,
                    guestEmail: req.body.attendeeEmail,
                    meetingTitle: meeting.title,
                    scheduledAt: scheduledAt,
                    duration: meeting.duration,
                    meetingLink: googleMeetData?.meetUrl,
                    notes: req.body.notes || meeting.description,
                    timezone: req.body.timezone || 'UTC'
                });

                console.log('✅ Email notifications sent successfully');
            }
        } catch (emailError) {
            console.error('❌ Error sending email notifications:', emailError);
            // Don't fail the meeting creation if email fails
        }

        console.log('Meeting created successfully:', {
            meetingId: meeting._id,
            userId: req.user._id,
            title: meeting.title
        });

        res.status(201).json({
            success: true,
            message: 'Meeting created successfully',
            data: {
                meeting: {
                    ...populatedMeeting.toObject(),
                    date: meetingDate,
                    formattedDate: meetingDate,
                    meetingUrl: googleMeetData?.meetUrl,
                    calendarEventId: googleMeetData?.calendarEventId
                },
                googleMeet: googleMeetData ? {
                    meetUrl: googleMeetData.meetUrl,
                    calendarEventId: googleMeetData.calendarEventId,
                    joinUrl: googleMeetData.meetUrl
                } : null,
                warning: meetingLinkWarning,
                notification: 'Real-time notification sent'
            }
        });
    } catch (error) {
        console.error('Meeting creation error:', error);
        next(error);
    }
};

// @desc    Update meeting
// @route   PUT /api/v1/meetings/:id
// @access  Private
const updateMeeting = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        } const meeting = await Meeting.findOneAndUpdate(
            { _id: req.params.id, userId: req.user._id },
            req.body,
            { new: true, runValidators: true }
        ).populate('meetingTypeId', 'name color duration');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Meeting not found'
            });
        }

        // Format meeting to ensure time field is included
        const formattedMeeting = {
            id: meeting._id,
            title: meeting.title,
            description: meeting.description,
            date: meeting.date || meeting.formattedDate,
            time: meeting.time || meeting.formattedTime,
            duration: meeting.duration,
            scheduledAt: meeting.scheduledAt,
            status: meeting.status,
            attendees: meeting.attendees,
            attendeeCount: meeting.attendeeCount,
            confirmedAttendeeCount: meeting.confirmedAttendeeCount,
            organizer: meeting.organizer,
            location: meeting.location,
            notes: meeting.notes,
            timezone: meeting.timezone,
            guestInfo: meeting.guestInfo,
            meetingType: meeting.meetingTypeId,
            createdAt: meeting.createdAt,
            updatedAt: meeting.updatedAt
        };

        res.json({
            success: true,
            message: 'Meeting updated successfully',
            data: { meeting: formattedMeeting }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete meeting
// @route   DELETE /api/v1/meetings/:id
// @access  Private
const deleteMeeting = async (req, res, next) => {
    console.log(`🔄 Delete meeting request received for ID: ${req.params.id}`);
    try {
        const meeting = await Meeting.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Meeting not found'
            });
        }

        console.log(`🔍 Found meeting to delete: ${meeting.title} (${meeting._id})`);

        // Delete associated Google Calendar event if available
        if (meeting.calendarEventId) {
            try {
                console.log(`🗑️ Deleting Google Calendar event: ${meeting.calendarEventId}`);
                const googleMeetService = require('../services/googleMeetService');
                await googleMeetService.deleteMeeting(meeting.calendarEventId);
                console.log('✅ Google Calendar event deleted successfully');
            } catch (calendarError) {
                console.error('⚠️ Failed to delete Google Calendar event:', calendarError.message);
                // Continue with meeting deletion even if calendar deletion failed
            }
        }

        // Decrement booking count for meeting type
        const meetingTypeId = meeting.meetingTypeId || meeting.meetingType;
        if (meetingTypeId) {
            const meetingType = await MeetingTypeDefinition.findById(meetingTypeId);
            if (meetingType) {
                await meetingType.decrementBookings();
                console.log(`📉 Decremented booking count for meeting type: ${meetingType.name} (${meetingType._id})`);
            } else {
                console.log(`⚠️ Meeting type not found for ID: ${meetingTypeId}`);
            }
        } else {
            console.log(`⚠️ No meeting type associated with this meeting`);
        }

        // Delete the meeting from database
        const deleteResult = await Meeting.findByIdAndDelete(meeting._id);
        console.log(`🗑️ Meeting deleted: ${meeting._id}, Result:`, deleteResult ? 'Success' : 'Failed');

        // Get updated dashboard stats using the shared helper function
        // Import getFreshDashboardStats to ensure we get fresh data after deletion
        const { getDashboardStats, getFreshDashboardStats } = require('../utils/dashboardStatsHelper');
        const userId = req.user._id;

        // Get both formatted and raw stats - using getFreshDashboardStats to force a fresh query
        console.log(`🔄 Getting fresh dashboard stats after deletion for user: ${userId}`);
        const dashboardStats = await getFreshDashboardStats(userId, true);
        const rawStats = await getFreshDashboardStats(userId, false);

        console.log('Updated Dashboard Stats after deletion:', rawStats);

        // Return success response with updated counts in the exact format the frontend expects
        res.json({
            success: true,
            message: 'Meeting and all associated resources deleted successfully',
            data: {
                dashboardStats: dashboardStats,
                rawStats: rawStats
            }
        });
    } catch (error) {
        console.error('Meeting deletion error:', error);
        next(error);
    }
};

// @desc    Update meeting status
// @route   PATCH /api/v1/meetings/:id/status
// @access  Private
const updateMeetingStatus = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { status } = req.body;

        const meeting = await Meeting.findOneAndUpdate(
            { _id: req.params.id, userId: req.user._id },
            { status },
            { new: true, runValidators: true }
        ).populate('meetingTypeId', 'name color duration');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Meeting not found'
            });
        }

        res.json({
            success: true,
            message: 'Meeting status updated successfully',
            data: { meeting }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete all meetings (Admin only)
// @route   DELETE /api/v1/meetings/admin/clear-all
// @access  Private (Admin)
const deleteAllMeetings = async (req, res, next) => {
    try {
        // Optional: Add admin role check
        // if (req.user.role !== 'admin') {
        //     return res.status(403).json({
        //         success: false,
        //         message: 'Admin access required'
        //     });
        // }

        // Get count before deletion for logging
        const totalMeetings = await Meeting.countDocuments({});
        
        // Delete all meetings
        const deleteResult = await Meeting.deleteMany({});
        
        console.log(`Admin cleared all meetings: ${deleteResult.deletedCount} meetings deleted`);
        
        res.json({
            success: true,
            message: 'All meetings deleted successfully',
            data: {
                totalMeetingsBeforeDeletion: totalMeetings,
                deletedCount: deleteResult.deletedCount
            }
        });
    } catch (error) {
        console.error('Error deleting all meetings:', error);
        next(error);
    }
};

module.exports = {
    getMeetings,
    getUpcomingMeetings,
    getMeetingById,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    updateMeetingStatus,
    deleteAllMeetings
};
