/**
 * 🗓️ ENHANCED PUBLIC SCHEDULE CONTROLLER
 * 
 * Enhanced public booking controller that integrates with calendar settings:
 * - Applies weekly scheduling rules
 * - Enforces buffer times and booking restrictions
 * - Respects blocked dates
 * - Uses smart calendar controls
 * - Syncs with all calendar features
 */

const MeetingType = require('../models/MeetingType');
const Meeting = require('../models/Meeting');
const CalendarSettings = require('../models/CalendarSettings');
const calendarSettingsSyncService = require('../services/calendarSettingsSyncService');
const googleMeetService = require('../services/googleMeetService');
const EmailService = require('../services/emailService');
const moment = require('moment-timezone');

// Create email service instance
const emailService = new EmailService();

// @desc    Get available dates for a meeting type
// @route   GET /api/v1/public/meeting-types/:meetingTypeId/available-dates
// @access  Public
const getAvailableDates = async (req, res, next) => {
    try {
        const { meetingTypeId } = req.params;
        const { timezone = 'UTC', months = 2 } = req.query;

        console.log(`🔍 Getting available dates for meeting type: ${meetingTypeId}`);

        // Get meeting type
        const meetingType = await MeetingType.findById(meetingTypeId);
        if (!meetingType || !meetingType.isActive) {
            return res.status(404).json({
                success: false,
                message: 'Meeting type not found or inactive'
            });
        }

        // Get calendar settings
        const calendarSettings = await CalendarSettings.findOne({
            userId: meetingType.userId,
            meetingTypeId: meetingTypeId
        }) || await CalendarSettings.findOne({
            userId: meetingType.userId,
            meetingTypeId: null // Fall back to global settings
        });

        if (!calendarSettings) {
            return res.status(404).json({
                success: false,
                message: 'Calendar settings not found'
            });
        }

        // Generate available dates based on calendar settings
        const availableDates = await generateAvailableDates(
            calendarSettings,
            timezone,
            parseInt(months)
        );

        res.status(200).json({
            success: true,
            message: 'Available dates retrieved successfully',
            data: {
                meetingTypeId: meetingTypeId,
                timezone: timezone,
                months: parseInt(months),
                availableDates: availableDates,
                calendarSettings: {
                    enabledWeekdays: calendarSettings.enabledWeekdays,
                    organizerTimezone: calendarSettings.organizerTimezone,
                    blockedDatesCount: calendarSettings.blockedDates.length
                }
            }
        });
    } catch (error) {
        console.error('❌ Error getting available dates:', error);
        next(error);
    }
};

// @desc    Get available time slots for a specific date
// @route   GET /api/v1/public/meeting-types/:meetingTypeId/available-slots
// @access  Public
const getAvailableTimeSlots = async (req, res, next) => {
    try {
        const { meetingTypeId } = req.params;
        const { date, timezone = 'UTC' } = req.query;

        if (!date) {
            return res.status(400).json({
                success: false,
                message: 'Date parameter is required'
            });
        }

        console.log(`🔍 Getting time slots for meeting type: ${meetingTypeId}, date: ${date}`);

        // Get meeting type
        const meetingType = await MeetingType.findById(meetingTypeId);
        if (!meetingType || !meetingType.isActive) {
            return res.status(404).json({
                success: false,
                message: 'Meeting type not found or inactive'
            });
        }

        // Use the calendar sync service to get available slots
        const availableSlots = await calendarSettingsSyncService.getAvailableTimeSlotsForPublicBooking(
            meetingType.userId,
            meetingTypeId,
            date,
            meetingType.duration,
            timezone
        );

        res.status(200).json({
            success: true,
            message: 'Available time slots retrieved successfully',
            data: {
                meetingTypeId: meetingTypeId,
                date: date,
                timezone: timezone,
                duration: meetingType.duration,
                totalSlots: availableSlots.length,
                availableSlots: availableSlots.map(slot => ({
                    time: slot.time,
                    displayTime: moment.tz(`${date} ${slot.time}`, 'YYYY-MM-DD HH:mm', timezone).format('h:mm A'),
                    available: slot.available,
                    dateTime: slot.dateTime
                }))
            }
        });
    } catch (error) {
        console.error('❌ Error getting available time slots:', error);
        next(error);
    }
};

