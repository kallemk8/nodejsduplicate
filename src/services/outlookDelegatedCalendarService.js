/**
 * Outlook Calendar Service with Delegated Authentication
 * This version uses the proper OAuth flow for direct calendar access
 */

const axios = require('axios');
const ical = require('ical-generator').default;

class OutlookDelegatedCalendarService {
    constructor() {
        this.isInitialized = false;
        this.accessToken = null;
        this.refreshToken = null;
        this.clientId = process.env.OUTLOOK_CLIENT_ID;
        this.clientSecret = process.env.OUTLOOK_CLIENT_SECRET;
        this.tenantId = process.env.OUTLOOK_TENANT_ID;
        this.redirectUri = process.env.OUTLOOK_REDIRECT_URI || 'http://localhost:3000/auth/outlook/callback';
        this.organizerEmail = process.env.EMAIL_FROM || 'noreply@calendit.ai';

        // Microsoft Graph API endpoints
        this.graphBaseUrl = 'https://graph.microsoft.com/v1.0';
        this.authUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0`;

        console.log('🎯 Outlook Delegated Calendar Service initialized');
    }

    /**
     * Get authorization URL for user consent
     */
    getAuthorizationUrl() {
        const scopes = [
            'https://graph.microsoft.com/Calendars.ReadWrite',
            'https://graph.microsoft.com/User.Read',
            'https://graph.microsoft.com/Mail.Send',
            'offline_access'
        ].join(' ');

        const authUrl = `${this.authUrl}/authorize?` +
            `client_id=${this.clientId}&` +
            `response_type=code&` +
            `redirect_uri=${encodeURIComponent(this.redirectUri)}&` +
            `scope=${encodeURIComponent(scopes)}&` +
            `response_mode=query`;

        return authUrl;
    }

    /**
     * Exchange authorization code for access token
     */
    async exchangeCodeForToken(authorizationCode) {
        try {
            const tokenData = {
                grant_type: 'authorization_code',
                client_id: this.clientId,
                client_secret: this.clientSecret,
                code: authorizationCode,
                redirect_uri: this.redirectUri,
                scope: 'https://graph.microsoft.com/Calendars.ReadWrite https://graph.microsoft.com/User.Read https://graph.microsoft.com/Mail.Send offline_access'
            };

            const response = await axios.post(`${this.authUrl}/token`, new URLSearchParams(tokenData), {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 15000
            });

            if (response.data?.access_token) {
                this.accessToken = response.data.access_token;
                this.refreshToken = response.data.refresh_token;

                console.log('✅ Successfully obtained delegated access token');
                return {
                    success: true,
                    accessToken: this.accessToken,
                    refreshToken: this.refreshToken,
                    expiresIn: response.data.expires_in
                };
            }

            throw new Error('No access token received');

        } catch (error) {
            console.error('❌ Token exchange failed:', error.response?.data || error.message);
            throw error;
        }
    }

    /**
     * Refresh access token using refresh token
     */
    async refreshAccessToken() {
        if (!this.refreshToken) {
            throw new Error('No refresh token available');
        }

        try {
            const tokenData = {
                grant_type: 'refresh_token',
                client_id: this.clientId,
                client_secret: this.clientSecret,
                refresh_token: this.refreshToken
            };

            const response = await axios.post(`${this.authUrl}/token`, new URLSearchParams(tokenData), {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 15000
            });

            if (response.data?.access_token) {
                this.accessToken = response.data.access_token;
                if (response.data.refresh_token) {
                    this.refreshToken = response.data.refresh_token;
                }

                console.log('✅ Access token refreshed successfully');
                return true;
            }

            throw new Error('Token refresh failed');

        } catch (error) {
            console.error('❌ Token refresh failed:', error.response?.data || error.message);
            throw error;
        }
    }

    /**
     * Create Outlook calendar event with delegated permissions
     */
    async createDirectOutlookEvent(meetingData) {
        try {
            if (!this.accessToken) {
                throw new Error('No access token available. User needs to authenticate first.');
            }

            console.log('🎯 Creating direct Outlook calendar event with delegated auth...');

            const outlookEvent = {
                subject: meetingData.title,
                body: {
                    contentType: 'html',
                    content: this.formatMeetingBody(meetingData.description, meetingData.meetingUrl, meetingData.title)
                },
                start: {
                    dateTime: new Date(meetingData.startDateTime).toISOString(),
                    timeZone: meetingData.timezone || 'UTC'
                },
                end: {
                    dateTime: new Date(new Date(meetingData.startDateTime).getTime() + (meetingData.duration * 60000)).toISOString(),
                    timeZone: meetingData.timezone || 'UTC'
                },
                attendees: (meetingData.attendees || []).map(attendee => ({
                    emailAddress: {
                        address: attendee.email,
                        name: attendee.name || attendee.email.split('@')[0]
                    },
                    type: 'required'
                })),
                isReminderOn: true,
                reminderMinutesBeforeStart: 15,
                allowNewTimeProposals: false
            };

            // Use /me/events endpoint with delegated permissions
            const endpoint = `${this.graphBaseUrl}/me/events`;

            const response = await axios.post(endpoint, outlookEvent, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                },
                timeout: 15000
            });

            if (response.status === 201) {
                console.log('🎉 SUCCESS: Direct Outlook calendar event created!');

                return {
                    success: true,
                    eventId: response.data.id,
                    webLink: response.data.webLink,
                    method: 'Direct Outlook Graph API (Delegated)',
                    attendeeCount: response.data.attendees?.length || 0,
                    calendarProvider: 'outlook-delegated',
                    requiresICS: false,
                    outlookEventData: response.data
                };
            }

            throw new Error(`Unexpected response status: ${response.status}`);

        } catch (error) {
            console.error('❌ Direct Outlook event creation failed:', error.response?.data || error.message);

            // Check if token needs refresh
            if (error.response?.status === 401 && this.refreshToken) {
                console.log('🔄 Attempting to refresh access token...');
                try {
                    await this.refreshAccessToken();
                    // Retry the request with new token
                    return await this.createDirectOutlookEvent(meetingData);
                } catch (refreshError) {
                    console.error('❌ Token refresh failed:', refreshError.message);
                }
            }

            throw error;
        }
    }

    /**
     * Main method - tries direct API, falls back to ICS
     */
    async createOutlookMeetingInvitation(meetingData) {
        try {
            console.log('🎯 Creating Outlook meeting invitation...');

            // Try direct API first if we have an access token
            if (this.accessToken) {
                try {
                    const directResult = await this.createDirectOutlookEvent(meetingData);
                    if (directResult.success) {
                        console.log('🎉 SUCCESS: Direct Outlook calendar event created!');
                        return directResult;
                    }
                } catch (directError) {
                    console.log('⚠️ Direct API failed, falling back to ICS method...');
                    console.log('Error:', directError.message);
                }
            } else {
                console.log('⚠️ No access token available, using ICS method...');
            }

            // Fallback to ICS method (always works)
            console.log('📅 Using ICS calendar invitation method...');
            const icsResult = await this.createICSCalendarInvitation(meetingData);

            if (icsResult.success) {
                return {
                    success: true,
                    eventId: icsResult.eventId,
                    webLink: null,
                    method: 'Outlook ICS Calendar (Fallback)',
                    attendeeCount: meetingData.attendees?.length || 0,
                    icsAttachment: icsResult.icsAttachment,
                    calendarProvider: 'outlook-ics',
                    requiresICS: true,
                    authorizationUrl: this.getAuthorizationUrl() // Provide auth URL for setup
                };
            }

            throw new Error('Both direct API and ICS methods failed');

        } catch (error) {
            console.error('❌ Outlook meeting invitation failed:', error.message);
            throw error;
        }
    }

    /**
     * Create ICS calendar invitation (fallback method)
     */
    async createICSCalendarInvitation(meetingData) {
        try {
            console.log('📅 Creating ICS calendar invitation...');

            const {
                title,
                description,
                startDateTime,
                duration = 30,
                timezone = 'UTC',
                organizer,
                attendees = [],
                meetingUrl
            } = meetingData;

            const calendar = ical({
                domain: 'calendit.ai',
                prodId: { company: 'Calendit.ai', product: 'Meeting Scheduler' },
                method: 'REQUEST'
            });

            const startDate = new Date(startDateTime);
            const endDate = new Date(startDate.getTime() + (duration * 60000));

            let eventDescription = description || '';
            let eventLocation = 'Virtual Meeting';

            if (meetingUrl) {
                eventDescription += `\n\n🔗 JOIN MEETING: ${meetingUrl}`;
                eventDescription += `\n\nMeeting Link: ${meetingUrl}`;
                eventLocation = `Online Meeting: ${meetingUrl}`;
            }

            const event = calendar.createEvent({
                start: startDate,
                end: endDate,
                summary: title,
                description: eventDescription,
                location: eventLocation,
                organizer: organizer ? {
                    name: organizer.name,
                    email: organizer.email
                } : {
                    name: 'Meeting Organizer',
                    email: this.organizerEmail
                },
                timezone: timezone,
                uid: `outlook-delegated-${Date.now()}@calendit.ai`,
                sequence: 0,
                method: 'REQUEST',
                status: 'CONFIRMED'
            });

            attendees.forEach(attendee => {
                event.createAttendee({
                    name: attendee.name || attendee.email.split('@')[0],
                    email: attendee.email,
                    rsvp: true,
                    role: 'REQ-PARTICIPANT',
                    status: 'NEEDS-ACTION',
                    type: 'INDIVIDUAL'
                });
            });

            const icsContent = calendar.toString();

            console.log('✅ ICS calendar invitation created');
            return {
                success: true,
                eventId: `outlook-delegated-${Date.now()}`,
                icsAttachment: {
                    filename: 'meeting-invitation.ics',
                    content: icsContent,
                    contentType: 'text/calendar',
                    method: 'REQUEST'
                },
                attendeeCount: attendees.length,
                meetingUrl: meetingUrl
            };

        } catch (error) {
            console.error('❌ ICS calendar invitation error:', error.message);
            return { success: false };
        }
    }

    /**
     * Format meeting body for Outlook
     */
    formatMeetingBody(description, meetingUrl, title) {
        let html = `<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">`;
        html += `<h2 style="color: #2c5aa0;">${title}</h2>`;

        if (description) {
            html += `<div style="margin: 20px 0;"><p>${description.replace(/\n/g, '<br>')}</p></div>`;
        }

        if (meetingUrl) {
            html += `<div style="background: #f0f8ff; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2c5aa0;">`;
            html += `<h3 style="margin: 0 0 10px 0; color: #2c5aa0;">🔗 Join Meeting</h3>`;
            html += `<p style="margin: 0;"><a href="${meetingUrl}" style="color: #2c5aa0; text-decoration: none; font-weight: bold;">${meetingUrl}</a></p>`;
            html += `</div>`;
        }

        html += `<div style="margin-top: 30px; font-size: 12px; color: #666;">`;
        html += `<p>📅 This meeting invitation was sent via Outlook Calendar</p>`;
        html += `</div></div>`;

        return html;
    }

    /**
     * Set access token manually (if you have it from elsewhere)
     */
    setAccessToken(accessToken, refreshToken = null) {
        this.accessToken = accessToken;
        if (refreshToken) {
            this.refreshToken = refreshToken;
        }
        console.log('✅ Access token set manually');
    }
}

module.exports = OutlookDelegatedCalendarService;
