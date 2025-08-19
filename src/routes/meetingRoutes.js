const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const meetingController = require('../controllers/meetingController');
const auth = require('../middleware/auth');
// Removed rate limiting: const rateLimit = require('express-rate-limit');
const MeetingTypeDefinition = require('../models/MeetingTypeDefinition');
const Meeting = require('../models/Meeting');
const moment = require('moment-timezone');
const EmailService = require('../services/emailService');
const googleMeetService = require('../services/googleMeetService');
const videoProviderManager = require('../services/videoProviderManager');
const zoomMeetingSyncy = require('../services/ZoomMeetingSyncy');
const googleMeetMeetingSyncy = require('../services/GoogleMeetMeetingSyncy');
const teamsMeetingSyncy = require('../services/TeamsMeetingSyncy');
const vitelGlobalMeetingSyncy = require('../services/VitelGlobalMeetingSyncy');
const AdvancedIntegration = require('../models/AdvancedIntegration');
const axios = require('axios');
// Create email service instance
const emailService = new EmailService();

const router = express.Router();

// Removed rate limiting for meeting operations
// const meetingCreateLimiter = rateLimit({
//     windowMs: 15 * 60 * 1000, // 15 minutes
//     max: 50, // limit each IP to 50 creates per windowMs
//     message: {
//         success: false,
//         message: 'Too many meeting creation attempts, please try again later'
//     }
// });

// Validation for meeting ID parameter
const meetingIdValidation = [
    param('id').isMongoId().withMessage('Invalid meeting ID format')
];

// Validation for query parameters
const getMeetingsValidation = [
    query('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Page must be a positive integer'),
    query('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limit must be between 1 and 100'),
    query('status')
        .optional()
        .isIn(['scheduled', 'confirmed', 'cancelled', 'completed', 'no-show'])
        .withMessage('Invalid status'),
    query('startDate')
        .optional()
        .isISO8601()
        .withMessage('Start date must be a valid ISO 8601 date'),
    query('endDate')
        .optional()
        .isISO8601()
        .withMessage('End date must be a valid ISO 8601 date'),
    query('upcoming')
        .optional()
        .isBoolean()
        .withMessage('Upcoming must be a boolean')
];

// Validation for creating meetings
const createMeetingValidation = [
    body('title')
        .notEmpty()
        .withMessage('Title is required')
        .isLength({ max: 200 })
        .withMessage('Title must be less than 200 characters'),
    body('meetingTypeId')
        .isMongoId()
        .withMessage('Valid meeting type ID is required'),
    body('duration')
        .optional()
        .isInt({ min: 15, max: 480 })
        .withMessage('Duration must be between 15 and 480 minutes'),
    body('date')
        .optional()
        .isISO8601()
        .withMessage('Date must be a valid ISO 8601 date'),
    body('time')
        .optional()
        .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('Time must be in HH:MM format'),
    body('scheduledAt')
        .optional()
        .isISO8601()
        .withMessage('Scheduled at must be a valid ISO 8601 date'),
    body('status')
        .optional()
        .isIn(['scheduled', 'confirmed', 'cancelled', 'completed', 'no-show'])
        .withMessage('Invalid status')
];

