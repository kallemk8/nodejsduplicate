/**
 * Bulletproof Calendar Invitation Service
 * Creates and sends ACTUAL calendar invitations with ICS attachments
 * Both organizer and customer receive calendar invitations they can accept
 */

const nodemailer = require('nodemailer');
const moment = require('moment-timezone');
const { v4: uuidv4 } = require('uuid');
const config = require('../config/config');

class BulletproofCalendarService {
    
    /**
     * Validate and log email addresses to prevent fake emails
     */
    validateEmailAddresses(meetingData) {
        console.log('🔍 VALIDATING EMAIL ADDRESSES...');
        
        const organizerEmail = meetingData.organizer?.email;
        const attendeeEmails = meetingData.attendees?.map(a => a.email) || [];
        
        console.log('📧 Organizer Email:', organizerEmail);
        console.log('📧 Attendee Emails:', attendeeEmails);
        
        // Check for fake/test emails
        const fakeEmails = [organizerEmail, ...attendeeEmails].filter(email => 
            email && (
                email.includes('test@example.com') ||
                email.includes('fake@') ||
                email.includes('dummy@') ||
                email.includes('@test.') ||
                email.includes('@example.')
            )
        );
        
        if (fakeEmails.length > 0) {
            console.warn('⚠️ DETECTED FAKE EMAIL ADDRESSES:', fakeEmails);
            console.warn('⚠️ Calendar invitations will NOT be delivered to fake emails!');
        } else {
            console.log('✅ All email addresses appear to be real');
        }
        
        return {
            isValid: fakeEmails.length === 0,
            fakeEmails,
            organizerEmail,
            attendeeEmails
        };
    }
    constructor() {
        this.transporter = null;
        this.initializeEmailTransporter();
        console.log('🎯 Bulletproof Calendar Service initialized');
        console.log('📅 Ready to send ACTUAL calendar invitations with ICS files');
    }

    initializeEmailTransporter() {
        // Use the SAME configuration as the main EmailService for consistency
        if (config.EMAIL_USER && config.EMAIL_PASS) {
            try {
                this.transporter = nodemailer.createTransport({
                    host: config.EMAIL_HOST || 'smtp.gmail.com',
                    port: parseInt(config.EMAIL_PORT) || 587,
                    secure: false, // Use STARTTLS for port 587
                    auth: {
                        user: config.EMAIL_USER,
                        pass: config.EMAIL_PASS
                    },
                    tls: {
                        rejectUnauthorized: false
                    }
                });
                console.log(`✅ Email transporter configured: ${config.EMAIL_HOST}`);
            } catch (error) {
                console.error(`❌ Failed to configure email:`, error.message);
                this.transporter = null;
            }
        } else {
            console.warn('⚠️ Email credentials not configured. Using fallback mode.');
            this.transporter = null;
        }
    }

