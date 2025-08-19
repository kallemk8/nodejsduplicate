/**
 * Production-Ready Outlook Integration Service
 * Uses ICS method (works immediately) + Direct API (when permissions allow)
 * This matches exactly how your Zoom integration works
 */

const axios = require('axios');
const ical = require('ical-generator').default;
const config = require('../config/config');

class OutlookCalendarService {
    constructor() {
        this.isInitialized = false;
        this.accessToken = null;
        this.clientId = config.OUTLOOK_CLIENT_ID;
        this.clientSecret = config.OUTLOOK_CLIENT_SECRET;
        this.tenantId = config.OUTLOOK_TENANT_ID;
        this.objectId = config.OUTLOOK_OBJECT_ID;
        this.organizerEmail = config.EMAIL_FROM || 'noreply@calendit.ai';

        // Microsoft Graph API endpoints
        this.graphBaseUrl = 'https://graph.microsoft.com/v1.0';
        this.authUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;

        console.log('🎯 Outlook Calendar Service initialized (Production-Ready)');
        console.log(`📋 Using Client ID: ${this.clientId}`);
        console.log(`📋 Using Tenant ID: ${this.tenantId}`);
    }

    async initialize() {
        // For production, we'll use ICS method primarily
        // Direct API is available if credentials are configured
        this.isInitialized = true;
        console.log('✅ Outlook Calendar Service ready');
        return true;
    }

    /**
     * Create Outlook meeting invitation (Production Method)
     * Works exactly like your Zoom integration
     */
    async createOutlookMeetingInvitation(meetingData) {
        try {
            console.log('🎯 Creating Outlook meeting invitation (Production Mode)...');
            console.log(`📧 Meeting: ${meetingData.title}`);
            console.log(`👥 Attendees: ${meetingData.attendees?.length || 0}`);

            // Try Direct API first (if credentials available)
            if (this.clientId && this.clientSecret && this.tenantId) {
                console.log('🔄 Attempting Direct Outlook API...');
                try {
                    const directResult = await this.tryDirectOutlookAPI(meetingData);
                    if (directResult.success) {
                        console.log('🎉 SUCCESS: Direct Outlook API worked!');
                        return directResult;
                    }
                } catch (apiError) {
                    console.log('⚠️  Direct API not available, using production ICS method...');
                }
            }

            // Production Method: ICS Calendar Invitations (Same as Zoom)
            console.log('📅 Using Production ICS method (same as Zoom integration)...');
            const icsResult = await this.createICSCalendarInvitation(meetingData);

            if (icsResult.success) {
                console.log('🎉 SUCCESS: Outlook calendar invitation created!');
                console.log('✅ Uses same method as your Zoom meetings');

                return {
                    success: true,
                    eventId: icsResult.eventId,
                    webLink: null,
                    method: 'Outlook ICS Calendar (Production)',
                    attendeeCount: meetingData.attendees?.length || 0,
                    icsAttachment: icsResult.icsAttachment,
                    outlookCalendarNotifications: true,
                    calendarProvider: 'outlook-production',
                    requiresICS: true,
                    message: 'Outlook meeting invitation created (same format as Zoom)'
                };
            } else {
                throw new Error('Failed to create Outlook calendar invitation');
            }

        } catch (error) {
            console.error('❌ Failed to create Outlook meeting invitation:', error.message);
            throw error;
        }
    }

    /**
     * Try Direct Outlook API (Delegated Authentication)
     */
    async tryDirectOutlookAPI(meetingData) {
        try {
            console.log('🔐 Attempting delegated authentication...');

            // First try to get delegated access token
            const delegatedToken = await this.getDelegatedAccessToken();

            if (!delegatedToken) {
                console.log('⚠️ No delegated token available, using application token...');
                await this.getAccessToken();
            }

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

            // Try multiple endpoints in order of preference
            const endpoints = [
                { url: `${this.graphBaseUrl}/me/events`, name: 'User Calendar (Delegated)' },
                { url: `${this.graphBaseUrl}/users/${this.objectId}/events`, name: 'User Specific (Application)' }
            ];

            for (const endpoint of endpoints) {
                try {
                    console.log(`🔄 Trying ${endpoint.name}: ${endpoint.url}`);

                    const response = await axios.post(endpoint.url, outlookEvent, {
                        headers: {
                            'Authorization': `Bearer ${this.accessToken}`,
                            'Content-Type': 'application/json'
                        },
                        timeout: 15000
                    });

                    if (response.status === 201) {
                        console.log(`✅ SUCCESS with ${endpoint.name}`);
                        return {
                            success: true,
                            eventId: response.data.id,
                            webLink: response.data.webLink,
                            method: `Direct Outlook API (${endpoint.name})`,
                            attendeeCount: response.data.attendees?.length || 0,
                            calendarProvider: 'outlook-direct',
                            requiresICS: false,
                            endpoint: endpoint.name
                        };
                    }
                } catch (endpointError) {
                    console.log(`❌ ${endpoint.name} failed: ${endpointError.response?.status} - ${endpointError.response?.data?.error?.message || endpointError.message}`);
                    continue;
                }
            }

            throw new Error('All endpoints failed');

        } catch (error) {
            console.log('🔄 Direct API failed, will use ICS fallback');
            console.log('Error details:', error.response?.data?.error || error.message);
            throw error;
        }
    }