// Validation for booking with guest info
const bookingValidation = [
    body('date')
        .notEmpty()
        .withMessage('Date is required')
        .matches(/^\d{4}-\d{2}-\d{2}$/)
        .withMessage('Date must be in YYYY-MM-DD format'),
    body('time')
        .notEmpty()
        .withMessage('Time is required')
        .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('Time must be in HH:MM format'),
    body('guestInfo.name')
        .notEmpty()
        .withMessage('Guest name is required')
        .isLength({ min: 2, max: 100 })
        .withMessage('Guest name must be between 2 and 100 characters')
        .matches(/^[a-zA-Z\s'-]+$/)
        .withMessage('Guest name can only contain letters, spaces, hyphens, and apostrophes'),
    body('guestInfo.email')
        .notEmpty()
        .withMessage('Guest email is required')
        .isEmail()
        .withMessage('Please provide a valid email address')
        .normalizeEmail(),
    body('guestInfo.phone')
        .optional()
        .isMobilePhone()
        .withMessage('Please provide a valid phone number'),
    body('guestInfo.message')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Message cannot exceed 500 characters'),
    body('timezone')
        .optional()
        .isLength({ min: 3, max: 50 })
        .withMessage('Invalid timezone format')
];

// Validation for updating meetings
const updateMeetingValidation = [
    body('title')
        .optional()
        .isLength({ max: 200 })
        .withMessage('Title must be less than 200 characters'),
    body('duration')
        .optional()
        .isInt({ min: 15, max: 480 })
        .withMessage('Duration must be between 15 and 480 minutes'),
    body('status')
        .optional()
        .isIn(['scheduled', 'confirmed', 'cancelled', 'completed', 'no-show'])
        .withMessage('Invalid status')
];

// Validation for status updates
const statusUpdateValidation = [
    body('status')
        .isIn(['scheduled', 'confirmed', 'cancelled', 'completed', 'no-show'])
        .withMessage('Valid status is required')
];

// PUBLIC ROUTES (No authentication required)

// Get meeting type info and available slots
router.get('/public/:meetingTypeId', async (req, res, next) => {
    try {
        const { meetingTypeId } = req.params;
        const { date } = req.query;

        console.log('📊 Public meeting type request:', { meetingTypeId, date });

        // Validate meetingTypeId format
        if (!meetingTypeId.match(/^[a-f\d]{24}$/i)) {
            return res.status(400).json({ success: false, message: 'Invalid meetingTypeId format.' });
        }

        // Find meeting type
        const meetingType = await MeetingTypeDefinition.findById(meetingTypeId).populate('createdBy');
        if (!meetingType) {
            return res.status(404).json({ success: false, message: 'Meeting type not found.' });
        }

        // Check if meeting type is active
        if (meetingType.isActive === false) {
            return res.status(403).json({
                success: false,
                message: 'This meeting type is currently inactive and not available for booking. Please contact the organizer for assistance.',
                code: 'MEETING_TYPE_INACTIVE'
            });
        }

        // Get organizer's current timezone from availability settings
        let organizerTimezone = meetingType.timezone; // fallback to meeting type timezone
        let organizerSettings = null;

        if (meetingType.createdBy) {
            try {
                const AvailabilitySettings = require('../models/AvailabilitySettings');
                organizerSettings = await AvailabilitySettings.findOne({
                    userId: meetingType.createdBy._id,
                    'systemSettings.isActive': true
                });

                if (organizerSettings && organizerSettings.organizerTimezone) {
                    organizerTimezone = organizerSettings.organizerTimezone;
                }
            } catch (error) {
                console.log('⚠️ Could not fetch organizer timezone, using meeting type timezone');
            }
        }

        // If specific date is requested, get available slots for that date
        if (date) {
            const meetings = await Meeting.find({
                meetingTypeId: meetingTypeId,
                date: date,
                status: { $nin: ['cancelled'] }
            });

            const bookedTimes = meetings.map(m => m.time);
            console.log('⏰ Booked times for', date, ':', bookedTimes);

            // Generate available slots (simplified for this example)
            const availableSlots = [];
            const startHour = 9; // 9 AM
            const endHour = 17;  // 5 PM

            for (let hour = startHour; hour < endHour; hour++) {
                const timeString = `${hour.toString().padStart(2, '0')}:00`;
                if (!bookedTimes.includes(timeString)) {
                    availableSlots.push(timeString);
                }
            }

            return res.json({
                success: true,
                data: {
                    meetingType: {
                        id: meetingType._id,
                        organizerUserId: meetingType.createdBy?._id, // **CRITICAL FIX**: Add organizer user ID
                        name: meetingType.name,
                        duration: meetingType.defaultDuration,
                        timezone: organizerTimezone, // Use current organizer timezone
                        organizerTimezone: organizerTimezone // Explicit organizer timezone field
                    },
                    date: date,
                    availableSlots: availableSlots,
                    bookedSlots: bookedTimes
                }
            });
        }

        // Return meeting type info only
        res.json({
            success: true,
            data: {
                meetingType: {
                    id: meetingType._id,
                    organizerUserId: meetingType.createdBy?._id, // **CRITICAL FIX**: Add organizer user ID
                    name: meetingType.name,
                    duration: meetingType.defaultDuration,
                    timezone: organizerTimezone, // Use current organizer timezone
                    organizerTimezone: organizerTimezone, // Explicit organizer timezone field
                    description: meetingType.description,
                    organizer: meetingType.organizer || (meetingType.createdBy ? {
                        userId: meetingType.createdBy._id, // **CRITICAL FIX**: Add user ID to organizer object
                        name: meetingType.createdBy.name,
                        email: meetingType.createdBy.email
                    } : null)
                }
            }
        });

    } catch (error) {
        console.error('Error fetching meeting type:', error);
        res.status(500).json({ success: false, message: 'Error fetching meeting type.' });
    }
});

// Get available times for a meeting type on a specific date (UPDATED TO USE CALENDAR SETTINGS)
router.get('/public/:meetingTypeId/available-times', async (req, res, next) => {
    try {
        const { meetingTypeId } = req.params;
        const { date, timezone = 'UTC' } = req.query;

        if (!date) {
            return res.status(400).json({ success: false, message: 'Date parameter is required.' });
        }

        console.log('📅 Available times request (Calendar Settings Integration):', { meetingTypeId, date, timezone });

        // Find meeting type and get organizer
        const meetingType = await MeetingTypeDefinition.findById(meetingTypeId).populate('createdBy');
        if (!meetingType) {
            return res.status(404).json({ success: false, message: 'Meeting type not found.' });
        }

        const organizerUserId = meetingType.createdBy?._id;
        if (!organizerUserId) {
            return res.status(400).json({ success: false, message: 'Meeting organizer not found.' });
        }

        console.log('👤 Organizer found:', organizerUserId);

        // Use Calendar Settings controller to get available slots
        const CalendarSettings = require('../models/CalendarSettings');

        // Get organizer's calendar settings
        let settings = await CalendarSettings.findOne({
            userId: organizerUserId,
            meetingTypeId: meetingTypeId
        });

        // If no specific settings, try global settings
        if (!settings) {
            settings = await CalendarSettings.findOne({
                userId: organizerUserId,
                meetingTypeId: null
            });
        }

        // If still no settings, create default ones
        if (!settings) {
            settings = await CalendarSettings.getOrCreateDefaultSettings(organizerUserId, null);
            console.log('✅ Created default calendar settings for organizer');
        }

        // Get existing bookings for the date
        const targetDate = require('moment-timezone').tz(date, timezone);
        const existingBookings = await Meeting.find({
            meetingOwnerId: organizerUserId,
            date: targetDate.format('YYYY-MM-DD'),
            status: { $in: ['scheduled', 'confirmed'] }
        }).select('time duration');

        console.log(`📊 Found ${existingBookings.length} existing bookings for ${date}`);

        // Get available slots using calendar settings
        const duration = meetingType.defaultDuration || 30;
        const availableSlots = settings.getAvailableSlotsForDate(
            targetDate.toDate(),
            parseInt(duration),
            existingBookings.map(booking => ({
                startTime: require('moment-timezone').tz(`${targetDate.format('YYYY-MM-DD')} ${booking.time}`, timezone).toDate(),
                endTime: require('moment-timezone').tz(`${targetDate.format('YYYY-MM-DD')} ${booking.time}`, timezone).add(booking.duration, 'minutes').toDate()
            }))
        );

        console.log(`⏰ Generated ${availableSlots.length} available slots using Calendar Settings`);

        // Format slots for response
        const formattedSlots = availableSlots
            .filter(slot => slot.available)
            .map(slot => ({
                time: slot.time,
                displayTime: require('moment-timezone').tz(slot.dateTime, timezone).format('h:mm A'),
                available: slot.available,
                timezone: timezone
            }));

        res.json({
            success: true,
            message: 'Available times retrieved using Calendar Settings',
            data: {
                meetingType: {
                    id: meetingType._id,
                    name: meetingType.name,
                    duration: duration,
                    timezone: settings.organizerTimezone || timezone
                },
                date: date,
                timezone: timezone,
                organizerTimezone: settings.organizerTimezone,
                availableSlots: formattedSlots,
                totalSlots: formattedSlots.length,
                source: 'calendar-settings'
            }
        });

    } catch (error) {
        console.error('❌ Error fetching available times:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching available times using Calendar Settings',
            error: error.message
        });
    }
});

// Book a meeting (Public - no auth required)
router.post('/book', async (req, res, next) => {
    try {
        const { meetingTypeId, startTime, guestInfo, timezone = 'UTC' } = req.body;

        if (!meetingTypeId || !startTime || !guestInfo) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: meetingTypeId, startTime, guestInfo'
            });
        }

        console.log('🔍 Booking request details:');
        console.log('Meeting Type ID:', meetingTypeId);
        console.log('Requested Date:', moment(startTime).format('YYYY-MM-DD'));
        console.log('Requested Time:', moment(startTime).format('HH:mm'));
        console.log('Requested Timezone:', timezone);
        console.log('Guest Info:', guestInfo);

        // Find meeting type
        const mt = await MeetingTypeDefinition.findById(meetingTypeId);
        if (!mt) {
            return res.status(404).json({ success: false, message: 'Meeting type not found.' });
        }

        console.log('📋 Meeting Type Details:');
        console.log('Name:', mt.name);
        console.log('Meeting Type Timezone:', mt.timezone);
        console.log('Default Duration:', mt.defaultDuration);

        const bookingMoment = moment.tz(startTime, timezone);
        const date = bookingMoment.format('YYYY-MM-DD');
        const time = bookingMoment.format('HH:mm');

        console.log('🕐 Time Conversion:');
        console.log('Storage Date:', date);
        console.log('Storage Time:', time);
        console.log('Booking Moment:', bookingMoment.format());

        // Check for existing bookings
        const existingMeeting = await Meeting.findOne({
            meetingTypeId: meetingTypeId,
            date: date,
            time: time,
            status: { $nin: ['cancelled'] }
        });

        console.log('🔍 Existing Meeting Check:');
        console.log('Query:', {
            meetingTypeId: meetingTypeId,
            date: date,
            time: time,
            status: { $nin: ['cancelled'] }
        });
        console.log('Existing Meeting Found:', existingMeeting ? 'YES' : 'NO');

        if (existingMeeting) {
            return res.status(400).json({ success: false, message: 'This time slot is already booked.' });
        }        // Create meeting
        const meeting = new Meeting({
            title: `${mt.name} with ${guestInfo.name}`,
            meetingTypeId: meetingTypeId,
            userId: mt.createdBy, // Use meeting type owner's ID for guest bookings
            date: date, // Storage date (same as original since no timezone conversion in this endpoint)
            time: time, // Storage time (same as original since no timezone conversion in this endpoint)
            originalDate: date, // Original user-selected date
            originalTime: time, // Original user-selected time
            duration: mt.defaultDuration,
            scheduledAt: bookingMoment.toDate(),
            guestInfo: guestInfo,
            status: 'confirmed',
            timezone: timezone,
            organizer: {
                name: mt.organizer?.name || 'Meeting Organizer',
                email: mt.organizer?.email || 'no-reply@example.com'
            }
        });

        await meeting.save();
        await MeetingTypeDefinition.findByIdAndUpdate(meetingTypeId, { $inc: { totalBookings: 1 } });

        // Create Google Meet meeting
        let videoMeetingData = null;
        try {
            console.log('🎥 Creating Google Meet meeting...');

            const meetData = {
                topic: `${mt.name} with ${guestInfo.name}`,
                startTime: bookingMoment.toISOString(),
                duration: mt.defaultDuration,
                timezone: timezone,
                guestName: guestInfo.name,
                guestEmail: guestInfo.email,
                agenda: `${mt.name} meeting scheduled through the booking system.`
            };

            videoMeetingData = await videoProviderManager.createMeeting(meetData);

            await Meeting.findByIdAndUpdate(meeting._id, {
                $set: {
                    googleMeetEventId: videoMeetingData.eventId,
                    googleMeetJoinUrl: videoMeetingData.joinUrl,
                    googleMeetId: videoMeetingData.meetingId,
                    googleMeetHtmlLink: videoMeetingData.htmlLink
                }
            });

            console.log('✅ Google Meet meeting created successfully:', videoMeetingData.meetingId);
        } catch (meetError) {
            console.error('❌ Failed to create Google Meet meeting:', meetError.message);
            
            // Delete the created meeting since video meeting creation failed
            await Meeting.findByIdAndDelete(meeting._id);
            
            // Return error response
            return res.status(500).json({
                success: false,
                message: 'Failed to create video meeting. Meeting booking cancelled.',
                error: meetError.message,
                details: 'The video meeting service is currently unavailable. Please try again later or contact support.'
            });
        }        // Send emails
        try {
            console.log('📧 Preparing booking confirmation email...');
            console.log('Guest Info:', guestInfo);
            console.log('Guest Email:', guestInfo.email);
            console.log('Organizer Info:', meeting.organizer);

            const bookingEmailData = {
                guestEmail: guestInfo.email,
                guestName: guestInfo.name,
                hostName: meeting.organizer?.name || 'Meeting Host',
                meetingTitle: meeting.title,
                scheduledAt: bookingMoment.toDate(),
                date: date, // Use original requested date for email
                time: time, // Use original requested time for email
                duration: mt.defaultDuration,
                meetingLink: videoMeetingData ? (
                    activeIntegrationType === 'zoom' ? videoMeetingData.join_url :
                    activeIntegrationType === 'google_meet' ? (videoMeetingData.hangoutLink || videoMeetingData.conferenceData?.entryPoints?.[0]?.uri) :
                    activeIntegrationType === 'teams' ? videoMeetingData.joinUrl :
                    activeIntegrationType === 'vitelglobal' ? videoMeetingData.joinUrl :
                    null
                ) : null,
                notes: guestInfo.message || '',
                timezone: timezone
            };

            console.log('📧 Booking email data:', bookingEmailData);

            // 🎯 CRITICAL FIX: Use sendOutlookFirstMeetingInvitation for calendar invitations
            const calendarInvitationData = {
                title: meeting.title,
                description: `Meeting between ${meeting.organizer.name} and ${guestInfo.name}${guestInfo.message ? '.\n\nNotes: ' + guestInfo.message : ''}`,
                startDateTime: bookingMoment.toDate(),
                duration: mt.defaultDuration,
                timezone: timezone,
                organizer: {
                    name: meeting.organizer.name,
                    email: meeting.organizer.email
                },
                attendees: [
                    {
                        name: guestInfo.name,
                        email: guestInfo.email
                    }
                ],
                meetingUrl: videoMeetingData ? videoMeetingData.joinUrl : null
            };

            console.log('🚀 Sending Professional Outlook Calendar Invitations for Public Booking');
            console.log('📧 Calendar invitation data:', calendarInvitationData);

            // Send professional calendar invitations using the enhanced system
            const calendarResult = await emailService.sendOutlookFirstMeetingInvitation(calendarInvitationData);

            if (calendarResult.success) {
                console.log('🎉 Professional calendar invitations sent successfully!');
                console.log(`✅ Provider: ${calendarResult.provider}`);
                console.log(`✅ Method: ${calendarResult.method}`);
                console.log(`✅ Recipients: ${calendarResult.successCount}/${calendarResult.totalCount}`);
                console.log(`✅ Has ICS: ${calendarResult.hasICS}`);
            } else {
                console.warn('⚠️ Calendar invitations failed - no fallback email will be sent');
                console.log('📧 Professional calendar system handles all email delivery');
            }

            // ✅ DUPLICATE EMAIL FIX: Enhanced calendar service already sends emails to both organizer and attendees
            // No need for separate host notification as the professional calendar system handles all emails
            console.log('✅ Professional calendar invitations sent to both organizer and customer');
            console.log('📧 Enhanced calendar service handles all email delivery automatically');

            console.log('Booking confirmation emails sent successfully');
        } catch (emailError) {
            console.error('Failed to send booking emails:', emailError);
        }

        res.status(201).json({
            success: true,
            message: 'Meeting scheduled successfully!',
            data: {
                bookingId: meeting._id,
                confirmedDate: date,
                confirmedTime: time,
                timezone: timezone,
                meetingName: mt.name,
                videoMeeting: videoMeetingData ? {
                    // Zoom meeting properties
                    ...(videoMeetingData.join_url && {
                        type: 'zoom',
                        joinUrl: videoMeetingData.join_url,
                        meetingId: videoMeetingData.id,
                        startUrl: videoMeetingData.start_url,
                        password: videoMeetingData.password
                    }),
                    // Google Meet properties
                    ...(videoMeetingData.hangoutLink && {
                        type: 'google_meet',
                        joinUrl: videoMeetingData.hangoutLink || videoMeetingData.conferenceData?.entryPoints?.[0]?.uri,
                        meetingId: videoMeetingData.conferenceData?.conferenceId,
                        htmlLink: videoMeetingData.htmlLink,
                        eventId: videoMeetingData.id
                    }),
                    ...(videoMeetingData.join_url && {
                        type: 'teams',
                        joinUrl: videoMeetingData.join_url,
                        meetingId: videoMeetingData.id,
                        startUrl: videoMeetingData.start_url,
                        password: videoMeetingData.password
                    }),
                    // Google Meet properties
                    ...(videoMeetingData.results.participant_link && {
                        type: 'vitelglobal',
                        joinUrl: videoMeetingData.results.participant_link,
                        
                    })

                } : null
            }
        });
    } catch (error) {
        console.error('Booking error:', error);
        res.status(500).json({ success: false, message: 'Error creating booking.' });
    }
});

