const { validationResult } = require('express-validator');
const Meeting = require('../models/Meeting');
const MeetingType = require('../models/MeetingType');
const MeetingTypeDefinition = require('../models/MeetingTypeDefinition');
const User = require('../models/User');
const EmailService = require('../services/emailService');
const googleMeetService = require('../services/googleMeetService');
const notificationService = require('../services/simpleNotificationService'); // Add notification service
const moment = require('moment-timezone');
// Multi-provider video meeting services
const zoomMeetingSyncy = require('../services/ZoomMeetingSyncy');
const googleMeetMeetingSyncy = require('../services/GoogleMeetMeetingSyncy');
const teamsMeetingSyncy = require('../services/TeamsMeetingSyncy');
const vitelGlobalMeetingSyncy = require('../services/VitelGlobalMeetingSyncy');
const AdvancedIntegration = require('../models/AdvancedIntegration');

// Create email service instance
const emailService = new EmailService();

// @desc    Get user's events with advanced filtering and pagination
// @route   GET /api/v1/events
// @access  Private
const getEvents = async (req, res, next) => {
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
            limit = 20,
            status,
            startDate,
            endDate,
            timezone = 'UTC',
            view = 'month', // day, week, month, year
            search,
            sortBy = 'scheduledAt',
            sortOrder = 'asc'
        } = req.query;

        const skip = (page - 1) * limit;
        let filter = {
            $or: [
                { userId: req.user._id },
                { meetingOwnerId: req.user._id }
            ]
        };

        // Status filter
        if (status && status !== 'all') {
            filter.status = status;
        }

        // Date range filter based on view
        const now = moment().tz(timezone);
        let dateFilter = {};

        if (startDate && endDate) {
            dateFilter = {
                $gte: moment.tz(startDate, timezone).startOf('day').toDate(),
                $lte: moment.tz(endDate, timezone).endOf('day').toDate()
            };
        } else if (view) {
            switch (view) {
                case 'day':
                    dateFilter = {
                        $gte: now.clone().startOf('day').toDate(),
                        $lte: now.clone().endOf('day').toDate()
                    };
                    break;
                case 'week':
                    dateFilter = {
                        $gte: now.clone().startOf('week').toDate(),
                        $lte: now.clone().endOf('week').toDate()
                    };
                    break;
                case 'month':
                    dateFilter = {
                        $gte: now.clone().startOf('month').toDate(),
                        $lte: now.clone().endOf('month').toDate()
                    };
                    break;
                case 'year':
                    dateFilter = {
                        $gte: now.clone().startOf('year').toDate(),
                        $lte: now.clone().endOf('year').toDate()
                    };
                    break;
            }
        }

        if (Object.keys(dateFilter).length > 0) {
            filter.scheduledAt = dateFilter;
        }

        // Search filter
        if (search) {
            filter.$or = [
                ...filter.$or,
                { title: { $regex: search, $options: 'i' } },
                { 'guestInfo.name': { $regex: search, $options: 'i' } },
                { 'guestInfo.email': { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } }
            ];
        }

        // Build sort object
        const sortObject = {};
        sortObject[sortBy] = sortOrder === 'desc' ? -1 : 1;

        const meetings = await Meeting.find(filter)
            .populate('meetingTypeId', 'name duration color')
            .populate('userId', 'firstName lastName email avatar')
            .populate('meetingOwnerId', 'firstName lastName email avatar')
            .sort(sortObject)
            .skip(skip)
            .limit(parseInt(limit))
            .lean();

        const totalMeetings = await Meeting.countDocuments(filter);
        const totalPages = Math.ceil(totalMeetings / limit);

        // Format meetings for frontend
        const formattedMeetings = meetings.map(meeting => ({
            id: meeting._id,
            title: meeting.title,
            description: meeting.description,
            scheduledAt: meeting.scheduledAt,
            date: meeting.date,
            time: meeting.time,
            timezone: meeting.timezone,
            status: meeting.status,
            duration: meeting.meetingTypeId?.duration || 30,
            meetingType: {
                id: meeting.meetingTypeId?._id,
                name: meeting.meetingTypeId?.name,
                color: meeting.meetingTypeId?.color
            },
            guest: meeting.guestInfo ? {
                name: meeting.guestInfo.name,
                email: meeting.guestInfo.email,
                phone: meeting.guestInfo.phone
            } : null,
            host: meeting.meetingOwnerId ? {
                id: meeting.meetingOwnerId._id,
                name: `${meeting.meetingOwnerId.firstName} ${meeting.meetingOwnerId.lastName}`,
                email: meeting.meetingOwnerId.email,
                avatar: meeting.meetingOwnerId.avatar
            } : null,
            meetingLinks: meeting.meetingLinks,
            createdAt: meeting.createdAt,
            updatedAt: meeting.updatedAt
        }));

        // Get event statistics
        const stats = await getEventStatsInternal(req.user._id, timezone);

        res.json({
            success: true,
            data: {
                events: formattedMeetings,
                pagination: {
                    currentPage: parseInt(page),
                    totalPages,
                    totalEvents: totalMeetings,
                    hasNextPage: page < totalPages,
                    hasPrevPage: page > 1
                },
                stats,
                filters: {
                    status,
                    view,
                    startDate,
                    endDate,
                    search
                }
            }
        });

    } catch (error) {
        console.error('Get events error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch events',
            error: error.message
        });
    }
};

