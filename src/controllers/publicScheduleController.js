const MeetingTypeDefinition = require('../models/MeetingTypeDefinition');
const Meeting = require('../models/Meeting');
const googleMeetService = require('../services/googleMeetService');
const EmailService = require('../services/emailService');
const moment = require('moment-timezone');

// Create email service instance
const emailService = new EmailService();

function getNextNDates(availableDays, n = 30) {
    const dates = [];
    let date = new Date();
    for (let i = 0; dates.length < n; i++) {
        const d = new Date(date);
        d.setDate(date.getDate() + i);
        if (availableDays.includes(d.getDay())) {
            dates.push(d.toISOString().split('T')[0]);
        }
    }
    return dates;
}

function generateSlots(meetingType, date, bookedTimes) {
    const slots = [];
    meetingType.availableTimeSlots.forEach(slot => {
        const [startHour, startMin] = slot.start.split(':').map(Number);
        const [endHour, endMin] = slot.end.split(':').map(Number);
        const startTime = startHour * 60 + startMin;
        const endTime = endHour * 60 + endMin;
        for (let time = startTime; time + meetingType.defaultDuration <= endTime; time += meetingType.defaultDuration) {
            const hours = Math.floor(time / 60);
            const minutes = time % 60;
            const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
            if (!bookedTimes.includes(timeString)) {
                slots.push(timeString);
            }
        }
    });
    return slots;
}