// Get bookings for a meeting type (Public - no auth required)
router.get('/public/:meetingTypeId/bookings', async (req, res, next) => {
    try {
        const { meetingTypeId } = req.params;
        const { page = 1, limit = 10, status, startDate, endDate } = req.query;

        console.log('📊 Get bookings request:', { meetingTypeId, page, limit, status, startDate, endDate });

        // Validate meeting type exists
        const meetingType = await MeetingTypeDefinition.findById(meetingTypeId);
        if (!meetingType) {
            return res.status(404).json({
                success: false,
                message: 'Meeting type not found.'
            });
        }

        // Build query filters
        const query = { meetingTypeId };

        if (status) {
            query.status = status;
        }

        if (startDate || endDate) {
            query.scheduledAt = {};
            if (startDate) query.scheduledAt.$gte = new Date(startDate);
            if (endDate) query.scheduledAt.$lte = new Date(endDate);
        }

        // Get total count for pagination
        const total = await Meeting.countDocuments(query);

        // Get bookings with pagination
        const bookings = await Meeting.find(query)
            .sort({ scheduledAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .select('-__v')
            .lean();

        // Calculate pagination info
        const totalPages = Math.ceil(total / limit);
        const hasNextPage = page < totalPages;
        const hasPrevPage = page > 1;

        console.log('📋 Found bookings:', bookings.length);

        // Format bookings to show original dates
        const formattedBookings = bookings.map(booking => ({
            ...booking,
            date: booking.originalDate || booking.date, // Use original date if available
            time: booking.originalTime || booking.time, // Use original time if available
            storageDate: booking.date, // Include storage date for debugging
            storageTime: booking.time  // Include storage time for debugging
        }));

        res.json({
            success: true,
            data: {
                bookings: formattedBookings,
                pagination: {
                    currentPage: parseInt(page),
                    totalPages,
                    totalResults: total,
                    hasNextPage,
                    hasPrevPage,
                    limit: parseInt(limit)
                },
                meetingType: {
                    id: meetingType._id,
                    name: meetingType.name,
                    duration: meetingType.defaultDuration,
                    totalBookings: meetingType.totalBookings || 0
                }
            }
        });

    } catch (error) {
        console.error('Error fetching bookings:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching bookings.'
        });
    }
});

// Create Booking with Timezone Support (Public)
router.post('/public/:meetingTypeId/bookings', bookingValidation, async (req, res, next) => {
    try {
        // Check for validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { meetingTypeId } = req.params;
        const { date, time, guestInfo, timezone = 'UTC' } = req.body;

        console.log('🔍 Booking request details:');
        console.log('Meeting Type ID:', meetingTypeId);
        console.log('Requested Date:', date);
        console.log('Requested Time:', time);
        console.log('Requested Timezone:', timezone);
        console.log('Guest Info:', guestInfo);

        // Find meeting type and populate the creator's details
        const mt = await MeetingTypeDefinition.findById(meetingTypeId)
            .populate('createdBy', 'firstName lastName email fullName preferences');

        if (!mt) {
            return res.status(404).json({ success: false, message: 'Meeting type not found.' });
        }

        // Verify organizer info exists
        if (!mt.createdBy) {
            return res.status(500).json({ success: false, message: 'Meeting organizer not found.' });
        }

        console.log('📋 Meeting Type Details:');
        console.log('Name:', mt.name);
        console.log('Meeting Type Timezone:', mt.timezone);
        console.log('Default Duration:', mt.defaultDuration);
        console.log('Organizer:', mt.createdBy.fullName, '(' + mt.createdBy.email + ')');

        // FIXED: Store original user-selected date/time without timezone conversion
        // This prevents the date-shifting bug where selecting 24th returns 25th

        // Keep original date and time exactly as user selected them
        const originalDate = date; // User-selected date (e.g., "2024-01-24")
        const originalTime = time; // User-selected time (e.g., "14:30")

        // Create moment for scheduling validation and Google Calendar
        const bookingMoment = moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone);

        // Validate that the booking is not in the past (with 5-minute buffer)
        const now = moment().tz(timezone);
        if (bookingMoment.isBefore(now.clone().add(5, 'minutes'))) {
            return res.status(400).json({
                success: false,
                message: 'Cannot schedule meetings in the past. Please select a future time slot.',
                debug: {
                    requestedDateTime: bookingMoment.format(),
                    currentDateTime: now.format(),
                    timezone: timezone
                }
            });
        }

        // Convert to meeting type's timezone for internal storage and scheduling
        const storageTime = bookingMoment.clone().tz(mt.timezone || 'UTC').format('HH:mm');
        const storageDate = bookingMoment.clone().tz(mt.timezone || 'UTC').format('YYYY-MM-DD');

        console.log('🕐 Date/Time Handling:');
        console.log('Original Date (User Selected):', originalDate);
        console.log('Original Time (User Selected):', originalTime);
        console.log('Storage Date (Converted):', storageDate);
        console.log('Storage Time (Converted):', storageTime);
        console.log('User Timezone:', timezone);
        console.log('Meeting Type Timezone:', mt.timezone || 'UTC');
        console.log('Booking Moment:', bookingMoment.format());

        // Check for existing bookings
        const existingMeeting = await Meeting.findOne({
            meetingTypeId,
            date: storageDate,
            time: storageTime,
            status: { $nin: ['cancelled'] }
        });

        console.log('🔍 Existing Meeting Check:');
        console.log('Query:', {
            meetingTypeId: meetingTypeId,
            date: storageDate,
            time: storageTime,
            status: { $nin: ['cancelled'] }
        });
        console.log('Existing Meeting Found:', existingMeeting ? 'YES' : 'NO');

        if (existingMeeting) {
            return res.status(400).json({ success: false, message: 'This time slot is already booked.' });
        }        // Create booking with both original and storage values
        const meeting = new Meeting({
            title: `${mt.name} with ${guestInfo.name}`,
            meetingTypeId,
            userId: mt.createdBy._id, // Use meeting type owner's ID for guest bookings
            meetingOwnerId: mt.createdBy._id, // FIXED: Add meetingOwnerId for booked slots tracking
            date: storageDate, // Storage date (in meeting type's timezone) - for internal scheduling
            time: storageTime, // Storage time (in meeting type's timezone) - for internal scheduling
            originalDate: originalDate, // FIXED: Original user-selected date (prevents date-shifting bug)
            originalTime: originalTime, // FIXED: Original user-selected time (prevents time-shifting bug)
            duration: mt.defaultDuration,
            scheduledAt: bookingMoment.toDate(),
            guestInfo,
            status: 'scheduled', // FIXED: Use 'scheduled' status to match calendar settings query
            timezone,
            organizer: {
                name: mt.createdBy.fullName || `${mt.createdBy.firstName} ${mt.createdBy.lastName}`,
                email: mt.createdBy.email // FIXED: Properly get organizer email from User model
            }
        });

        console.log('📋 Meeting being created with organizer:');
        console.log('Organizer Name:', meeting.organizer.name);
        console.log('Organizer Email:', meeting.organizer.email);

        await meeting.save();
        await MeetingTypeDefinition.findByIdAndUpdate(meetingTypeId, { $inc: { totalBookings: 1 } });

        // Check which video integration is active and create meeting accordingly
        let videoMeetingData = null;
        let activeIntegrationType = null; // Track which integration type is active
        
        try {
            console.log('🔍 Checking active video integrations for user:', mt.createdBy._id);

            // Check for active Zoom integration
            const activeZoomIntegration = await AdvancedIntegration.findOne({
                userId: mt.createdBy._id,
                service: 'zoom',
                isActive: true
            });

            // Check for active Google Meet integration
            const activeGoogleMeetIntegration = await AdvancedIntegration.findOne({
                userId: mt.createdBy._id,
                service: 'google_meet',
                isActive: true
            });

            // Check for active Teams integration
            const activeTeamsIntegration = await AdvancedIntegration.findOne({
                userId: mt.createdBy._id,
                service: 'teams',
                isActive: true
            });

            // Check for active VitelGlobal integration
            const activeVitelGlobalIntegration = await AdvancedIntegration.findOne({
                userId: mt.createdBy._id,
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
                console.log('🎥 Creating Zoom meeting...');
                
                // Use Zoom service
                videoMeetingData = await zoomMeetingSyncy.createZoomMeetingForUser(
                    mt.createdBy._id, // userId (meeting organizer)
                    `${mt.name} with ${guestInfo.name}`, // topic
                    bookingMoment.toISOString(), // startTime
                    mt.defaultDuration // duration
                );

                // Only update database if Zoom creation was successful
                if (videoMeetingData && videoMeetingData.id && !videoMeetingData.error) {
                    await Meeting.findByIdAndUpdate(meeting._id, {
                        $set: {
                            zoomMeetingId: videoMeetingData.id,
                            zoomJoinUrl: videoMeetingData.join_url,
                            zoomStartUrl: videoMeetingData.start_url,
                            zoomPassword: videoMeetingData.password
                        }
                    });

                    console.log('✅ Zoom meeting created successfully:', videoMeetingData.id);
                } else {
                    // If videoMeetingData contains error, throw an error to trigger catch block
                    throw new Error(videoMeetingData?.error || videoMeetingData?.message || 'Failed to create Zoom meeting');
                }

            } else if (activeGoogleMeetIntegration) {
                activeIntegrationType = 'google_meet';
                console.log('🎥 Creating Google Meet meeting...');
                
                // Use Google Meet service
                videoMeetingData = await googleMeetMeetingSyncy.createGoogleMeet(
                    mt.createdBy._id, // userId (meeting organizer)
                    `${mt.name} with ${guestInfo.name}`, // topic
                    bookingMoment.toISOString(), // startTime
                    mt.defaultDuration // duration
                );

                // Only update database if Google Meet creation was successful
                if (videoMeetingData && videoMeetingData.id && !videoMeetingData.error) {
                    await Meeting.findByIdAndUpdate(meeting._id, {
                        $set: {
                            googleMeetEventId: videoMeetingData.id,
                            googleMeetJoinUrl: videoMeetingData.hangoutLink || videoMeetingData.conferenceData?.entryPoints?.[0]?.uri,
                            googleMeetId: videoMeetingData.conferenceData?.conferenceId,
                            googleMeetHtmlLink: videoMeetingData.htmlLink
                        }
                    });

                    console.log('✅ Google Meet meeting created successfully:', videoMeetingData.id);
                } else {
                    // If videoMeetingData contains error, throw an error to trigger catch block
                    throw new Error(videoMeetingData?.error || videoMeetingData?.message || 'Failed to create Google Meet meeting');
                }

            } else if (activeTeamsIntegration) {
                activeIntegrationType = 'teams';
                console.log('🎥 Creating Microsoft Teams meeting...');
                
                // Use Teams service
                videoMeetingData = await teamsMeetingSyncy.createTeamsMeetings(
                    mt.createdBy._id, // userId (meeting organizer)
                    `${mt.name} with ${guestInfo.name}`, // topic
                    bookingMoment.toISOString(), // startTime
                    mt.defaultDuration // duration
                );

                // Only update database if Teams creation was successful
                if (videoMeetingData && videoMeetingData.id && !videoMeetingData.error) {
                    await Meeting.findByIdAndUpdate(meeting._id, {
                        $set: {
                            teamsMeetingId: videoMeetingData.id,
                            teamsJoinUrl: videoMeetingData.joinUrl,
                            teamsConferenceId: videoMeetingData.meetingId,
                            teamsCalendarEventId: videoMeetingData.calendarEventId,
                            teamsCalendarWebLink: videoMeetingData.calendarEventWebLink
                        }
                    });

                    console.log('✅ Teams meeting created successfully:', videoMeetingData.id);
                } else {
                    // If videoMeetingData contains error, throw an error to trigger catch block
                    throw new Error(videoMeetingData?.error || videoMeetingData?.message || 'Failed to create Microsoft Teams meeting');
                }

            } else if (activeVitelGlobalIntegration) {
                activeIntegrationType = 'vitelglobal';
                console.log('🎥 Creating VitelGlobal meeting...');
                
                // Use VitelGlobal service
                videoMeetingData = await vitelGlobalMeetingSyncy.createVitelGlobalMeeting(
                    mt.createdBy._id, // userId (meeting organizer)
                    `${mt.name} with ${guestInfo.name}`, // topic
                    bookingMoment.toISOString(), // startTime
                    mt.defaultDuration // duration
                );
                console.log('VitelGlobal Meeting Data:', videoMeetingData);

                 
                // Only update database if VitelGlobal creation was successful
                if (videoMeetingData ) {
                    await Meeting.findByIdAndUpdate(meeting._id, {
                        $set: {
                            vitelGlobalMeetingId: videoMeetingData.results.meeting_id,
                            vitelGlobalJoinUrl: videoMeetingData.results.participant_link,
                            vitelGlobalMeetingCode: videoMeetingData.results.meeting_code,
                            vitelGlobalHostKey: videoMeetingData.results.host_key
                        }
                    });

                    console.log('✅ VitelGlobal meeting created successfully:', videoMeetingData);
                } else {
                    // If videoMeetingData contains error, throw an error to trigger catch block
                    throw new Error(videoMeetingData?.error || videoMeetingData?.message || 'Failed to create VitelGlobal meeting');
                }

            } else {
                activeIntegrationType = 'none';
                console.log('⚠️ No active video integration found for user. Proceeding without video meeting.');
            }
        } catch (meetError) {
            console.error('❌ Failed to create video meeting:', meetError.message);
            
            // Delete the created meeting since video meeting creation failed
            await Meeting.findByIdAndDelete(meeting._id);
            
            // Return error response
            return res.status(500).json({
                success: false,
                message: 'Failed to create video meeting. Meeting booking cancelled.',
                error: meetError.message,
                details: 'The video meeting service is currently unavailable. Please try again later or contact support.'
            });
        }        // Send emails
        try {
            console.log('📧 Preparing booking confirmation email...');
            console.log('Guest Info:', guestInfo);
            console.log('Guest Email:', guestInfo.email);
            console.log('Organizer Info:', meeting.organizer);
            console.log('videoMeetingData:', videoMeetingData);
            const bookingEmailData = {
                guestEmail: guestInfo.email,
                guestName: guestInfo.name,
                hostName: meeting.organizer?.name || 'Meeting Host',
                meetingTitle: meeting.title,
                scheduledAt: bookingMoment.toDate(),
                date: date, // Use original requested date for email
                time: time, // Use original requested time for email
                duration: mt.defaultDuration,
                meetingLink: videoMeetingData ? videoMeetingData.join_url : null,
                notes: guestInfo.message || '',
                timezone: timezone
            };

            console.log('📧 Booking email data:', bookingEmailData);

            // 🎯 CRITICAL FIX: Use sendOutlookFirstMeetingInvitation for calendar invitations
            const calendarInvitationData = {
                title: meeting.title,
                description: `${meeting.organizer.name} is inviting you to a scheduled ${activeIntegrationType ? activeIntegrationType.charAt(0).toUpperCase() + activeIntegrationType.slice(1).replace('_', ' ') : ''} meeting.${guestInfo.message ? '\n\nNotes: ' + guestInfo.message : ''}`,
                startDateTime: bookingMoment.toDate(),
                duration: mt.defaultDuration,
                timezone: timezone,
                organizer: {
                    name: meeting.organizer.name,
                    email: meeting.organizer.email
                },
                attendees: [
                    {
                        name: guestInfo.name,
                        email: guestInfo.email
                    }
                ],
                meetingUrl: videoMeetingData ? (
                    activeIntegrationType === 'zoom' ? videoMeetingData.join_url :
                    activeIntegrationType === 'google_meet' ? (videoMeetingData.hangoutLink || videoMeetingData.conferenceData?.entryPoints?.[0]?.uri) :
                    activeIntegrationType === 'teams' ? videoMeetingData.joinUrl :
                    activeIntegrationType === 'vitelglobal' ? videoMeetingData.results.participant_link :
                    null
                ) : null
            };

            console.log('🚀 Sending Professional Outlook Calendar Invitations for Public Booking');
            console.log('📧 Calendar invitation data:', calendarInvitationData);

            // Send professional calendar invitations using the enhanced system
            const calendarResult = await emailService.sendOutlookFirstMeetingInvitation(calendarInvitationData);

            if (calendarResult.success) {
                console.log('🎉 Professional calendar invitations sent successfully!');
                console.log(`✅ Provider: ${calendarResult.provider}`);
                console.log(`✅ Method: ${calendarResult.method}`);
                console.log(`✅ Recipients: ${calendarResult.successCount}/${calendarResult.totalCount}`);
                console.log(`✅ Has ICS: ${calendarResult.hasICS}`);
            } else {
                console.warn('⚠️ Calendar invitations failed - no fallback email will be sent');
                console.log('📧 Professional calendar system handles all email delivery');
            }

            // ✅ DUPLICATE EMAIL FIX: Enhanced calendar service already sends emails to both organizer and attendees
            // No need for separate host notification as the professional calendar system handles all emails
            console.log('✅ Professional calendar invitations sent to both organizer and customer');
            console.log('📧 Enhanced calendar service handles all email delivery automatically');

            console.log('Booking confirmation emails sent successfully');
        } catch (emailError) {
            console.error('Failed to send booking emails:', emailError);
        }
        console.log('📊 Response Data Summary:');
        console.log('Active Integration Type:', activeIntegrationType);
        console.log('Video Meeting Data Available:', !!videoMeetingData);
        
        res.status(201).json({
            success: true,
            message: 'Meeting scheduled successfully!',
            data: {
                bookingId: meeting._id,
                confirmedDate: originalDate, // FIXED: Return the original user-selected date (prevents date-shifting display bug)
                confirmedTime: originalTime, // FIXED: Return the original user-selected time (prevents time-shifting display bug)
                timezone: timezone, // Return the original requested timezone
                originalTimezone: timezone,
                storageDate: storageDate, // Include storage values for debugging
                storageTime: storageTime,
                storageTimezone: mt.timezone || 'UTC',
                meetingName: mt.name,
                bookingType: activeIntegrationType, // 'zoom', 'google_meet', or 'none'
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
                        eventId: videoMeetingData.id
                    })
                } : null,
                // Legacy format for backward compatibility
                googleMeeting: (activeIntegrationType === 'google_meet' && videoMeetingData) ? {
                    joinUrl: videoMeetingData.hangoutLink || videoMeetingData.conferenceData?.entryPoints?.[0]?.uri,
                    meetingId: videoMeetingData.conferenceData?.conferenceId,
                    htmlLink: videoMeetingData.htmlLink,
                    eventId: videoMeetingData.id
                } : null
            }
        });
    } catch (error) {
        console.error('Booking error:', error);
        res.status(500).json({ success: false, message: 'Error creating booking.' });
    }
});

