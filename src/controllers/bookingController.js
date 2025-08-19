/**
 * Enhanced Booking Controller - Intelligent Meeting Booking System
 * Integrates with availability settings, calendar sync, and real-time validation
 */

const { validationResult } = require('express-validator');
const Meeting = require('../models/Meeting');
const MeetingType = require('../models/MeetingType');
const AvailabilitySettings = require('../models/AvailabilitySettings');
const User = require('../models/User');
const CalendarEvent = require('../models/CalendarEvent');
const moment = require('moment-timezone');
const DirectCalendarInvitationService = require('../services/directCalendarInvitationService');
const EnhancedCalendarService = require('../services/enhancedCalendarService');
const EmailService = require('../services/emailService'); // 🎯 Add EmailService for professional Outlook
const OutlookCalendarSyncService = require('../services/outlookCalendarSyncService'); // 🎯 Add Outlook sync
const directCalendarService = new DirectCalendarInvitationService();
const enhancedCalendarService = new EnhancedCalendarService();
const emailService = new EmailService(); // 🎯 Initialize EmailService with professional Outlook

// Initialize Outlook sync service
const outlookSyncService = new OutlookCalendarSyncService();
outlookSyncService.initialize(); // Start the sync service

// @desc    Book a meeting with intelligent availability checking
// @route   POST /api/v1/booking
// @access  Public
const bookMeeting = async (req, res, next) => {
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
            organizerId,
            meetingTypeId,
            startTime,
            timezone = 'UTC',
            guestName,
            guestEmail,
            guestPhone,
            guestMessage,
            additionalInfo
        } = req.body;

        // Validate ObjectId format to prevent casting errors
        if (!organizerId || !organizerId.match(/^[a-f\d]{24}$/i)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid organizer ID format'
            });
        }

        if (!meetingTypeId || !meetingTypeId.match(/^[a-f\d]{24}$/i)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid meeting type ID format'
            });
        }

        // 1. Validate organizer exists and is active
        const organizer = await User.findById(organizerId);
        if (!organizer) {
            return res.status(404).json({
                success: false,
                message: 'Organizer not found'
            });
        }

        // 2. Validate meeting type
        const meetingType = await MeetingType.findById(meetingTypeId);
        if (!meetingType || !meetingType.isActive || meetingType.userId.toString() !== organizerId) {
            return res.status(404).json({
                success: false,
                message: 'Meeting type not found or inactive'
            });
        }

        // 3. Get availability settings
        const availabilitySettings = await AvailabilitySettings.findOne({
            userId: organizerId,
            'systemSettings.isActive': true
        });

        if (!availabilitySettings) {
            return res.status(400).json({
                success: false,
                message: 'Organizer availability not configured'
            });
        }

        // 4. Validate booking request against availability
        const bookingDateTime = moment.tz(startTime, timezone);
        const duration = meetingType.duration;

        // Check if time slot is available
        const isAvailable = availabilitySettings.isTimeSlotAvailable(
            bookingDateTime.toDate(),
            duration
        );

        if (!isAvailable) {
            return res.status(400).json({
                success: false,
                message: 'Selected time slot is not available',
                suggestedAlternatives: await getSuggestedAlternatives(
                    organizerId,
                    bookingDateTime,
                    duration,
                    timezone
                )
            });
        }

        // 5. Check minimum notice requirement
        const minimumNoticeHours = availabilitySettings.bookingRestrictions.minimumNoticeHours;
        const now = moment.tz(timezone);
        const hoursUntilMeeting = bookingDateTime.diff(now, 'hours');

        if (hoursUntilMeeting < minimumNoticeHours) {
            return res.status(400).json({
                success: false,
                message: `Minimum ${minimumNoticeHours} hours notice required`
            });
        }

        // 6. Check maximum advance booking
        const maxAdvanceDays = availabilitySettings.bookingRestrictions.maxAdvanceBookingDays;
        const daysUntilMeeting = bookingDateTime.diff(now, 'days');

        if (daysUntilMeeting > maxAdvanceDays) {
            return res.status(400).json({
                success: false,
                message: `Cannot book more than ${maxAdvanceDays} days in advance`
            });
        }

        // 7. Check for existing conflicts
        const conflictingMeeting = await Meeting.findOne({
            meetingOwnerId: organizerId,
            startTime: {
                $lt: new Date(bookingDateTime.valueOf() + duration * 60000)
            },
            endTime: {
                $gt: bookingDateTime.toDate()
            },
            status: { $in: ['confirmed', 'pending'] }
        });

        if (conflictingMeeting) {
            return res.status(400).json({
                success: false,
                message: 'Time slot conflicts with existing booking'
            });
        }

        // 8. Check daily meeting limit
        const dailyLimit = availabilitySettings.bufferSettings.dailyMeetingLimit;
        const dayStart = bookingDateTime.clone().startOf('day');
        const dayEnd = bookingDateTime.clone().endOf('day');

        const dailyBookings = await Meeting.countDocuments({
            meetingOwnerId: organizerId,
            startTime: {
                $gte: dayStart.toDate(),
                $lte: dayEnd.toDate()
            },
            status: { $in: ['confirmed', 'pending'] }
        });

        if (dailyBookings >= dailyLimit) {
            return res.status(400).json({
                success: false,
                message: `Daily meeting limit of ${dailyLimit} reached`
            });
        }

        // 9. Create the meeting
        const endTime = moment(bookingDateTime).add(duration, 'minutes');

        const meetingData = {
            meetingOwnerId: organizerId,
            meetingTypeId,
            title: `${meetingType.name} with ${guestName}`,
            description: guestMessage || `Meeting scheduled via ${meetingType.name}`,
            startTime: bookingDateTime.toDate(),
            endTime: endTime.toDate(),
            duration,
            timezone,
            status: availabilitySettings.bookingRestrictions.requireApproval ? 'pending' : 'confirmed',
            guestInfo: {
                name: guestName,
                email: guestEmail,
                phone: guestPhone,
                timezone,
                additionalInfo
            },
            bookingInfo: {
                bookedAt: new Date(),
                bookingSource: 'web',
                userAgent: req.get('User-Agent'),
                ipAddress: req.ip
            },
            settings: {
                bufferTimeBefore: availabilitySettings.bufferSettings.bufferTimeBefore,
                bufferTimeAfter: availabilitySettings.bufferSettings.bufferTimeAfter,
                allowRescheduling: availabilitySettings.bookingRestrictions.allowRescheduling,
                allowCancellation: availabilitySettings.bookingRestrictions.allowCancellation
            }
        };

        const meeting = new Meeting(meetingData);
        await meeting.save();

        // 10. Update meeting type booking count
        await meetingType.incrementBookings();

        // 10.5. Generate consistent UID FIRST (before any calendar operations)
        console.log('🔧 Generating consistent calendar UID...');
        const startMoment = moment(meeting.startTime);
        const uidBase = `${meeting.title.replace(/[^a-zA-Z0-9]/g, '')}-${startMoment.format('YYYYMMDD-HHmmss')}-${organizer.email}`;
        const calendarUID = `${uidBase}@calendit.ai`;
        console.log(`📋 Generated UID: ${calendarUID}`);

        // 10.6. Create calendar event in database BEFORE sending invitations
        let calendarEventCreated = false;
        try {
            console.log('📅 Creating calendar event in database...');

            // Extract date and time components for CalendarEvent model
            const startDate = new Date(meeting.startTime);
            const timeString = startMoment.format('HH:mm');

            const calendarEventData = {
                title: meeting.title,
                description: meeting.description || `Meeting with ${guestName}`,
                date: startDate,
                time: timeString,
                duration: meeting.duration,
                type: 'meeting',
                organizer: {
                    name: `${organizer.firstName} ${organizer.lastName}`,
                    email: organizer.email
                },
                attendees: [
                    {
                        name: guestName,
                        email: guestEmail,
                        status: 'invited'
                    }
                ],
                location: {
                    type: 'video-call',
                    details: meetingType.location || 'Virtual Meeting'
                },
                userId: organizer._id,
                meetingId: meeting._id, // 🎯 Link to the Meeting record
                calendarUID: calendarUID, // 🎯 CRITICAL: Use consistent UID
                status: 'confirmed',
                timezone: timezone
            };

            const calendarEvent = new CalendarEvent(calendarEventData);
            await calendarEvent.save();

            console.log(`✅ Calendar event created with UID: ${calendarUID}`);
            calendarEventCreated = true;
        } catch (calendarEventError) {
            console.error('❌ ERROR: Calendar event creation failed:', calendarEventError.message);
            console.error('❌ This will cause calendar sync issues!');
            calendarEventCreated = false;
            // Don't fail the booking, but log the issue for debugging
        }        // 🎯 CRITICAL FIX: Create video meeting based on active provider
        let videoMeetingData = null;
        let meetingLink = null;
        let videoMeetingError = null;

        try {
            console.log('🎥 Creating video meeting for booking...');

            // Import video provider manager
            const VideoProviderManager = require('../services/videoProviderManager');
            const videoProviderManager = VideoProviderManager; // It's a singleton, not a class
            await videoProviderManager.initialize();

            const activeProvider = videoProviderManager.getActiveProvider();
            console.log(`🎯 Active video provider: ${activeProvider}`);

            // Prepare video meeting data
            const videoMeetingRequestData = {
                topic: meeting.title, // ✅ FIXED: Use 'topic' for Zoom compatibility
                summary: meeting.title, // Keep summary as fallback
                description: meeting.description,
                startDateTime: bookingDateTime.toISOString(),
                duration: duration,
                timezone: timezone,
                organizer: {
                    name: organizer.firstName + ' ' + organizer.lastName,
                    email: organizer.email
                },
                attendees: [
                    {
                        name: guestName,
                        email: guestEmail
                    }
                ]
            };

            // Create meeting based on active provider
            if (activeProvider === 'zoom') {
                console.log('📹 Creating Zoom meeting...');
                const zoomService = require('../services/zoomService');
                videoMeetingData = await zoomService.createMeeting(videoMeetingRequestData);

                if (videoMeetingData.success) {
                    meetingLink = videoMeetingData.join_url;
                    console.log('✅ Zoom meeting created:', meetingLink);

                    // Update meeting with Zoom details
                    await Meeting.findByIdAndUpdate(meeting._id, {
                        meetingUrl: meetingLink,
                        zoomMeetingId: videoMeetingData.id,
                        zoomJoinUrl: videoMeetingData.join_url,
                        zoomPassword: videoMeetingData.password,
                        location: `Zoom Meeting: ${meetingLink}`,
                        videoProvider: 'zoom'
                    });
                }
            } else if (activeProvider === 'google') {
                console.log('📹 Creating Google Meet...');
                const googleMeetService = require('../services/googleMeetService');
                videoMeetingData = await googleMeetService.createMeeting(videoMeetingRequestData);

                if (videoMeetingData.success) {
                    meetingLink = videoMeetingData.meetUrl;
                    console.log('✅ Google Meet created:', meetingLink);

                    // Update meeting with Google Meet details
                    await Meeting.findByIdAndUpdate(meeting._id, {
                        meetingUrl: meetingLink,
                        googleMeetId: videoMeetingData.meetingId,
                        googleMeetJoinUrl: videoMeetingData.meetUrl,
                        location: `Google Meet: ${meetingLink}`,
                        videoProvider: 'google'
                    });
                }
            }

            if (videoMeetingData && videoMeetingData.success) {
                console.log(`✅ Video meeting created successfully with ${activeProvider}`);
                // Refresh meeting object with updated video meeting details
                await meeting.reload();
            } else {
                videoMeetingError = `Failed to create ${activeProvider} meeting`;
                console.warn(`⚠️ ${videoMeetingError}`);
            }

        } catch (error) {
            videoMeetingError = `Video meeting creation failed: ${error.message}`;
            console.error('❌ Video meeting creation error:', error);
            // Continue with booking even if video meeting fails
        }

        // 11. Send direct calendar invitations without email notifications
        try {
            // Format host's full name
            const hostName = organizer.firstName + ' ' + organizer.lastName;

            // Prepare calendar event data
            const startMoment = moment(meeting.startTime);
            const uidBase = `${meeting.title.replace(/[^a-zA-Z0-9]/g, '')}-${startMoment.format('YYYYMMDD-HHmmss')}-${organizer.email}`;
            const calendarUID = `${uidBase}@calendit.ai`;

            const calendarEventData = {
                summary: meeting.title,
                title: meeting.title, // Both for compatibility
                description: `Meeting between ${hostName} and ${guestName}${guestMessage ? '.\n\nNotes: ' + guestMessage : ''}`,
                startDateTime: bookingDateTime.toDate().toISOString(),
                duration: duration,
                timezone: timezone,
                calendarUID: calendarUID, // 🎯 CRITICAL: Include the same UID for consistency
                organizer: {
                    name: hostName,
                    email: organizer.email
                },
                attendees: [
                    {
                        name: guestName,
                        email: guestEmail
                    }
                ],
                meetingUrl: meetingLink,
                meetingType: meetingLink && meetingLink.includes('zoom') ? 'Zoom Meeting' : 'Virtual Meeting'
            };

            // If this is a Zoom meeting, extract the meeting ID and password
            if (meetingLink && meetingLink.includes('zoom')) {
                const zoomIdMatch = meetingLink.match(/\/j\/(\d+)/);
                const zoomPasswordMatch = meetingLink.match(/pwd=([^&]+)/);

                if (zoomIdMatch || zoomPasswordMatch) {
                    calendarEventData.zoomMeeting = {
                        id: zoomIdMatch ? zoomIdMatch[1] : null,
                        password: zoomPasswordMatch ? decodeURIComponent(zoomPasswordMatch[1]) : null,
                        join_url: meetingLink
                    };
                }
            }

            console.log(`📅 Sending ENHANCED calendar invitations with ${meetingLink ? 'video meeting link' : 'no video link'}`);

            // 🎯 ENHANCED CALENDAR INTEGRATION - Use Enhanced Calendar Service for reliable delivery
            try {
                console.log('🚀 Using Enhanced Calendar Service for 100% reliable delivery');

                // Prepare data for Enhanced Calendar Service (RFC 5545 compliant)
                const enhancedMeetingData = {
                    title: meeting.title,
                    description: `Meeting between ${hostName} and ${guestName}${guestMessage ? '.\n\nNotes: ' + guestMessage : ''}`,
                    startDateTime: bookingDateTime.toDate(),
                    duration: duration,
                    timezone: timezone,
                    calendarUID: calendarUID, // 🎯 CRITICAL: Use consistent UID
                    organizer: {
                        name: hostName,
                        email: organizer.email
                    },
                    attendees: [
                        {
                            name: guestName,
                            email: guestEmail
                        }
                    ],
                    meetingUrl: meetingLink || '',
                    location: meetingLink ? 'Virtual Meeting' : 'Meeting Location TBD'
                };

                // Send enhanced calendar invitations
                const enhancedResult = await enhancedCalendarService.sendEnhancedCalendarInvitation(enhancedMeetingData);

                if (enhancedResult.success) {
                    console.log('✅ Enhanced calendar invitations sent successfully!');
                    console.log(`� Delivered to ${enhancedResult.recipientCount || 0} recipients`);
                } else {
                    console.warn('⚠️ Enhanced calendar service failed, falling back to professional Outlook');
                    throw new Error(enhancedResult.error || 'Enhanced calendar service failed');
                }

            } catch (enhancedError) {
                console.error('❌ Enhanced calendar service error:', enhancedError.message);
                console.log('🔄 Falling back to Professional Outlook service...');

                const professionalMeetingData = {
                    title: meeting.title,
                    description: `Meeting between ${hostName} and ${guestName}${guestMessage ? '.\n\nNotes: ' + guestMessage : ''}`,
                    startDateTime: bookingDateTime.toDate(),
                    duration: duration,
                    timezone: timezone,
                    organizer: {
                        name: hostName,
                        email: organizer.email
                    },
                    attendees: [
                        {
                            name: guestName,
                            email: guestEmail
                        }
                    ],
                    meetingUrl: meetingLink
                };

                // Use Professional Outlook Calendar Service
                try {
                    const professionalResult = await emailService.sendOutlookFirstMeetingInvitation(professionalMeetingData);

                    if (professionalResult.success) {
                        console.log('🎉 Professional Outlook calendar invitations sent successfully!');
                        console.log(`✅ Provider: ${professionalResult.provider}`);
                        console.log(`✅ Method: ${professionalResult.method}`);
                        console.log(`✅ NO ICS files used`);
                    } else {
                        console.warn('⚠️ Professional Outlook failed, falling back to direct calendar service');
                        // Fallback to original method
                        const fallbackResult = await directCalendarService.sendDirectCalendarInvitation(calendarEventData);
                        if (fallbackResult.success) {
                            console.log(`✅ Fallback calendar invitations sent to ${fallbackResult.attendeeCount} recipients`);
                        }
                    }
                } catch (professionalError) {
                    console.error('❌ Professional Outlook error:', professionalError.message);
                    console.log('🔄 Falling back to direct calendar service...');

                    // Fallback to original method
                    try {
                        const fallbackResult = await directCalendarService.sendDirectCalendarInvitation(calendarEventData);
                        if (fallbackResult.success) {
                            console.log(`✅ Fallback calendar invitations sent to ${fallbackResult.attendeeCount} recipients`);
                        } else {
                            console.error('❌ Error sending fallback calendar invitations:', fallbackResult.message);
                        }
                    } catch (fallbackError) {
                        console.error('❌ Fallback calendar invitation also failed:', fallbackError.message);
                    }
                }

            }

        } catch (calendarError) {
            console.error('❌ Error sending calendar invitations:', calendarError);
            // Don't fail the booking if calendar invitation fails
        }

        // 12. Send email confirmations to both guest and organizer
        try {
            console.log('📧 Sending email confirmations...');

            const bookingData = {
                meeting: {
                    id: meeting._id,
                    title: meeting.title,
                    startTime: meeting.startTime,
                    endTime: meeting.endTime,
                    duration: meeting.duration,
                    timezone: meeting.timezone,
                    location: meetingType.location || 'Virtual Meeting',
                    meetingLink: meetingLink,
                    description: meeting.description || `Meeting with ${guestName}`
                },
                organizer: {
                    name: `${organizer.firstName} ${organizer.lastName}`,
                    email: organizer.email
                },
                guest: {
                    name: guestName,
                    email: guestEmail,
                    phone: guestPhone,
                    message: guestMessage
                },
                meetingType: {
                    name: meetingType.name,
                    description: meetingType.description,
                    duration: meetingType.duration
                }
            };

            // Send confirmation email to guest
            try {
                await emailService.sendBookingConfirmation(bookingData);
                console.log('✅ Booking confirmation sent to guest');
            } catch (guestEmailError) {
                console.error('❌ Failed to send guest confirmation:', guestEmailError.message);
            }

            // Send notification email to organizer
            try {
                await emailService.sendBookingNotificationToHost(bookingData, organizer.email);
                console.log('✅ Booking notification sent to organizer');
            } catch (hostEmailError) {
                console.error('❌ Failed to send organizer notification:', hostEmailError.message);
            }

        } catch (emailError) {
            console.error('❌ Error sending email confirmations:', emailError.message);
            // Don't fail the booking if email confirmation fails
        }

        // 🎯 OUTLOOK SYNC: Trigger calendar sync to ensure meeting appears in Calendar Events
        try {
            console.log('🔄 Triggering Outlook calendar sync for organizer...');
            outlookSyncService.triggerSyncForUser(organizer.email).catch(syncError => {
                console.warn('⚠️ Outlook sync failed (non-blocking):', syncError.message);
            });
        } catch (syncError) {
            console.warn('⚠️ Could not trigger Outlook sync:', syncError.message);
            // This is non-blocking - booking still succeeds
        }

        res.status(201).json({
            success: true,
            message: availabilitySettings.bookingRestrictions.requireApproval
                ? 'Booking request submitted for approval'
                : 'Meeting booked successfully',
            data: {
                meeting: {
                    id: meeting._id,
                    title: meeting.title,
                    startTime: meeting.startTime,
                    endTime: meeting.endTime,
                    duration: meeting.duration,
                    timezone: meeting.timezone,
                    status: meeting.status,
                    guestInfo: meeting.guestInfo,
                    meetingType: {
                        name: meetingType.name,
                        description: meetingType.description,
                        color: meetingType.color
                    },
                    organizer: {
                        name: organizer.firstName + ' ' + organizer.lastName,
                        email: organizer.email
                    }
                },
                bookingDetails: {
                    requiresApproval: availabilitySettings.bookingRestrictions.requireApproval,
                    canReschedule: availabilitySettings.bookingRestrictions.allowRescheduling,
                    canCancel: availabilitySettings.bookingRestrictions.allowCancellation,
                    confirmationSent: true
                }
            }
        });

    } catch (error) {
        console.error('❌ Error booking meeting:', error);
        next(error);
    }
};

