/**
 * Microsoft Outlook Calendar Service - Direct Integration
 * Provides direct Outlook Calendar integration using Microsoft Graph API
 */

const axios = require('axios');
const ical = require('ical-generator').default;
const { v4: uuidv4 } = require('uuid');

class OutlookCalendarService {
    constructor() {
        this.isInitialized = false;
        this.accessToken = null;
        this.clientId = process.env.OUTLOOK_CLIENT_ID;
        this.clientSecret = process.env.OUTLOOK_CLIENT_SECRET;
        this.tenantId = process.env.OUTLOOK_TENANT_ID || 'common';

        // Microsoft Graph API endpoints
        this.graphBaseUrl = 'https://graph.microsoft.com/v1.0';
        this.authUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;
    }

    async initialize() {
        try {
            console.log('📅 Initializing Outlook Calendar Service...');

            if (!this.clientId || !this.clientSecret) {
                console.warn('⚠️ Outlook credentials not configured. Using fallback mode.');
                this.isInitialized = false;
                return false;
            }

            // Get application access token for service-to-service calls
            await this.getApplicationAccessToken();

            this.isInitialized = true;
            console.log('✅ Outlook Calendar Service initialized successfully');
            return true;
        } catch (error) {
            console.error('❌ Failed to initialize Outlook Calendar Service:', error.message);
            this.isInitialized = false;
            return false;
        }
    }