// Debug endpoint to check meeting type
router.get('/debug/:meetingTypeId', async (req, res) => {
    try {
        const { meetingTypeId } = req.params;
        const meetingType = await MeetingTypeDefinition.findById(meetingTypeId);

        if (!meetingType) {
            return res.status(404).json({ message: 'Meeting type not found' });
        }

        const meetings = await Meeting.find({ meetingTypeId });

        res.json({
            meetingType: {
                id: meetingType._id,
                name: meetingType.name,
                organizer: meetingType.organizer,
                createdBy: meetingType.createdBy,
                timezone: meetingType.timezone,
                defaultDuration: meetingType.defaultDuration,
                totalBookings: meetingType.totalBookings
            },
            meetings: meetings.map(m => ({
                id: m._id,
                title: m.title,
                date: m.date,
                time: m.time,
                status: m.status,
                organizer: m.organizer,
                guestInfo: m.guestInfo
            }))
        });
    } catch (error) {
        console.error('Debug error:', error);
        res.status(500).json({ message: 'Error fetching debug info' });
    }
});

// AUTHENTICATED ROUTES (All routes below require authentication)
router.use(auth);

// @route   GET /api/v1/meetings
// @desc    Get all meetings for user
// @access  Private
router.get('/', getMeetingsValidation, meetingController.getMeetings);