// @desc    Create a public booking with calendar settings validation
// @route   POST /api/v1/public/meeting-types/:meetingTypeId/book
// @access  Public
const createPublicBooking = async (req, res, next) => {
    try {
        const { meetingTypeId } = req.params;
        const {
            date,
            time,
            timezone = 'UTC',
            guestInfo,
            notes = '',
            duration
        } = req.body;

        console.log(`📅 Creating public booking for meeting type: ${meetingTypeId}`, {
            date,
            time,
            timezone,
            guestEmail: guestInfo?.email
        });

        // Validate required fields
        if (!date || !time || !guestInfo || !guestInfo.name || !guestInfo.email) {
            return res.status(400).json({
                success: false,
                message: 'Date, time, and guest information are required'
            });
        }

        // Get meeting type
        const meetingType = await MeetingType.findById(meetingTypeId);
        if (!meetingType || !meetingType.isActive) {
            return res.status(404).json({
                success: false,
                message: 'Meeting type not found or inactive'
            });
        }

        // Validate booking request using calendar settings
        const validationResult = await calendarSettingsSyncService.validateBookingRequest(
            meetingType.userId,
            meetingTypeId,
            date,
            time,
            duration || meetingType.duration,
            timezone
        );

        if (!validationResult.valid) {
            return res.status(400).json({
                success: false,
                message: `Booking validation failed: ${validationResult.reason}`
            });
        }

        // Check for duplicate bookings
        const existingBooking = await Meeting.findOne({
            meetingOwnerId: meetingType.userId,
            date: date,
            time: time,
            status: { $in: ['scheduled', 'confirmed'] }
        });

        if (existingBooking) {
            return res.status(409).json({
                success: false,
                message: 'This time slot has already been booked. Please select a different time.'
            });
        }

        // Get calendar settings for additional info
        const calendarSettings = await CalendarSettings.findOne({
            userId: meetingType.userId,
            meetingTypeId: meetingTypeId
        }) || await CalendarSettings.findOne({
            userId: meetingType.userId,
            meetingTypeId: null
        });

        // Create the meeting
        const meetingData = {
            meetingOwnerId: meetingType.userId,
            meetingTypeId: meetingTypeId,
            title: meetingType.name,
            description: meetingType.description,
            duration: duration || meetingType.duration,
            date: date,
            time: time,
            timezone: timezone,
            guestInfo: {
                name: guestInfo.name,
                email: guestInfo.email,
                phone: guestInfo.phone || '',
                notes: notes
            },
            status: calendarSettings?.bookingRestrictions?.requireApproval ? 'pending' : 'scheduled',
            location: {
                type: 'video-call',
                details: 'Video call link will be provided upon confirmation'
            },
            notes: notes
        };

        // Set scheduled date and time
        const scheduledDateTime = moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone);
        meetingData.scheduledAt = scheduledDateTime.toDate();

        // Create meeting
        const meeting = new Meeting(meetingData);
        await meeting.save();

        // Create Google Meet if configured
        let googleMeetInfo = null;
        try {
            googleMeetInfo = await googleMeetService.createMeeting({
                title: meetingType.name,
                description: meetingType.description,
                startTime: scheduledDateTime.toISOString(),
                endTime: scheduledDateTime.clone().add(meetingData.duration, 'minutes').toISOString(),
                attendees: [guestInfo.email],
                timezone: timezone
            });

            if (googleMeetInfo && googleMeetInfo.success) {
                meeting.googleMeetId = googleMeetInfo.meetingId;
                meeting.googleMeetJoinUrl = googleMeetInfo.joinUrl;
                meeting.location.details = googleMeetInfo.joinUrl;
                await meeting.save();
            }
        } catch (error) {
            console.error('❌ Error creating Google Meet:', error);
            // Continue without Google Meet if it fails
        }

        // Send confirmation emails
        try {
            await sendBookingConfirmationEmails(meeting, meetingType, calendarSettings);
        } catch (error) {
            console.error('❌ Error sending confirmation emails:', error);
            // Continue even if email fails
        }

        // Update meeting type booking count
        try {
            await meetingType.incrementBookings();
        } catch (error) {
            console.error('❌ Error updating booking count:', error);
        }

        // Queue sync to update availability
        calendarSettingsSyncService.queueSync(meetingType.userId, meetingTypeId, 'high');

        res.status(201).json({
            success: true,
            message: calendarSettings?.bookingRestrictions?.requireApproval
                ? 'Booking request submitted and pending approval'
                : 'Booking confirmed successfully',
            data: {
                meeting: {
                    id: meeting._id,
                    title: meeting.title,
                    date: meeting.date,
                    time: meeting.time,
                    duration: meeting.duration,
                    timezone: meeting.timezone,
                    status: meeting.status,
                    guestInfo: meeting.guestInfo,
                    location: meeting.location,
                    scheduledAt: meeting.scheduledAt
                },
                googleMeet: googleMeetInfo?.success ? {
                    joinUrl: googleMeetInfo.joinUrl,
                    meetingId: googleMeetInfo.meetingId
                } : null,
                requiresApproval: calendarSettings?.bookingRestrictions?.requireApproval || false
            }
        });
    } catch (error) {
        console.error('❌ Error creating public booking:', error);
        next(error);
    }
};

