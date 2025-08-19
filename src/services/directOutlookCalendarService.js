/**
 * Direct Outlook Calendar Service - NO ICS FILES
 * This attempts direct calendar creation using Microsoft Graph API
 */

const axios = require('axios');
const config = require('../config/config');

class DirectOutlookCalendarService {
    constructor() {
        this.accessToken = null;
        this.clientId = config.OUTLOOK_CLIENT_ID;
        this.clientSecret = config.OUTLOOK_CLIENT_SECRET;
        this.tenantId = config.OUTLOOK_TENANT_ID;
        this.objectId = config.OUTLOOK_OBJECT_ID;

        // Microsoft Graph API endpoints
        this.graphBaseUrl = 'https://graph.microsoft.com/v1.0';
        this.authUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;

        console.log('🎯 Direct Outlook Calendar Service initialized');
        console.log(`📋 Client ID: ${this.clientId}`);
        console.log(`📋 Tenant ID: ${this.tenantId}`);
        console.log(`📋 Object ID: ${this.objectId}`);
    }

    /**
     * Get application access token
     */
    async getAccessToken() {
        try {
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
                console.log('✅ Access token obtained');
                return true;
            }
            throw new Error('Failed to get access token');
        } catch (error) {
            console.error('❌ Authentication failed:', error.response?.data || error.message);
            throw error;
        }
    }

    /**
     * Create direct Outlook calendar event (NO ICS)
     */
    async createDirectCalendarEvent(meetingData) {
        try {
            console.log('🎯 Creating DIRECT Outlook calendar event (NO ICS)...');
            console.log(`📧 Meeting: ${meetingData.title}`);
            console.log(`👤 Organizer: ${meetingData.organizer?.email}`);
            console.log(`👥 Attendees: ${meetingData.attendees?.length || 0}`);

            // Get access token
            await this.getAccessToken();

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
                allowNewTimeProposals: false,
                isOnlineMeeting: !!meetingData.meetingUrl,
                location: meetingData.meetingUrl ? {
                    displayName: 'Online Meeting',
                    locationType: 'default'
                } : undefined
            };

            console.log('📅 Event data prepared:', JSON.stringify(outlookEvent, null, 2));

            // Try multiple strategies for direct calendar creation
            const strategies = [
                {
                    name: 'Organization Calendar (Application)',
                    endpoint: `${this.graphBaseUrl}/users/${this.objectId}/calendar/events`,
                    description: 'Create event in user\'s calendar using application permissions'
                },
                {
                    name: 'User Events (Application)',
                    endpoint: `${this.graphBaseUrl}/users/${this.objectId}/events`,
                    description: 'Create event using user-specific endpoint'
                },
                {
                    name: 'Direct Mail Send',
                    endpoint: `${this.graphBaseUrl}/users/${this.objectId}/sendMail`,
                    description: 'Send calendar invitation via email'
                }
            ];

            for (const strategy of strategies) {
                try {
                    console.log(`🔄 Trying ${strategy.name}...`);
                    console.log(`📍 Endpoint: ${strategy.endpoint}`);

                    let requestData = outlookEvent;
                    let headers = {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json'
                    };

                    // Special handling for sendMail endpoint
                    if (strategy.endpoint.includes('sendMail')) {
                        requestData = await this.createEmailWithCalendarInvitation(meetingData, outlookEvent);
                    }

                    const response = await axios.post(strategy.endpoint, requestData, {
                        headers,
                        timeout: 15000
                    });

                    if (response.status === 201 || response.status === 202) {
                        console.log(`🎉 SUCCESS with ${strategy.name}!`);
                        console.log('📅 Response:', JSON.stringify(response.data, null, 2));

                        return {
                            success: true,
                            eventId: response.data.id || `direct-${Date.now()}`,
                            webLink: response.data.webLink || null,
                            method: `Direct Outlook API (${strategy.name})`,
                            attendeeCount: outlookEvent.attendees?.length || 0,
                            calendarProvider: 'outlook-direct',
                            requiresICS: false,
                            strategy: strategy.name,
                            outlookEventData: response.data
                        };
                    }

                } catch (strategyError) {
                    console.error(`❌ ${strategy.name} failed:`);
                    console.error(`   Status: ${strategyError.response?.status}`);
                    console.error(`   Error: ${strategyError.response?.data?.error?.message || strategyError.message}`);
                    console.error(`   Details:`, strategyError.response?.data);
                    continue;
                }
            }

            throw new Error('All direct calendar strategies failed');

        } catch (error) {
            console.error('❌ Direct calendar event creation failed:', error.message);
            throw error;
        }
    }

    /**
     * Create email with calendar invitation (alternative approach)
     */
    async createEmailWithCalendarInvitation(meetingData, outlookEvent) {
        const attendeeEmails = meetingData.attendees?.map(a => ({
            emailAddress: {
                address: a.email,
                name: a.name || a.email.split('@')[0]
            }
        })) || [];

        return {
            message: {
                subject: `Calendar Invitation: ${meetingData.title}`,
                body: {
                    contentType: 'html',
                    content: this.formatEmailBody(meetingData)
                },
                toRecipients: attendeeEmails,
                attachments: [
                    {
                        '@odata.type': '#microsoft.graph.itemAttachment',
                        name: 'meeting.ics',
                        contentType: 'text/calendar',
                        item: {
                            '@odata.type': '#microsoft.graph.event',
                            subject: outlookEvent.subject,
                            body: outlookEvent.body,
                            start: outlookEvent.start,
                            end: outlookEvent.end,
                            attendees: outlookEvent.attendees,
                            isReminderOn: outlookEvent.isReminderOn,
                            reminderMinutesBeforeStart: outlookEvent.reminderMinutesBeforeStart
                        }
                    }
                ]
            }
        };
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
        html += `<p>📅 This meeting invitation was sent via Direct Outlook Calendar Integration</p>`;
        html += `</div></div>`;

        return html;
    }

    /**
     * Format email body for calendar invitation
     */
    formatEmailBody(meetingData) {
        let html = `<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">`;
        html += `<h2>Calendar Invitation: ${meetingData.title}</h2>`;
        html += `<p><strong>Date:</strong> ${new Date(meetingData.startDateTime).toLocaleDateString()}</p>`;
        html += `<p><strong>Time:</strong> ${new Date(meetingData.startDateTime).toLocaleTimeString()}</p>`;
        html += `<p><strong>Duration:</strong> ${meetingData.duration} minutes</p>`;

        if (meetingData.description) {
            html += `<p><strong>Description:</strong> ${meetingData.description}</p>`;
        }

        if (meetingData.meetingUrl) {
            html += `<p><strong>Join Meeting:</strong> <a href="${meetingData.meetingUrl}">${meetingData.meetingUrl}</a></p>`;
        }

        html += `<p>Please accept this calendar invitation to confirm your attendance.</p>`;
        html += `</div>`;

        return html;
    }
}

module.exports = DirectOutlookCalendarService;