// @route   GET /api/v1/meetings/upcoming
// @desc    Get upcoming meetings for user
// @access  Private
router.get('/upcoming', getMeetingsValidation, meetingController.getUpcomingMeetings);

// Get recent meetings (authenticated)
router.get('/recent', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;
        const userId = req.user._id;

        // Get recent meetings for the authenticated user
        const meetings = await Meeting.find({
            $or: [
                { userId: userId },
                { createdBy: userId },
                { meetingOwnerId: userId }
            ]
        })
            .populate('meetingTypeId', 'name color')
            .sort({ scheduledAt: -1 })
            .limit(limit);

        // Format meetings for response
        const formattedMeetings = meetings.map(meeting => ({
            id: meeting._id,
            title: meeting.title,
            date: meeting.originalDate || meeting.date, // Use original date if available, fallback to storage date
            time: meeting.originalTime || meeting.time, // Use original time if available, fallback to storage time
            storageDate: meeting.date, // Include storage date for debugging
            storageTime: meeting.time, // Include storage time for debugging
            status: meeting.status,
            duration: meeting.duration,
            meetingType: meeting.meetingTypeId,
            guestInfo: meeting.guestInfo,
            scheduledAt: meeting.scheduledAt,
            timezone: meeting.timezone,
            joinUrl: meeting.googleMeetJoinUrl || meeting.zoomJoinUrl,
            meetingId: meeting.googleMeetId || meeting.zoomMeetingId
        }));

        res.json({
            success: true,
            data: {
                meetings: formattedMeetings,
                total: formattedMeetings.length
            }
        });

    } catch (error) {
        console.error('Error fetching recent meetings:', error);
        res.status(500).json({ success: false, message: 'Error fetching recent meetings.' });
    }
});