// @desc    Get calendar view of events
// @route   GET /api/v1/events/calendar
// @access  Private
const getCalendarEvents = async (req, res, next) => {
    try {
        const {
            month = moment().month() + 1,
            year = moment().year(),
            timezone = 'UTC'
        } = req.query;

        const startDate = moment.tz(`${year}-${month}-01`, timezone).startOf('month');
        const endDate = startDate.clone().endOf('month');

        const meetings = await Meeting.find({
            $or: [
                { userId: req.user._id },
                { meetingOwnerId: req.user._id }
            ],
            scheduledAt: {
                $gte: startDate.toDate(),
                $lte: endDate.toDate()
            }
        })
            .populate('meetingTypeId', 'name duration color')
            .populate('userId', 'firstName lastName')
            .populate('meetingOwnerId', 'firstName lastName')
            .sort({ scheduledAt: 1 })
            .lean();

        // Group events by date
        const calendar = {};
        meetings.forEach(meeting => {
            const dateKey = moment(meeting.scheduledAt).tz(timezone).format('YYYY-MM-DD');

            if (!calendar[dateKey]) {
                calendar[dateKey] = [];
            }

            calendar[dateKey].push({
                id: meeting._id,
                title: meeting.title,
                time: moment(meeting.scheduledAt).tz(timezone).format('HH:mm'),
                duration: meeting.meetingTypeId?.duration || 30,
                status: meeting.status,
                color: meeting.meetingTypeId?.color || '#007bff',
                type: meeting.meetingTypeId?.name,
                isHost: meeting.meetingOwnerId?._id?.toString() === req.user._id.toString()
            });
        });

        res.json({
            success: true,
            data: {
                calendar,
                month: parseInt(month),
                year: parseInt(year),
                timezone
            }
        });

    } catch (error) {
        console.error('Get calendar events error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch calendar events',
            error: error.message
        });
    }
};

// @desc    Get available time slots for a meeting type
// @route   GET /api/v1/events/availability/:meetingTypeId
// @access  Private
const getAvailableTimeSlots = async (req, res, next) => {
    try {
        const { meetingTypeId } = req.params;
        const {
            date,
            timezone = 'UTC',
            duration = 30
        } = req.query;

        if (!date) {
            return res.status(400).json({
                success: false,
                message: 'Date parameter is required'
            });
        }

        const meetingType = await MeetingType.findById(meetingTypeId);
        if (!meetingType) {
            return res.status(404).json({
                success: false,
                message: 'Meeting type not found'
            });
        }

        const targetDate = moment.tz(date, timezone);
        const dayOfWeek = targetDate.format('dddd').toLowerCase();

        // Check if the day is available
        if (!meetingType.availability.days.includes(dayOfWeek)) {
            return res.json({
                success: true,
                data: {
                    date,
                    availableSlots: [],
                    message: 'No availability on this date'
                }
            });
        }

        // Get existing bookings for the date
        const existingBookings = await Meeting.find({
            meetingOwnerId: meetingType.userId,
            date: targetDate.format('YYYY-MM-DD'),
            status: { $in: ['confirmed', 'pending'] }
        });

        // Generate time slots
        const slots = [];
        const workingHours = meetingType.availability.hours;
        const startTime = moment.tz(`${date} ${workingHours.start}`, timezone);
        const endTime = moment.tz(`${date} ${workingHours.end}`, timezone);
        const slotDuration = parseInt(duration);
        const bufferTime = meetingType.bufferTime || 0;

        let currentSlot = startTime.clone();

        while (currentSlot.clone().add(slotDuration, 'minutes').isSameOrBefore(endTime)) {
            const slotTime = currentSlot.format('HH:mm');
            const slotEnd = currentSlot.clone().add(slotDuration, 'minutes');

            // Check if slot conflicts with existing bookings
            const hasConflict = existingBookings.some(booking => {
                const bookingStart = moment.tz(`${booking.date} ${booking.time}`, timezone);
                const bookingEnd = bookingStart.clone().add(booking.duration || 30, 'minutes');

                return currentSlot.isBefore(bookingEnd) && slotEnd.isAfter(bookingStart);
            });

            if (!hasConflict && currentSlot.isAfter(moment().tz(timezone))) {
                slots.push({
                    time: slotTime,
                    datetime: currentSlot.toISOString(),
                    available: true,
                    formattedTime: currentSlot.format('h:mm A')
                });
            }

            currentSlot.add(slotDuration + bufferTime, 'minutes');
        }

        res.json({
            success: true,
            data: {
                date,
                meetingType: {
                    id: meetingType._id,
                    name: meetingType.name,
                    duration: meetingType.duration
                },
                availableSlots: slots,
                timezone
            }
        });

    } catch (error) {
        console.error('Get available time slots error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch available time slots',
            error: error.message
        });
    }
};