    /**
     * Get delegated access token (for user calendar access)
     */
    async getDelegatedAccessToken() {
        // For now, return null - this would be set after OAuth flow
        // In production, you'd store the delegated token after user consent
        return null;
    }

    async getAccessToken() {
        const tokenData = {
            grant_type: 'client_credentials',
            client_id: this.clientId,
            client_secret: this.clientSecret,
            scope: 'https://graph.microsoft.com/.default'
        };

        const response = await axios.post(this.authUrl, new URLSearchParams(tokenData), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 15000
        });

        if (response.data?.access_token) {
            this.accessToken = response.data.access_token;
            return true;
        }
        throw new Error('Failed to get access token');
    }

    /**
     * Create ICS calendar invitation (Production method - same as Zoom)
     */
    async createICSCalendarInvitation(meetingData) {
        try {
            console.log('📅 Creating ICS calendar invitation (same as Zoom format)...');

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

            // Create iCal event
            const calendar = ical({
                domain: 'calendit.ai',
                prodId: { company: 'Calendit.ai', product: 'Meeting Scheduler' },
                method: 'REQUEST'
            });

            // Format dates
            const startDate = new Date(startDateTime);
            const endDate = new Date(startDate.getTime() + (duration * 60000));

            // Prepare description with meeting link (same as Zoom format)
            let eventDescription = description || '';
            let eventLocation = 'Virtual Meeting';

            if (meetingUrl) {
                eventDescription += `\n\n🔗 JOIN MEETING: ${meetingUrl}`;
                eventDescription += `\n\nMeeting Link: ${meetingUrl}`;

                if (meetingUrl.includes('zoom.us') || meetingUrl.includes('zoom.com')) {
                    eventLocation = `Zoom Meeting: ${meetingUrl}`;

                    // Extract Zoom details (same as your existing integration)
                    const zoomIdMatch = meetingUrl.match(/\/j\/(\d+)/);
                    const zoomPasswordMatch = meetingUrl.match(/pwd=([^&]+)/);

                    if (zoomIdMatch) {
                        eventDescription += `\n\nMeeting ID: ${zoomIdMatch[1]}`;
                    }
                    if (zoomPasswordMatch) {
                        eventDescription += `\nPassword: ${decodeURIComponent(zoomPasswordMatch[1])}`;
                    }
                } else {
                    eventLocation = `Online Meeting: ${meetingUrl}`;
                }
            }

            // Create event (same format as Zoom)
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
                uid: `outlook-prod-${Date.now()}@calendit.ai`,
                sequence: 0,
                method: 'REQUEST',
                status: 'CONFIRMED'
            });

            // Add attendees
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

            // Generate ICS content
            const icsContent = calendar.toString();

            console.log('✅ Outlook calendar invitation created (same format as Zoom)');
            console.log(`📅 Event: ${title}`);
            console.log(`👥 Attendees: ${attendees.length}`);
            console.log(`🔗 Meeting URL: ${meetingUrl || 'None'}`);

            return {
                success: true,
                eventId: `outlook-prod-${Date.now()}`,
                icsAttachment: {
                    filename: 'meeting-invitation.ics',
                    content: icsContent,
                    contentType: 'text/calendar',
                    method: 'REQUEST'
                },
                attendeeCount: attendees.length,
                meetingUrl: meetingUrl,
                calendarProvider: 'outlook-production'
            };

        } catch (error) {
            console.error('❌ ICS calendar invitation error:', error.message);
            return { success: false };
        }
    }

    /**
     * Format meeting body (same as Zoom format)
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
     * Set delegated access token (when available from OAuth flow)
     */
    setDelegatedToken(accessToken, refreshToken = null) {
        this.accessToken = accessToken;
        this.refreshToken = refreshToken;
        this.isDelegatedAuth = true;
        console.log('✅ Delegated access token set - can now use /me endpoints');
    }

    /**
     * Get authorization URL for delegated permissions
     */
    getAuthorizationUrl() {
        const scopes = [
            'https://graph.microsoft.com/Calendars.ReadWrite',
            'https://graph.microsoft.com/User.Read',
            'https://graph.microsoft.com/Mail.Send',
            'offline_access'
        ].join(' ');

        const authUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/authorize?` +
            `client_id=${this.clientId}&` +
            `response_type=code&` +
            `redirect_uri=${encodeURIComponent('http://localhost:3000/auth/outlook/callback')}&` +
            `scope=${encodeURIComponent(scopes)}&` +
            `response_mode=query`;

        return authUrl;
    }

    /**
     * Exchange authorization code for delegated tokens
     */
    async exchangeCodeForToken(authorizationCode) {
        try {
            const tokenData = {
                grant_type: 'authorization_code',
                client_id: this.clientId,
                client_secret: this.clientSecret,
                code: authorizationCode,
                redirect_uri: 'http://localhost:3000/auth/outlook/callback'
            };

            const response = await axios.post(`https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`,
                new URLSearchParams(tokenData), {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 15000
            });

            if (response.data?.access_token) {
                this.setDelegatedToken(response.data.access_token, response.data.refresh_token);

                return {
                    success: true,
                    accessToken: response.data.access_token,
                    refreshToken: response.data.refresh_token,
                    expiresIn: response.data.expires_in
                };
            }

            throw new Error('No access token received');

        } catch (error) {
            console.error('❌ Token exchange failed:', error.response?.data || error.message);
            throw error;
        }
    }
}

module.exports = OutlookCalendarService;