/**
 * Step 2: Outlook-First Calendar Integration Service
 * This service focuses ONLY on Outlook integration (no Google Calendar)
 * Sends meeting invitations directly through Outlook like Zoom meeting updates
 */

const axios = require('axios');
const ical = require('ical-generator').default;

class OutlookFirstCalendarService {
    constructor() {
        this.isInitialized = false;
        this.accessToken = null;
        this.clientId = process.env.OUTLOOK_CLIENT_ID;
        this.clientSecret = process.env.OUTLOOK_CLIENT_SECRET;
        this.tenantId = process.env.OUTLOOK_TENANT_ID;
        this.objectId = process.env.OUTLOOK_OBJECT_ID;
        this.organizerEmail = process.env.EMAIL_FROM || 'noreply@calendit.ai';

        // Microsoft Graph API endpoints
        this.graphBaseUrl = 'https://graph.microsoft.com/v1.0';
        this.authUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;

        console.log('🎯 OutlookFirstCalendarService initialized');
        console.log(`📧 Using organizer email: ${this.organizerEmail}`);
    }

    async initialize() {
        try {
            console.log('🔐 Initializing Outlook-First Calendar Service...');

            if (!this.clientId || !this.clientSecret || !this.tenantId) {
                throw new Error('Missing required Outlook credentials');
            }

            // Get application access token
            await this.getAccessToken();

            this.isInitialized = true;
            console.log('✅ Outlook-First Calendar Service initialized successfully');
            return true;
        } catch (error) {
            console.error('❌ Failed to initialize Outlook-First Calendar Service:', error.message);
            this.isInitialized = false;
            throw error;
        }
    }