// @desc    Get event statistics
// @route   GET /api/v1/events/stats
// @access  Private
const getEventStats = async (req, res, next) => {
    try {
        const { timezone = 'UTC' } = req.query;
        const stats = await getEventStatsInternal(req.user._id, timezone);

        res.json({
            success: true,
            data: stats
        });

    } catch (error) {
        console.error('Get event stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch event statistics',
            error: error.message
        });
    }
};

// Internal helper function for event statistics
const getEventStatsInternal = async (userId, timezone = 'UTC') => {
    const now = moment().tz(timezone);

    // Total events
    const totalEvents = await Meeting.countDocuments({
        $or: [{ userId }, { meetingOwnerId: userId }]
    });

    // This month's events
    const thisMonthStart = now.clone().startOf('month');
    const thisMonthEnd = now.clone().endOf('month');

    const thisMonthEvents = await Meeting.countDocuments({
        $or: [{ userId }, { meetingOwnerId: userId }],
        scheduledAt: {
            $gte: thisMonthStart.toDate(),
            $lte: thisMonthEnd.toDate()
        }
    });

    // This week's events
    const thisWeekStart = now.clone().startOf('week');
    const thisWeekEnd = now.clone().endOf('week');

    const thisWeekEvents = await Meeting.countDocuments({
        $or: [{ userId }, { meetingOwnerId: userId }],
        scheduledAt: {
            $gte: thisWeekStart.toDate(),
            $lte: thisWeekEnd.toDate()
        }
    });

    // Upcoming events
    const upcomingEvents = await Meeting.countDocuments({
        $or: [{ userId }, { meetingOwnerId: userId }],
        scheduledAt: { $gte: now.toDate() },
        status: { $in: ['confirmed', 'pending'] }
    });

    // Events by status
    const statusStats = await Meeting.aggregate([
        {
            $match: {
                $or: [{ userId }, { meetingOwnerId: userId }]
            }
        },
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 }
            }
        }
    ]);

    const statusMap = {};
    statusStats.forEach(stat => {
        statusMap[stat._id] = stat.count;
    });

    return {
        totalEvents,
        thisMonthEvents,
        thisWeekEvents,
        upcomingEvents,
        byStatus: {
            confirmed: statusMap.confirmed || 0,
            pending: statusMap.pending || 0,
            cancelled: statusMap.cancelled || 0,
            completed: statusMap.completed || 0
        }
    };
};

// @desc    Get event by ID
// @route   GET /api/v1/events/:id
// @access  Private
const getEventById = async (req, res, next) => {
    try {
        const { id } = req.params;

        const meeting = await Meeting.findOne({
            _id: id,
            $or: [
                { userId: req.user._id },
                { meetingOwnerId: req.user._id }
            ]
        })
            .populate('meetingTypeId', 'name duration color description')
            .populate('userId', 'firstName lastName email avatar')
            .populate('meetingOwnerId', 'firstName lastName email avatar')
            .lean();

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        const formattedMeeting = {
            id: meeting._id,
            title: meeting.title,
            description: meeting.description,
            scheduledAt: meeting.scheduledAt,
            date: meeting.date,
            time: meeting.time,
            timezone: meeting.timezone,
            status: meeting.status,
            duration: meeting.duration,
            meetingType: {
                id: meeting.meetingTypeId?._id,
                name: meeting.meetingTypeId?.name,
                color: meeting.meetingTypeId?.color,
                description: meeting.meetingTypeId?.description
            },
            guest: meeting.guestInfo ? {
                name: meeting.guestInfo.name,
                email: meeting.guestInfo.email,
                phone: meeting.guestInfo.phone
            } : null,
            host: meeting.meetingOwnerId ? {
                id: meeting.meetingOwnerId._id,
                name: `${meeting.meetingOwnerId.firstName} ${meeting.meetingOwnerId.lastName}`,
                email: meeting.meetingOwnerId.email,
                avatar: meeting.meetingOwnerId.avatar
            } : null,
            attendee: meeting.userId ? {
                id: meeting.userId._id,
                name: `${meeting.userId.firstName} ${meeting.userId.lastName}`,
                email: meeting.userId.email,
                avatar: meeting.userId.avatar
            } : null,
            meetingLinks: meeting.meetingLinks,
            createdAt: meeting.createdAt,
            updatedAt: meeting.updatedAt,
            isHost: meeting.meetingOwnerId?._id?.toString() === req.user._id.toString()
        };

        res.json({
            success: true,
            data: formattedMeeting
        });

    } catch (error) {
        console.error('Get event by ID error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch event details',
            error: error.message
        });
    }
};