// @desc    Check availability for a specific time slot
// @route   POST /api/v1/public/meeting-types/:meetingTypeId/check-availability
// @access  Public
const checkTimeSlotAvailability = async (req, res, next) => {
    try {
        const { meetingTypeId } = req.params;
        const { date, time, timezone = 'UTC', duration } = req.body;

        if (!date || !time) {
            return res.status(400).json({
                success: false,
                message: 'Date and time are required'
            });
        }

        // Get meeting type
        const meetingType = await MeetingType.findById(meetingTypeId);
        if (!meetingType || !meetingType.isActive) {
            return res.status(404).json({
                success: false,
                message: 'Meeting type not found or inactive'
            });
        }

        // Validate using calendar settings
        const validationResult = await calendarSettingsSyncService.validateBookingRequest(
            meetingType.userId,
            meetingTypeId,
            date,
            time,
            duration || meetingType.duration,
            timezone
        );

        res.status(200).json({
            success: true,
            message: 'Availability check completed',
            data: {
                available: validationResult.valid,
                reason: validationResult.reason || null,
                dateTime: moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone).toISOString(),
                duration: duration || meetingType.duration,
                timezone: timezone
            }
        });
    } catch (error) {
        console.error('❌ Error checking availability:', error);
        next(error);
    }
};

// @desc    Get meeting type details for public booking
// @route   GET /api/v1/public/meeting-types/:meetingTypeId
// @access  Public
const getPublicMeetingTypeDetails = async (req, res, next) => {
    try {
        const { meetingTypeId } = req.params;

        const meetingType = await MeetingType.findById(meetingTypeId)
            .populate('userId', 'name email profilePicture');

        if (!meetingType || !meetingType.isActive) {
            return res.status(404).json({
                success: false,
                message: 'Meeting type not found or inactive'
            });
        }

        // Get calendar settings for additional details
        const calendarSettings = await CalendarSettings.findOne({
            userId: meetingType.userId,
            meetingTypeId: meetingTypeId
        }) || await CalendarSettings.findOne({
            userId: meetingType.userId,
            meetingTypeId: null
        });

        res.status(200).json({
            success: true,
            message: 'Meeting type details retrieved successfully',
            data: {
                meetingType: {
                    id: meetingType._id,
                    organizerUserId: meetingType.userId._id, // **CRITICAL FIX**: Direct organizer user ID
                    name: meetingType.name,
                    description: meetingType.description,
                    duration: meetingType.duration,
                    color: meetingType.color,
                    settings: meetingType.settings,
                    totalBookings: meetingType.totalBookings
                },
                organizer: {
                    userId: meetingType.userId._id, // **CRITICAL FIX**: Include organizer user ID
                    name: meetingType.userId.name,
                    email: meetingType.userId.email,
                    profilePicture: meetingType.userId.profilePicture
                },
                calendarSettings: calendarSettings ? {
                    organizerTimezone: calendarSettings.organizerTimezone,
                    bookingRestrictions: calendarSettings.bookingRestrictions,
                    enabledWeekdays: calendarSettings.enabledWeekdays,
                    hasBlockedDates: calendarSettings.blockedDates.length > 0,
                    smartFeatures: calendarSettings.smartFeatures
                } : null
            }
        });
    } catch (error) {
        console.error('❌ Error getting meeting type details:', error);
        next(error);
    }
};