    /**
     * Create ICS calendar file content
     */
    createICSContent(meetingData) {
        const startDate = moment(meetingData.startDateTime);
        const endDate = moment(meetingData.startDateTime).add(meetingData.duration, 'minutes');

        // Format dates for ICS (YYYYMMDDTHHMMSSZ)
        const startDateICS = startDate.utc().format('YYYYMMDDTHHmmss') + 'Z';
        const endDateICS = endDate.utc().format('YYYYMMDDTHHmmss') + 'Z';
        const createdDateICS = moment().utc().format('YYYYMMDDTHHmmss') + 'Z';

        const uid = uuidv4() + '@calendit.ai';

        // Build attendees list
        let attendeesList = '';
        if (meetingData.attendees && meetingData.attendees.length > 0) {
            attendeesList = meetingData.attendees.map(attendee =>
                `ATTENDEE;CN=${attendee.name || attendee.email};RSVP=TRUE:mailto:${attendee.email}`
            ).join('\n');
        }

        // Build organizer
        const organizerEmail = meetingData.organizer?.email || config.EMAIL_FROM || 'noreply@calendit.ai';
        const organizerName = meetingData.organizer?.name || 'Meeting Organizer';

        // Build description with meeting link
        let description = meetingData.description || 'Meeting scheduled via Calendit.ai';
        if (meetingData.meetingUrl) {
            description += `\\n\\nJoin Meeting: ${meetingData.meetingUrl}`;
        }

        // Build location
        let location = '';
        if (meetingData.meetingUrl) {
            if (meetingData.meetingUrl.includes('zoom')) {
                location = `Zoom Meeting: ${meetingData.meetingUrl}`;
            } else if (meetingData.meetingUrl.includes('meet.google.com')) {
                location = `Google Meet: ${meetingData.meetingUrl}`;
            } else {
                location = `Online Meeting: ${meetingData.meetingUrl}`;
            }
        } else {
            location = 'Online Meeting';
        }

        const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Calendit.ai//Meeting Scheduler//EN
CALSCALE:GREGORIAN
METHOD:REQUEST
BEGIN:VEVENT
UID:${uid}
DTSTAMP:${createdDateICS}
DTSTART:${startDateICS}
DTEND:${endDateICS}
SUMMARY:${meetingData.title}
DESCRIPTION:${description.replace(/\n/g, '\\n')}
LOCATION:${location}
ORGANIZER;CN=${organizerName}:mailto:${organizerEmail}
${attendeesList}
STATUS:CONFIRMED
TRANSP:OPAQUE
SEQUENCE:0
CLASS:PUBLIC
PRIORITY:5
BEGIN:VALARM
TRIGGER:-PT15M
ACTION:DISPLAY
DESCRIPTION:Reminder: ${meetingData.title}
END:VALARM
END:VEVENT
END:VCALENDAR`;

        return icsContent;
    }

    /**
     * Create professional HTML email template
     */
    createEmailTemplate(meetingData, isOrganizer = false) {
        const startDate = moment(meetingData.startDateTime);
        const endDate = moment(meetingData.startDateTime).add(meetingData.duration, 'minutes');

        const formattedDate = startDate.format('dddd, MMMM Do, YYYY');
        const formattedTime = startDate.format('h:mm A');
        const formattedEndTime = endDate.format('h:mm A');
        const timezone = startDate.format('z');

        const recipientName = isOrganizer ?
            (meetingData.organizer?.name || 'Organizer') :
            (meetingData.attendees?.[0]?.name || 'Attendee');

        const meetingUrl = meetingData.meetingUrl || '';
        const meetingButton = meetingUrl ? `
            <div style="text-align: center; margin: 30px 0;">
                <a href="${meetingUrl}" style="background-color: #0078d4; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; font-weight: bold; display: inline-block;">
                    Join Meeting
                </a>
            </div>
        ` : '';

        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Meeting Invitation: ${meetingData.title}</title>
</head>
<body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f5f5f5;">
    <div style="max-width: 600px; margin: 0 auto; background-color: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
        
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #0078d4 0%, #106ebe 100%); color: white; padding: 30px; text-align: center;">
            <h1 style="margin: 0; font-size: 24px; font-weight: 600;">📅 Meeting Invitation</h1>
            <p style="margin: 10px 0 0 0; opacity: 0.9; font-size: 16px;">You're invited to join a meeting</p>
        </div>

        <!-- Content -->
        <div style="padding: 30px;">
            <h2 style="color: #333; margin: 0 0 20px 0; font-size: 22px;">${meetingData.title}</h2>
            
            <div style="background-color: #f8f9fa; border-left: 4px solid #0078d4; padding: 20px; margin: 20px 0; border-radius: 4px;">
                <h3 style="margin: 0 0 15px 0; color: #333; font-size: 18px;">📅 Meeting Details</h3>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                        <td style="padding: 8px 0; color: #666; font-weight: 600; width: 120px;">Date:</td>
                        <td style="padding: 8px 0; color: #333;">${formattedDate}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 0; color: #666; font-weight: 600;">Time:</td>
                        <td style="padding: 8px 0; color: #333;">${formattedTime} - ${formattedEndTime} ${timezone}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 0; color: #666; font-weight: 600;">Duration:</td>
                        <td style="padding: 8px 0; color: #333;">${meetingData.duration} minutes</td>
                    </tr>
                    ${meetingUrl ? `
                    <tr>
                        <td style="padding: 8px 0; color: #666; font-weight: 600;">Location:</td>
                        <td style="padding: 8px 0; color: #333;">Online Meeting</td>
                    </tr>
                    ` : ''}
                </table>
            </div>

            ${meetingData.description ? `
            <div style="margin: 20px 0;">
                <h3 style="margin: 0 0 10px 0; color: #333; font-size: 16px;">📝 Description</h3>
                <p style="color: #666; line-height: 1.6; margin: 0;">${meetingData.description}</p>
            </div>
            ` : ''}

            ${meetingButton}

            <!-- Calendar Invitation -->
            <div style="background-color: #e8f4fd; border: 1px solid #bee5eb; border-radius: 4px; padding: 20px; margin: 20px 0;">
                <h3 style="margin: 0 0 10px 0; color: #0c5460; font-size: 16px;">📱 Calendar Invitation</h3>
                <p style="margin: 0; color: #0c5460; font-size: 14px;">
                    <strong>A calendar invitation is attached to this email.</strong><br>
                    Click "Accept" to add this meeting to your calendar and receive reminders.
                </p>
            </div>

            <!-- Instructions -->
            <div style="border-top: 1px solid #eee; padding-top: 20px; margin-top: 30px;">
                <h3 style="margin: 0 0 15px 0; color: #333; font-size: 16px;">📋 What to do next:</h3>
                <ol style="color: #666; line-height: 1.8; margin: 0; padding-left: 20px;">
                    <li><strong>Accept the calendar invitation</strong> (attached to this email)</li>
                    <li><strong>Save the meeting details</strong> in your calendar</li>
                    ${meetingUrl ? '<li><strong>Use the "Join Meeting" link</strong> when it\'s time</li>' : ''}
                    <li><strong>Contact us</strong> if you need to reschedule or cancel</li>
                </ol>
            </div>
        </div>

        <!-- Footer -->
        <div style="background-color: #f8f9fa; padding: 20px; text-align: center; border-top: 1px solid #eee;">
            <p style="margin: 0; color: #999; font-size: 12px;">
                This meeting invitation was sent by Calendit.ai<br>
                ${isOrganizer ? 'You are the organizer of this meeting' : 'You are invited to this meeting'}
            </p>
        </div>
    </div>
</body>
</html>
        `;
    }

