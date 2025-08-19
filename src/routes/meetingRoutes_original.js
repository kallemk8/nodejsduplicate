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
                    name: meetingType.name,
                    duration: meetingType.defaultDuration,
                    timezone: organizerTimezone, // Use current organizer timezone
                    organizerTimezone: organizerTimezone, // Explicit organizer timezone field
                    description: meetingType.description,
                    organizer: meetingType.organizer || (meetingType.createdBy ? {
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

// Get available times for a meeting type on a specific date
router.get('/public/:meetingTypeId/available-times', async (req, res, next) => {
    try {
        const { meetingTypeId } = req.params;
        const { date, timezone = 'UTC' } = req.query;

        if (!date) {
            return res.status(400).json({ success: false, message: 'Date parameter is required.' });
        }

        console.log('📅 Available times request:', { meetingTypeId, date, timezone });
        console.log('🔍 Debug info:', {
            requestedDate: date,
            today: new Date().toISOString().split('T')[0],
            currentTime: `${new Date().getHours()}:${new Date().getMinutes()}`
        });

        // Find meeting type
        const meetingType = await MeetingTypeDefinition.findById(meetingTypeId);
        if (!meetingType) {
            return res.status(404).json({ success: false, message: 'Meeting type not found.' });
        }        // Get booked times for this date with comprehensive filtering
        const meetings = await Meeting.find({
            meetingTypeId: meetingTypeId,
            date: date,
            status: { $nin: ['cancelled', 'no-show'] } // Exclude cancelled and no-show meetings
        });

        const bookedTimes = meetings.map(m => m.time);

        console.log(`📊 Found ${meetings.length} existing meetings for ${date}:`,
            meetings.map(m => ({
                time: m.time,
                status: m.status,
                id: m._id,
                guestName: m.guestInfo?.name || 'Unknown'
            })));
        console.log('🚫 Booked times to exclude:', bookedTimes);

        // Generate time slots (simplified - can be enhanced with meeting type's available slots)
        const slots = [];
        const startHour = 9; // 9 AM
        const endHour = 17;  // 5 PM
        const duration = meetingType.defaultDuration || 30;

        // Get current time to filter out past slots for today
        const now = new Date();
        const today = now.toISOString().split('T')[0]; // YYYY-MM-DD format
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();

        for (let hour = startHour; hour < endHour; hour++) {
            for (let minute = 0; minute < 60; minute += duration) {
                if (hour * 60 + minute + duration > endHour * 60) break;

                const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;

                // Skip past times for today's date
                if (date === today) {
                    if (hour < currentHour || (hour === currentHour && minute <= currentMinute)) {
                        continue; // Skip past times
                    }
                }

                // Check if this time slot is already booked
                const isBooked = bookedTimes.includes(timeString);

                if (!isBooked) {
                    slots.push(timeString);
                } else {
                    console.log(`⏰ Skipping booked slot: ${timeString}`);
                }
            }
        }

        console.log('📊 Slot generation results:', {
            totalPossibleSlots: Math.floor((endHour - startHour) * 60 / duration),
            totalSlotsGenerated: slots.length,
            bookedTimes: bookedTimes,
            availableSlots: slots.slice(0, 5) + (slots.length > 5 ? '...' : ''),
            debug: {
                date: date,
                meetingTypeId: meetingTypeId,
                existingMeetings: meetings.length,
                timezone: timezone,
                filteredOut: bookedTimes.length
            }
        });

        res.json({
            success: true,
            data: {
                meetingType: {
                    id: meetingType._id,
                    name: meetingType.name,
                    duration: meetingType.defaultDuration,
                    timezone: meetingType.timezone
                },
                date: date,
                timezone: timezone,
                availableTimes: slots,
                bookedTimes: bookedTimes,
                debug: {
                    totalPossible: Math.floor((endHour - startHour) * 60 / duration),
                    available: slots.length,
                    booked: bookedTimes.length,
                    existingMeetings: meetings.length,
                    filteringWorking: bookedTimes.length > 0 && slots.length < Math.floor((endHour - startHour) * 60 / duration)
                }
            }
        });

    } catch (error) {
        console.error('Error fetching available times:', error);
        res.status(500).json({ success: false, message: 'Error fetching available times.' });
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
        let googleMeetingData = null;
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

            googleMeetingData = await googleMeetService.createMeeting(meetData);

            await Meeting.findByIdAndUpdate(meeting._id, {
                $set: {
                    googleMeetEventId: googleMeetingData.eventId,
                    googleMeetJoinUrl: googleMeetingData.joinUrl,
                    googleMeetId: googleMeetingData.meetingId,
                    googleMeetHtmlLink: googleMeetingData.htmlLink
                }
            });

            console.log('✅ Google Meet meeting created successfully:', googleMeetingData.meetingId);
        } catch (meetError) {
            console.error('❌ Failed to create Google Meet meeting:', meetError.message);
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
                meetingLink: googleMeetingData ? googleMeetingData.joinUrl : null,
                notes: guestInfo.message || '',
                timezone: timezone
            };

            console.log('📧 Booking email data:', bookingEmailData);

            await emailService.sendBookingConfirmation(bookingEmailData); if (mt.createdBy && meeting.organizer?.email) {
                const hostNotificationData = {
                    guestInfo,
                    title: meeting.title,
                    date: date,
                    time: time,
                    timezone: timezone,
                    duration: mt.defaultDuration,
                    meetingName: mt.name,
                    organizer: meeting.organizer,
                    googleMeeting: googleMeetingData ? {
                        joinUrl: googleMeetingData.joinUrl,
                        meetingId: googleMeetingData.meetingId,
                        htmlLink: googleMeetingData.htmlLink,
                        eventId: googleMeetingData.eventId
                    } : null
                };

                console.log('📧 Host notification data:', hostNotificationData);
                console.log('📧 Host email:', meeting.organizer.email);

                await emailService.sendBookingNotificationToHost(hostNotificationData, meeting.organizer.email);
            }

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
                googleMeeting: googleMeetingData ? {
                    joinUrl: googleMeetingData.joinUrl,
                    meetingId: googleMeetingData.meetingId,
                    htmlLink: googleMeetingData.htmlLink,
                    eventId: googleMeetingData.eventId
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
            date: storageDate, // Storage date (in meeting type's timezone) - for internal scheduling
            time: storageTime, // Storage time (in meeting type's timezone) - for internal scheduling
            originalDate: originalDate, // FIXED: Original user-selected date (prevents date-shifting bug)
            originalTime: originalTime, // FIXED: Original user-selected time (prevents time-shifting bug)
            duration: mt.defaultDuration,
            scheduledAt: bookingMoment.toDate(),
            guestInfo,
            status: 'confirmed',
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

        // Create Google Meet meeting
        let googleMeetingData = null;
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

            googleMeetingData = await googleMeetService.createMeeting(meetData);

            await Meeting.findByIdAndUpdate(meeting._id, {
                $set: {
                    googleMeetEventId: googleMeetingData.eventId,
                    googleMeetJoinUrl: googleMeetingData.joinUrl,
                    googleMeetId: googleMeetingData.meetingId,
                    googleMeetHtmlLink: googleMeetingData.htmlLink
                }
            });

            console.log('✅ Google Meet meeting created successfully:', googleMeetingData.meetingId);
        } catch (meetError) {
            console.error('❌ Failed to create Google Meet meeting:', meetError.message);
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
                meetingLink: googleMeetingData ? googleMeetingData.joinUrl : null,
                notes: guestInfo.message || '',
                timezone: timezone
            };

            console.log('📧 Booking email data:', bookingEmailData);

            await emailService.sendBookingConfirmation(bookingEmailData); if (mt.createdBy && meeting.organizer?.email) {
                const hostNotificationData = {
                    guestInfo,
                    title: meeting.title,
                    date: date,
                    time: time,
                    timezone: timezone,
                    duration: mt.defaultDuration,
                    meetingName: mt.name,
                    organizer: meeting.organizer,
                    googleMeeting: googleMeetingData ? {
                        joinUrl: googleMeetingData.joinUrl,
                        meetingId: googleMeetingData.meetingId,
                        htmlLink: googleMeetingData.htmlLink,
                        eventId: googleMeetingData.eventId
                    } : null
                };

                console.log('📧 Host notification data:', hostNotificationData);
                console.log('📧 Host email:', meeting.organizer.email);

                await emailService.sendBookingNotificationToHost(hostNotificationData, meeting.organizer.email);
            }

            console.log('Booking confirmation emails sent successfully');
        } catch (emailError) {
            console.error('Failed to send booking emails:', emailError);
        }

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
                googleMeeting: googleMeetingData ? {
                    joinUrl: googleMeetingData.joinUrl,
                    meetingId: googleMeetingData.meetingId,
                    htmlLink: googleMeetingData.htmlLink,
                    eventId: googleMeetingData.eventId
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

module.exports = router;