// Helper function to generate available dates
const generateAvailableDates = async (calendarSettings, timezone, months) => {
    const availableDates = [];
    const startDate = moment().tz(timezone);
    const endDate = startDate.clone().add(months, 'months');

    // Get minimum notice requirement
    const minimumNoticeHours = calendarSettings.bookingRestrictions.minimumNoticeHours;
    const earliestDate = startDate.clone().add(minimumNoticeHours, 'hours');

    // Get maximum advance booking
    const maxAdvanceDays = calendarSettings.bookingRestrictions.maxAdvanceBookingDays;
    const latestDate = startDate.clone().add(maxAdvanceDays, 'days');

    // Use the earlier of the two end dates
    const effectiveEndDate = moment.min(endDate, latestDate);

    const currentDate = earliestDate.clone().startOf('day');

    while (currentDate.isSameOrBefore(effectiveEndDate, 'day')) {
        const dayName = currentDate.format('dddd').toLowerCase();
        const daySchedule = calendarSettings.weeklySchedule[dayName];

        // Check if day is enabled and has time slots
        if (daySchedule && daySchedule.enabled && daySchedule.timeSlots.length > 0) {
            // Check if date is not blocked
            const isBlocked = calendarSettings.blockedDates.some(blockedDate => {
                return moment(blockedDate.date).format('YYYY-MM-DD') === currentDate.format('YYYY-MM-DD');
            });

            if (!isBlocked) {
                availableDates.push({
                    date: currentDate.format('YYYY-MM-DD'),
                    dayName: currentDate.format('dddd'),
                    dayOfWeek: currentDate.day(),
                    isToday: currentDate.isSame(moment().tz(timezone), 'day'),
                    available: true
                });
            }
        }

        currentDate.add(1, 'day');
    }

    return availableDates;
};

// Helper function to send booking confirmation emails
const sendBookingConfirmationEmails = async (meeting, meetingType, calendarSettings) => {
    try {
        const organizerEmail = meetingType.userId.email || 'organizer@example.com';
        const guestEmail = meeting.guestInfo.email;

        // Format date and time for display
        const displayDateTime = moment.tz(
            `${meeting.date} ${meeting.time}`,
            'YYYY-MM-DD HH:mm',
            meeting.timezone
        ).format('MMMM Do, YYYY [at] h:mm A z');

        // Email data
        const emailData = {
            meetingTitle: meeting.title,
            meetingDescription: meetingType.description,
            guestName: meeting.guestInfo.name,
            guestEmail: guestEmail,
            organizerName: meetingType.userId.name || 'Organizer',
            dateTime: displayDateTime,
            duration: meeting.duration,
            timezone: meeting.timezone,
            location: meeting.location.details,
            notes: meeting.notes,
            meetingId: meeting._id,
            requiresApproval: calendarSettings?.bookingRestrictions?.requireApproval
        };

        // Send email to guest
        await emailService.sendBookingConfirmation(guestEmail, emailData);

        // Send email to organizer
        await emailService.sendBookingNotification(organizerEmail, emailData);

        console.log(`✅ Sent confirmation emails for booking: ${meeting._id}`);
    } catch (error) {
        console.error('❌ Error sending confirmation emails:', error);
        throw error;
    }
};

module.exports = {
    getAvailableDates,
    getAvailableTimeSlots,
    createPublicBooking,
    checkTimeSlotAvailability,
    getPublicMeetingTypeDetails
};