// @desc    Get booking confirmation details
// @route   GET /api/v1/booking/confirmation/:id
// @access  Public
const getBookingConfirmation = async (req, res, next) => {
    try {
        const { id } = req.params;

        const meeting = await Meeting.findById(id)
            .populate('meetingTypeId', 'name description color duration')
            .populate('meetingOwnerId', 'firstName lastName email');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Booking not found'
            });
        }

        res.status(200).json({
            success: true,
            data: {
                meeting: {
                    id: meeting._id,
                    title: meeting.title,
                    description: meeting.description,
                    startTime: meeting.startTime,
                    endTime: meeting.endTime,
                    duration: meeting.duration,
                    timezone: meeting.timezone,
                    status: meeting.status,
                    guestInfo: meeting.guestInfo,
                    meetingType: meeting.meetingTypeId,
                    organizer: {
                        name: meeting.meetingOwnerId.firstName + ' ' + meeting.meetingOwnerId.lastName,
                        email: meeting.meetingOwnerId.email
                    },
                    settings: meeting.settings,
                    bookedAt: meeting.bookingInfo?.bookedAt || meeting.createdAt
                }
            }
        });
    } catch (error) {
        console.error('❌ Error getting booking confirmation:', error);
        next(error);
    }
};

// @desc    Cancel a booking
// @route   POST /api/v1/booking/:id/cancel
// @access  Public
const cancelBooking = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { reason, guestEmail } = req.body;

        const meeting = await Meeting.findById(id)
            .populate('meetingTypeId', 'name')
            .populate('meetingOwnerId', 'firstName lastName email');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Booking not found'
            });
        }

        // Verify guest email for security
        if (meeting.guestInfo.email !== guestEmail) {
            return res.status(403).json({
                success: false,
                message: 'Unauthorized to cancel this booking'
            });
        }

        // Check if cancellation is allowed
        if (!meeting.settings?.allowCancellation) {
            return res.status(400).json({
                success: false,
                message: 'Cancellation not allowed for this meeting type'
            });
        }

        // Check if meeting has already started
        if (new Date() >= meeting.startTime) {
            return res.status(400).json({
                success: false,
                message: 'Cannot cancel a meeting that has already started'
            });
        }

        // Update meeting status
        meeting.status = 'cancelled';
        meeting.cancellationInfo = {
            cancelledAt: new Date(),
            cancelledBy: 'guest',
            reason: reason || 'No reason provided'
        };

        await meeting.save();

        // Update meeting type booking count
        const meetingType = await MeetingType.findById(meeting.meetingTypeId);
        if (meetingType) {
            await meetingType.decrementBookings();
        }

        // Send cancellation via calendar invitation
        try {
            await directCalendarService.sendCancellationNotification({
                meeting: meeting.toObject(),
                cancelledBy: 'guest',
                reason
            });
        } catch (calendarError) {
            console.error('❌ Error sending cancellation notification:', calendarError);
        }

        res.status(200).json({
            success: true,
            message: 'Booking cancelled successfully',
            data: {
                meeting: {
                    id: meeting._id,
                    status: meeting.status,
                    cancelledAt: meeting.cancellationInfo.cancelledAt,
                    reason: meeting.cancellationInfo.reason
                }
            }
        });

    } catch (error) {
        console.error('❌ Error cancelling booking:', error);
        next(error);
    }
};