    async getApplicationAccessToken() {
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
                    timeout: 10000
                }
            );

            if (response.data && response.data.access_token) {
                this.accessToken = response.data.access_token;
                console.log('✅ Outlook access token obtained successfully');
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
     * Create a calendar event with Zoom integration and notifications
     */
    async createCalendarEventWithZoomAndNotifications(eventData) {
        try {
            console.log('📅 Creating Outlook Calendar event with notifications...');

            if (!this.isInitialized) {
                console.log('⚠️ Outlook service not initialized, attempting to initialize...');
                const initialized = await this.initialize();
                if (!initialized) {
                    return this.createFallbackInvitation(eventData);
                }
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

            // Format dates for Outlook
            const startDate = new Date(startDateTime);
            const endDate = new Date(new Date(startDateTime).getTime() + (duration * 60000));

            // Prepare enhanced event description with meeting link
            let eventDescription = description || '';
            let eventLocation = 'Virtual Meeting';

            if (meetingUrl) {
                // Enhanced meeting information in description
                eventDescription += `\n\n🎥 JOIN MEETING: ${meetingUrl}`;
                eventDescription += `\n\nMeeting Link: ${meetingUrl}`;
                eventLocation = `${meetingType}: ${meetingUrl}`;

                // Add Zoom meeting details if available
                if (zoomMeeting) {
                    if (zoomMeeting.id) {
                        eventDescription += `\n\nMeeting ID: ${zoomMeeting.id}`;
                    }
                    if (zoomMeeting.password) {
                        eventDescription += `\nPassword: ${zoomMeeting.password}`;
                    }
                }
            }

            // Create Outlook calendar event
            const outlookEvent = {
                subject: summary,
                body: {
                    contentType: 'html',
                    content: this.formatDescriptionForOutlook(eventDescription, meetingUrl, zoomMeeting)
                },
                start: {
                    dateTime: startDate.toISOString(),
                    timeZone: timezone
                },
                end: {
                    dateTime: endDate.toISOString(),
                    timeZone: timezone
                },
                location: {
                    displayName: eventLocation
                },
                attendees: attendees.map(attendee => ({
                    emailAddress: {
                        address: attendee.email,
                        name: attendee.name || attendee.email
                    },
                    type: 'required'
                })),
                organizer: organizer ? {
                    emailAddress: {
                        address: organizer.email,
                        name: organizer.name || organizer.email
                    }
                } : undefined,
                isReminderOn: true,
                reminderMinutesBeforeStart: 15,
                showAs: 'busy',
                sensitivity: 'normal',
                categories: ['Meeting'],
                isOnlineMeeting: !!meetingUrl,
                onlineMeetingProvider: meetingUrl?.includes('zoom') ? 'teamsForBusiness' :
                    meetingUrl?.includes('meet.google.com') ? 'teamsForBusiness' : 'teamsForBusiness'
            };

            // Add online meeting details if available
            if (meetingUrl) {
                outlookEvent.onlineMeeting = {
                    joinUrl: meetingUrl
                };
            }

            // Create the event in Outlook Calendar
            const eventResponse = await this.createOutlookEvent(outlookEvent, organizer?.email);

            if (eventResponse && eventResponse.success) {
                console.log('✅ Outlook Calendar event created successfully');
                console.log(`📅 Event ID: ${eventResponse.eventId}`);

                // Send calendar invitations to attendees
                const notificationsSent = await this.sendCalendarNotifications(
                    eventResponse.eventId,
                    attendees,
                    organizer?.email
                );

                return {
                    success: true,
                    eventId: eventResponse.eventId,
                    attendeeCount: attendees.length,
                    outlookCalendarNotifications: notificationsSent,
                    meetingUrl: meetingUrl,
                    calendarProvider: 'outlook',
                    message: 'Outlook Calendar event created with notifications'
                };
            } else {
                console.log('⚠️ Failed to create Outlook event, falling back to ICS...');
                return this.createFallbackInvitation(eventData);
            }

        } catch (error) {
            console.error('❌ Outlook Calendar event creation failed:', error.message);
            console.log('⚠️ Falling back to ICS attachment...');
            return this.createFallbackInvitation(eventData);
        }
    }

    async createOutlookEvent(eventData, organizerEmail) {
        try {
            if (!organizerEmail) {
                organizerEmail = process.env.ORGANIZER_EMAIL || process.env.EMAIL_FROM;
            }

            // Strategy 1: Try user-specific calendar access
            let endpoint = `${this.graphBaseUrl}/users/${organizerEmail}/events`;

            try {
                console.log(`📅 Attempting to create event in ${organizerEmail}'s calendar...`);
                const response = await axios.post(endpoint, eventData, {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 15000
                });

                if (response.status === 201) {
                    console.log('✅ Successfully created Outlook calendar event via user calendar');
                    return {
                        success: true,
                        eventId: response.data.id,
                        webLink: response.data.webLink,
                        method: 'user_calendar',
                        data: response.data
                    };
                }
            } catch (userCalendarError) {
                console.warn(`⚠️ User calendar access failed (${userCalendarError.response?.status}): ${userCalendarError.message}`);

                // Strategy 2: Try alternative approaches based on error type
                if (userCalendarError.response?.status === 403) {
                    console.log('🔄 Attempting alternative Outlook integration methods...');

                    // Strategy 2a: Try shared mailbox approach
                    try {
                        console.log('📧 Trying shared mailbox approach...');
                        const sharedEndpoint = `${this.graphBaseUrl}/me/calendars/primary/events`;

                        const sharedResponse = await axios.post(sharedEndpoint, eventData, {
                            headers: {
                                'Authorization': `Bearer ${this.accessToken}`,
                                'Content-Type': 'application/json'
                            },
                            timeout: 15000
                        });

                        if (sharedResponse.status === 201) {
                            console.log('✅ Successfully created event via shared mailbox');
                            return {
                                success: true,
                                eventId: sharedResponse.data.id,
                                webLink: sharedResponse.data.webLink,
                                method: 'shared_mailbox',
                                data: sharedResponse.data
                            };
                        }
                    } catch (sharedError) {
                        console.warn(`⚠️ Shared mailbox approach failed: ${sharedError.message}`);
                    }

                    // Strategy 2b: Try service account approach
                    try {
                        console.log('🔐 Trying service account approach...');
                        const serviceEndpoint = `${this.graphBaseUrl}/me/events`;

                        const serviceResponse = await axios.post(serviceEndpoint, eventData, {
                            headers: {
                                'Authorization': `Bearer ${this.accessToken}`,
                                'Content-Type': 'application/json'
                            },
                            timeout: 15000
                        });

                        if (serviceResponse.status === 201) {
                            console.log('✅ Successfully created event via service account');
                            return {
                                success: true,
                                eventId: serviceResponse.data.id,
                                webLink: serviceResponse.data.webLink,
                                method: 'service_account',
                                data: serviceResponse.data
                            };
                        }
                    } catch (serviceError) {
                        console.warn(`⚠️ Service account approach failed: ${serviceError.message}`);
                    }

                    // Strategy 2c: Create event with send invitation flag
                    try {
                        console.log('📨 Trying event creation with automatic invitations...');
                        const inviteEventData = {
                            ...eventData,
                            responseRequested: true,
                            allowNewTimeProposals: false
                        };

                        const inviteResponse = await axios.post(endpoint, inviteEventData, {
                            headers: {
                                'Authorization': `Bearer ${this.accessToken}`,
                                'Content-Type': 'application/json',
                                'Prefer': 'outlook.timezone="UTC"'
                            },
                            timeout: 15000
                        });

                        if (inviteResponse.status === 201) {
                            console.log('✅ Successfully created event with automatic invitations');

                            // Try to send invitations immediately
                            try {
                                const sendUrl = `${this.graphBaseUrl}/users/${organizerEmail}/events/${inviteResponse.data.id}/send`;
                                await axios.post(sendUrl, {}, {
                                    headers: {
                                        'Authorization': `Bearer ${this.accessToken}`,
                                        'Content-Type': 'application/json'
                                    },
                                    timeout: 10000
                                });
                                console.log('📧 Outlook calendar invitations sent successfully');
                            } catch (sendError) {
                                console.warn('⚠️ Could not send invitations automatically:', sendError.message);
                            }

                            return {
                                success: true,
                                eventId: inviteResponse.data.id,
                                webLink: inviteResponse.data.webLink,
                                method: 'event_with_invitations',
                                data: inviteResponse.data
                            };
                        }
                    } catch (inviteError) {
                        console.warn(`⚠️ Event with invitations approach failed: ${inviteError.message}`);
                    }
                }

                // If all strategies fail, throw the original error
                throw userCalendarError;
            }

            return { success: false, message: 'Failed to create Outlook event' };
        } catch (error) {
            console.error('❌ All Outlook API strategies failed:', error.response?.data || error.message);

            // Provide detailed error information for troubleshooting
            const errorDetails = {
                success: false,
                requiresICS: true,
                message: `Outlook API error: ${error.message}`,
                error_code: error.response?.status,
                error_details: error.response?.data,
                suggested_solutions: []
            };

            // Add specific suggestions based on error type
            if (error.response?.status === 403) {
                errorDetails.suggested_solutions.push(
                    'Configure Azure AD Application Permissions: Calendars.ReadWrite.Shared, Mail.Send, User.Read.All',
                    'Grant admin consent for the permissions in Azure Portal',
                    'Ensure the organizer email exists in the Azure AD tenant',
                    'Consider using a service account with proper calendar permissions'
                );
            } else if (error.response?.status === 404) {
                errorDetails.suggested_solutions.push(
                    'Verify the organizer email exists in the Azure AD tenant',
                    'Check if the email address is correctly formatted',
                    'Ensure the user has an Exchange Online license'
                );
            } else if (error.response?.status === 401) {
                errorDetails.suggested_solutions.push(
                    'Check if the access token is valid and not expired',
                    'Verify Azure AD application credentials',
                    'Ensure proper OAuth2 flow configuration'
                );
            }

            return errorDetails;
        }
    } async sendCalendarNotifications(eventId, attendees, organizerEmail) {
        try {
            console.log('📧 Sending Outlook Calendar notifications...');

            if (!eventId || !attendees.length) {
                return false;
            }

            // Get the event to send notifications
            const endpoint = `${this.graphBaseUrl}/users/${organizerEmail}/events/${eventId}`;

            // Update the event to send notifications
            const updateData = {
                attendees: attendees.map(attendee => ({
                    emailAddress: {
                        address: attendee.email,
                        name: attendee.name || attendee.email
                    },
                    type: 'required'
                }))
            };

            await axios.patch(endpoint, updateData, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                }
            });

            console.log(`✅ Outlook Calendar notifications sent to ${attendees.length} attendees`);
            return true;
        } catch (error) {
            console.error('❌ Failed to send Outlook Calendar notifications:', error.message);
            return false;
        }
    }

    formatDescriptionForOutlook(description, meetingUrl, zoomMeeting) {
        let html = `<div style="font-family: Arial, sans-serif;">`;

        if (description) {
            html += `<p>${description.replace(/\n/g, '<br>')}</p>`;
        }

        if (meetingUrl) {
            html += `<hr style="margin: 20px 0;">`;
            html += `<h3 style="color: #0078d4;">🎥 Join the Meeting</h3>`;
            html += `<p style="font-size: 16px;"><strong>Meeting Link:</strong></p>`;
            html += `<p><a href="${meetingUrl}" style="color: #0078d4; font-weight: bold;">${meetingUrl}</a></p>`;

            if (zoomMeeting) {
                if (zoomMeeting.id) {
                    html += `<p><strong>Meeting ID:</strong> ${zoomMeeting.id}</p>`;
                }
                if (zoomMeeting.password) {
                    html += `<p><strong>Password:</strong> ${zoomMeeting.password}</p>`;
                }
            }
        }

        html += `</div>`;
        return html;
    }

    /**
     * Create fallback invitation when Outlook API is not available
     */
    createFallbackInvitation(eventData) {
        try {
            console.log('📅 Creating ICS fallback invitation...');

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
                zoomMeeting = null
            } = eventData;

            // Create iCal event
            const calendar = ical({
                domain: 'calendit.ai',
                prodId: { company: 'Calendit.ai', product: 'Meeting Scheduler' }
            });

            // Format dates
            const startDate = new Date(startDateTime);
            const endDate = new Date(new Date(startDateTime).getTime() + (duration * 60000));

            // Prepare event description with meeting link if available
            let eventDescription = description || '';
            let eventLocation = 'Virtual Meeting';

            if (meetingUrl) {
                // Enhanced meeting link visibility
                eventDescription += `\n\n🎥 JOIN MEETING: ${meetingUrl}`;
                eventDescription += `\n\nMeeting Link: ${meetingUrl}`;
                eventLocation = `${meetingType}: ${meetingUrl}`;

                // Add Zoom meeting details if available
                if (zoomMeeting) {
                    if (zoomMeeting.id) {
                        eventDescription += `\n\nMeeting ID: ${zoomMeeting.id}`;
                    }
                    if (zoomMeeting.password) {
                        eventDescription += `\nPassword: ${zoomMeeting.password}`;
                    }
                }
            }

            // Create event with enhanced meeting link visibility
            const event = calendar.createEvent({
                start: startDate,
                end: endDate,
                summary: summary,
                description: eventDescription,
                location: eventLocation,
                organizer: organizer ? { name: organizer.name, email: organizer.email } : undefined,
                timezone: timezone,
                uid: uuidv4(),
                sequence: 0,
                method: 'REQUEST'
            });

            // Add attendees
            attendees.forEach(attendee => {
                event.createAttendee({
                    name: attendee.name,
                    email: attendee.email,
                    rsvp: true,
                    role: attendee.optional ? 'OPT-PARTICIPANT' : 'REQ-PARTICIPANT'
                });
            });

            // Generate ICS content
            const icsContent = calendar.toString();

            return {
                success: false,
                icsAttachment: {
                    filename: 'meeting-invitation.ics',
                    content: icsContent,
                    contentType: 'text/calendar'
                },
                attendeeCount: attendees.length,
                meetingUrl: meetingUrl,
                calendarProvider: 'ics',
                message: 'Using ICS attachment as fallback for calendar invitation'
            };
        } catch (error) {
            console.error('❌ Fallback invitation error:', error.message);
            return {
                success: false,
                message: 'Failed to create calendar invitation'
            };
        }
    }

    /**
     * Alternative method for better compatibility
     */
    async createEventWithGuaranteedNotifications(eventData) {
        return await this.createCalendarEventWithZoomAndNotifications(eventData);
    }

    /**
     * Method for creating calendar events with invitations
     */
    async createCalendarEventWithInvitations(eventData) {
        return await this.createCalendarEventWithZoomAndNotifications(eventData);
    }
}

module.exports = OutlookCalendarService;
