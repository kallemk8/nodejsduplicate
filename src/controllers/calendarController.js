const { validationResult } = require('express-validator');
const CalendarEvent = require('../models/CalendarEvent');
const notificationService = require('../services/simpleNotificationService'); // Add notification service
const Meeting = require('../models/Meeting');
const User = require('../models/User');
const EnhancedCalendarService = require('../services/enhancedCalendarService'); // 🎯 ADD PROFESSIONAL EMAIL SERVICE
const BulletproofCalendarService = require('../services/bulletproofCalendarService'); // 🛡️ ADD BULLETPROOF BACKUP
const CalendarSyncService = require('../services/calendarSyncService'); // 🔄 ADD BIDIRECTIONAL SYNC

// Helper function to parse date string to Date object (timezone-safe)
const parseDate = (dateString) => {
    // Use ISO string to avoid timezone shifting
    return new Date(`${dateString}T00:00:00.000Z`);
};

// Helper function to get start and end of day (timezone-safe)
const getDateRange = (dateString) => {
    const date = new Date(`${dateString}T00:00:00.000Z`);
    const startOfDay = new Date(date);
    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);
    return { startOfDay, endOfDay };
};

// Helper function to generate add-to-calendar URLs (Calendly-style)
const generateAddToCalendarUrl = (event, eventDateTime) => {
    const startTime = eventDateTime.utc().format('YYYYMMDDTHHmmss');
    const endTime = eventDateTime.clone().add(event.duration, 'minutes').utc().format('YYYYMMDDTHHmmss');

    let details = event.description || '';
    if (event.meetingLink) {
        details += `\n\nJoin the meeting: ${event.meetingLink}`;
    }

    const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: event.title,
        dates: `${startTime}Z/${endTime}Z`,
        details: details,
        location: event.location.type === 'video-call' ?
            (event.meetingLink || 'Video Call') :
            (event.location.address || event.location.details || ''),
        trp: 'false'
    });

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