// @desc    Reschedule a booking
// @route   POST /api/v1/booking/:id/reschedule
// @access  Public
const rescheduleBooking = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { newStartTime, timezone, guestEmail, reason } = req.body;

        const meeting = await Meeting.findById(id)
            .populate('meetingTypeId', 'name duration')
            .populate('meetingOwnerId', 'firstName lastName email');

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: 'Booking not found'
            });
        }

        // Verify guest email for security
        if (meeting.guestInfo.email !== guestEmail) {
            return res.status(403).json({
                success: false,
                message: 'Unauthorized to reschedule this booking'
            });
        }

        // Check if rescheduling is allowed
        if (!meeting.settings?.allowRescheduling) {
            return res.status(400).json({
                success: false,
                message: 'Rescheduling not allowed for this meeting type'
            });
        }

        // Get availability settings for validation
        const availabilitySettings = await AvailabilitySettings.findOne({
            userId: meeting.meetingOwnerId._id,
            'systemSettings.isActive': true
        });

        if (!availabilitySettings) {
            return res.status(400).json({
                success: false,
                message: 'Organizer availability not configured'
            });
        }

        // Validate new time slot
        const newBookingDateTime = moment.tz(newStartTime, timezone || meeting.timezone);
        const duration = meeting.meetingTypeId.duration;

        const isAvailable = availabilitySettings.isTimeSlotAvailable(
            newBookingDateTime.toDate(),
            duration
        );

        if (!isAvailable) {
            return res.status(400).json({
                success: false,
                message: 'New time slot is not available',
                suggestedAlternatives: await getSuggestedAlternatives(
                    meeting.meetingOwnerId._id,
                    newBookingDateTime,
                    duration,
                    timezone
                )
            });
        }

        // Update meeting with new time
        const oldStartTime = meeting.startTime;
        const oldEndTime = meeting.endTime;

        meeting.startTime = newBookingDateTime.toDate();
        meeting.endTime = moment(newBookingDateTime).add(duration, 'minutes').toDate();
        meeting.rescheduleInfo = {
            rescheduledAt: new Date(),
            rescheduledBy: 'guest',
            reason: reason || 'Time changed',
            previousStartTime: oldStartTime,
            previousEndTime: oldEndTime
        };

        await meeting.save();

        // Send reschedule via calendar invitation
        try {
            await directCalendarService.sendRescheduleNotification({
                meeting: meeting.toObject(),
                rescheduledBy: 'guest',
                reason,
                oldStartTime,
                oldEndTime
            });
        } catch (calendarError) {
            console.error('❌ Error sending reschedule notification:', calendarError);
        }

        res.status(200).json({
            success: true,
            message: 'Booking rescheduled successfully',
            data: {
                meeting: {
                    id: meeting._id,
                    startTime: meeting.startTime,
                    endTime: meeting.endTime,
                    timezone: meeting.timezone,
                    rescheduledAt: meeting.rescheduleInfo.rescheduledAt,
                    previousStartTime: oldStartTime,
                    previousEndTime: oldEndTime
                }
            }
        });

    } catch (error) {
        console.error('❌ Error rescheduling booking:', error);
        next(error);
    }
};