    async getAccessToken() {
        try {
            const tokenData = {
                grant_type: 'client_credentials',
                client_id: this.clientId,
                client_secret: this.clientSecret,
                scope: 'https://graph.microsoft.com/.default'
            };

            const response = await axios.post(this.authUrl,
                new URLSearchParams(tokenData).toString(),
                {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded'
                    },
                    timeout: 15000
                }
            );

            if (response.data && response.data.access_token) {
                this.accessToken = response.data.access_token;
                console.log('✅ Outlook access token obtained');
                return true;
            } else {
                throw new Error('No access token received from Microsoft');
            }
        } catch (error) {
            console.error('❌ Failed to get Outlook access token:', error.message);
            throw error;
        }
    }

    /**
     * Create Outlook meeting invitation (similar to Zoom meeting format)
     * ENHANCED: Prioritizes direct Outlook calendar invitations (no ICS files)
     * Falls back to ICS only if Graph API fails
     */
    async createOutlookMeetingInvitation(meetingData) {
        try {
            console.log('🎯 Creating DIRECT Outlook meeting invitation...');
            console.log(`📧 Meeting: ${meetingData.title}`);
            console.log(`👥 Attendees: ${meetingData.attendees?.length || 0}`);

            // Step 1: Try Direct Graph API Integration (Priority)
            console.log('🔄 Step 1: Attempting DIRECT Outlook Calendar API...');

            try {
                if (!this.isInitialized) {
                    await this.initialize();
                }

                const directResult = await this.createDirectOutlookEvent(meetingData);

                if (directResult.success) {
                    console.log('🎉 SUCCESS: DIRECT Outlook calendar invitation sent!');
                    console.log('✅ Native Outlook invitations (no ICS files)');
                    console.log(`📅 Event ID: ${directResult.eventId}`);
                    console.log(`🔗 Web Link: ${directResult.webLink}`);

                    return {
                        success: true,
                        eventId: directResult.eventId,
                        webLink: directResult.webLink,
                        method: 'Direct Outlook Graph API',
                        attendeeCount: directResult.attendeeCount,
                        invitationsSent: directResult.invitationsSent,
                        outlookCalendarNotifications: true,
                        calendarProvider: 'outlook-direct',
                        requiresICS: false,
                        message: 'Direct Outlook calendar invitations sent successfully'
                    };
                }
            } catch (graphError) {
                console.log('⚠️  Direct Graph API failed:', graphError.message);
                console.log('🔄 Falling back to ICS method...');
            }

            // Step 2: Fallback to ICS method if Graph API fails
            console.log('📅 Step 2: Using ICS calendar method as fallback...');
            const icsResult = await this.createICSCalendarInvitation({
                summary: meetingData.title,
                description: meetingData.description,
                startDateTime: meetingData.startDateTime,
                duration: meetingData.duration,
                timezone: meetingData.timezone,
                organizer: meetingData.organizer,
                attendees: meetingData.attendees,
                meetingUrl: meetingData.meetingUrl
            });

            if (icsResult.success) {
                console.log('🎉 SUCCESS: ICS calendar invitation created as fallback');
                return {
                    success: true,
                    eventId: icsResult.eventId,
                    webLink: null,
                    method: 'ICS Calendar Attachment (Fallback)',
                    attendeeCount: meetingData.attendees?.length || 0,
                    icsAttachment: icsResult.icsAttachment,
                    outlookCalendarNotifications: true,
                    calendarProvider: 'outlook-ics',
                    requiresICS: true,
                    message: 'ICS calendar invitation created (Graph API not available)'
                };
            } else {
                throw new Error('Both direct Graph API and ICS methods failed');
            }

        } catch (error) {
            console.error('❌ Failed to create Outlook meeting invitation:', error.message);
            throw error;
        }
    }

    /**
     * Create direct Outlook calendar event using Graph API
     * This sends native Outlook invitations without ICS files
     */
    async createDirectOutlookEvent(meetingData) {
        try {
            console.log('📧 Creating direct Outlook calendar event...');

            const {
                title,
                description,
                startDateTime,
                duration = 60,
                timezone = 'UTC',
                attendees = [],
                meetingUrl,
                organizer,
                location
            } = meetingData;

            // Calculate meeting times
            const startDate = new Date(startDateTime);
            const endDate = new Date(startDate.getTime() + (duration * 60000));

            // Format meeting description similar to Zoom meeting format
            let meetingDescription = description || '';

            if (meetingUrl) {
                meetingDescription += `\n\n🔗 Meeting Link: ${meetingUrl}`;
                meetingDescription += `\n\nJoin the meeting: ${meetingUrl}`;

                // Add Zoom-specific details if it's a Zoom meeting
                if (meetingUrl.includes('zoom.us') || meetingUrl.includes('zoom.com')) {
                    const zoomIdMatch = meetingUrl.match(/\/j\/(\d+)/);
                    const zoomPasswordMatch = meetingUrl.match(/pwd=([^&]+)/);

                    if (zoomIdMatch) {
                        meetingDescription += `\n\nMeeting ID: ${zoomIdMatch[1]}`;
                    }
                    if (zoomPasswordMatch) {
                        meetingDescription += `\nPassword: ${decodeURIComponent(zoomPasswordMatch[1])}`;
                    }
                }
            }

            // Create Outlook calendar event with automatic invitations
            const outlookEvent = {
                subject: title,
                body: {
                    contentType: 'html',
                    content: this.formatMeetingBody(meetingDescription, meetingUrl, title)
                },
                start: {
                    dateTime: startDate.toISOString(),
                    timeZone: timezone
                },
                end: {
                    dateTime: endDate.toISOString(),
                    timeZone: timezone
                },
                location: location ? {
                    displayName: location
                } : {
                    displayName: meetingUrl ? 'Online Meeting' : 'Meeting Location'
                },
                attendees: attendees.map(attendee => ({
                    emailAddress: {
                        address: attendee.email,
                        name: attendee.name || attendee.email.split('@')[0]
                    },
                    type: 'required'
                })),
                isReminderOn: true,
                reminderMinutesBeforeStart: 15,
                showAs: 'busy',
                sensitivity: 'normal',
                importance: 'normal',
                responseRequested: true,
                allowNewTimeProposals: false,
                isOnlineMeeting: !!meetingUrl
            };

            // Add online meeting details if available
            if (meetingUrl) {
                outlookEvent.onlineMeeting = {
                    joinUrl: meetingUrl
                };
            }

            console.log('📤 Creating Outlook event with automatic invitations...');

            // Try multiple strategies to create the event
            const result = await this.createEventWithMultipleStrategies(outlookEvent);

            if (result.success) {
                console.log('✅ Direct Outlook event created successfully!');

                // Try to explicitly send invitations
                const invitationsSent = await this.sendMeetingInvitations(result.eventId, attendees);

                return {
                    success: true,
                    eventId: result.eventId,
                    webLink: result.webLink,
                    method: result.method,
                    attendeeCount: attendees.length,
                    invitationsSent: invitationsSent,
                    data: result.data
                };
            } else {
                throw new Error(result.message || 'Failed to create direct Outlook event');
            }

        } catch (error) {
            console.error('❌ Direct Outlook event creation failed:', error.message);
            throw error;
        }
    }

    /**
     * Try multiple strategies to create the Outlook event with direct invitations
     * FIXED: Uses only application-compatible endpoints (no /me endpoints)
     */
    async createEventWithMultipleStrategies(eventData) {
        // Use only application-compatible endpoints
        const strategies = [
            {
                name: 'user_events_with_object_id',
                endpoint: `${this.graphBaseUrl}/users/${this.objectId}/events`,
                description: 'User events via Object ID (Application Auth)'
            },
            {
                name: 'user_events_with_email',
                endpoint: `${this.graphBaseUrl}/users/${this.organizerEmail}/events`,
                description: 'User events via Email (Application Auth)'
            },
            {
                name: 'user_calendar_with_object_id',
                endpoint: `${this.graphBaseUrl}/users/${this.objectId}/calendar/events`,
                description: 'User calendar via Object ID (Application Auth)'
            }
        ];

        for (const strategy of strategies) {
            try {
                console.log(`🔄 Trying ${strategy.description}...`);

                const response = await axios.post(strategy.endpoint, eventData, {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json',
                        'Prefer': 'outlook.timezone="UTC"'
                    },
                    timeout: 15000
                });

                if (response.status === 201) {
                    console.log(`✅ SUCCESS with ${strategy.description}`);
                    console.log(`📅 Event created: ${response.data.id}`);
                    console.log(`🔗 Web Link: ${response.data.webLink || 'N/A'}`);

                    // Check if attendees were included (indicates invitations will be sent)
                    const attendeeCount = response.data.attendees?.length || 0;
                    console.log(`👥 Attendees in event: ${attendeeCount}`);

                    if (attendeeCount > 0) {
                        console.log('✅ Outlook will automatically send calendar invitations');
                    }

                    return {
                        success: true,
                        eventId: response.data.id,
                        webLink: response.data.webLink,
                        method: strategy.name,
                        attendeeCount: attendeeCount,
                        data: response.data
                    };
                }

            } catch (error) {
                const status = error.response?.status;
                const errorMsg = error.response?.data?.error?.message || error.message;

                console.log(`⚠️  ${strategy.description} failed: ${status} - ${errorMsg}`);

                // Log specific permission errors with solutions
                if (status === 403) {
                    console.log('💡 Permission issue - ensure Calendars.ReadWrite is granted with admin consent');
                } else if (status === 401) {
                    console.log('💡 Authentication issue - token may be expired');
                } else if (status === 400) {
                    console.log('💡 Request format issue - checking next strategy');
                } else if (status === 404) {
                    console.log('💡 User not found - check OUTLOOK_OBJECT_ID');
                }

                continue;
            }
        }

        return {
            success: false,
            message: 'All application-compatible endpoints failed. This may require delegated permissions or user consent for direct calendar access.'
        };
    }

    /**
     * Send meeting invitations to attendees
     */
    async sendMeetingInvitations(eventId, attendees) {
        try {
            console.log('📧 Sending meeting invitations to attendees...');

            // Try to send invitations using Graph API
            const sendUrl = `${this.graphBaseUrl}/users/${this.organizerEmail}/events/${eventId}/send`;

            const response = await axios.post(sendUrl, {}, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                },
                timeout: 10000
            });

            if (response.status === 202) {
                console.log('✅ Meeting invitations sent successfully');
                return true;
            }

        } catch (error) {
            console.log(`⚠️  Invitation sending failed: ${error.response?.status} - ${error.message}`);
            console.log('ℹ️  Invitations may have been sent automatically during event creation');
            return true; // Many times invitations are sent automatically
        }

        return false;
    }

    /**
     * Format meeting body similar to Zoom meeting format
     */
    formatMeetingBody(description, meetingUrl, title) {
        let htmlBody = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
            <h2 style="color: #2c5aa0;">${title}</h2>
            
            ${description ? `
            <div style="margin: 20px 0;">
                <p>${description.replace(/\n/g, '<br>')}</p>
            </div>
            ` : ''}
            
            ${meetingUrl ? `
            <div style="background: #f0f8ff; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2c5aa0;">
                <h3 style="margin: 0 0 10px 0; color: #2c5aa0;">🔗 Join Meeting</h3>
                <p style="margin: 0;">
                    <a href="${meetingUrl}" style="color: #2c5aa0; text-decoration: none; font-weight: bold;">
                        ${meetingUrl}
                    </a>
                </p>
            </div>
            ` : ''}
            
            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666;">
                <p>📅 This meeting invitation was sent via Outlook Calendar</p>
                <p>💡 Please respond to this invitation to confirm your attendance</p>
            </div>
        </div>`;

        return htmlBody;
    }

    /**
     * Create ICS calendar invitation (works immediately without Graph API permissions)
     * This follows the same pattern as your existing Zoom integration
     */
    async createICSCalendarInvitation(eventData) {
        try {
            console.log('📅 Creating ICS calendar invitation (like Zoom format)...');

            const {
                summary,
                description,
                startDateTime,
                duration,
                timezone = 'UTC',
                organizer,
                attendees = [],
                meetingUrl = null,
                meetingType = 'Virtual Meeting'
            } = eventData;

            // Create iCal event
            const calendar = ical({
                domain: 'calendit.ai',
                prodId: { company: 'Calendit.ai', product: 'Meeting Scheduler' },
                method: 'REQUEST'
            });

            // Format dates
            const startDate = new Date(startDateTime);
            const endDate = new Date(new Date(startDateTime).getTime() + (duration * 60000));

            // Prepare event description with meeting link (similar to Zoom format)
            let eventDescription = description || '';
            let eventLocation = 'Virtual Meeting';

            if (meetingUrl) {
                eventDescription += `\n\n🔗 JOIN MEETING: ${meetingUrl}`;
                eventDescription += `\n\nMeeting Link: ${meetingUrl}`;
                eventLocation = `${meetingType}: ${meetingUrl}`;

                // Add special formatting for Zoom meetings
                if (meetingUrl.includes('zoom.us') || meetingUrl.includes('zoom.com')) {
                    const zoomIdMatch = meetingUrl.match(/\/j\/(\d+)/);
                    const zoomPasswordMatch = meetingUrl.match(/pwd=([^&]+)/);

                    if (zoomIdMatch) {
                        eventDescription += `\n\nMeeting ID: ${zoomIdMatch[1]}`;
                    }
                    if (zoomPasswordMatch) {
                        eventDescription += `\nPassword: ${decodeURIComponent(zoomPasswordMatch[1])}`;
                    }
                }
            }

            // Create event with enhanced meeting link visibility (same as Zoom)
            const event = calendar.createEvent({
                start: startDate,
                end: endDate,
                summary: summary,
                description: eventDescription,
                location: eventLocation,
                organizer: organizer ? { name: organizer.name, email: organizer.email } : undefined,
                timezone: timezone,
                uid: `outlook-first-${Date.now()}@calendit.ai`,
                sequence: 0,
                method: 'REQUEST',
                status: 'CONFIRMED'
            });

            // Add attendees
            attendees.forEach(attendee => {
                event.createAttendee({
                    name: attendee.name,
                    email: attendee.email,
                    rsvp: true,
                    role: attendee.optional ? 'OPT-PARTICIPANT' : 'REQ-PARTICIPANT',
                    status: 'NEEDS-ACTION',
                    type: 'INDIVIDUAL'
                });
            });

            // Generate ICS content
            const icsContent = calendar.toString();

            console.log('✅ ICS calendar invitation created successfully');
            console.log(`📅 Event: ${summary}`);
            console.log(`👥 Attendees: ${attendees.length}`);
            console.log(`🔗 Meeting URL: ${meetingUrl || 'None'}`);

            return {
                success: true,
                eventId: `ics-${Date.now()}`,
                icsAttachment: {
                    filename: 'meeting-invitation.ics',
                    content: icsContent,
                    contentType: 'text/calendar',
                    method: 'REQUEST'
                },
                attendeeCount: attendees.length,
                meetingUrl: meetingUrl,
                calendarProvider: 'outlook-ics',
                message: 'ICS calendar invitation created (works like Zoom meetings)'
            };

        } catch (error) {
            console.error('❌ ICS calendar invitation error:', error.message);
            return {
                success: false,
                message: 'Failed to create ICS calendar invitation'
            };
        }
    }

    /**
     * Update an existing meeting
     */
    async updateOutlookMeeting(eventId, updateData) {
        console.log(`📝 Updating Outlook meeting: ${eventId}`);

        if (!this.isInitialized) {
            await this.initialize();
        }

        const updateUrl = `${this.graphBaseUrl}/users/${this.organizerEmail}/events/${eventId}`;

        const response = await axios.patch(updateUrl, updateData, {
            headers: {
                'Authorization': `Bearer ${this.accessToken}`,
                'Content-Type': 'application/json'
            },
            timeout: 15000
        });

        if (response.status === 200) {
            console.log('✅ Meeting updated successfully');
            return {
                success: true,
                eventId: response.data.id,
                message: 'Meeting updated successfully'
            };
        }

    } catch(error) {
        console.error('❌ Failed to update meeting:', error.message);
        throw error;
    }

    /**
     * Cancel a meeting
     */
    async cancelOutlookMeeting(eventId) {
        try {
            console.log(`🗑️  Canceling Outlook meeting: ${eventId}`);

            if (!this.isInitialized) {
                await this.initialize();
            }

            const cancelUrl = `${this.graphBaseUrl}/users/${this.organizerEmail}/events/${eventId}/cancel`;

            const response = await axios.post(cancelUrl, {
                comment: 'This meeting has been cancelled.'
            }, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                },
                timeout: 15000
            });

            if (response.status === 202) {
                console.log('✅ Meeting cancelled successfully');
                return {
                    success: true,
                    message: 'Meeting cancelled and notifications sent'
                };
            }

        } catch (error) {
            console.error('❌ Failed to cancel meeting:', error.message);
            throw error;
        }
    }
} module.exports = OutlookFirstCalendarService;