// @desc    Update event status
// @route   PATCH /api/v1/events/:id/status
// @access  Private
const updateEventStatus = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { status, reason } = req.body;

        const validStatuses = ['confirmed', 'pending', 'cancelled', 'completed'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid status. Must be one of: ' + validStatuses.join(', ')
            });
        }

        const meeting = await Meeting.findOne({
            _id: id,
            $or: [
                { userId: req.user._id },
                { meetingOwnerId: req.user._id }
            ]
        }).populate('meetingOwnerId', 'firstName lastName email');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        const oldStatus = meeting.status;
        meeting.status = status;

        if (reason) {
            meeting.statusReason = reason;
        }

        await meeting.save();

        // Send notification email if status changed to cancelled
        if (status === 'cancelled' && oldStatus !== 'cancelled') {
            try {
                await emailService.sendMeetingCancellation({
                    meeting,
                    reason,
                    cancelledBy: `${req.user.firstName} ${req.user.lastName}`
                });
            } catch (emailError) {
                console.error('Failed to send cancellation email:', emailError);
            }
        }

        res.json({
            success: true,
            message: 'Event status updated successfully',
            data: {
                id: meeting._id,
                status: meeting.status,
                statusReason: meeting.statusReason,
                updatedAt: meeting.updatedAt
            }
        });

    } catch (error) {
        console.error('Update event status error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update event status',
            error: error.message
        });
    }
};

// @desc    Reschedule event
// @route   PATCH /api/v1/events/:id/reschedule
// @access  Private
const rescheduleEvent = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { date, time, timezone, reason } = req.body;

        if (!date || !time) {
            return res.status(400).json({
                success: false,
                message: 'Date and time are required for rescheduling'
            });
        }

        const meeting = await Meeting.findOne({
            _id: id,
            $or: [
                { userId: req.user._id },
                { meetingOwnerId: req.user._id }
            ]
        }).populate('meetingOwnerId', 'firstName lastName email');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        // Store old scheduling info
        const oldScheduling = {
            date: meeting.date,
            time: meeting.time,
            scheduledAt: meeting.scheduledAt
        };

        // Update scheduling info
        const newScheduledAt = moment.tz(`${date} ${time}`, timezone || meeting.timezone);

        meeting.date = date;
        meeting.time = time;
        meeting.scheduledAt = newScheduledAt.toDate();

        if (timezone) {
            meeting.timezone = timezone;
        }

        if (reason) {
            meeting.rescheduleReason = reason;
        }

        await meeting.save();

        // Send reschedule notification email
        try {
            await emailService.sendMeetingReschedule({
                meeting,
                oldScheduling,
                newScheduling: {
                    date: meeting.date,
                    time: meeting.time,
                    scheduledAt: meeting.scheduledAt
                },
                reason,
                rescheduledBy: `${req.user.firstName} ${req.user.lastName}`
            });
        } catch (emailError) {
            console.error('Failed to send reschedule email:', emailError);
        }

        res.json({
            success: true,
            message: 'Event rescheduled successfully',
            data: {
                id: meeting._id,
                date: meeting.date,
                time: meeting.time,
                scheduledAt: meeting.scheduledAt,
                timezone: meeting.timezone,
                updatedAt: meeting.updatedAt
            }
        });

    } catch (error) {
        console.error('Reschedule event error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to reschedule event',
            error: error.message
        });
    }
};

// @desc    Send reminder for event
// @route   POST /api/v1/events/:id/remind
// @access  Private
const sendReminder = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { message, type = 'general' } = req.body;

        const meeting = await Meeting.findOne({
            _id: id,
            meetingOwnerId: req.user._id // Only host can send reminders
        })
            .populate('meetingTypeId', 'name duration')
            .populate('meetingOwnerId', 'firstName lastName email');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Event not found or you do not have permission to send reminders'
            });
        }

        // Send reminder email
        await emailService.sendMeetingReminder({
            meeting,
            customMessage: message,
            reminderType: type
        });

        res.json({
            success: true,
            message: 'Reminder sent successfully'
        });

    } catch (error) {
        console.error('Send reminder error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send reminder',
            error: error.message
        });
    }
};

