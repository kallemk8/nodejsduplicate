/**
 * Enhanced Meeting Creation Controller
 * Implements multi-provider meeting creation using VideoProviderManager
 */

const Meeting = require('../models/Meeting');
const MeetingType = require('../models/MeetingType');
const User = require('../models/User');
const moment = require('moment-timezone');
const { validationResult } = require('express-validator');
const videoProviderManager = require('../services/videoProviderManager');
const emailService = require('../services/emailService');

/**
 * Create a meeting with multiple video providers
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
const createMultiProviderMeeting = async (req, res, next) => {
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
            startTime,
            duration,
            timezone = 'UTC',
            attendees = [],
            organizerId,
            meetingTypeId,
            useSpecificProviders,
            providers
        } = req.body;

        // Validate required fields
        if (!startTime) {
            return res.status(400).json({
                success: false,
                message: 'Start time is required'
            });
        }

        if (!organizerId) {
            return res.status(400).json({
                success: false,
                message: 'Organizer ID is required'
            });
        }

        // Find organizer
        const organizer = await User.findById(organizerId);
        if (!organizer) {
            return res.status(404).json({
                success: false,
                message: 'Organizer not found'
            });
        }

        // Find meeting type if provided
        let meetingType = null;
        if (meetingTypeId) {
            meetingType = await MeetingType.findById(meetingTypeId);
            if (!meetingType) {
                return res.status(404).json({
                    success: false,
                    message: 'Meeting type not found'
                });
            }
        }

        // Process start time
        const startMoment = moment.tz(startTime, timezone);
        const endMoment = moment(startMoment).add(duration || 60, 'minutes');

        // Format attendees for video providers
        const formattedAttendees = attendees.map(attendee => ({
            email: attendee.email,
            name: attendee.name || attendee.email.split('@')[0]
        }));

        // Add organizer to attendees if not already included
        const organizerEmail = organizer.email;
        const organizerAttendee = {
            email: organizerEmail,
            name: `${organizer.firstName} ${organizer.lastName}`.trim() || organizerEmail.split('@')[0]
        };

        if (!formattedAttendees.some(a => a.email === organizerEmail)) {
            formattedAttendees.unshift(organizerAttendee);
        }

        // Prepare meeting data for video providers
        const videoMeetingData = {
            topic: title || (meetingType ? `${meetingType.name} Meeting` : 'Scheduled Meeting'),
            summary: title || (meetingType ? `${meetingType.name} Meeting` : 'Scheduled Meeting'),
            description: description || (meetingType ? meetingType.description : 'Scheduled meeting'),
            startTime: startMoment.toISOString(),
            startDateTime: startMoment.format('YYYY-MM-DDTHH:mm:ss'),
            duration: duration || (meetingType ? meetingType.duration : 60),
            timezone: timezone,
            attendees: formattedAttendees
        };

        // Use specific providers if requested
        const providerList = useSpecificProviders && Array.isArray(providers) ? providers : null;

        // Create meetings across connected providers
        const meetingResults = await videoProviderManager.createMeetingAcrossProviders(videoMeetingData, providerList);

        if (!meetingResults.success) {
            return res.status(400).json({
                success: false,
                message: meetingResults.error || 'Failed to create meetings with any provider',
                fallbackInstructions: meetingResults.fallbackInstructions
            });
        }

        // Create a meeting record in the database
        const meeting = new Meeting({
            title: videoMeetingData.topic,
            description: videoMeetingData.description,
            startTime: startMoment.toDate(),
            endTime: endMoment.toDate(),
            duration: videoMeetingData.duration,
            timezone: timezone,
            status: 'confirmed',
            meetingOwnerId: organizerId,
            meetingTypeId: meetingTypeId || null,
            attendees: attendees.map(attendee => ({
                name: attendee.name,
                email: attendee.email,
                status: 'confirmed'
            })),
            organizer: {
                name: organizerAttendee.name,
                email: organizerAttendee.email
            }
        });

        // Add meeting links from each provider
        const successfulMeetings = meetingResults.meetings.filter(m => m.success);
        const connectedProviders = await videoProviderManager.getConnectedProvidersList();

        if (successfulMeetings.length > 0) {
            // Store meeting links by provider
            meeting.meetingLinks = successfulMeetings.map(m => ({
                provider: m.provider,
                providerName: m.providerName,
                joinUrl: m.joinUrl || m.meetUrl,
                eventId: m.eventId || m.calendarEventId || m.meetingId
            }));

            // Set primary provider and available providers at booking time
            const primaryMeeting = successfulMeetings[0];
            meeting.primaryProvider = primaryMeeting.provider;
            meeting.availableProvidersAtBooking = connectedProviders;

            // For backward compatibility, also store the primary meeting link
            meeting.meetingUrl = primaryMeeting.joinUrl || primaryMeeting.meetUrl;
            meeting.provider = primaryMeeting.provider;

            // Store provider-specific fields
            if (primaryMeeting.provider === 'google') {
                meeting.googleMeetEventId = primaryMeeting.eventId || primaryMeeting.calendarEventId;
                meeting.googleMeetJoinUrl = primaryMeeting.joinUrl || primaryMeeting.meetUrl;
                meeting.googleMeetId = primaryMeeting.meetingId;
                meeting.googleMeetHtmlLink = primaryMeeting.htmlLink;
            } else if (primaryMeeting.provider === 'zoom') {
                meeting.zoomMeetingId = primaryMeeting.meetingId;
                meeting.zoomJoinUrl = primaryMeeting.joinUrl || primaryMeeting.meetUrl;
                meeting.zoomPassword = primaryMeeting.password;
            } else if (primaryMeeting.provider === 'outlook') {
                meeting.outlookEventId = primaryMeeting.eventId || primaryMeeting.calendarEventId;
                meeting.outlookJoinUrl = primaryMeeting.joinUrl || primaryMeeting.meetUrl;
            }
        }

        await meeting.save();

        // Send email notifications if attendees are provided
        if (attendees.length > 0) {
            try {
                // Get all meeting links for the email
                const meetingLinks = meeting.meetingLinks || [];
                const primaryLink = meeting.meetingUrl;

                // Send emails to each attendee
                for (const attendee of attendees) {
                    await emailService.sendBookingConfirmation({
                        guestEmail: attendee.email,
                        guestName: attendee.name,
                        hostName: organizerAttendee.name,
                        meetingTitle: meeting.title,
                        scheduledAt: startMoment.toDate(),
                        date: startMoment.format('YYYY-MM-DD'),
                        time: startMoment.format('HH:mm'),
                        duration: meeting.duration,
                        meetingLink: primaryLink,
                        additionalLinks: meetingLinks,
                        notes: description || '',
                        timezone: timezone
                    });
                }

                // Send notification to organizer
                await emailService.sendBookingNotification({
                    organizerEmail: organizerEmail,
                    organizerName: organizerAttendee.name,
                    meetingTitle: meeting.title,
                    scheduledAt: startMoment.toDate(),
                    date: startMoment.format('YYYY-MM-DD'),
                    time: startMoment.format('HH:mm'),
                    duration: meeting.duration,
                    meetingLink: primaryLink,
                    additionalLinks: meetingLinks,
                    attendees: attendees,
                    notes: description || '',
                    timezone: timezone
                });

            } catch (emailError) {
                console.error('❌ Error sending meeting emails:', emailError);
                // Don't fail if email sending fails
            }
        }

        // Return success response with meeting details
        return res.status(201).json({
            success: true,
            message: 'Meetings created successfully',
            data: {
                meeting: {
                    id: meeting._id,
                    title: meeting.title,
                    description: meeting.description,
                    startTime: meeting.startTime,
                    endTime: meeting.endTime,
                    duration: meeting.duration,
                    timezone: meeting.timezone,
                    attendees: meeting.attendees,
                    organizer: meeting.organizer
                },
                meetingLinks: meeting.meetingLinks || [],
                primaryLink: meeting.meetingUrl,
                providers: {
                    successful: successfulMeetings.map(m => m.provider),
                    failed: meetingResults.meetings.filter(m => !m.success).map(m => m.provider)
                }
            }
        });

    } catch (error) {
        console.error('❌ Error creating multi-provider meeting:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error while creating meetings',
            error: error.message
        });
    }
};

module.exports = {
    createMultiProviderMeeting
};