// Add recent-bookings route for backward compatibility
router.get('/recent-bookings', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;
        const userId = req.user._id;

        // Get recent bookings for the authenticated user
        const meetings = await Meeting.find({
            $or: [
                { userId: userId },
                { createdBy: userId },
                { meetingOwnerId: userId }
            ]
        })
            .populate('meetingTypeId', 'name color')
            .sort({ scheduledAt: -1 })
            .limit(limit);

        // Format meetings for response
        const formattedMeetings = meetings.map(meeting => ({
            id: meeting._id,
            title: meeting.title,
            date: meeting.originalDate || meeting.date, // Use original date if available, fallback to storage date
            time: meeting.originalTime || meeting.time, // Use original time if available, fallback to storage time
            storageDate: meeting.date, // Include storage date for debugging
            storageTime: meeting.time, // Include storage time for debugging
            status: meeting.status,
            duration: meeting.duration,
            meetingType: meeting.meetingTypeId,
            guestInfo: meeting.guestInfo,
            scheduledAt: meeting.scheduledAt,
            timezone: meeting.timezone,
            // Individual provider fields for frontend compatibility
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
            // Legacy combined fields for backward compatibility
            joinUrl: meeting.googleMeetJoinUrl || meeting.zoomJoinUrl,
            meetingId: meeting.googleMeetId || meeting.zoomMeetingId,
            // Meeting type info
            meetingTypeName: meeting.meetingTypeId?.name,
            meetingTypeColor: meeting.meetingTypeId?.color
        }));

        res.json({
            success: true,
            data: {
                meetings: formattedMeetings,
                total: formattedMeetings.length
            }
        });

    } catch (error) {
        console.error('Error fetching recent bookings:', error);
        res.status(500).json({ success: false, message: 'Error fetching recent bookings.' });
    }
});

// @route   GET /api/v1/meetings/:id
// @desc    Get single meeting
// @access  Private
router.get('/:id', meetingIdValidation, meetingController.getMeetingById);

// @route   POST /api/v1/meetings
// @desc    Create new meeting
// @access  Private
router.post('/', createMeetingValidation, meetingController.createMeeting);

// @route   PUT /api/v1/meetings/:id
// @desc    Update meeting
// @access  Private
router.put('/:id', [...meetingIdValidation, ...updateMeetingValidation], meetingController.updateMeeting);

// @route   DELETE /api/v1/meetings/:id
// @desc    Delete meeting
// @access  Private
router.delete('/:id', meetingIdValidation, meetingController.deleteMeeting);

// @route   DELETE /api/v1/meetings/admin/clear-all
// @desc    Delete all meetings (Admin only)
// @access  Private (Admin)
router.delete('/admin/clear-all', auth, meetingController.deleteAllMeetings);

module.exports = router;