// @desc    Cancel/Delete event
// @route   DELETE /api/v1/events/:id
// @access  Private
const cancelEvent = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        const meeting = await Meeting.findOne({
            _id: id,
            $or: [
                { userId: req.user._id },
                { meetingOwnerId: req.user._id }
            ]
        }).populate('meetingOwnerId', 'firstName lastName email');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        // Update status to cancelled instead of deleting
        meeting.status = 'cancelled';
        meeting.cancelledAt = new Date();
        meeting.cancelledBy = req.user._id;

        if (reason) {
            meeting.cancellationReason = reason;
        }

        await meeting.save();

        // Send cancellation email
        try {
            await emailService.sendMeetingCancellation({
                meeting,
                reason,
                cancelledBy: `${req.user.firstName} ${req.user.lastName}`
            });
        } catch (emailError) {
            console.error('Failed to send cancellation email:', emailError);
        }

        res.json({
            success: true,
            message: 'Event cancelled successfully'
        });

    } catch (error) {
        console.error('Cancel event error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to cancel event',
            error: error.message
        });
    }
};

// @desc    Create a new event with professional scheduling
// @route   POST /api/v1/events
// @access  Private
const createEvent = async (req, res, next) => {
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
            title,
            description,
            date,
            time,
            duration,
            timezone = 'UTC',
            location,
            attendees = [],
            type = 'meeting'
        } = req.body;

        console.log('🎯 Creating professional event:', {
            title,
            date,
            time,
            timezone,
            location: location?.type,
            attendeesCount: attendees.length
        });

        // Validate that the event is scheduled in the future
        const eventDateTime = moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone);
        const now = moment().tz(timezone);

        if (eventDateTime.isSameOrBefore(now.clone().add(5, 'minutes'))) {
            return res.status(400).json({
                success: false,
                message: 'Event must be scheduled at least 5 minutes in the future',
                debug: {
                    requestedDateTime: eventDateTime.format(),
                    currentDateTime: now.format(),
                    timezone: timezone
                }
            });
        }

        // Get user information
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Create a temporary meeting type for this event if none exists
        let meetingType = await MeetingType.findOne({
            userId: req.user._id,
            name: 'Quick Meeting'
        });

        if (!meetingType) {
            meetingType = new MeetingType({
                userId: req.user._id,
                name: 'Quick Meeting',
                description: 'Automatically created for quick event scheduling',
                duration: duration,
                color: '#667eea',
                isActive: true
            });
            await meetingType.save();
        }

        // Prepare location data
        let locationData = {
            type: location?.type || 'video-call'
        };

        if (location?.address) {
            locationData.address = location.address;
        }
        if (location?.phone) {
            locationData.phone = location.phone;
        }

        // Store original user-selected date and time
        const originalDate = date;
        const originalTime = time;

        // Convert to UTC for consistent storage
        const scheduledAt = eventDateTime.utc().toDate();
        const storageDate = eventDateTime.format('YYYY-MM-DD');
        const storageTime = eventDateTime.format('HH:mm');

        // Create the meeting record
        const meetingData = {
            userId: req.user._id,
            meetingOwnerId: req.user._id,
            meetingTypeId: meetingType._id,
            title: title,
            description: description || '',
            scheduledAt: scheduledAt,
            date: storageDate,
            time: storageTime,
            originalDate: originalDate,
            originalTime: originalTime,
            duration: duration,
            timezone: timezone,
            attendees: attendees.map(attendee => ({
                name: attendee.name || attendee.email.split('@')[0],
                email: attendee.email,
                status: 'pending'
            })),
            organizer: {
                name: user.name || user.email.split('@')[0],
                email: user.email
            },
            status: 'confirmed',
            location: locationData,
            meetingLink: '',
            isRecurring: false,
            metadata: {
                createdVia: 'event-creation-form',
                source: 'web-form',
                timezone: timezone,
                originalDateTime: eventDateTime.toISOString()
            }
        };

        console.log('📅 Meeting data prepared:', {
            scheduledAt: scheduledAt,
            originalDate: originalDate,
            originalTime: originalTime,
            storageDate: storageDate,
            storageTime: storageTime,
            timezone: timezone
        });

        // Create the meeting
        const meeting = new Meeting(meetingData);
        await meeting.save();

        console.log('✅ Meeting created successfully:', meeting._id);

        // Handle video meeting creation for video calls using multi-provider logic
        let meetingLink = '';
        let calendarEventData = null;
        let activeIntegrationType = null;
        let videoMeetingData = null;

        if (locationData.type === 'video-call') {
            try {
                console.log('🔍 Checking active video integrations for user:', req.user._id);

                // Check for active Zoom integration
                const activeZoomIntegration = await AdvancedIntegration.findOne({
                    userId: req.user._id,
                    service: 'zoom',
                    isActive: true
                });

                // Check for active Google Meet integration
                const activeGoogleMeetIntegration = await AdvancedIntegration.findOne({
                    userId: req.user._id,
                    service: 'google_meet',
                    isActive: true
                });

                // Check for active Teams integration
                const activeTeamsIntegration = await AdvancedIntegration.findOne({
                    userId: req.user._id,
                    service: 'teams',
                    isActive: true
                });

                // Check for active VitelGlobal integration
                const activeVitelGlobalIntegration = await AdvancedIntegration.findOne({
                    userId: req.user._id,
                    service: 'vitelglobal',
                    isActive: true
                });

                console.log('🔍 Active Integrations Found:', {
                    zoom: !!activeZoomIntegration,
                    googleMeet: !!activeGoogleMeetIntegration,
                    teams: !!activeTeamsIntegration,
                    vitelglobal: !!activeVitelGlobalIntegration
                });

                if (activeZoomIntegration) {
                    activeIntegrationType = 'zoom';
                    console.log('🎥 Creating Zoom meeting for event...');
                    
                    videoMeetingData = await zoomMeetingSyncy.createZoomMeetingForUser(
                        req.user._id, // userId (meeting organizer)
                        title, // topic
                        eventDateTime.toISOString(), // startTime
                        duration // duration
                    );

                    if (videoMeetingData && videoMeetingData.id && !videoMeetingData.error) {
                        meeting.zoomMeetingId = videoMeetingData.id;
                        meeting.zoomJoinUrl = videoMeetingData.join_url;
                        meeting.zoomStartUrl = videoMeetingData.start_url;
                        meeting.zoomPassword = videoMeetingData.password;
                        meeting.videoProvider = 'zoom';
                        meetingLink = videoMeetingData.join_url;
                        console.log('✅ Zoom meeting created successfully:', videoMeetingData.id);
                    } else {
                        throw new Error(videoMeetingData?.error || 'Failed to create Zoom meeting');
                    }

                } else if (activeGoogleMeetIntegration) {
                    activeIntegrationType = 'google_meet';
                    console.log('🎥 Creating Google Meet meeting for event...');
                    
                    videoMeetingData = await googleMeetMeetingSyncy.createGoogleMeet(
                        req.user._id, // userId (meeting organizer)
                        title, // topic
                        eventDateTime.toISOString(), // startTime
                        duration // duration
                    );

                    if (videoMeetingData && videoMeetingData.id && !videoMeetingData.error) {
                        meeting.googleMeetEventId = videoMeetingData.id;
                        meeting.googleMeetJoinUrl = videoMeetingData.hangoutLink || videoMeetingData.conferenceData?.entryPoints?.[0]?.uri;
                        meeting.googleMeetId = videoMeetingData.conferenceData?.conferenceId;
                        meeting.googleMeetHtmlLink = videoMeetingData.htmlLink;
                        meeting.videoProvider = 'google_meet';
                        meetingLink = videoMeetingData.hangoutLink || videoMeetingData.conferenceData?.entryPoints?.[0]?.uri;
                        console.log('✅ Google Meet meeting created successfully:', videoMeetingData.id);
                    } else {
                        throw new Error(videoMeetingData?.error || 'Failed to create Google Meet meeting');
                    }

                } else if (activeTeamsIntegration) {
                    activeIntegrationType = 'teams';
                    console.log('🎥 Creating Microsoft Teams meeting for event...');
                    
                    videoMeetingData = await teamsMeetingSyncy.createTeamsMeetings(
                        req.user._id, // userId (meeting organizer)
                        title, // topic
                        eventDateTime.toISOString(), // startTime
                        duration // duration
                    );

                    if (videoMeetingData && videoMeetingData.id && !videoMeetingData.error) {
                        meeting.teamsMeetingId = videoMeetingData.id;
                        meeting.teamsJoinUrl = videoMeetingData.joinUrl;
                        meeting.teamsConferenceId = videoMeetingData.meetingId;
                        meeting.teamsCalendarEventId = videoMeetingData.calendarEventId;
                        meeting.teamsCalendarWebLink = videoMeetingData.calendarEventWebLink;
                        meeting.videoProvider = 'teams';
                        meetingLink = videoMeetingData.joinUrl;
                        console.log('✅ Teams meeting created successfully:', videoMeetingData.id);
                    } else {
                        throw new Error(videoMeetingData?.error || 'Failed to create Microsoft Teams meeting');
                    }

                } else if (activeVitelGlobalIntegration) {
                    activeIntegrationType = 'vitelglobal';
                    console.log('🎥 Creating VitelGlobal meeting for event...');
                    
                    videoMeetingData = await vitelGlobalMeetingSyncy.createVitelGlobalMeeting(
                        req.user._id, // userId (meeting organizer)
                        title, // topic
                        eventDateTime.toISOString(), // startTime
                        duration // duration
                    );
                     console.log('✅ VitelGlobal meeting created successfully 22:', videoMeetingData);
                    if (videoMeetingData && videoMeetingData.results) {
                       
                        meeting.vitelGlobalJoinUrl = videoMeetingData.results.participant_link;
                       
                    
                        meeting.videoProvider = 'vitelglobal';
                        meetingLink = videoMeetingData.results.participant_link;
                       
                    } else {
                        throw new Error(videoMeetingData?.error || 'Failed to create VitelGlobal meeting');
                    }

                } else {
                    activeIntegrationType = 'none';
                    console.log('⚠️ No active video integration found for user. Creating fallback meeting link.');
                    // Generate fallback meet link
                    const meetingId = generateMeetingId();
                    meetingLink = `https://meet.google.com/${meetingId}`;
                    console.log('🔄 Using fallback Google Meet link:', meetingLink);
                }

            } catch (error) {
                console.error('❌ Video meeting creation failed:', error.message);
                // Generate fallback meet link
                const meetingId = generateMeetingId();
                meetingLink = `https://meet.google.com/${meetingId}`;
                console.log('🔄 Using fallback Google Meet link due to error:', meetingLink);
            }
        }

        // Update meeting with the generated link
        if (meetingLink) {
            meeting.meetingLink = meetingLink;
            await meeting.save();
        }

        // Send email notifications using Calendar Event methods for proper Outlook integration
        try {
            console.log('📧 Sending calendar event notifications...');

            // Send notification to organizer using calendar event notification
            await emailService.sendCalendarEventNotification({
                organizerEmail: user.email,
                organizerName: user.name || user.email.split('@')[0],
                hostEmail: user.email,
                hostName: user.name || user.email.split('@')[0],
                guestName: user.name || user.email.split('@')[0],
                guestEmail: user.email,
                eventTitle: title,
                scheduledAt: scheduledAt,
                duration: duration,
                meetingLink: meetingLink,
                notes: description,
                timezone: timezone,
                location: locationData
            });

            // 🎯 PROFESSIONAL OUTLOOK INTEGRATION - Send professional calendar invitations for Calendar Events
            console.log('🚀 Using Professional Outlook Calendar Integration for Calendar Events');

            try {
                const professionalMeetingData = {
                    title: title,
                    description: description || `Calendar event created by ${user.name || user.email}`,
                    startDateTime: scheduledAt,
                    duration: duration,
                    timezone: timezone,
                    organizer: {
                        name: user.name || user.email.split('@')[0],
                        email: user.email
                    },
                    attendees: attendees.map(attendee => ({
                        name: attendee.name || attendee.email.split('@')[0],
                        email: attendee.email
                    })),
                    meetingUrl: meetingLink
                };

                // Use Professional Outlook Calendar Service for all attendees
                const professionalResult = await emailService.sendOutlookFirstMeetingInvitation(professionalMeetingData);

                if (professionalResult.success) {
                    console.log('🎉 Professional Outlook calendar invitations sent for Calendar Event!');
                    console.log(`✅ Provider: ${professionalResult.provider}`);
                    console.log(`✅ Method: ${professionalResult.method}`);
                    console.log(`✅ NO ICS files used`);
                } else {
                    console.warn('⚠️ Professional Outlook failed for Calendar Event, falling back to individual invitations');
                    // Fallback to individual calendar event invitations
                    for (const attendee of attendees) {
                        try {
                            await emailService.sendCalendarEventInvitation({
                                guestEmail: attendee.email,
                                guestName: attendee.name || attendee.email.split('@')[0],
                                hostName: user.name || user.email.split('@')[0],
                                eventTitle: title,
                                scheduledAt: scheduledAt,
                                date: originalDate,
                                time: originalTime,
                                duration: duration,
                                meetingLink: meetingLink,
                                notes: description,
                                timezone: timezone,
                                location: locationData
                            });
                        } catch (fallbackError) {
                            console.error(`❌ Fallback invitation failed for ${attendee.email}:`, fallbackError.message);
                        }
                    }
                }

            } catch (professionalError) {
                console.error('❌ Professional Outlook error for Calendar Event:', professionalError.message);
                console.log('🔄 Falling back to individual calendar event invitations...');

                // Fallback to original individual invitations
                for (const attendee of attendees) {
                    try {
                        await emailService.sendCalendarEventInvitation({
                            guestEmail: attendee.email,
                            guestName: attendee.name || attendee.email.split('@')[0],
                            hostName: user.name || user.email.split('@')[0],
                            eventTitle: title,
                            scheduledAt: scheduledAt,
                            date: originalDate,
                            time: originalTime,
                            duration: duration,
                            meetingLink: meetingLink,
                            notes: description,
                            timezone: timezone,
                            location: locationData
                        });
                    } catch (fallbackError) {
                        console.error(`❌ Fallback invitation failed for ${attendee.email}:`, fallbackError.message);
                    }
                }
            }

            console.log('✅ Calendar event notifications sent successfully');
        } catch (emailError) {
            console.error('⚠️ Calendar event notification failed:', emailError.message);
            // Don't fail the event creation if email fails
        }

        // Increment meeting type booking count
        try {
            await meetingType.incrementBookings();
        } catch (error) {
            console.error('Warning: Failed to increment booking count:', error.message);
        }

        // Send notification for event creation
        try {
            await notificationService.sendEventCreated(req.user._id, {
                _id: meeting._id,
                title: meeting.title,
                date: originalDate,
                attendees: attendees
            });
        } catch (notificationError) {
            console.error('Failed to send event created notification:', notificationError);
            // Don't fail the event creation if notification fails
        }

        // Return success response
        res.status(201).json({
            success: true,
            message: 'Event created successfully',
            data: {
                id: meeting._id,
                title: meeting.title,
                description: meeting.description,
                date: originalDate,
                time: originalTime,
                timezone: timezone,
                duration: duration,
                scheduledAt: scheduledAt,
                status: meeting.status,
                meetingLink: meetingLink,
                location: locationData,
                attendees: meeting.attendees,
                organizer: meeting.organizer,
                videoMeeting: videoMeetingData ? {
                    type: activeIntegrationType,
                    // Zoom meeting properties
                    ...(activeIntegrationType === 'zoom' && {
                        joinUrl: videoMeetingData.join_url,
                        meetingId: videoMeetingData.id,
                        startUrl: videoMeetingData.start_url,
                        password: videoMeetingData.password
                    }),
                    // Google Meet properties
                    ...(activeIntegrationType === 'google_meet' && {
                        joinUrl: videoMeetingData.hangoutLink || videoMeetingData.conferenceData?.entryPoints?.[0]?.uri,
                        meetingId: videoMeetingData.conferenceData?.conferenceId,
                        htmlLink: videoMeetingData.htmlLink,
                        eventId: videoMeetingData.id
                    }),
                    // Teams properties
                    ...(activeIntegrationType === 'teams' && {
                        joinUrl: videoMeetingData.joinUrl,
                        meetingId: videoMeetingData.meetingId,
                        calendarEventId: videoMeetingData.calendarEventId,
                        calendarWebLink: videoMeetingData.calendarEventWebLink,
                        eventId: videoMeetingData.id
                    }),
                    // VitelGlobal properties
                    ...(activeIntegrationType === 'vitelglobal' && {
                        joinUrl: videoMeetingData.results.participant_link,
                        meetingId: videoMeetingData.results.meeting_id,
                        hostKey: videoMeetingData.results.host_key,
                        meetingCode: videoMeetingData.results.meeting_code
                    })
                } : null,
                calendarEvent: calendarEventData ? {
                    id: calendarEventData.id,
                    htmlLink: calendarEventData.htmlLink
                } : null,
                metadata: {
                    createdAt: meeting.createdAt,
                    source: 'event-creation-form',
                    videoProvider: activeIntegrationType || 'none',
                    hasVideoMeeting: !!meetingLink,
                    emailsSent: true
                }
            }
        });

    } catch (error) {
        console.error('❌ Event creation error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error while creating event',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
        });
    }
};

// Helper function to generate meeting ID
function generateMeetingId() {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    const segments = [];

    for (let i = 0; i < 3; i++) {
        let segment = '';
        for (let j = 0; j < 3; j++) {
            segment += chars[Math.floor(Math.random() * chars.length)];
        }
        segments.push(segment);
    }

    return segments.join('-');
}

module.exports = {
    getEvents,
    getCalendarEvents,
    getAvailableTimeSlots,
    getEventStats,
    getEventById,
    updateEventStatus,
    rescheduleEvent,
    sendReminder,
    cancelEvent,
    createEvent
};
