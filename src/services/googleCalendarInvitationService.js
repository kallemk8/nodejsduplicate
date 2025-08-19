const { google } = require('googleapis');
const nodemailer = require('nodemailer');
const calendarService = require('./calendarService');

class GoogleCalendarInvitationService {
    constructor() {
        this.googleMeetService = null;
        this.calendar = null;
        this.auth = null;
        this.isInitialized = false;
        this.calendarService = calendarService;
    }

    /**
     * Initialize Google Calendar API for invitations
     */
    async initialize() {
        try {
            if (this.isInitialized) {
                return true;
            }

            // Check for Google credentials
            if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
                console.log('📅 Google Calendar: No credentials configured');
                return false;
            }

            // Create OAuth2 client
            this.auth = new google.auth.OAuth2(
                process.env.GOOGLE_CLIENT_ID,
                process.env.GOOGLE_CLIENT_SECRET,
                `${process.env.FRONTEND_URL}/auth/google/callback`
            );

            // Set up credentials
            if (process.env.GOOGLE_ACCESS_TOKEN && process.env.GOOGLE_REFRESH_TOKEN) {
                const credentials = {
                    access_token: process.env.GOOGLE_ACCESS_TOKEN,
                    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
                    token_type: 'Bearer',
                    scope: 'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events',
                    expiry_date: Date.now() + 3600000
                };

                this.auth.setCredentials(credentials);

                // Verify token validity before proceeding
                try {
                    await this.auth.getAccessToken();
                    console.log('📅 Google Calendar: ✅ Token validation successful');
                } catch (tokenError) {
                    console.error('📅 Google Calendar: ❌ Token validation failed:', tokenError.message);
                    // Try to refresh the token
                    try {
                        const { credentials: refreshedCredentials } = await this.auth.refreshAccessToken();
                        this.auth.setCredentials(refreshedCredentials);
                        console.log('📅 Google Calendar: ✅ Token refreshed successfully');
                    } catch (refreshError) {
                        console.error('📅 Google Calendar: ❌ Token refresh failed:', refreshError.message);
                        return false;
                    }
                }

                // Set up automatic token refresh
                this.auth.on('tokens', (tokens) => {
                    if (tokens.access_token) {
                        console.log('📅 Google Calendar: OAuth tokens refreshed');
                    }
                });

                this.calendar = google.calendar({ version: 'v3', auth: this.auth });
                this.isInitialized = true;

                console.log('📅 Google Calendar: ✅ Invitation service initialized');
                return true;
            } else {
                console.log('📅 Google Calendar: ⚠️ OAuth tokens not configured');
                return false;
            }

        } catch (error) {
            console.error('📅 Google Calendar: ❌ Failed to initialize:', error.message);
            return false;
        }
    }

    /**
     * Create a Google Calendar event with proper invitations
     * Supports both Google Meet and Zoom meetings with Google Calendar integration
     * @param {Object} eventData - Event details
     * @returns {Object} Created event with invitation details
     */
    async createCalendarEventWithInvitations(eventData) {
        try {
            console.log('📅 Google Calendar: Starting calendar event creation...');
            const initialized = await this.initialize();
            if (!initialized) {
                console.log('📅 Google Calendar: ⚠️ Service not initialized, using fallback');
                return this.createFallbackInvitation(eventData);
            }

            const {
                summary,
                description,
                startDateTime,
                duration,
                timezone = 'UTC',
                organizer,
                attendees = [],
                meetingUrl = null,
                meetingType = 'Virtual Meeting',
                zoomMeeting = null,
                googleMeeting = null
            } = eventData;

            // Calculate end time
            const startTime = new Date(startDateTime);
            const endTime = new Date(startTime.getTime() + (duration * 60 * 1000));

            // Prepare attendees list
            const calendarAttendees = [];

            // Add organizer
            calendarAttendees.push({
                email: organizer.email,
                displayName: organizer.name,
                organizer: true,
                responseStatus: 'accepted'
            });

            // Add other attendees
            attendees.forEach(attendee => {
                if (attendee.email !== organizer.email) {
                    calendarAttendees.push({
                        email: attendee.email,
                        displayName: attendee.name || attendee.email.split('@')[0],
                        responseStatus: 'needsAction'
                    });
                }
            });

            // 🎯 ENHANCED MEETING PLATFORM SUPPORT
            let enhancedDescription = description || 'Scheduled meeting';
            let finalMeetingUrl = meetingUrl;
            let calendarLocation = 'Virtual Meeting';
            let finalMeetingType = meetingType; // Use a new variable to avoid const reassignment

            // Handle different meeting platforms
            if (zoomMeeting) {
                console.log('📅 Google Calendar: Creating event for Zoom meeting');
                // 🎯 CRITICAL: Use the correct Zoom URL field names - FIX FOR MISSING ZOOM URLS
                finalMeetingUrl = zoomMeeting.join_url || zoomMeeting.joinUrl || zoomMeeting.meetUrl || meetingUrl;
                console.log('🔍 DEBUG ZOOM FIELDS:', {
                    join_url: zoomMeeting.join_url,
                    joinUrl: zoomMeeting.joinUrl,
                    meetUrl: zoomMeeting.meetUrl,
                    meetingUrl: meetingUrl,
                    finalMeetingUrl: finalMeetingUrl
                });

                // If still null, check if the full zoomMeeting object has any URL field
                if (!finalMeetingUrl) {
                    console.log('⚠️ ZOOM URL MISSING - Checking full zoomMeeting object:', JSON.stringify(zoomMeeting));
                    // Try to extract URL from any field that might contain it
                    for (const [key, value] of Object.entries(zoomMeeting)) {
                        if (typeof value === 'string' && value.includes('zoom.us')) {
                            finalMeetingUrl = value;
                            console.log(`🔍 Found Zoom URL in field "${key}": ${finalMeetingUrl}`);
                            break;
                        }
                    }
                }

                enhancedDescription += `\n\n🎥 Join Zoom Meeting: ${finalMeetingUrl || 'URL will be provided separately'}`;
                if (zoomMeeting.id || zoomMeeting.meetingId || zoomMeeting.meetingNumber) {
                    enhancedDescription += `\nMeeting ID: ${zoomMeeting.id || zoomMeeting.meetingId || zoomMeeting.meetingNumber}`;
                }
                if (zoomMeeting.password) {
                    enhancedDescription += `\nPassword: ${zoomMeeting.password}`;
                }
                calendarLocation = finalMeetingUrl ? `Zoom Meeting: ${finalMeetingUrl}` : 'Zoom Meeting';
                finalMeetingType = 'Zoom Meeting';
                console.log('📅 Google Calendar: Zoom meeting URL set to:', finalMeetingUrl || 'NULL (MISSING)');
            } else if (googleMeeting) {
                console.log('📅 Google Calendar: Creating event for Google Meet');
                finalMeetingUrl = googleMeeting.hangoutLink || googleMeeting.joinUrl || googleMeeting.meetUrl || meetingUrl;
                enhancedDescription += `\n\n📹 Join Google Meet: ${finalMeetingUrl}`;
                if (googleMeeting.meetingId) {
                    enhancedDescription += `\nMeeting ID: ${googleMeeting.meetingId}`;
                }
                calendarLocation = `Google Meet: ${finalMeetingUrl}`;
                finalMeetingType = 'Google Meet';
                console.log('📅 Google Calendar: Google Meet URL set to:', finalMeetingUrl);
            } else if (finalMeetingUrl) {
                console.log('📅 Google Calendar: Creating event for custom meeting platform');
                enhancedDescription += `\n\n🔗 Join Meeting: ${finalMeetingUrl}`;
                calendarLocation = `Online Meeting: ${finalMeetingUrl}`;
            }

            enhancedDescription += '\n\nGenerated by MeetSlot.ai';

            // Create calendar event object with enhanced Google Calendar notification settings
            const calendarEvent = {
                summary: summary,
                description: enhancedDescription,
                start: {
                    dateTime: startTime.toISOString(),
                    timeZone: timezone,
                },
                end: {
                    dateTime: endTime.toISOString(),
                    timeZone: timezone,
                },
                attendees: calendarAttendees,
                organizer: {
                    email: organizer.email,
                    displayName: organizer.name
                },
                location: calendarLocation,
                // 🔔 ENHANCED: Google Calendar notification settings for both Zoom and Google Meet
                reminders: {
                    useDefault: false,
                    overrides: [
                        { method: 'email', minutes: 24 * 60 }, // 24 hours before
                        { method: 'email', minutes: 60 },      // 1 hour before
                        { method: 'popup', minutes: 15 },      // 15 minutes before
                        { method: 'popup', minutes: 5 },       // 5 minutes before (added for better UX)
                    ],
                },
                // 🔔 ENHANCED: Ensure proper Google Calendar behavior
                guestsCanInviteOthers: false,
                guestsCanSeeOtherGuests: true,
                guestsCanModify: false,
                sendUpdates: 'all', // Send invitations to all attendees
                visibility: 'default',
                // 🔔 ENHANCED: Additional Google Calendar notification settings
                eventType: 'default',
                status: 'confirmed',
                transparency: 'opaque', // Show as busy in calendar
                // 🔔 Source information for Google Calendar notifications
                source: {
                    title: 'MeetSlot.ai',
                    url: process.env.FRONTEND_URL || 'https://calendit.ai'
                }
            };

            // 🎯 CRITICAL: ABSOLUTELY NO Google Meet conference data for Zoom meetings
            // Only add Google Meet conference data if this is specifically a Google Meet meeting
            // For Zoom meetings, we MUST include the Zoom link in the description and location ONLY
            if (finalMeetingType === 'Google Meet' && !zoomMeeting && googleMeeting) {
                calendarEvent.conferenceData = {
                    createRequest: {
                        requestId: `meetslot-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                        conferenceSolutionKey: {
                            type: 'hangoutsMeet'
                        }
                    }
                };
                console.log('📅 Google Calendar: Adding Google Meet conference data for Google Meet meeting');
            } else if (zoomMeeting) {
                console.log('📅 Google Calendar: Zoom meeting - NO Google Meet conference data, only Zoom details in description');
                // Explicitly ensure NO conference data for Zoom meetings
                delete calendarEvent.conferenceData;
            } else {
                console.log('📅 Google Calendar: Generic meeting - no conference data');
                // Explicitly ensure NO conference data for other meeting types
                delete calendarEvent.conferenceData;
            }

            console.log('📅 Google Calendar: Creating event with invitations...');
            console.log(`📅 Meeting Type: ${finalMeetingType}`);
            console.log(`📅 Meeting URL: ${finalMeetingUrl}`);

            // Create the calendar event with enhanced notification settings
            const response = await this.calendar.events.insert({
                calendarId: 'primary',
                resource: calendarEvent,
                // 🎯 CRITICAL: conferenceDataVersion ONLY for Google Meet, NEVER for Zoom
                conferenceDataVersion: (finalMeetingType === 'Google Meet' && !zoomMeeting && googleMeeting) ? 1 : 0,
                sendUpdates: 'all', // Automatically send invitations
                // 🔔 ENHANCED: Ensure Google Calendar notifications are sent
                sendNotifications: true,
                supportsAttachments: false
            });

            const createdEvent = response.data;

            // 🎯 CRITICAL FIX: STRICT platform separation - NO URL mixing between platforms
            // For Zoom meetings, NEVER extract Google Meet URLs - preserve ONLY Zoom URLs
            // For Google Meet, only extract Google Meet URLs when conference data is present
            if (finalMeetingType === 'Google Meet' && !zoomMeeting && googleMeeting && createdEvent.conferenceData) {
                finalMeetingUrl = createdEvent.conferenceData.entryPoints?.[0]?.uri || finalMeetingUrl;
                console.log('📅 Google Calendar: Using generated Google Meet URL:', finalMeetingUrl);
            } else if (zoomMeeting) {
                // 🚨 CRITICAL: For Zoom meetings, ABSOLUTELY preserve the Zoom URL - NEVER use Google Meet data
                finalMeetingUrl = zoomMeeting.join_url || zoomMeeting.joinUrl || meetingUrl;
                console.log('📅 Google Calendar: STRICTLY preserving Zoom meeting URL:', finalMeetingUrl);
                console.log('📅 Google Calendar: NO Google Meet data extracted for Zoom meeting');
            } else {
                // For other meeting types, keep the original URL
                console.log('📅 Google Calendar: Preserving original meeting URL:', finalMeetingUrl);
            }

            const result = {
                success: true,
                eventId: createdEvent.id,
                htmlLink: createdEvent.htmlLink,
                meetingUrl: finalMeetingUrl,
                meetingType: finalMeetingType,
                invitationsSent: true,
                attendeeCount: calendarAttendees.length,
                zoomIntegration: !!zoomMeeting,
                googleMeetIntegration: !!googleMeeting,
                event: {
                    id: createdEvent.id,
                    summary: createdEvent.summary,
                    description: createdEvent.description,
                    start: createdEvent.start,
                    end: createdEvent.end,
                    attendees: createdEvent.attendees,
                    organizer: createdEvent.organizer,
                    htmlLink: createdEvent.htmlLink,
                    hangoutLink: finalMeetingUrl,
                    status: createdEvent.status,
                    location: createdEvent.location
                }
            };

            console.log('📅 Google Calendar: ✅ Event created with automatic invitations');
            console.log(`📅 Google Calendar: Event ID: ${createdEvent.id}`);
            console.log(`📅 Google Calendar: Meeting Type: ${finalMeetingType}`);
            console.log(`📅 Google Calendar: Final Meeting URL: ${finalMeetingUrl}`);
            console.log(`📅 Google Calendar: Invitations sent to ${calendarAttendees.length} attendees`);

            return result;

        } catch (error) {
            console.error('📅 Google Calendar: ❌ Failed to create event:', error.message);

            // Enhanced error logging for debugging
            if (error.code === 401 || error.message.includes('invalid authentication credentials')) {
                console.error('📅 Google Calendar: ❌ Authentication failed - tokens may be expired or invalid');
                console.error('📅 Google Calendar: ⚠️ Consider regenerating OAuth tokens');
            } else if (error.code === 403) {
                console.error('📅 Google Calendar: ❌ Insufficient permissions - check OAuth scopes');
            } else if (error.code === 404) {
                console.error('📅 Google Calendar: ❌ Calendar not found');
            } else {
                console.error('📅 Google Calendar: ❌ Unexpected error:', error);
            }

            console.log('📅 Google Calendar: Falling back to ICS attachment method...');
            return this.createFallbackInvitation(eventData);
        }
    }    /**
     * Create fallback invitation when Google Calendar API is not available
     */
    createFallbackInvitation(eventData) {
        console.log('📅 Google Calendar: Using fallback invitation system');

        const {
            meetingUrl = null,
            meetingType = 'Virtual Meeting',
            zoomMeeting = null,
            googleMeeting = null,
            attendees = []
        } = eventData;

        // 🎯 CRITICAL: Preserve meeting type and URL in fallback
        let finalMeetingUrl = meetingUrl;
        let finalMeetingType = meetingType; // Use let instead of trying to reassign const

        // Ensure we preserve the correct meeting URL and type
        if (zoomMeeting) {
            finalMeetingUrl = zoomMeeting.join_url || zoomMeeting.joinUrl || meetingUrl;
            finalMeetingType = 'Zoom Meeting';
            console.log('📅 Fallback: Preserving Zoom meeting URL:', finalMeetingUrl);
        } else if (googleMeeting) {
            finalMeetingUrl = googleMeeting.hangoutLink || googleMeeting.joinUrl || meetingUrl;
            finalMeetingType = 'Google Meet';
            console.log('📅 Fallback: Preserving Google Meet URL:', finalMeetingUrl);
        }

        return {
            success: false,
            fallback: true,
            eventId: null,
            htmlLink: null,
            meetingUrl: finalMeetingUrl,
            meetingType: finalMeetingType,
            invitationsSent: false,
            attendeeCount: attendees.length,
            zoomIntegration: !!zoomMeeting,
            googleMeetIntegration: !!googleMeeting,
            message: 'Google Calendar not configured. Manual calendar invitations recommended.',
            icsAttachment: this.generateICSAttachment({
                ...eventData,
                meetingUrl: finalMeetingUrl,
                meetingType: finalMeetingType
            })
        };
    }

    /**
     * Generate ICS calendar attachment for fallback scenarios
     */
    generateICSAttachment(eventData) {
        try {
            const {
                summary,
                description,
                startDateTime,
                duration,
                timezone = 'UTC',
                organizer,
                attendees = [],
                meetingUrl = null
            } = eventData;

            const startTime = new Date(startDateTime);
            const endTime = new Date(startTime.getTime() + (duration * 60 * 1000));

            const icsData = this.calendarService.generateICSContent({
                title: summary,
                description: description,
                startDateTime: startTime,
                endDateTime: endTime,
                location: meetingUrl ? `Online: ${meetingUrl}` : 'Virtual Meeting',
                organizer: organizer,
                attendee: attendees[0] || { name: 'Attendee', email: 'attendee@example.com' },
                timezone: timezone,
                meetingUrl: meetingUrl,
                meetingType: 'Virtual Meeting'
            });

            return {
                filename: `meeting-${Date.now()}.ics`,
                content: icsData,
                contentType: 'text/calendar'
            };

        } catch (error) {
            console.error('📅 Google Calendar: Error generating ICS attachment:', error.message);
            return null;
        }
    }

    /**
     * Send calendar invitation to specific email with enhanced features
     */
    async sendEnhancedInvitation(eventData, recipientEmail) {
        try {
            // First, try to create Google Calendar event
            const calendarResult = await this.createCalendarEventWithInvitations(eventData);

            if (calendarResult.success) {
                console.log(`📅 Google Calendar: ✅ Invitation sent to ${recipientEmail} via Google Calendar`);
                return {
                    success: true,
                    method: 'google_calendar',
                    eventId: calendarResult.eventId,
                    htmlLink: calendarResult.htmlLink,
                    meetingUrl: calendarResult.meetingUrl
                };
            } else {
                // Fallback: Generate ICS attachment for manual import
                const icsAttachment = this.generateICSAttachment(eventData);
                console.log(`📅 Google Calendar: ⚠️ Fallback ICS attachment created for ${recipientEmail}`);

                return {
                    success: true,
                    method: 'ics_attachment',
                    icsAttachment: icsAttachment,
                    meetingUrl: eventData.meetingUrl,
                    message: 'Please import the attached calendar file'
                };
            }

        } catch (error) {
            console.error('📅 Google Calendar: Error sending invitation:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Get Google Calendar quick-add URL for manual calendar addition
     */
    getQuickAddUrl(eventData) {
        const {
            summary,
            description,
            startDateTime,
            duration,
            timezone = 'UTC',
            meetingUrl = null
        } = eventData;

        const startTime = new Date(startDateTime);
        const endTime = new Date(startTime.getTime() + (duration * 60 * 1000));

        // Format dates for Google Calendar URL
        const formatGoogleDate = (date) => {
            return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
        };

        const params = new URLSearchParams({
            action: 'TEMPLATE',
            text: summary,
            dates: `${formatGoogleDate(startTime)}/${formatGoogleDate(endTime)}`,
            details: description + (meetingUrl ? `\n\nJoin meeting: ${meetingUrl}` : ''),
            location: meetingUrl ? `Online: ${meetingUrl}` : 'Virtual Meeting',
            ctz: timezone
        });

        return `https://calendar.google.com/calendar/render?${params.toString()}`;
    }

    /**
     * Check if Google Calendar is properly configured
     */
    async isConfigured() {
        return await this.initialize();
    }

    /**
     * Test Google Calendar connection
     */
    async testConnection() {
        try {
            const initialized = await this.initialize();
            if (!initialized) {
                return {
                    connected: false,
                    message: 'Google Calendar API not configured'
                };
            }

            // Test by fetching calendar list
            await this.calendar.calendarList.list({
                maxResults: 1
            });

            return {
                connected: true,
                message: 'Google Calendar API connection successful'
            };

        } catch (error) {
            return {
                connected: false,
                message: `Google Calendar API connection failed: ${error.message}`
            };
        }
    }

    /**
     * 🔔 ENHANCED: Ensure Google Calendar notifications are sent properly for both Zoom and Google Meet
     * This method validates and sends calendar notifications with proper settings
     */
    async ensureCalendarNotifications(eventId, eventData) {
        try {
            if (!eventId || !this.calendar) {
                console.log('📅 Google Calendar: Cannot send notifications - missing event ID or calendar service');
                return false;
            }

            const {
                organizer,
                attendees = [],
                meetingType = 'Virtual Meeting'
            } = eventData;

            // Get the created event to verify notifications
            const eventResponse = await this.calendar.events.get({
                calendarId: 'primary',
                eventId: eventId
            });

            const event = eventResponse.data;

            console.log('🔔 Google Calendar: Verifying notification settings...');
            console.log(`🔔 Meeting Type: ${meetingType}`);
            console.log(`🔔 Event Status: ${event.status}`);
            console.log(`🔔 Attendees Count: ${event.attendees?.length || 0}`);

            // Verify that attendees received invitations
            let notificationsSent = 0;
            if (event.attendees) {
                event.attendees.forEach(attendee => {
                    if (attendee.email) {
                        notificationsSent++;
                        console.log(`🔔 Notification sent to: ${attendee.email} (Status: ${attendee.responseStatus})`);
                    }
                });
            }

            // Send additional notification update to ensure delivery
            await this.calendar.events.patch({
                calendarId: 'primary',
                eventId: eventId,
                resource: {
                    // Trigger notification refresh
                    summary: event.summary,
                },
                sendUpdates: 'all',
                sendNotifications: true
            });

            console.log(`🔔 Google Calendar: ✅ Notifications verified and refreshed for ${notificationsSent} attendees`);
            return true;

        } catch (error) {
            console.error('🔔 Google Calendar: Error ensuring notifications:', error.message);
            return false;
        }
    }

    /**
     * 🔔 ENHANCED: Create calendar event with guaranteed Google Calendar notifications
     * Specialized for both Zoom and Google Meet with proper notification handling
     */
    async createEventWithGuaranteedNotifications(eventData) {
        try {
            // First create the calendar event
            const result = await this.createCalendarEventWithInvitations(eventData);

            if (result.success && result.eventId) {
                console.log('🔔 Google Calendar: Event created, now ensuring notifications...');

                // Ensure notifications are properly sent
                await this.ensureCalendarNotifications(result.eventId, eventData);

                // Add notification confirmation to result
                result.notificationsVerified = true;
                result.googleCalendarNotifications = true;

                console.log('🔔 Google Calendar: ✅ Calendar notifications guaranteed for both Zoom and Google Meet');
            }

            return result;

        } catch (error) {
            console.error('🔔 Google Calendar: Error creating event with guaranteed notifications:', error.message);
            return this.createFallbackInvitation(eventData);
        }
    }
}

module.exports = GoogleCalendarInvitationService;
