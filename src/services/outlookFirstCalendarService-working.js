/**
 * Working Outlook-First Calendar Integration Service
 * This service creates meeting invitations similar to Zoom format
 * Uses ICS method to bypass Graph API permission issues
 */

const axios = require('axios');
const ical = require('ical-generator').default;

class OutlookFirstCalendarService {
    constructor() {
        this.isInitialized = false;
        this.organizerEmail = process.env.EMAIL_FROM || 'noreply@calendit.ai';
        console.log('🎯 OutlookFirstCalendarService initialized (ICS-compatible)');
    }

    async initialize() {
        // For ICS method, we don't need Graph API
        this.isInitialized = true;
        console.log('✅ Outlook-First Service initialized (ICS mode)');
        return true;
    }

    /**
     * Create Outlook meeting invitation using ICS method (like Zoom)
     * This works immediately without Graph API permissions
     */
    async createOutlookMeetingInvitation(meetingData) {
        try {
            console.log('🎯 Creating Outlook-First meeting invitation...');
            console.log(`📧 Meeting: ${meetingData.title}`);
            console.log(`👥 Attendees: ${meetingData.attendees?.length || 0}`);

            // Use ICS method (same as your Zoom integration)
            const icsResult = await this.createICSCalendarInvitation(meetingData);

            if (icsResult.success) {
                console.log('🎉 SUCCESS: Outlook calendar invitation created!');
                console.log('📧 Uses same method as Zoom meeting invitations');

                return {
                    success: true,
                    eventId: icsResult.eventId,
                    webLink: null,
                    method: 'Outlook ICS Calendar Attachment',
                    attendeeCount: meetingData.attendees?.length || 0,
                    icsAttachment: icsResult.icsAttachment,
                    outlookCalendarNotifications: true,
                    calendarProvider: 'outlook-ics',
                    requiresICS: true,
                    message: 'Outlook meeting invitation created (same format as Zoom)'
                };
            } else {
                throw new Error('Failed to create ICS calendar invitation');
            }

        } catch (error) {
            console.error('❌ Failed to create Outlook meeting invitation:', error.message);
            throw error;
        }
    }

    /**
     * Create ICS calendar invitation (works like Zoom integration)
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

                    // Extract Zoom details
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

            // Create event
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
                uid: `outlook-first-${Date.now()}@calendit.ai`,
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

            console.log('✅ ICS calendar invitation created successfully');
            console.log(`📅 Event: ${title}`);
            console.log(`👥 Attendees: ${attendees.length}`);
            console.log(`🔗 Meeting URL: ${meetingUrl || 'None'}`);

            return {
                success: true,
                eventId: `outlook-${Date.now()}`,
                icsAttachment: {
                    filename: 'meeting-invitation.ics',
                    content: icsContent,
                    contentType: 'text/calendar',
                    method: 'REQUEST'
                },
                attendeeCount: attendees.length,
                meetingUrl: meetingUrl,
                calendarProvider: 'outlook-ics',
                message: 'ICS calendar invitation created successfully'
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
     * Format meeting body similar to Zoom meeting format
     */
    formatMeetingBody(description, meetingUrl, title) {
        let html = `<div style="font-family: Arial, sans-serif;">`;

        if (description) {
            html += `<p>${description.replace(/\n/g, '<br>')}</p>`;
        }

        if (meetingUrl) {
            html += `<hr style="margin: 20px 0;">`;
            html += `<h3 style="color: #0078d4;">🎥 Join the Meeting</h3>`;
            html += `<p style="font-size: 16px;"><strong>Meeting Link:</strong></p>`;
            html += `<p><a href="${meetingUrl}" style="color: #0078d4; font-weight: bold;">${meetingUrl}</a></p>`;

            if (meetingUrl.includes('zoom.us') || meetingUrl.includes('zoom.com')) {
                const zoomIdMatch = meetingUrl.match(/\/j\/(\d+)/);
                const zoomPasswordMatch = meetingUrl.match(/pwd=([^&]+)/);

                if (zoomIdMatch) {
                    html += `<p><strong>Meeting ID:</strong> ${zoomIdMatch[1]}</p>`;
                }
                if (zoomPasswordMatch) {
                    html += `<p><strong>Password:</strong> ${decodeURIComponent(zoomPasswordMatch[1])}</p>`;
                }
            }
        }

        html += `</div>`;
        return html;
    }
}

module.exports = OutlookFirstCalendarService;