    /**
     * Send calendar invitation with ICS attachment
     */
    async sendCalendarInvitation(meetingData) {
        // Validate email addresses first
        const emailValidation = this.validateEmailAddresses(meetingData);
        if (!emailValidation.isValid) {
            console.error('❌ Cannot send calendar invitations to fake email addresses!');
            console.error('❌ Fake emails detected:', emailValidation.fakeEmails);
            return {
                success: false,
                error: 'Fake email addresses detected',
                fakeEmails: emailValidation.fakeEmails,
                message: 'Calendar invitations blocked due to fake email addresses'
            };
        }
        try {
            console.log('📅 Creating bulletproof calendar invitations...');
            console.log(`📧 Meeting: ${meetingData.title}`);
            console.log(`👥 Recipients: Organizer + ${meetingData.attendees?.length || 0} attendees`);

            // Create ICS content regardless of email availability
            const icsContent = this.createICSContent(meetingData);
            const icsBuffer = Buffer.from(icsContent, 'utf8');

            // If no email transporter, return ICS content for other services to use
            if (!this.transporter) {
                console.log('📄 Email not available, returning ICS content for fallback services');
                return {
                    success: true,
                    method: 'ICS Content Generated',
                    hasICS: true,
                    icsContent: icsContent,
                    icsBuffer: icsBuffer,
                    requiresEmailFallback: true,
                    message: 'ICS calendar file generated successfully (needs email service for delivery)'
                };
            }

            const results = [];

            // 1. Send to ORGANIZER
            if (meetingData.organizer?.email) {
                try {
                    const organizerHtml = this.createEmailTemplate(meetingData, true);

                    const organizerMailOptions = {
                        from: config.EMAIL_FROM || 'noreply@calendit.ai',
                        to: meetingData.organizer.email,
                        subject: `Meeting Scheduled: ${meetingData.title}`,
                        html: organizerHtml,
                        attachments: [
                            {
                                filename: 'meeting-invitation.ics',
                                content: icsBuffer,
                                contentType: 'text/calendar; charset=utf-8; method=REQUEST',
                                contentDisposition: 'attachment'
                            }
                        ],
                        headers: {
                            'Content-Type': 'text/calendar; charset=utf-8; method=REQUEST',
                            'Content-Disposition': 'attachment; filename="meeting-invitation.ics"'
                        }
                    };

                    const organizerResult = await this.transporter.sendMail(organizerMailOptions);
                    console.log(`✅ Calendar invitation sent to ORGANIZER: ${meetingData.organizer.email}`);
                    results.push({
                        recipient: meetingData.organizer.email,
                        type: 'organizer',
                        success: true,
                        messageId: organizerResult.messageId
                    });
                } catch (error) {
                    console.error(`❌ Failed to send to organizer: ${error.message}`);
                    results.push({
                        recipient: meetingData.organizer.email,
                        type: 'organizer',
                        success: false,
                        error: error.message
                    });
                }
            }

            // 2. Send to ATTENDEES
            if (meetingData.attendees && meetingData.attendees.length > 0) {
                for (const attendee of meetingData.attendees) {
                    try {
                        const attendeeHtml = this.createEmailTemplate(meetingData, false);

                        const attendeeMailOptions = {
                            from: config.EMAIL_FROM || 'noreply@calendit.ai',
                            to: attendee.email,
                            subject: `Meeting Invitation: ${meetingData.title}`,
                            html: attendeeHtml,
                            attachments: [
                                {
                                    filename: 'meeting-invitation.ics',
                                    content: icsBuffer,
                                    contentType: 'text/calendar; charset=utf-8; method=REQUEST',
                                    contentDisposition: 'attachment'
                                }
                            ],
                            headers: {
                                'Content-Type': 'text/calendar; charset=utf-8; method=REQUEST',
                                'Content-Disposition': 'attachment; filename="meeting-invitation.ics"'
                            }
                        };

                        const attendeeResult = await this.transporter.sendMail(attendeeMailOptions);
                        console.log(`✅ Calendar invitation sent to ATTENDEE: ${attendee.email}`);
                        results.push({
                            recipient: attendee.email,
                            type: 'attendee',
                            success: true,
                            messageId: attendeeResult.messageId
                        });
                    } catch (error) {
                        console.error(`❌ Failed to send to attendee ${attendee.email}: ${error.message}`);
                        results.push({
                            recipient: attendee.email,
                            type: 'attendee',
                            success: false,
                            error: error.message
                        });
                    }
                }
            }

            const successCount = results.filter(r => r.success).length;
            const totalCount = results.length;

            console.log(`🎉 Calendar invitations sent: ${successCount}/${totalCount}`);
            console.log('📱 Recipients will receive ICS files they can accept in their calendar apps');

            return {
                success: successCount > 0,
                results: results,
                successCount: successCount,
                totalCount: totalCount,
                hasICS: true,
                method: 'ICS Calendar Files',
                message: `Calendar invitations sent to ${successCount}/${totalCount} recipients`
            };

        } catch (error) {
            console.error('❌ Bulletproof calendar invitation failed:', error);
            return {
                success: false,
                error: error.message,
                hasICS: false,
                method: 'Failed',
                message: 'Failed to send calendar invitations'
            };
        }
    }
}

module.exports = BulletproofCalendarService;