exports.handlePublicSchedule = async (req, res, next) => {
    try {
        const meetingTypeId = req.body.meetingTypeId || req.query.meetingTypeId;
        // Validate meetingTypeId format
        if (
            !meetingTypeId ||
            meetingTypeId === 'undefined' ||
            meetingTypeId === 'null' ||
            typeof meetingTypeId !== 'string' ||
            !meetingTypeId.match(/^[a-f\d]{24}$/i)
        ) {
            return res.status(400).json({ success: false, message: 'A valid meetingTypeId is required.' });
        }

        // Try to find the meeting type
        const meetingType = await MeetingTypeDefinition.findById(meetingTypeId).lean();
        if (!meetingType) {
            return res.status(404).json({
                success: false,
                message: `Meeting type not found for ID: ${meetingTypeId}`
            });
        }

        // Check if meeting type is active
        if (meetingType.isActive === false) {
            return res.status(403).json({
                success: false,
                message: 'This meeting type is currently inactive and not available for booking. Please contact the organizer for assistance.',
                code: 'MEETING_TYPE_INACTIVE'
            });
        }

        const booking = req.body.booking;

        // If booking is not included, return meeting info and slots
        if (!booking) {
            const availableDates = getNextNDates(meetingType.availableDays, 30);
            const availableSlots = {};
            for (const date of availableDates) {
                const meetings = await Meeting.find({
                    meetingTypeId: meetingTypeId,
                    date: date,
                    status: { $nin: ['cancelled'] }
                }).select('time');
                const bookedTimes = meetings.map(m => m.time);
                availableSlots[date] = generateSlots(meetingType, date, bookedTimes);
            }
            return res.json({
                success: true,
                meetingType: {
                    id: meetingType._id,
                    name: meetingType.name,
                    description: meetingType.description,
                    duration: meetingType.defaultDuration,
                    color: meetingType.color,
                    organizer: meetingType.organizer || {
                        name: 'Meeting Organizer',
                        title: '',
                        avatar: null
                    },
                    availableDates,
                    availableSlots
                }
            });
        }

        // Booking logic
        const { date, time, guestInfo } = booking;
        console.log('Public booking request:', { date, time, guestInfo: guestInfo ? { name: guestInfo.name, email: guestInfo.email } : null });

        if (!date || !time || !guestInfo || !guestInfo.name || !guestInfo.email) {
            return res.status(400).json({ success: false, message: 'Booking requires date, time, and guestInfo (name, email)' });
        }

        // Validate date format (YYYY-MM-DD)
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(date)) {
            return res.status(400).json({ success: false, message: 'Date must be in YYYY-MM-DD format' });
        }

        // Validate time format (HH:MM)
        const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
        if (!timeRegex.test(time)) {
            return res.status(400).json({ success: false, message: 'Time must be in HH:MM format' });
        }

        // Validate that the date is not in the past
        const selectedDateTime = moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', meetingType.timezone || 'UTC');
        const now = moment().tz(meetingType.timezone || 'UTC');

        if (selectedDateTime.isBefore(now.clone().add(5, 'minutes'))) {
            return res.status(400).json({
                success: false,
                message: 'Cannot schedule meetings in the past. Please select a future time slot.'
            });
        }
        // Check if slot is available
        console.log('🔍 Checking time slot availability:', {
            meetingTypeId,
            date,
            time,
            requestedBy: guestInfo.email
        });

        const existingMeeting = await Meeting.findOne({
            meetingTypeId,
            date,
            time,
            status: { $nin: ['cancelled'] }
        });

        if (existingMeeting) {
            console.log('❌ Time slot conflict detected:', {
                conflictingMeeting: existingMeeting._id,
                conflictingGuest: existingMeeting.guestInfo?.email,
                requestedSlot: { date, time },
                meetingTypeId,
                conflictStatus: existingMeeting.status
            });

            return res.status(409).json({
                success: false,
                message: 'This time slot is no longer available.',
                debug: process.env.NODE_ENV === 'development' ? {
                    conflictingBookingId: existingMeeting._id,
                    requestedTime: `${date} ${time}`,
                    meetingTypeId: meetingTypeId,
                    conflictingGuest: existingMeeting.guestInfo?.email
                } : undefined
            });
        }

        console.log('✅ Time slot is available, proceeding with booking...');        // Create booking (ensure all required fields for Meeting schema)
        const meeting = await Meeting.create({
            meetingTypeId,
            meetingOwnerId: meetingType.createdBy,
            userId: meetingType.createdBy, // <-- Ensure userId is set
            title: `${meetingType.name} with ${guestInfo.name}`,
            date: date, // Use the validated date from request
            time: time, // Use the validated time from request
            duration: meetingType.defaultDuration,
            guestInfo: guestInfo,
            status: 'confirmed',
            scheduledAt: selectedDateTime.toDate(), // Use the validated datetime
            organizer: {
                name: meetingType.organizer?.name || 'Meeting Organizer', // <-- Ensure organizer.name is set
                email: meetingType.organizer?.email || 'no-reply@example.com' // <-- Ensure organizer.email is set
            }
        });        // Create Google Meet meeting with proper attendees
        let googleMeetingData = null;
        try {
            console.log('🎯 Creating Google Meet meeting for booking:', meeting._id);

            // Prepare attendees: organizer FIRST (important for host designation), then customer
            const organizerEmail = meetingType.organizer?.email || process.env.GOOGLE_ORGANIZER_EMAIL || process.env.EMAIL_FROM;
            const organizerName = meetingType.organizer?.name || 'Meeting Organizer';

            const attendees = [
                {
                    email: organizerEmail,
                    name: organizerName,
                    isOrganizer: true  // Mark as organizer for Google Meet host privileges
                },
                {
                    email: guestInfo.email,
                    name: guestInfo.name,
                    isOrganizer: false
                }
            ];

            console.log('👥 Meeting attendees for Google Meet:', {
                organizer: `${organizerName} (${organizerEmail}) [HOST]`,
                guest: `${guestInfo.name} (${guestInfo.email}) [GUEST]`
            });

            const googleMeeting = await googleMeetService.createMeeting({
                summary: `${meetingType.name} with ${guestInfo.name}`,
                description: meetingType.description || 'Scheduled meeting',
                startDateTime: `${date}T${time}`,
                duration: meetingType.defaultDuration,
                attendees: attendees,
                timezone: meetingType.timezone || 'UTC'
            });

            if (googleMeeting.success) {
                googleMeetingData = {
                    googleMeetEventId: googleMeeting.calendarEventId,
                    googleMeetJoinUrl: googleMeeting.meetUrl,
                    googleMeetId: googleMeeting.meetingId,
                    googleMeetHtmlLink: googleMeeting.htmlLink,
                    meetingUrl: googleMeeting.meetUrl,
                    calendarEventId: googleMeeting.calendarEventId
                };

                // Update meeting with Google Meet details
                await Meeting.findByIdAndUpdate(meeting._id, googleMeetingData);
                console.log('✅ Google Meet meeting created successfully:', googleMeeting.meetUrl);
            } else {
                console.warn('⚠️ Google Meet creation failed:', googleMeeting.error);
            }

        } catch (meetError) {
            console.error('❌ Error creating Google Meet meeting:', meetError.message);
            // Continue without Google Meet - don't fail the booking
        }        // Send email notifications
        try {
            const meetingData = {
                ...meeting.toObject(),
                ...googleMeetingData,
                meetingType: meetingType,
                guestInfo: guestInfo,
                title: meeting.title,
                date: date, // Use the validated date
                time: time, // Use the validated time
                duration: meetingType.defaultDuration,
                meetingName: meetingType.name,
                organizer: meeting.organizer,
                googleMeet: googleMeetingData ? {
                    joinUrl: googleMeetingData.googleMeetJoinUrl,
                    meetUrl: googleMeetingData.meetingUrl,
                    meetingId: googleMeetingData.googleMeetId,
                    htmlLink: googleMeetingData.googleMeetHtmlLink,
                    eventId: googleMeetingData.googleMeetEventId,
                    calendarEventId: googleMeetingData.calendarEventId
                } : null
            };

            // Enhanced logging for email notifications
            const finalOrganizerEmail = meetingType.organizer?.email || process.env.GOOGLE_ORGANIZER_EMAIL || process.env.EMAIL_FROM;

            console.log('📧 Email notification details:', {
                guestEmail: guestInfo.email,
                organizerEmail: finalOrganizerEmail,
                meetingLink: googleMeetingData?.meetingUrl || googleMeetingData?.googleMeetJoinUrl || 'No meeting link',
                meetingTitle: meetingType.name,
                hasGoogleMeetData: !!googleMeetingData
            });

            // Send confirmation email to guest
            console.log('📧 Sending booking confirmation to guest:', guestInfo.email);
            console.log('📧 Guest booking data:', {
                guestEmail: guestInfo.email,
                guestName: guestInfo.name,
                hostName: meetingType.organizer?.name || 'Meeting Organizer',
                meetingTitle: meetingType.name,
                scheduledAt: selectedDateTime.toDate(),
                date: date,
                time: time,
                duration: meetingType.defaultDuration,
                meetingLink: googleMeetingData?.meetingUrl || googleMeetingData?.googleMeetJoinUrl,
                notes: guestInfo.message || meetingType.description,
                timezone: meetingType.timezone || 'UTC'
            });

            await emailService.sendBookingConfirmation({
                guestEmail: guestInfo.email,
                guestName: guestInfo.name,
                hostName: meetingType.organizer?.name || 'Meeting Organizer',
                meetingTitle: meetingType.name,
                scheduledAt: selectedDateTime.toDate(),
                date: date,
                time: time,
                duration: meetingType.defaultDuration,
                meetingLink: googleMeetingData?.meetingUrl || googleMeetingData?.googleMeetJoinUrl,
                notes: guestInfo.message || meetingType.description,
                timezone: meetingType.timezone || 'UTC'
            });

            // Send notification email to organizer/host
            const organizerEmail = meetingType.organizer?.email || process.env.GOOGLE_ORGANIZER_EMAIL || process.env.EMAIL_FROM;
            if (organizerEmail) {
                console.log('📧 Sending booking notification to organizer:', organizerEmail);
                console.log('📧 Organizer notification data:', {
                    hostEmail: organizerEmail,
                    hostName: meetingType.organizer?.name || 'Meeting Organizer',
                    guestName: guestInfo.name,
                    guestEmail: guestInfo.email,
                    meetingTitle: meetingType.name,
                    scheduledAt: selectedDateTime.toDate(),
                    duration: meetingType.defaultDuration,
                    meetingLink: googleMeetingData?.meetingUrl || googleMeetingData?.googleMeetJoinUrl,
                    notes: guestInfo.message,
                    timezone: meetingType.timezone || 'UTC'
                });

                await emailService.sendBookingNotification({
                    hostEmail: organizerEmail,
                    hostName: meetingType.organizer?.name || 'Meeting Organizer',
                    guestName: guestInfo.name,
                    guestEmail: guestInfo.email,
                    meetingTitle: meetingType.name,
                    scheduledAt: selectedDateTime.toDate(),
                    duration: meetingType.defaultDuration,
                    meetingLink: googleMeetingData?.meetingUrl || googleMeetingData?.googleMeetJoinUrl,
                    notes: guestInfo.message,
                    timezone: meetingType.timezone || 'UTC'
                });
            } else {
                console.warn('⚠️ No organizer email found to send booking notification');
            }

            console.log('✅ Booking confirmation emails sent successfully');
        } catch (emailError) {
            console.error('❌ Error sending booking confirmation emails:');
            console.error('❌ Email error message:', emailError.message);
            console.error('❌ Email error stack:', emailError.stack);
            console.error('❌ Full email error:', emailError);
            // Continue without email - don't fail the booking
        }

        await MeetingTypeDefinition.findByIdAndUpdate(meetingTypeId, { $inc: { totalBookings: 1 } });

        console.log('Meeting booked successfully:', {
            bookingId: meeting._id,
            selectedDate: date,
            selectedTime: time,
            timezone: meetingType.timezone || 'UTC'
        });

        return res.status(201).json({
            success: true,
            message: 'Meeting booked successfully!',
            booking: {
                bookingId: meeting._id,
                meetingDetails: {
                    name: meetingType.name,
                    date: date, // Return the exact selected date
                    time: time, // Return the exact selected time
                    duration: meetingType.defaultDuration,
                    timezone: meetingType.timezone || 'UTC',
                    organizer: meetingType.organizer?.name || 'Meeting Organizer'
                },
                scheduledDateTime: selectedDateTime.toISOString(), // Include full ISO datetime for clarity
                googleMeeting: googleMeetingData ? {
                    joinUrl: googleMeetingData.googleMeetJoinUrl,
                    meetingId: googleMeetingData.googleMeetId,
                    htmlLink: googleMeetingData.googleMeetHtmlLink,
                    eventId: googleMeetingData.googleMeetEventId
                } : null,
                confirmationSent: true
            }
        });
    } catch (error) {
        next(error);
    }
};