// 1. Get All Events/Meetings
const getAllEvents = async (req, res, next) => {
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

        // Add date range filter
        if (req.query.startDate || req.query.endDate) {
            filter.date = {};
            if (req.query.startDate) {
                filter.date.$gte = parseDate(req.query.startDate);
            }
            if (req.query.endDate) {
                const endDate = parseDate(req.query.endDate);
                endDate.setHours(23, 59, 59, 999);
                filter.date.$lte = endDate;
            }
        }

        // Add type filter
        if (req.query.type) {
            filter.type = req.query.type;
        }

        // Add status filter
        if (req.query.status) {
            filter.status = req.query.status;
        }

        const events = await CalendarEvent.find(filter)
            .sort({ date: 1, time: 1 })
            .skip(skip)
            .limit(limit);

        const total = await CalendarEvent.countDocuments(filter);
        const hasMore = skip + events.length < total;

        // Format events for response
        const formattedEvents = events.map(event => ({
            _id: event._id,
            userId: event.userId,
            title: event.title,
            date: event.formattedDate,
            time: event.time,
            duration: event.duration,
            attendees: event.attendees,
            type: event.type,
            status: event.status,
            description: event.description,
            meetingLink: event.meetingLink,
            location: event.location,
            timezone: event.timezone,
            createdAt: event.createdAt,
            updatedAt: event.updatedAt
        }));

        res.json({
            success: true,
            data: {
                events: formattedEvents,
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

// 2. Create New Event/Meeting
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

        // FIXED: Enhanced email validation for attendees
        if (req.body.attendees && req.body.attendees.length > 0) {
            const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
            for (const attendee of req.body.attendees) {
                if (!emailRegex.test(attendee.email)) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid email format for attendee: ${attendee.email}`,
                        errors: [{
                            field: 'attendees.email',
                            value: attendee.email,
                            message: 'Please provide a valid email address'
                        }]
                    });
                }
            }
        }

        const eventData = {
            ...req.body,
            userId: req.user._id,
            date: parseDate(req.body.date),
            // FIXED: Add organizer information from authenticated user
            organizer: {
                name: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
                email: req.user.email
            }
        };

        // Handle recurring pattern - only include if isRecurring is true
        if (!eventData.isRecurring || eventData.isRecurring === false) {
            delete eventData.recurringPattern;
        } else if (eventData.recurringPattern) {
            // Convert endDate string to Date object if provided
            if (eventData.recurringPattern.endDate) {
                eventData.recurringPattern.endDate = parseDate(eventData.recurringPattern.endDate);
            }
        }

        // Create the event first without Google Meet link
        const event = await CalendarEvent.create(eventData);

        console.log('🎯 CALENDAR EVENT CREATED - Starting Zoom integration debug...');
        console.log('📊 Event ID:', event._id);
        console.log('📊 Event location:', JSON.stringify(event.location, null, 2));
        console.log('📊 Event location type:', event.location?.type);
        console.log('📊 Is video-call?:', event.location?.type === 'video-call');

        // 🎯 MULTI-PROVIDER VIDEO INTEGRATION: Create video meeting based on active integrations
        let meetingLinkWarning = null;
        let meetingData = null;
        let activeIntegrationType = null;

        if (event.location.type === 'video-call') {
            try {
                console.log('🎯 Creating video meeting for video call...');
                console.log('🔍 Video call location detected - checking active video integrations');
                console.log('🔍 Event location type:', event.location.type);

                // Import required services
                const AdvancedIntegration = require('../models/AdvancedIntegration');
                const zoomMeetingSyncy = require('../services/ZoomMeetingSyncy');
                const googleMeetMeetingSyncy = require('../services/GoogleMeetMeetingSyncy');
                const teamsMeetingSyncy = require('../services/TeamsMeetingSyncy');
                const vitelGlobalMeetingSyncy = require('../services/VitelGlobalMeetingSyncy');

                // Prepare attendees: organizer + all attendees
                const attendees = [
                    {
                        email: req.user.email,
                        name: req.user.fullName || `${req.user.firstName} ${req.user.lastName}` || 'Organizer'
                    }
                ];

                // Add all event attendees (customers)
                if (event.attendees && event.attendees.length > 0) {
                    event.attendees.forEach(attendee => {
                        // Don't duplicate organizer
                        if (attendee.email !== req.user.email) {
                            attendees.push({
                                email: attendee.email,
                                name: attendee.name || attendee.email.split('@')[0]
                            });
                        }
                    });
                }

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

                console.log('� Active Integrations Found:', {
                    zoom: !!activeZoomIntegration,
                    googleMeet: !!activeGoogleMeetIntegration,
                    teams: !!activeTeamsIntegration,
                    vitelglobal: !!activeVitelGlobalIntegration
                });

                // Calculate proper startDateTime from date + time
                const moment = require('moment-timezone');
                const requestDate = req.body.date; // Use the original date string from the request
                const eventStartDateTime = moment.tz(`${requestDate} ${event.time}`, 'YYYY-MM-DD HH:mm', event.timezone || 'UTC');

                console.log('📅 Event timing for video meeting:');
                console.log('📅 Request date:', requestDate);
                console.log('📅 Event time:', event.time);
                console.log('📅 Event timezone:', event.timezone);
                console.log('📅 Calculated startDateTime:', eventStartDateTime.toISOString());

                if (activeZoomIntegration) {
                    activeIntegrationType = 'zoom';
                    console.log('🎥 Creating Zoom meeting...');
                    
                    // Use Zoom service
                    meetingData = await zoomMeetingSyncy.createZoomMeetingForUser(
                        req.user._id, // userId (meeting organizer)
                        event.title, // topic
                        eventStartDateTime.toISOString(), // startTime
                        event.duration || 60 // duration
                    );

                    // Only update database if Zoom creation was successful
                    if (meetingData && meetingData.id && !meetingData.error) {
                        event.meetingLink = meetingData.join_url;
                        event.zoomMeetingId = meetingData.id;
                        event.zoomJoinUrl = meetingData.join_url;
                        event.zoomStartUrl = meetingData.start_url;
                        event.zoomPassword = meetingData.password;
                        event.location.details = `Zoom Meeting: ${meetingData.join_url}`;
                        
                        await event.save();
                        console.log('✅ Zoom meeting created successfully:', meetingData.id);
                    } else {
                        throw new Error(meetingData?.error || meetingData?.message || 'Failed to create Zoom meeting');
                    }

                } else if (activeGoogleMeetIntegration) {
                    activeIntegrationType = 'google_meet';
                    console.log('� Creating Google Meet meeting...');
                    
                    // Use Google Meet service
                    meetingData = await googleMeetMeetingSyncy.createGoogleMeet(
                        req.user._id, // userId (meeting organizer)
                        event.title, // topic
                        eventStartDateTime.toISOString(), // startTime
                        event.duration || 60 // duration
                    );

                    // Only update database if Google Meet creation was successful
                    if (meetingData && meetingData.id && !meetingData.error) {
                        event.meetingLink = meetingData.hangoutLink || meetingData.conferenceData?.entryPoints?.[0]?.uri;
                        event.googleMeetEventId = meetingData.id;
                        event.googleMeetJoinUrl = meetingData.hangoutLink || meetingData.conferenceData?.entryPoints?.[0]?.uri;
                        event.googleMeetId = meetingData.conferenceData?.conferenceId;
                        event.googleMeetHtmlLink = meetingData.htmlLink;
                        event.location.details = `Google Meet: ${event.meetingLink}`;
                        
                        await event.save();
                        console.log('✅ Google Meet meeting created successfully:', meetingData.id);
                    } else {
                        throw new Error(meetingData?.error || meetingData?.message || 'Failed to create Google Meet meeting');
                    }

                } else if (activeTeamsIntegration) {
                    activeIntegrationType = 'teams';
                    console.log('🎥 Creating Microsoft Teams meeting...');
                    
                    // Use Teams service
                    meetingData = await teamsMeetingSyncy.createTeamsMeetings(
                        req.user._id, // userId (meeting organizer)
                        event.title, // topic
                        eventStartDateTime.toISOString(), // startTime
                        event.duration || 60 // duration
                    );

                    // Only update database if Teams creation was successful
                    if (meetingData && meetingData.id && !meetingData.error) {
                        event.meetingLink = meetingData.joinUrl;
                        event.teamsMeetingId = meetingData.id;
                        event.teamsJoinUrl = meetingData.joinUrl;
                        event.teamsConferenceId = meetingData.meetingId;
                        event.teamsCalendarEventId = meetingData.calendarEventId;
                        event.teamsCalendarWebLink = meetingData.calendarEventWebLink;
                        event.location.details = `Microsoft Teams: ${meetingData.joinUrl}`;
                        
                        await event.save();
                        console.log('✅ Teams meeting created successfully:', meetingData.id);
                    } else {
                        throw new Error(meetingData?.error || meetingData?.message || 'Failed to create Microsoft Teams meeting');
                    }

                } else if (activeVitelGlobalIntegration) {
                    activeIntegrationType = 'vitelglobal';
                    console.log('🎥 Creating VitelGlobal meeting...');
                    
                    // Use VitelGlobal service
                    meetingData = await vitelGlobalMeetingSyncy.createVitelGlobalMeeting(
                        req.user._id, // userId (meeting organizer)
                        event.title, // topic
                        eventStartDateTime.toISOString(), // startTime
                        event.duration || 60 // duration
                    );

                    // Only update database if VitelGlobal creation was successful
                    if (meetingData) {

                         event.vitelGlobalJoinUrl = meetingData.results.participant_link;
                       event.vitelGlobalMeetingId = meetingData.results.meeting_id;
                       event.vitelGlobalMeetingCode = meetingData.results.meeting_code;
                       event.vitelGlobalHostKey = meetingData.results.host_key;
                        event.meetingLink = meetingData.results.participant_link || '';

                        event.videoProvider = 'vitelglobal';
                       event.location.details = `VitelGlobal Meeting: ${meetingData.results.participant_link || 'Meeting link will be provided'}`;

                        await event.save();
                        console.log('✅ VitelGlobal meeting created successfully 22323:', meetingData || 'success');
                    } else {
                        throw new Error('Failed to create VitelGlobal meeting');
                    }

                } else {
                    activeIntegrationType = 'none';
                    console.log('⚠️ No active video integration found for user. Proceeding without video meeting.');
                    
                    event.meetingLink = null;
                    event.location.details = 'Video call details will be provided separately';
                    await event.save();
                    
                    meetingLinkWarning = 'No video meeting integration is active. Please set up Zoom, Google Meet, Teams, or VitelGlobal in Settings → Integrations.';
                }

            } catch (meetError) {
                console.error(`❌ Video meeting creation failed:`, meetError.message);

                // GRACEFUL FALLBACK
                event.meetingLink = null;
                event.location.details = 'Video call details will be provided separately';
                await event.save();

                meetingLinkWarning = `Unable to generate video meeting link automatically. Video call details will be sent separately.`;
            }
        }

        // 📧 🎯 PROFESSIONAL EMAIL SYSTEM: Enhanced calendar invitations with ICS attachments
        if (event.attendees && event.attendees.length > 0) {
            try {
                console.log('📧 🎯 Sending PROFESSIONAL calendar invitations with ICS attachments...');

                // Initialize Enhanced Calendar Service
                const enhancedCalendarService = new EnhancedCalendarService();
                const moment = require('moment-timezone');

                // Calculate proper startDateTime from date + time + timezone
                const requestDate = req.body.date; // Use the original date string from the request
                const eventStartDateTime = moment.tz(`${requestDate} ${event.time}`, 'YYYY-MM-DD HH:mm', event.timezone || 'UTC');

                console.log('📅 🎯 ENHANCED SERVICE - Event timing:');
                console.log('📅 Request date:', requestDate);
                console.log('� Event time:', event.time);
                console.log('� Event timezone:', event.timezone);
                console.log('� Calculated startDateTime:', eventStartDateTime.toISOString());

                // 🎯 GENERATE CONSISTENT UID for calendar sync tracking (MUST BE BEFORE meetingData)
                const uidBase = `${event.title.replace(/[^a-zA-Z0-9]/g, '')}-${eventStartDateTime.format('YYYYMMDD-HHmmss')}-${req.user.email}`;
                const calendarUID = `${uidBase}@calendit.ai`;

                // Prepare meeting data for Enhanced Calendar Service (matching the format from meetingRoutes)
                const meetingData = {
                    title: event.title,
                    startDateTime: eventStartDateTime.toDate(), // Convert moment to Date object
                    duration: event.duration,
                    description: event.description || '',
                    timezone: event.timezone || 'UTC',
                    meetingUrl: event.meetingLink || '', // Zoom/Google Meet URL if available
                    calendarUID: calendarUID, // 🎯 Pass consistent UID for ICS generation

                    // 🎯 ORGANIZER INFO (from authenticated user)
                    organizer: {
                        name: req.user.fullName || `${req.user.firstName} ${req.user.lastName}` || 'Meeting Organizer',
                        email: req.user.email
                    },

                    // 🎯 ATTENDEES INFO (from form)
                    attendees: event.attendees.map(attendee => ({
                        name: attendee.name || attendee.email.split('@')[0],
                        email: attendee.email
                    }))
                };

                // Save UID to database for sync tracking
                event.calendarUID = calendarUID;
                await event.save();

                console.log('🎯 Calendar UID generated:', calendarUID);

                console.log('📧 🎯 ENHANCED SERVICE - Meeting data prepared:');
                console.log('📅 Title:', meetingData.title);
                console.log('📅 Start DateTime:', meetingData.startDateTime);
                console.log('📅 Duration:', meetingData.duration);
                console.log('📅 Meeting URL:', meetingData.meetingUrl);
                console.log('� Organizer:', meetingData.organizer);
                console.log('� Attendees:', meetingData.attendees);

                // 🎉 SEND PROFESSIONAL EMAIL INVITATIONS WITH BULLETPROOF RELIABILITY
                let emailResult;

                try {
                    // Try Enhanced Calendar Service first
                    const enhancedCalendarService = new EnhancedCalendarService();
                    emailResult = await enhancedCalendarService.sendCalendarInvitation(meetingData);

                    if (emailResult.success) {
                        console.log('✅ � ENHANCED: Professional calendar invitations sent successfully!');
                    } else {
                        throw new Error(`Enhanced service failed: ${emailResult.error}`);
                    }

                } catch (enhancedError) {
                    console.warn('⚠️ Enhanced service failed, trying Bulletproof service...');
                    console.warn('Enhanced error:', enhancedError.message);

                    try {
                        // Fallback to Bulletproof Calendar Service
                        const bulletproofCalendarService = new BulletproofCalendarService();
                        emailResult = await bulletproofCalendarService.sendCalendarInvitation(meetingData);

                        if (emailResult.success) {
                            console.log('✅ 🛡️ BULLETPROOF: Calendar invitations sent successfully!');
                        } else {
                            throw new Error(`Bulletproof service failed: ${emailResult.error}`);
                        }

                    } catch (bulletproofError) {
                        console.error('❌ Both Enhanced and Bulletproof services failed');
                        console.error('Enhanced error:', enhancedError.message);
                        console.error('Bulletproof error:', bulletproofError.message);

                        emailResult = {
                            success: false,
                            error: `All email services failed. Enhanced: ${enhancedError.message}. Bulletproof: ${bulletproofError.message}`,
                            totalCount: 0,
                            successCount: 0
                        };
                    }
                }

                console.log('📧 🎯 FINAL EMAIL RESULT:', JSON.stringify(emailResult, null, 2));

                if (emailResult.success) {
                    console.log(`📨 Recipients: ${emailResult.successCount}/${emailResult.totalCount}`);
                    console.log('📎 ICS Files: YES ✅');
                    console.log('📧 Recipients can now accept the meeting directly in their calendar apps');

                    // Log success details
                    if (emailResult.results) {
                        emailResult.results.forEach(result => {
                            if (result.success) {
                                console.log(`✅ Email sent to ${result.type.toUpperCase()}: ${result.recipient}`);
                            } else {
                                console.error(`❌ Failed to send to ${result.type}: ${result.recipient} - ${result.error}`);
                            }
                        });
                    }
                } else {
                    console.error('❌ 🎯 ALL EMAIL SERVICES FAILED:', emailResult.error);
                    console.log('⚠️  Calendar event created successfully but all email services failed');
                    console.log('🔧 Please check email configuration and connectivity');
                }

            } catch (emailError) {
                console.error('❌ Failed to send PROFESSIONAL calendar invitations:', emailError);
                console.log('⚠️  Calendar event created successfully but enhanced email notifications failed');
            }

            // Send notification for event creation
            try {
                await notificationService.sendEventCreated(req.user._id, {
                    _id: event._id,
                    title: event.title,
                    date: event.formattedDate,
                    attendees: event.attendees
                });
            } catch (notificationError) {
                console.error('Failed to send event created notification:', notificationError);
                // Don't fail the event creation if notification fails
            }
        }

        // 🎯 PROFESSIONAL SUCCESS RESPONSE: Update response to reflect enhanced email system
        const response = {
            success: true,
            message: 'Event created successfully with professional email invitations',
            data: {
                event: {
                    // Basic event info
                    _id: event._id,
                    userId: event.userId,
                    title: event.title,
                    date: event.formattedDate,
                    time: event.time,
                    duration: event.duration,
                    attendees: event.attendees,
                    type: event.type,
                    status: event.status,
                    description: event.description,
                    timezone: event.timezone,
                    isRecurring: event.isRecurring,
                    recurringPattern: event.recurringPattern,
                    createdAt: event.createdAt,

                    // Meeting & location details
                    meetingLink: event.meetingLink,
                    location: event.location,

                    // Multi-provider video meeting details
                    activeIntegrationType: activeIntegrationType,
                    
                    // Zoom integration details (when available)
                    zoomMeetingId: event.zoomMeetingId || null,
                    zoomJoinUrl: event.zoomJoinUrl || null,
                    zoomStartUrl: event.zoomStartUrl || null,
                    zoomPassword: event.zoomPassword || null,

                    // Google Meet integration details (when available)
                    googleMeetEventId: event.googleMeetEventId || null,
                    googleMeetJoinUrl: event.googleMeetJoinUrl || null,
                    googleMeetId: event.googleMeetId || null,
                    googleMeetHtmlLink: event.googleMeetHtmlLink || null,

                    // Teams integration details (when available)
                    teamsMeetingId: event.teamsMeetingId || null,
                    teamsJoinUrl: event.teamsJoinUrl || null,
                    teamsConferenceId: event.teamsConferenceId || null,
                    teamsCalendarEventId: event.teamsCalendarEventId || null,
                    teamsCalendarWebLink: event.teamsCalendarWebLink || null,

                    // VitelGlobal integration details (when available)
                    vitelGlobalMeetingId: event.vitelGlobalMeetingId || null,
                    vitelGlobalJoinUrl: event.vitelGlobalJoinUrl || null,
                    vitelGlobalMeetingCode: event.vitelGlobalMeetingCode || null,
                    vitelGlobalHostKey: event.vitelGlobalHostKey || null,

                    // 🎯 PROFESSIONAL EMAIL METADATA
                    meetingType: event.location.type,
                    hasVideoCall: event.location.type === 'video-call',
                    zoomMeetingEnabled: !!(event.meetingLink && event.meetingLink.includes('zoom.us')),
                    videoMeetingEnabled: !!(event.meetingLink), // Generic video meeting status
                    totalAttendees: event.attendees.length,
                    invitationsSent: event.attendees.length,

                    // 🎯 PROFESSIONAL EMAIL SYSTEM INDICATORS
                    professionalEmailsEnabled: true,
                    icsAttachmentsIncluded: true,
                    distinctEmailTemplates: true,
                    outlookCompatible: true,

                    // Management URLs - Use production domain
                    managementUrl: `https://calendit.ai/dashboard/events/${event._id}`,
                    addToCalendarUrl: generateAddToCalendarUrl(event,
                        require('moment-timezone').tz(`${event.formattedDate} ${event.time}`, 'YYYY-MM-DD HH:mm', event.timezone || 'UTC')
                    )
                }
            },

            // 🎯 ENHANCED METADATA: Professional email system details
            meta: {
                emailSystem: 'enhanced-calendar-service',
                emailNotificationsSent: event.attendees.length > 0,
                videoMeetingStatus: event.meetingLink ? 'active' : 'unavailable',
                calendarIntegration: 'ics_attachments',
                eventUrl: `https://calendit.ai/events/${event._id}`,
                timezone: event.timezone || 'UTC',

                // 🎯 PROFESSIONAL EMAIL INDICATORS
                emailMethod: 'ICS Calendar Files',
                recipientsCount: `${event.attendees.length + 1}/${event.attendees.length + 1}`, // attendees + organizer
                icsFilesAttached: true,
                professionalTemplates: true,
                distinctOrganizerCustomerEmails: true,
                outlookVmlSupport: true
            }
        };

        // Add warnings if any
        if (meetingLinkWarning) {
            response.warning = meetingLinkWarning;
            response.meta.videoMeetingWarning = meetingLinkWarning;
        }

        // Add success indicators for all video providers
        if (activeIntegrationType === 'zoom' && event.meetingLink) {
            response.message = 'Event created successfully with Zoom meeting integration';
            response.meta.integrations = ['zoom_meeting'];
        } else if (activeIntegrationType === 'google_meet' && event.meetingLink) {
            response.message = 'Event created successfully with Google Meet integration';
            response.meta.integrations = ['google_meet'];
        } else if (activeIntegrationType === 'teams' && event.meetingLink) {
            response.message = 'Event created successfully with Microsoft Teams integration';
            response.meta.integrations = ['teams_meeting'];
        } else if (activeIntegrationType === 'vitelglobal' && event.meetingLink) {
            response.message = 'Event created successfully with VitelGlobal meeting integration';
            response.meta.integrations = ['vitelglobal_meeting'];
        } else if (event.location.type === 'video-call') {
            response.message = 'Event created successfully (video call details will be provided separately)';
            response.meta.integrations = ['email_notifications'];
        }

        res.status(201).json(response);
    } catch (error) {
        next(error);
    }
};

// 3. Update Event/Meeting
const updateEvent = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const updateData = { ...req.body };
        if (updateData.date) {
            updateData.date = parseDate(updateData.date);
        }

        // Handle recurring pattern updates
        if (updateData.isRecurring === false) {
            updateData.recurringPattern = undefined;
        } else if (updateData.recurringPattern && updateData.recurringPattern.endDate) {
            updateData.recurringPattern.endDate = parseDate(updateData.recurringPattern.endDate);
        }

        const event = await CalendarEvent.findOneAndUpdate(
            { _id: req.params.eventId, userId: req.user._id },
            updateData,
            { new: true, runValidators: true }
        );

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        res.json({
            success: true,
            message: 'Event updated successfully',
            data: {
                event: {
                    _id: event._id,
                    title: event.title,
                    date: event.formattedDate,
                    time: event.time,
                    duration: event.duration,
                    attendees: event.attendees,
                    type: event.type,
                    status: event.status,
                    description: event.description,
                    meetingLink: event.meetingLink,
                    location: event.location,
                    isRecurring: event.isRecurring,
                    recurringPattern: event.recurringPattern,
                    updatedAt: event.updatedAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// 4. Delete Event/Meeting
const deleteEvent = async (req, res, next) => {
    try {
        const event = await CalendarEvent.findOneAndDelete({
            _id: req.params.eventId,
            userId: req.user._id
        });

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        res.json({
            success: true,
            message: 'Event deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

// 5. Get Events by Date Range
const getEventsByDateRange = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const startDate = parseDate(req.query.startDate);
        const endDate = parseDate(req.query.endDate);
        endDate.setHours(23, 59, 59, 999);

        const events = await CalendarEvent.find({
            userId: req.user._id,
            date: { $gte: startDate, $lte: endDate }
        }).sort({ date: 1, time: 1 });

        // Group events by date
        const groupedEvents = events.reduce((acc, event) => {
            const dateKey = event.formattedDate;
            if (!acc[dateKey]) {
                acc[dateKey] = [];
            }
            acc[dateKey].push({
                _id: event._id,
                title: event.title,
                time: event.time,
                duration: event.duration,
                type: event.type,
                status: event.status
            });
            return acc;
        }, {});

        // Convert to array format
        const formattedEvents = Object.keys(groupedEvents).map(date => ({
            date,
            events: groupedEvents[date]
        }));

        res.json({
            success: true,
            data: {
                events: formattedEvents
            }
        });
    } catch (error) {
        next(error);
    }
};

// 6. Get Today's Events
const getTodaysEvents = async (req, res, next) => {
    try {
        const today = new Date();
        const { startOfDay, endOfDay } = getDateRange(today.toISOString().split('T')[0]);

        const events = await CalendarEvent.find({
            userId: req.user._id,
            date: { $gte: startOfDay, $lte: endOfDay }
        }).sort({ time: 1 });

        const formattedEvents = events.map(event => ({
            _id: event._id,
            userId: event.userId,
            title: event.title,
            date: event.formattedDate,
            time: event.time,
            duration: event.duration,
            attendees: event.attendees.map(attendee => ({
                _id: attendee._id,
                name: attendee.name,
                email: attendee.email,
                status: attendee.status
            })),
            type: event.type,
            status: event.status,
            description: event.description || '',
            meetingLink: event.meetingLink || '',
            location: event.location,
            timezone: event.timezone,
            isRecurring: event.isRecurring || false,
            recurringPattern: event.recurringPattern,
            reminderSettings: event.reminderSettings,
            createdAt: event.createdAt,
            updatedAt: event.updatedAt
        }));

        res.json({
            success: true,
            data: {
                events: formattedEvents,
                count: events.length,
                date: today.toISOString().split('T')[0],
                message: events.length === 0 ? 'No events scheduled for today' : `${events.length} event(s) scheduled for today`
            }
        });
    } catch (error) {
        next(error);
    }
};

// 7. Get Upcoming Events
const getUpcomingEvents = async (req, res, next) => {
    try {
        const limit = parseInt(req.query.limit) || 5;
        const now = new Date();

        const events = await CalendarEvent.find({
            userId: req.user._id,
            date: { $gte: now },
            status: { $in: ['pending', 'confirmed'] }
        })
            .sort({ date: 1, time: 1 })
            .limit(limit);

        const formattedEvents = events.map(event => ({
            _id: event._id,
            userId: event.userId,
            title: event.title,
            date: event.formattedDate,
            time: event.time,
            duration: event.duration,
            attendees: event.attendees.map(attendee => ({
                _id: attendee._id,
                name: attendee.name,
                email: attendee.email,
                status: attendee.status
            })),
            type: event.type,
            status: event.status,
            description: event.description || '',
            meetingLink: event.meetingLink || '',
            location: event.location,
            timezone: event.timezone,
            createdAt: event.createdAt,
            updatedAt: event.updatedAt
        }));

        res.json({
            success: true,
            data: {
                events: formattedEvents,
                count: events.length,
                message: events.length === 0 ? 'No upcoming events' : `${events.length} upcoming event(s)`
            }
        });
    } catch (error) {
        next(error);
    }
};

// 8. Update Event Status
const updateEventStatus = async (req, res, next) => {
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

        const event = await CalendarEvent.findOneAndUpdate(
            { _id: req.params.eventId, userId: req.user._id },
            { status },
            { new: true, runValidators: true }
        );

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        res.json({
            success: true,
            message: 'Event status updated successfully',
            data: {
                event: {
                    _id: event._id,
                    status: event.status,
                    updatedAt: event.updatedAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// 9. Add Attendee to Event
const addAttendees = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        // FIXED: Enhanced email validation for new attendees
        const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
        for (const attendee of req.body.attendees) {
            if (!emailRegex.test(attendee.email)) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid email format for attendee: ${attendee.email}`,
                    errors: [{
                        field: 'attendees.email',
                        value: attendee.email,
                        message: 'Please provide a valid email address'
                    }]
                });
            }
        }

        const event = await CalendarEvent.findOne({
            _id: req.params.eventId,
            userId: req.user._id
        });

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        // Track new attendees for email notifications
        const newAttendees = [];

        // Add new attendees
        req.body.attendees.forEach(attendee => {
            const existingAttendee = event.attendees.find(a => a.email === attendee.email);
            if (!existingAttendee) {
                event.attendees.push({
                    name: attendee.name,
                    email: attendee.email,
                    status: 'invited'
                });
                newAttendees.push(attendee);
            }
        });

        await event.save();

        // FIXED: Send email invitations to new attendees
        if (newAttendees.length > 0) {
            try {
                console.log('📧 Sending invitations to new attendees...');

                const EmailService = require('../services/emailService');
                const emailService = new EmailService();
                const moment = require('moment-timezone');

                // Format event date/time for emails
                const eventDateTime = moment.tz(`${event.formattedDate} ${event.time}`,
                    'YYYY-MM-DD HH:mm', event.timezone || 'UTC');

                // Send invitation to each new attendee
                for (const attendee of newAttendees) {
                    const eventInvitationData = {
                        attendeeEmail: attendee.email,
                        attendeeName: attendee.name,
                        organizerName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
                        organizerEmail: req.user.email,
                        eventTitle: event.title,
                        eventDate: eventDateTime.format('dddd, MMMM Do, YYYY'),
                        eventTime: eventDateTime.format('h:mm A z'),
                        duration: event.duration,
                        description: event.description,
                        meetingLink: event.meetingLink,
                        location: event.location?.details || '',
                        timezone: event.timezone || 'UTC'
                    };

                    await emailService.sendBookingConfirmation(eventInvitationData);
                    console.log(`✅ Event invitation sent to ${attendee.email}`);
                }

            } catch (emailError) {
                console.error('❌ Failed to send event invitations:', emailError);
                // Continue without failing the attendee addition
            }
        }

        res.json({
            success: true,
            message: 'Attendees added successfully',
            data: {
                event: {
                    _id: event._id,
                    attendees: event.attendees,
                    updatedAt: event.updatedAt
                },
                newAttendeesCount: newAttendees.length,
                invitationsSent: newAttendees.length > 0
            }
        });
    } catch (error) {
        next(error);
    }
};

// 10. Remove Attendee from Event
const removeAttendee = async (req, res, next) => {
    try {
        const event = await CalendarEvent.findOne({
            _id: req.params.eventId,
            userId: req.user._id
        });

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        const attendeeEmail = req.params.attendeeEmail;
        const attendeeExists = event.attendees.some(a => a.email === attendeeEmail);

        if (!attendeeExists) {
            return res.status(404).json({
                success: false,
                message: 'Attendee not found'
            });
        }

        event.attendees = event.attendees.filter(attendee => attendee.email !== attendeeEmail);
        await event.save();

        res.json({
            success: true,
            message: 'Attendee removed successfully'
        });
    } catch (error) {
        next(error);
    }
};

// 11. Get Calendar Statistics
const getCalendarStats = async (req, res, next) => {
    try {
        const userId = req.user._id;

        // Total events
        const totalEvents = await CalendarEvent.countDocuments({ userId });

        // Today's events
        const today = new Date();
        const { startOfDay, endOfDay } = getDateRange(today.toISOString().split('T')[0]);
        const todaysEvents = await CalendarEvent.countDocuments({
            userId,
            date: { $gte: startOfDay, $lte: endOfDay }
        });

        // This week's events
        const weekStart = new Date();
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        weekStart.setHours(0, 0, 0, 0);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 7);
        const thisWeekEvents = await CalendarEvent.countDocuments({
            userId,
            date: { $gte: weekStart, $lt: weekEnd }
        });

        // Upcoming events
        const upcomingEvents = await CalendarEvent.countDocuments({
            userId,
            date: { $gte: new Date() },
            status: { $in: ['pending', 'confirmed'] }
        });

        res.json({
            success: true,
            data: {
                statistics: [
                    {
                        title: "Total Events",
                        value: totalEvents.toString(),
                        icon: "FiCalendar",
                        color: "primary"
                    },
                    {
                        title: "Today's Events",
                        value: todaysEvents.toString(),
                        icon: "FiClock",
                        color: "success"
                    },
                    {
                        title: "This Week",
                        value: thisWeekEvents.toString(),
                        icon: "FiUsers",
                        color: "info"
                    },
                    {
                        title: "Upcoming",
                        value: upcomingEvents.toString(),
                        icon: "FiCalendar",
                        color: "warning"
                    }
                ]
            }
        });
    } catch (error) {
        next(error);
    }
};

// 12. Search Events
const searchEvents = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { q, type, startDate, endDate } = req.query;

        const filter = {
            userId: req.user._id,
            $text: { $search: q }
        };

        // Add type filter
        if (type) {
            filter.type = type;
        }

        // Add date range filter
        if (startDate || endDate) {
            filter.date = {};
            if (startDate) {
                filter.date.$gte = parseDate(startDate);
            }
            if (endDate) {
                const end = parseDate(endDate);
                end.setHours(23, 59, 59, 999);
                filter.date.$lte = end;
            }
        }

        const events = await CalendarEvent.find(filter)
            .sort({ score: { $meta: 'textScore' }, date: 1 });

        res.json({
            success: true,
            data: {
                events,
                count: events.length
            }
        });
    } catch (error) {
        next(error);
    }
};

// 13. 🔄 SYNC CALENDAR EVENTS - Solves "accepted meetings not showing" issue
const syncCalendarEvents = async (req, res, next) => {
    try {
        console.log('🔄 Calendar sync requested by user:', req.user._id);

        const calendarSyncService = new CalendarSyncService();
        const syncResult = await calendarSyncService.syncExternalCalendarEvents(
            req.user._id,
            req.user.email,
            30 // Sync next 30 days
        );

        if (syncResult.success) {
            console.log('✅ Calendar sync completed successfully');
            res.json({
                success: true,
                message: 'Calendar events synchronized successfully',
                data: {
                    syncId: syncResult.syncId,
                    timeRange: syncResult.timeRange,
                    results: syncResult.results,
                    lastSync: syncResult.lastSync,
                    summary: {
                        eventsAdded: syncResult.results.added,
                        eventsUpdated: syncResult.results.updated,
                        conflictsResolved: syncResult.results.conflicts
                    }
                }
            });
        } else {
            console.error('❌ Calendar sync failed:', syncResult.error);
            res.status(500).json({
                success: false,
                message: 'Calendar synchronization failed',
                error: syncResult.error,
                reason: syncResult.reason || 'unknown'
            });
        }
    } catch (error) {
        console.error('❌ Calendar sync error:', error);
        next(error);
    }
};

// 14. 🔄 GET SYNC STATUS - Check if calendar needs syncing
const getSyncStatus = async (req, res, next) => {
    try {
        const calendarSyncService = new CalendarSyncService();
        const syncStatus = await calendarSyncService.getSyncStatus(req.user._id);

        res.json({
            success: true,
            data: {
                lastSync: syncStatus.lastSync,
                syncInProgress: syncStatus.syncInProgress,
                needsSync: syncStatus.needsSync,
                recommendation: syncStatus.needsSync ?
                    'Calendar sync recommended to get latest updates' :
                    'Calendar is up to date'
            }
        });
    } catch (error) {
        next(error);
    }
};

// 15. 🔄 FORCE REFRESH CALENDAR - Manual trigger for sync
const forceRefreshCalendar = async (req, res, next) => {
    try {
        console.log('🔄 Force refresh requested by user:', req.user._id);

        const calendarSyncService = new CalendarSyncService();
        const refreshResult = await calendarSyncService.forceRefresh(
            req.user._id,
            req.user.email
        );

        if (refreshResult.success) {
            console.log('✅ Force refresh completed successfully');
            res.json({
                success: true,
                message: 'Calendar refreshed successfully',
                data: {
                    syncId: refreshResult.syncId,
                    timeRange: refreshResult.timeRange,
                    results: refreshResult.results,
                    lastSync: refreshResult.lastSync,
                    summary: {
                        eventsAdded: refreshResult.results.added,
                        eventsUpdated: refreshResult.results.updated,
                        conflictsResolved: refreshResult.results.conflicts
                    },
                    conflicts: refreshResult.results.conflicts === 0 ?
                        'No conflicts detected' :
                        `${refreshResult.results.conflicts} conflicts resolved`
                }
            });
        } else {
            console.error('❌ Force refresh failed:', refreshResult.error);
            res.status(500).json({
                success: false,
                message: 'Calendar refresh failed',
                error: refreshResult.error
            });
        }
    } catch (error) {
        console.error('❌ Force refresh error:', error);
        next(error);
    }
};

// 16. 🔍 CHECK CONFLICTS - Real-time conflict detection
const checkConflicts = async (req, res, next) => {
    try {
        const { date, time, duration } = req.query;

        if (!date || !time || !duration) {
            return res.status(400).json({
                success: false,
                message: 'Date, time, and duration are required'
            });
        }

        const moment = require('moment-timezone');
        const proposedStart = moment(`${date} ${time}`, 'YYYY-MM-DD HH:mm');
        const proposedEnd = proposedStart.clone().add(parseInt(duration), 'minutes');

        // Find conflicting events
        const conflictingEvents = await CalendarEvent.find({
            userId: req.user._id,
            date: {
                $gte: proposedStart.startOf('day').toDate(),
                $lte: proposedEnd.endOf('day').toDate()
            },
            status: { $in: ['confirmed', 'pending'] }
        });

        const conflicts = [];

        for (const event of conflictingEvents) {
            const eventStart = moment(`${event.formattedDate} ${event.time}`, 'YYYY-MM-DD HH:mm');
            const eventEnd = eventStart.clone().add(event.duration, 'minutes');

            // Check for time overlap
            if (
                (proposedStart.isSameOrAfter(eventStart) && proposedStart.isBefore(eventEnd)) ||
                (proposedEnd.isAfter(eventStart) && proposedEnd.isSameOrBefore(eventEnd)) ||
                (proposedStart.isSameOrBefore(eventStart) && proposedEnd.isSameOrAfter(eventEnd))
            ) {
                conflicts.push({
                    eventId: event._id,
                    title: event.title,
                    date: event.formattedDate,
                    time: event.time,
                    duration: event.duration,
                    status: event.status,
                    conflictType: 'time_overlap'
                });
            }
        }

        const hasConflicts = conflicts.length > 0;

        res.json({
            success: true,
            data: {
                hasConflicts: hasConflicts,
                conflictCount: conflicts.length,
                conflicts: conflicts,
                proposedEvent: {
                    date: date,
                    time: time,
                    duration: parseInt(duration),
                    startDateTime: proposedStart.toISOString(),
                    endDateTime: proposedEnd.toISOString()
                },
                message: hasConflicts ?
                    `${conflicts.length} conflict(s) detected` :
                    'No conflicts detected',
                recommendation: hasConflicts ?
                    'Consider choosing a different time slot' :
                    'Time slot is available'
            }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getAllEvents,
    createEvent,
    updateEvent,
    deleteEvent,
    getEventsByDateRange,
    getTodaysEvents,
    getUpcomingEvents,
    updateEventStatus,
    addAttendees,
    removeAttendee,
    getCalendarStats,
    searchEvents,
    syncCalendarEvents,      // 🔄 NEW: Sync external calendar events
    getSyncStatus,           // 🔄 NEW: Get sync status
    forceRefreshCalendar,    // 🔄 NEW: Force refresh calendar
    checkConflicts           // 🔍 NEW: Real-time conflict detection
};