// Helper function to get suggested alternative time slots
async function getSuggestedAlternatives(organizerId, requestedDateTime, duration, timezone, limit = 5) {
    try {
        const availabilitySettings = await AvailabilitySettings.findOne({
            userId: organizerId,
            'systemSettings.isActive': true
        });

        if (!availabilitySettings) {
            return [];
        }

        const suggestions = [];
        const startDate = moment.tz(requestedDateTime, timezone);

        // Look for alternatives in the next 7 days
        for (let i = 0; i < 7 && suggestions.length < limit; i++) {
            const checkDate = startDate.clone().add(i, 'days');

            const existingBookings = await Meeting.find({
                meetingOwnerId: organizerId,
                startTime: {
                    $gte: checkDate.startOf('day').toDate(),
                    $lt: checkDate.endOf('day').toDate()
                },
                status: { $in: ['confirmed', 'pending'] }
            }).select('startTime endTime');

            const availableSlots = availabilitySettings.getAvailableSlotsForDate(
                checkDate.toDate(),
                duration,
                existingBookings
            );

            suggestions.push(...availableSlots.slice(0, limit - suggestions.length));
        }

        return suggestions.slice(0, limit);
    } catch (error) {
        console.error('❌ Error getting suggested alternatives:', error);
        return [];
    }
}

module.exports = {
    bookMeeting,
    getBookingConfirmation,
    cancelBooking,
    rescheduleBooking
};
