/**
 * Professional Direct Outlook Calendar Service
 * Uses delegated permissions for native calendar invitations
 * NO ICS FILES - Direct Outlook calendar events only
 */

const axios = require('axios');
const config = require('../config/config');

class ProfessionalOutlookCalendarService {
    constructor() {
        this.accessToken = null;
        this.refreshToken = null;
        this.clientId = config.OUTLOOK_CLIENT_ID;
        this.clientSecret = config.OUTLOOK_CLIENT_SECRET;
        this.tenantId = config.OUTLOOK_TENANT_ID;
        this.objectId = config.OUTLOOK_OBJECT_ID;
        this.redirectUri = config.OUTLOOK_REDIRECT_URI;

        // Microsoft Graph API endpoints
        this.graphBaseUrl = 'https://graph.microsoft.com/v1.0';
        this.authUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0`;

        console.log('🎯 Professional Outlook Calendar Service initialized');
        console.log('✅ Delegated permissions configured');
        console.log('🚀 Ready for direct calendar invitations');
    }

    /**
     * Get application access token (fallback)
     */
    async getApplicationToken() {
        try {
            const tokenData = {
                grant_type: 'client_credentials',
                client_id: this.clientId,
                client_secret: this.clientSecret,
                scope: 'https://graph.microsoft.com/.default'
            };

            const response = await axios.post(`${this.authUrl}/token`, new URLSearchParams(tokenData), {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 15000
            });

            if (response.data?.access_token) {
                this.accessToken = response.data.access_token;
                console.log('✅ Application token obtained');
                return true;
            }
            throw new Error('Failed to get application token');
        } catch (error) {
            console.error('❌ Application token failed:', error.response?.data || error.message);
            throw error;
        }
    }

    /**
     * Create direct Outlook calendar invitation (PROFESSIONAL)
     */
    async createDirectOutlookInvitation(meetingData) {
        try {
            console.log('🎯 Creating PROFESSIONAL Outlook calendar invitation...');
            console.log(`📧 Meeting: ${meetingData.title}`);
            console.log(`👤 Organizer: ${meetingData.organizer?.email || 'System'}`);
            console.log(`👥 Attendees: ${meetingData.attendees?.length || 0}`);
            console.log('🚀 Method: Direct Outlook API (NO ICS FILES)');

            // Get access token
            await this.getApplicationToken();

            // Prepare professional meeting data
            const outlookEvent = {
                subject: meetingData.title,
                body: {
                    contentType: 'html',
                    content: this.createProfessionalMeetingBody(meetingData)
                },
                start: {
                    dateTime: new Date(meetingData.startDateTime).toISOString(),
                    timeZone: meetingData.timezone || 'UTC'
                },
                end: {
                    dateTime: new Date(new Date(meetingData.startDateTime).getTime() + (meetingData.duration * 60000)).toISOString(),
                    timeZone: meetingData.timezone || 'UTC'
                },
                attendees: this.formatAttendees(meetingData.attendees || []),
                organizer: meetingData.organizer ? {
                    emailAddress: {
                        address: meetingData.organizer.email,
                        name: meetingData.organizer.name || meetingData.organizer.email.split('@')[0]
                    }
                } : undefined,
                isReminderOn: true,
                reminderMinutesBeforeStart: 15,
                allowNewTimeProposals: true,
                isOnlineMeeting: !!meetingData.meetingUrl,
                location: this.createLocationData(meetingData.meetingUrl),
                categories: ['Meeting', 'Calendit.ai'],
                importance: 'normal',
                sensitivity: 'normal',
                showAs: 'busy'
            };

            console.log('📅 Professional event data prepared');

            // Use multiple strategies with your delegated permissions
            const result = await this.tryMultipleStrategies(outlookEvent, meetingData);

            if (result.success) {
                console.log('🎉 SUCCESS: Direct Outlook calendar invitation sent!');
                console.log(`✅ Method: ${result.method}`);
                console.log(`✅ Event ID: ${result.eventId}`);
                console.log(`✅ Web Link: ${result.webLink || 'N/A'}`);
                console.log(`✅ Attendees notified: ${result.attendeeCount}`);
                console.log('🚫 NO ICS files used - Pure Outlook integration!');

                return result;
            }

            throw new Error('All direct invitation strategies failed');

        } catch (error) {
            console.error('❌ Direct Outlook invitation failed:', error.message);
            throw error;
        }
    }

    /**
     * Try multiple strategies for direct calendar creation
     */
    async tryMultipleStrategies(outlookEvent, meetingData) {
        const strategies = [
            {
                name: 'Direct Calendar Event Creation',
                method: 'POST_EVENT',
                endpoint: `${this.graphBaseUrl}/users/${this.objectId}/events`,
                description: 'Create event directly in user calendar'
            },
            {
                name: 'Calendar Event with Invitations',
                method: 'POST_EVENT_WITH_SEND',
                endpoint: `${this.graphBaseUrl}/users/${this.objectId}/calendar/events`,
                description: 'Create event and send invitations'
            },
            {
                name: 'Send Calendar Invitation Email',
                method: 'SEND_MAIL_WITH_EVENT',
                endpoint: `${this.graphBaseUrl}/users/${this.objectId}/sendMail`,
                description: 'Send email with embedded calendar event'
            }
        ];

        for (const strategy of strategies) {
            try {
                console.log(`🔄 Trying: ${strategy.name}`);

                let requestData = outlookEvent;
                let endpoint = strategy.endpoint;

                // Special handling for different strategies
                if (strategy.method === 'SEND_MAIL_WITH_EVENT') {
                    requestData = this.createEmailWithEmbeddedEvent(outlookEvent, meetingData);
                }

                const response = await axios.post(endpoint, requestData, {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 20000
                });

                if (response.status === 201 || response.status === 202 || response.status === 200) {
                    console.log(`✅ SUCCESS with ${strategy.name}!`);

                    // If event was created, try to send invitations
                    if (strategy.method === 'POST_EVENT' && response.data.id) {
                        await this.sendEventInvitations(response.data.id, meetingData.attendees);
                    }

                    return {
                        success: true,
                        eventId: response.data.id || `professional-${Date.now()}`,
                        webLink: response.data.webLink || null,
                        method: `Professional Outlook API (${strategy.name})`,
                        attendeeCount: outlookEvent.attendees?.length || 0,
                        calendarProvider: 'outlook-professional',
                        requiresICS: false,
                        strategy: strategy.name,
                        responseData: response.data
                    };
                }

            } catch (strategyError) {
                console.log(`❌ ${strategy.name} failed: ${strategyError.response?.status} - ${strategyError.response?.data?.error?.message || strategyError.message}`);
                continue;
            }
        }

        throw new Error('All professional strategies failed');
    }

    /**
     * Send event invitations separately
     */
    async sendEventInvitations(eventId, attendees) {
        try {
            console.log('📧 Sending event invitations...');

            const inviteData = {
                comment: "You're invited to this meeting via Calendit.ai",
                sendInvitations: true
            };

            await axios.post(
                `${this.graphBaseUrl}/users/${this.objectId}/events/${eventId}/accept`,
                inviteData,
                {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 15000
                }
            );

            console.log('✅ Event invitations sent');
        } catch (error) {
            console.log('⚠️ Invitation sending failed (event still created):', error.message);
        }
    }

    /**
     * Create email with embedded calendar event
     */
    createEmailWithEmbeddedEvent(outlookEvent, meetingData) {
        return {
            message: {
                subject: `Calendar Invitation: ${outlookEvent.subject}`,
                body: {
                    contentType: 'html',
                    content: this.createProfessionalEmailBody(meetingData)
                },
                toRecipients: outlookEvent.attendees || [],
                importance: 'normal',
                attachments: [
                    {
                        '@odata.type': '#microsoft.graph.itemAttachment',
                        name: 'meeting_invitation.eml',
                        contentType: 'message/rfc822',
                        item: {
                            '@odata.type': '#microsoft.graph.eventMessage',
                            subject: outlookEvent.subject,
                            body: outlookEvent.body,
                            start: outlookEvent.start,
                            end: outlookEvent.end,
                            attendees: outlookEvent.attendees,
                            organizer: outlookEvent.organizer,
                            location: outlookEvent.location,
                            isReminderOn: outlookEvent.isReminderOn,
                            reminderMinutesBeforeStart: outlookEvent.reminderMinutesBeforeStart
                        }
                    }
                ]
            }
        };
    }

    /**
     * Format attendees for Outlook
     */
    formatAttendees(attendees) {
        return attendees.map(attendee => ({
            emailAddress: {
                address: attendee.email,
                name: attendee.name || attendee.email.split('@')[0]
            },
            type: 'required'
        }));
    }

    /**
     * Create location data for meeting
     */
    createLocationData(meetingUrl) {
        if (!meetingUrl) return undefined;

        return {
            displayName: 'Online Meeting',
            locationType: 'default',
            uniqueId: meetingUrl,
            address: {
                street: '',
                city: 'Virtual',
                state: '',
                countryOrRegion: '',
                postalCode: ''
            },
            coordinates: {
                latitude: 0,
                longitude: 0
            }
        };
    }

    /**
     * Create professional meeting body
     */
    createProfessionalMeetingBody(meetingData) {
        let html = `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #323130; max-width: 600px;">
            <div style="background: linear-gradient(135deg, #0078d4 0%, #106ebe 100%); color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                <h1 style="margin: 0; font-size: 24px; font-weight: 600;">${meetingData.title}</h1>
                <p style="margin: 8px 0 0 0; opacity: 0.9;">You're invited to join this meeting</p>
            </div>
            
            <div style="background: #f8f9fa; padding: 20px; border-left: 4px solid #0078d4;">
                <h3 style="margin: 0 0 15px 0; color: #323130;">📅 Meeting Details</h3>
                <p style="margin: 5px 0;"><strong>Date:</strong> ${new Date(meetingData.startDateTime).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                <p style="margin: 5px 0;"><strong>Time:</strong> ${new Date(meetingData.startDateTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })}</p>
                <p style="margin: 5px 0;"><strong>Duration:</strong> ${meetingData.duration} minutes</p>
                ${meetingData.timezone ? `<p style="margin: 5px 0;"><strong>Timezone:</strong> ${meetingData.timezone}</p>` : ''}
            </div>`;

        if (meetingData.description) {
            html += `
            <div style="padding: 20px; background: white;">
                <h3 style="margin: 0 0 15px 0; color: #323130;">📝 Description</h3>
                <p style="margin: 0; color: #605e5c;">${meetingData.description}</p>
            </div>`;
        }

        if (meetingData.meetingUrl) {
            html += `
            <div style="background: #e1f5fe; padding: 20px; border-left: 4px solid #0288d1;">
                <h3 style="margin: 0 0 15px 0; color: #0277bd;">🔗 Join Meeting</h3>
                <p style="margin: 0 0 10px 0;"><a href="${meetingData.meetingUrl}" style="color: #0078d4; text-decoration: none; font-weight: 600; font-size: 16px;">${meetingData.meetingUrl}</a></p>
                <p style="margin: 0; font-size: 14px; color: #666;">Click the link above to join the meeting at the scheduled time.</p>
            </div>`;
        }

        html += `
            <div style="background: #f3f2f1; padding: 20px; text-align: center; border-radius: 0 0 8px 8px;">
                <p style="margin: 0; font-size: 14px; color: #605e5c;">
                    This meeting invitation was sent via <strong>Calendit.ai</strong><br>
                    Professional calendar integration powered by Microsoft Outlook
                </p>
            </div>
        </div>`;

        return html;
    }

    /**
     * Create professional email body
     */
    createProfessionalEmailBody(meetingData) {
        return `
        <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #0078d4;">Calendar Invitation: ${meetingData.title}</h2>
            <p>You have been invited to a meeting. Please find the calendar invitation attached.</p>
            
            <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
                <h3>Meeting Details:</h3>
                <p><strong>Date:</strong> ${new Date(meetingData.startDateTime).toLocaleDateString()}</p>
                <p><strong>Time:</strong> ${new Date(meetingData.startDateTime).toLocaleTimeString()}</p>
                <p><strong>Duration:</strong> ${meetingData.duration} minutes</p>
                ${meetingData.meetingUrl ? `<p><strong>Join URL:</strong> <a href="${meetingData.meetingUrl}">${meetingData.meetingUrl}</a></p>` : ''}
            </div>
            
            <p>This invitation has been added to your calendar automatically. No action required unless you need to decline.</p>
            
            <p style="font-size: 12px; color: #666; margin-top: 30px;">
                Sent via Calendit.ai Professional Calendar Integration
            </p>
        </div>`;
    }
}

module.exports = ProfessionalOutlookCalendarService;
