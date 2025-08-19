/**
 * ENHANCED CALENDAR INVITATION SERVICE
 * Fixes email delivery issues and ensures calendar invitations reach recipients
 */

const nodemailer = require('nodemailer');
const moment = require('moment-timezone');
const { v4: uuidv4 } = require('uuid');
const config = require('../config/config');

class EnhancedCalendarService {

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
        console.log('🔧 Enhanced Calendar Service initialized');
        console.log('📧 Ready for reliable calendar invitation delivery');
    }

    initializeEmailTransporter() {
        if (config.EMAIL_USER && config.EMAIL_PASS) {
            try {
                this.transporter = nodemailer.createTransport({
                    host: config.EMAIL_HOST,
                    port: parseInt(config.EMAIL_PORT),
                    secure: false,
                    auth: {
                        user: config.EMAIL_USER,
                        pass: config.EMAIL_PASS
                    },
                    tls: {
                        rejectUnauthorized: false
                    },
                    // Enhanced settings for better delivery
                    connectionTimeout: 30000,
                    greetingTimeout: 20000,
                    socketTimeout: 30000,
                    pool: true,
                    maxConnections: 3,
                    maxMessages: 100
                });
                console.log(`✅ Enhanced email transporter configured: ${config.EMAIL_HOST}`);
            } catch (error) {
                console.error(`❌ Enhanced email configuration failed:`, error.message);
                this.transporter = null;
            }
        } else {
            console.warn('⚠️ Enhanced service: Email credentials not configured');
            this.transporter = null;
        }
    }

    /**
     * Create RFC 5545 compliant ICS content with proper UID and Google Calendar compatibility
     */
    createICSContent(meetingData) {
        const startDate = moment(meetingData.startDateTime);
        const endDate = moment(meetingData.startDateTime).add(meetingData.duration, 'minutes');

        const startDateICS = startDate.utc().format('YYYYMMDDTHHmmss') + 'Z';
        const endDateICS = endDate.utc().format('YYYYMMDDTHHmmss') + 'Z';
        const createdDateICS = moment().utc().format('YYYYMMDDTHHmmss') + 'Z';

        // 🎯 FIXED: Generate consistent UID that Google Calendar can track
        // Use meeting title + start time + organizer email for consistency
        const uidBase = `${meetingData.title.replace(/[^a-zA-Z0-9]/g, '')}-${startDate.format('YYYYMMDD-HHmmss')}-${meetingData.organizer?.email || 'calendit'}`;
        const uid = meetingData.calendarUID || `${uidBase}@calendit.ai`; // Use provided UID or generate one

        // Build attendees list
        let attendeesList = '';
        if (meetingData.attendees && meetingData.attendees.length > 0) {
            attendeesList = meetingData.attendees.map(attendee =>
                `ATTENDEE;CN=${attendee.name || attendee.email};RSVP=TRUE:mailto:${attendee.email}`
            ).join('\\n');
        }

        const organizerEmail = meetingData.organizer?.email || config.EMAIL_FROM || 'noreply@calendit.ai';
        const organizerName = meetingData.organizer?.name || 'Meeting Organizer';

        let description = meetingData.description || 'Meeting scheduled via Calendit.ai';
        if (meetingData.meetingUrl) {
            description += `\\n\\nJoin Meeting: ${meetingData.meetingUrl}`;
        }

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
X-MS-OLK-FORCEINSPECTOROPEN:TRUE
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
X-MICROSOFT-CDO-BUSYSTATUS:BUSY
X-MICROSOFT-CDO-IMPORTANCE:1
X-MICROSOFT-DISALLOW-COUNTER:FALSE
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
     * Create ORGANIZER email template (Business-focused)
     */
    createOrganizerEmailTemplate(meetingData) {
        const startDate = moment(meetingData.startDateTime);
        const endDate = moment(meetingData.startDateTime).add(meetingData.duration, 'minutes');

        const formattedDate = startDate.format('dddd, MMMM Do, YYYY');
        const formattedTime = startDate.format('h:mm A');
        const formattedEndTime = endDate.format('h:mm A');
        const timezone = startDate.format('z');

        const customerName = meetingData.attendees?.[0]?.name || 'Customer';
        const customerEmail = meetingData.attendees?.[0]?.email || 'customer@example.com';
        const meetingUrl = meetingData.meetingUrl || '';

        return `
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>New Meeting Scheduled: ${meetingData.title}</title>
    <!--[if mso]>
    <xml>
        <o:OfficeDocumentSettings>
            <o:PixelsPerInch>96</o:PixelsPerInch>
        </o:OfficeDocumentSettings>
    </xml>
    <![endif]-->
    <style>
        @media only screen and (max-width: 600px) {
            .container { width: 100% !important; }
            .content { padding: 15px !important; }
        }
    </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f6f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #f4f6f9; padding: 30px 0;">
        <tr>
            <td align="center">
                <table class="container" cellpadding="0" cellspacing="0" border="0" width="600" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);">
                    
                    <!-- Business Header -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #2c5aa0 0%, #1e3d72 100%); padding: 30px; text-align: center; border: 3px solid #1e3d72;">
                            <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: -0.5px; text-shadow: 0 3px 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.8); background-color: rgba(46, 90, 160, 0.9); padding: 8px 16px; border-radius: 6px; display: inline-block;">
                                📋 New Meeting Scheduled
                            </h1>
                            <p style="margin: 15px 0 0 0; color: #ffffff; font-size: 16px; text-shadow: 0 2px 4px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.6); background-color: rgba(46, 90, 160, 0.8); padding: 6px 12px; border-radius: 4px; display: inline-block;">
                                A customer has booked a meeting with you
                            </p>
                        </td>
                    </tr>

                    <!-- Business Content -->
                    <tr>
                        <td style="padding: 30px;">
                            <h2 style="margin: 0 0 20px 0; color: #2c5aa0; font-size: 22px; font-weight: 600; text-align: center;">
                                ${meetingData.title}
                            </h2>

                            <!-- Customer Info Card -->
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%); border-radius: 10px; padding: 20px; margin-bottom: 25px;">
                                <tr>
                                    <td>
                                        <h3 style="margin: 0 0 15px 0; color: #0d47a1; font-size: 18px; font-weight: 600;">
                                            👤 Customer Information
                                        </h3>
                                        <table cellpadding="0" cellspacing="0" border="0" width="100%">
                                            <tr>
                                                <td style="padding: 8px 0; color: #1565c0; font-weight: 600; width: 100px;">Name:</td>
                                                <td style="padding: 8px 0; color: #0d47a1; font-weight: 500;">${customerName}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 8px 0; color: #1565c0; font-weight: 600;">Email:</td>
                                                <td style="padding: 8px 0; color: #0d47a1; font-weight: 500;">
                                                    <a href="mailto:${customerEmail}" style="color: #0d47a1; text-decoration: none;">${customerEmail}</a>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>

                            <!-- Meeting Details Card -->
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: linear-gradient(135deg, #f3e5f5 0%, #e1bee7 100%); border-radius: 10px; padding: 20px; margin-bottom: 25px;">
                                <tr>
                                    <td>
                                        <h3 style="margin: 0 0 15px 0; color: #4a148c; font-size: 18px; font-weight: 600;">
                                            🗓️ Meeting Schedule
                                        </h3>
                                        <table cellpadding="0" cellspacing="0" border="0" width="100%">
                                            <tr>
                                                <td style="padding: 10px 0; color: #6a1b9a; font-weight: 600; width: 120px;">📅 Date:</td>
                                                <td style="padding: 10px 0; color: #4a148c; font-weight: 500; font-size: 16px;">${formattedDate}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 10px 0; color: #6a1b9a; font-weight: 600;">🕐 Time:</td>
                                                <td style="padding: 10px 0; color: #4a148c; font-weight: 500; font-size: 16px;">
                                                    ${formattedTime} - ${formattedEndTime}
                                                    <br><span style="color: #6a1b9a; font-size: 14px;">${timezone}</span>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 10px 0; color: #6a1b9a; font-weight: 600;">⏱️ Duration:</td>
                                                <td style="padding: 10px 0; color: #4a148c; font-weight: 500; font-size: 16px;">${meetingData.duration} minutes</td>
                                            </tr>
                                            ${meetingUrl ? `
                                            <tr>
                                                <td style="padding: 10px 0; color: #6a1b9a; font-weight: 600;">📍 Location:</td>
                                                <td style="padding: 10px 0; color: #4a148c; font-weight: 500; font-size: 16px;">Online Meeting</td>
                                            </tr>
                                            ` : ''}
                                        </table>
                                    </td>
                                </tr>
                            </table>

                            ${meetingData.description ? `
                            <!-- Meeting Notes -->
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: linear-gradient(135deg, #fff3e0 0%, #ffcc80 100%); border-radius: 10px; padding: 20px; margin-bottom: 25px;">
                                <tr>
                                    <td>
                                        <h3 style="margin: 0 0 12px 0; color: #e65100; font-size: 16px; font-weight: 600;">
                                            📝 Customer Notes
                                        </h3>
                                        <p style="margin: 0; color: #bf360c; line-height: 1.6; font-size: 15px;">
                                            ${meetingData.description}
                                        </p>
                                    </td>
                                </tr>
                            </table>
                            ` : ''}

                            <!-- Action Buttons -->
                            ${meetingUrl ? `
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 30px 0;">
                                <tr>
                                    <td style="text-align: center; padding: 10px;">
                                        <table cellpadding="0" cellspacing="0" border="0" style="display: inline-table; margin: 0 5px;">
                                            <tr>
                                                <td class="btn-primary" style="background: linear-gradient(135deg, #2c5aa0 0%, #1e3d72 100%); background-color: #2c5aa0; border-radius: 8px; padding: 15px 35px; border: 3px solid #1e3d72; box-shadow: 0 6px 20px rgba(44, 90, 160, 0.3);">
                                                    <!--[if mso]>
                                                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" style="height:50px;v-text-anchor:middle;width:200px;" arcsize="16%" stroke="f" fillcolor="#2c5aa0">
                                                    <w:anchorlock/>
                                                    <center>
                                                    <![endif]-->
                                                    <a href="${meetingUrl}" style="color: #ffffff; text-decoration: none; font-weight: 700; font-size: 16px; letter-spacing: 0.5px; text-shadow: 0 2px 4px rgba(0,0,0,0.5); display: block; text-transform: uppercase; font-family: Arial, sans-serif; line-height: 20px;">
                                                        🎥 JOIN MEETING
                                                    </a>
                                                    <!--[if mso]>
                                                    </center>
                                                    </v:roundrect>
                                                    <![endif]-->
                                                </td>
                                            </tr>
                                        </table>
                                        <table cellpadding="0" cellspacing="0" border="0" style="display: inline-table; margin: 0 5px;">
                                            <tr>
                                                <td class="btn-success" style="background: linear-gradient(135deg, #388e3c 0%, #2e7d32 100%); background-color: #388e3c; border-radius: 8px; padding: 15px 35px; border: 3px solid #2e7d32; box-shadow: 0 6px 20px rgba(56, 142, 60, 0.3);">
                                                    <!--[if mso]>
                                                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" style="height:50px;v-text-anchor:middle;width:200px;" arcsize="16%" stroke="f" fillcolor="#388e3c">
                                                    <w:anchorlock/>
                                                    <center>
                                                    <![endif]-->
                                                    <a href="mailto:${customerEmail}" style="color: #ffffff; text-decoration: none; font-weight: 700; font-size: 16px; letter-spacing: 0.5px; text-shadow: 0 2px 4px rgba(0,0,0,0.5); display: block; text-transform: uppercase; font-family: Arial, sans-serif; line-height: 20px;">
                                                        📧 EMAIL CUSTOMER
                                                    </a>
                                                    <!--[if mso]>
                                                    </center>
                                                    </v:roundrect>
                                                    <![endif]-->
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                            ` : ''}

                            <!-- Calendar Instructions -->
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: linear-gradient(135deg, #e8f5e8 0%, #c8e6c9 100%); border-radius: 10px; padding: 25px; margin: 25px 0;">
                                <tr>
                                    <td style="text-align: center;">
                                        <div style="background: linear-gradient(135deg, #2e7d32 0%, #1b5e20 100%); color: #ffffff; width: 50px; height: 50px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 15px; text-shadow: 0 2px 4px rgba(0,0,0,0.4);">
                                            📅
                                        </div>
                                        <h3 style="margin: 0 0 10px 0; color: #1b5e20; font-size: 18px; font-weight: 700;">
                                            Calendar Event Added
                                        </h3>
                                        <p style="margin: 0; color: #2e7d32; font-size: 15px; line-height: 1.5;">
                                            <strong>This meeting has been automatically added to your calendar.</strong><br>
                                            Click the ICS attachment to confirm or update your calendar.
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Business Footer -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #37474f 0%, #263238 100%); padding: 25px; text-align: center;">
                            <p style="margin: 0 0 8px 0; color: #cfd8dc; font-size: 14px; font-weight: 500;">
                                Meeting management powered by <strong style="color: #81c784;">Calendit.ai</strong>
                            </p>
                            <p style="margin: 0; color: #90a4ae; font-size: 12px;">
                                You are the organizer of this meeting
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
        `;
    }

    /**
     * Create CUSTOMER email template (Invitation-focused)
     */
    createCustomerEmailTemplate(meetingData) {
        const startDate = moment(meetingData.startDateTime);
        const endDate = moment(meetingData.startDateTime).add(meetingData.duration, 'minutes');

        const formattedDate = startDate.format('dddd, MMMM Do, YYYY');
        const formattedTime = startDate.format('h:mm A');
        const formattedEndTime = endDate.format('h:mm A');
        const timezone = startDate.format('z');

        const organizerName = meetingData.organizer?.name || 'Meeting Host';
        const meetingUrl = meetingData.meetingUrl || '';

        return `
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>Meeting Invitation: ${meetingData.title}</title>
    <!--[if mso]>
    <xml>
        <o:OfficeDocumentSettings>
            <o:PixelsPerInch>96</o:PixelsPerInch>
        </o:OfficeDocumentSettings>
    </xml>
    <![endif]-->
    <style>
        @media only screen and (max-width: 600px) {
            .container { width: 100% !important; }
            .content { padding: 15px !important; }
        }
    </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #f8fafc; padding: 30px 0;">
        <tr>
            <td align="center">
                <table class="container" cellpadding="0" cellspacing="0" border="0" width="600" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 12px 48px rgba(0, 0, 0, 0.12);">
                    
                    <!-- Invitation Header -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center; border: 3px solid #764ba2;">
                            <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.8px; text-shadow: 0 3px 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.8); background-color: rgba(102, 126, 234, 0.9); padding: 10px 20px; border-radius: 8px; display: inline-block;">
                                🎉 You're Invited!
                            </h1>
                            <p style="margin: 20px 0 0 0; color: #ffffff; font-size: 18px; font-weight: 400; text-shadow: 0 2px 4px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.6); background-color: rgba(102, 126, 234, 0.8); padding: 8px 16px; border-radius: 6px; display: inline-block;">
                                ${organizerName} has invited you to a meeting
                            </p>
                        </td>
                    </tr>

                    <!-- Meeting Title -->
                    <tr>
                        <td style="padding: 35px 30px 25px 30px; text-align: center;">
                            <h2 style="margin: 0; color: #1a202c; font-size: 26px; font-weight: 600; line-height: 1.3;">
                                ${meetingData.title}
                            </h2>
                        </td>
                    </tr>

                    <!-- Meeting Details Beautiful Card -->
                    <tr>
                        <td style="padding: 0 30px 30px 30px;">
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: linear-gradient(135deg, #f7fafc 0%, #edf2f7 100%); border-radius: 16px; padding: 30px; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);">
                                <tr>
                                    <td>
                                        <h3 style="margin: 0 0 25px 0; color: #2d3748; font-size: 20px; font-weight: 600; text-align: center; border-bottom: 3px solid #667eea; padding-bottom: 10px; display: inline-block; width: 100%;">
                                            📅 Meeting Details
                                        </h3>
                                        <table cellpadding="0" cellspacing="0" border="0" width="100%">
                                            <tr>
                                                <td style="padding: 15px 0; color: #4a5568; font-weight: 600; width: 140px; vertical-align: top; font-size: 16px;">
                                                    📅 Date:
                                                </td>
                                                <td style="padding: 15px 0; color: #1a202c; font-weight: 500; font-size: 16px;">
                                                    ${formattedDate}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 15px 0; color: #4a5568; font-weight: 600; vertical-align: top; font-size: 16px;">
                                                    🕐 Time:
                                                </td>
                                                <td style="padding: 15px 0; color: #1a202c; font-weight: 500; font-size: 16px;">
                                                    ${formattedTime} - ${formattedEndTime}
                                                    <br><span style="color: #667eea; font-size: 14px; font-weight: 600;">${timezone}</span>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 15px 0; color: #4a5568; font-weight: 600; vertical-align: top; font-size: 16px;">
                                                    ⏱️ Duration:
                                                </td>
                                                <td style="padding: 15px 0; color: #1a202c; font-weight: 500; font-size: 16px;">
                                                    ${meetingData.duration} minutes
                                                </td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 15px 0; color: #4a5568; font-weight: 600; vertical-align: top; font-size: 16px;">
                                                    👤 Host:
                                                </td>
                                                <td style="padding: 15px 0; color: #1a202c; font-weight: 500; font-size: 16px;">
                                                    ${organizerName}
                                                </td>
                                            </tr>
                                            ${meetingUrl ? `
                                            <tr>
                                                <td style="padding: 15px 0; color: #4a5568; font-weight: 600; vertical-align: top; font-size: 16px;">
                                                    📍 Location:
                                                </td>
                                                <td style="padding: 15px 0; color: #1a202c; font-weight: 500; font-size: 16px;">
                                                    Online Meeting
                                                </td>
                                            </tr>
                                            ` : ''}
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    ${meetingData.description ? `
                    <!-- Meeting Notes -->
                    <tr>
                        <td style="padding: 0 30px 30px 30px;">
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: linear-gradient(135deg, #fef5e7 0%, #fed7aa 100%); border-radius: 12px; padding: 25px;">
                                <tr>
                                    <td>
                                        <h3 style="margin: 0 0 15px 0; color: #c05621; font-size: 18px; font-weight: 600;">
                                            📝 Meeting Agenda
                                        </h3>
                                        <p style="margin: 0; color: #9c4221; line-height: 1.7; font-size: 16px;">
                                            ${meetingData.description}
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    ` : ''}

                    <!-- Join Meeting Button -->
                    ${meetingUrl ? `
                    <tr>
                        <td style="padding: 0 30px 40px 30px; text-align: center;">
                            <table cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
                                <tr>
                                    <td class="btn-purple" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); background-color: #667eea; border-radius: 12px; padding: 20px 50px; border: 4px solid #764ba2; box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4);">
                                        <!--[if mso]>
                                        <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" style="height:60px;v-text-anchor:middle;width:300px;" arcsize="20%" stroke="f" fillcolor="#667eea">
                                        <w:anchorlock/>
                                        <center>
                                        <![endif]-->
                                        <a href="${meetingUrl}" style="color: #ffffff; text-decoration: none; font-weight: 700; font-size: 18px; letter-spacing: 1px; text-shadow: 0 3px 6px rgba(0,0,0,0.5); display: block; text-transform: uppercase; text-align: center; font-family: Arial, sans-serif; line-height: 22px;">
                                            🎥 JOIN MEETING NOW
                                        </a>
                                        <!--[if mso]>
                                        </center>
                                        </v:roundrect>
                                        <![endif]-->
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    ` : ''}

                    <!-- Calendar Instructions -->
                    <tr>
                        <td style="padding: 0 30px 40px 30px;">
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: linear-gradient(135deg, #e6fffa 0%, #b2f5ea 100%); border-radius: 16px; padding: 30px;">
                                <tr>
                                    <td style="text-align: center;">
                                        <div style="background: linear-gradient(135deg, #0d9488 0%, #0f766e 100%); color: #ffffff; width: 60px; height: 60px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 28px; margin-bottom: 20px; text-shadow: 0 2px 4px rgba(0,0,0,0.4);">
                                            📎
                                        </div>
                                        <h3 style="margin: 0 0 15px 0; color: #0f766e; font-size: 20px; font-weight: 700;">
                                            Add to Your Calendar
                                        </h3>
                                        <p style="margin: 0 0 20px 0; color: #134e4a; font-size: 16px; line-height: 1.6;">
                                            <strong>📎 Calendar file attached (meeting-invitation.ics)</strong><br>
                                            Click the attachment to automatically add this meeting to your calendar
                                        </p>
                                        
                                        <!-- Step-by-step guide -->
                                        <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top: 20px;">
                                            <tr>
                                                <td style="text-align: center;">
                                                    <h4 style="margin: 0 0 15px 0; color: #0f766e; font-size: 18px; font-weight: 600;">
                                                        ✨ Easy 3-Step Setup
                                                    </h4>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td>
                                                    <table cellpadding="0" cellspacing="0" border="0" width="100%">
                                                        <tr>
                                                            <td style="padding: 10px; text-align: center; width: 33%;">
                                                                <div style="background: #0d9488; color: #ffffff; width: 35px; height: 35px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 16px; font-weight: bold; margin-bottom: 8px; text-shadow: 0 2px 3px rgba(0,0,0,0.4);">1</div>
                                                                <p style="margin: 0; color: #134e4a; font-size: 14px; font-weight: 600;">Find ICS File</p>
                                                            </td>
                                                            <td style="padding: 10px; text-align: center; width: 33%;">
                                                                <div style="background: #0d9488; color: #ffffff; width: 35px; height: 35px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 16px; font-weight: bold; margin-bottom: 8px; text-shadow: 0 2px 3px rgba(0,0,0,0.4);">2</div>
                                                                <p style="margin: 0; color: #134e4a; font-size: 14px; font-weight: 600;">Click to Open</p>
                                                            </td>
                                                            <td style="padding: 10px; text-align: center; width: 33%;">
                                                                <div style="background: #0d9488; color: #ffffff; width: 35px; height: 35px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 16px; font-weight: bold; margin-bottom: 8px; text-shadow: 0 2px 3px rgba(0,0,0,0.4);">3</div>
                                                                <p style="margin: 0; color: #134e4a; font-size: 14px; font-weight: 600;">Accept Meeting</p>
                                                            </td>
                                                        </tr>
                                                    </table>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Customer Footer -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%); padding: 30px; text-align: center; border-top: 1px solid #e2e8f0;">
                            <p style="margin: 0 0 10px 0; color: #475569; font-size: 15px; font-weight: 500;">
                                Professional meeting invitation powered by <strong style="color: #667eea;">Calendit.ai</strong>
                            </p>
                            <p style="margin: 0; color: #94a3b8; font-size: 13px;">
                                You are invited to this meeting • Looking forward to connecting with you!
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
        `;
    }

    /**
     * Create enhanced HTML email template (DEPRECATED - Use specific templates above)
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
            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 30px 0;">
                <tr>
                    <td style="text-align: center;">
                        <table cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
                            <tr>
                                <td style="background: linear-gradient(135deg, #0078d4 0%, #106ebe 100%); border-radius: 6px; padding: 15px 40px; border: 3px solid #106ebe; box-shadow: 0 4px 12px rgba(0, 120, 212, 0.3);">
                                    <a href="${meetingUrl}" style="color: #ffffff; text-decoration: none; font-weight: 700; font-size: 16px; letter-spacing: 0.5px; text-shadow: 0 3px 6px rgba(0,0,0,0.5); display: block; text-transform: uppercase; text-align: center;">
                                        🎥 JOIN MEETING
                                    </a>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>
        ` : '';

        return `
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>Calendar Invitation: ${meetingData.title}</title>
    <!--[if mso]>
    <xml>
        <o:OfficeDocumentSettings>
            <o:PixelsPerInch>96</o:PixelsPerInch>
        </o:OfficeDocumentSettings>
    </xml>
    <![endif]-->
    <style>
        @media only screen and (max-width: 600px) {
            .container { width: 100% !important; }
            .content { padding: 20px !important; }
            .header { padding: 25px 20px !important; }
        }
    </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f8f9fa; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #f8f9fa; padding: 40px 0;">
        <tr>
            <td align="center">
                <table class="container" cellpadding="0" cellspacing="0" border="0" width="600" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);">
                    
                    <!-- Professional Header -->
                    <tr>
                        <td class="header" style="background: linear-gradient(135deg, #0078d4 0%, #106ebe 100%); padding: 40px 30px; text-align: center; border: 3px solid #106ebe;">
                            <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px; text-shadow: 0 3px 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.8); background-color: rgba(0, 120, 212, 0.9); padding: 10px 20px; border-radius: 8px; display: inline-block;">
                                📅 Meeting Invitation
                            </h1>
                            <p style="margin: 15px 0 0 0; color: #ffffff; font-size: 18px; font-weight: 400; text-shadow: 0 2px 4px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.6); background-color: rgba(0, 120, 212, 0.8); padding: 8px 16px; border-radius: 6px; display: inline-block;">
                                You're cordially invited to join
                            </p>
                        </td>
                    </tr>

                    <!-- Meeting Title -->
                    <tr>
                        <td style="padding: 30px 30px 20px 30px; text-align: center;">
                            <h2 style="margin: 0; color: #1a1a1a; font-size: 24px; font-weight: 600; line-height: 1.3;">
                                ${meetingData.title}
                            </h2>
                        </td>
                    </tr>

                    <!-- Meeting Details Card -->
                    <tr>
                        <td class="content" style="padding: 0 30px 30px 30px;">
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%); border-radius: 8px; padding: 25px;">
                                <tr>
                                    <td>
                                        <h3 style="margin: 0 0 20px 0; color: #495057; font-size: 18px; font-weight: 600; border-bottom: 2px solid #0078d4; padding-bottom: 8px; display: inline-block;">
                                            � Meeting Details
                                        </h3>
                                        <table cellpadding="0" cellspacing="0" border="0" width="100%">
                                            <tr>
                                                <td style="padding: 12px 0; color: #6c757d; font-weight: 600; width: 140px; vertical-align: top;">
                                                    📅 Date:
                                                </td>
                                                <td style="padding: 12px 0; color: #212529; font-weight: 500;">
                                                    ${formattedDate}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 12px 0; color: #6c757d; font-weight: 600; vertical-align: top;">
                                                    🕐 Time:
                                                </td>
                                                <td style="padding: 12px 0; color: #212529; font-weight: 500;">
                                                    ${formattedTime} - ${formattedEndTime}
                                                    <br><span style="color: #6c757d; font-size: 14px;">${timezone}</span>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 12px 0; color: #6c757d; font-weight: 600; vertical-align: top;">
                                                    ⏱️ Duration:
                                                </td>
                                                <td style="padding: 12px 0; color: #212529; font-weight: 500;">
                                                    ${meetingData.duration} minutes
                                                </td>
                                            </tr>
                                            ${meetingUrl ? `
                                            <tr>
                                                <td style="padding: 12px 0; color: #6c757d; font-weight: 600; vertical-align: top;">
                                                    📍 Location:
                                                </td>
                                                <td style="padding: 12px 0; color: #212529; font-weight: 500;">
                                                    Online Meeting
                                                </td>
                                            </tr>
                                            ` : ''}
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    ${meetingData.description ? `
                    <!-- Description Section -->
                    <tr>
                        <td style="padding: 0 30px 30px 30px;">
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #fff8e1; border-left: 4px solid #ffc107; border-radius: 4px; padding: 20px;">
                                <tr>
                                    <td>
                                        <h3 style="margin: 0 0 12px 0; color: #856404; font-size: 16px; font-weight: 600;">
                                            📝 Meeting Notes
                                        </h3>
                                        <p style="margin: 0; color: #856404; line-height: 1.6; font-size: 15px;">
                                            ${meetingData.description}
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    ` : ''}

                    <!-- Join Meeting Button -->
                    ${meetingUrl ? `
                    <tr>
                        <td style="padding: 0 30px 30px 30px; text-align: center;">
                            ${meetingButton}
                        </td>
                    </tr>
                    ` : ''}

                    <!-- Calendar Attachment Notice -->
                    <tr>
                        <td style="padding: 0 30px 30px 30px;">
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: linear-gradient(135deg, #d1ecf1 0%, #bee5eb 100%); border: 1px solid #86cfda; border-radius: 8px; padding: 25px;">
                                <tr>
                                    <td style="text-align: center;">
                                        <div style="background-color: #0c5460; color: #ffffff; width: 50px; height: 50px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 15px; text-shadow: 0 2px 4px rgba(0,0,0,0.4);">
                                            📎
                                        </div>
                                        <h3 style="margin: 0 0 12px 0; color: #0c5460; font-size: 18px; font-weight: 700;">
                                            Calendar Invitation Attached
                                        </h3>
                                        <p style="margin: 0; color: #0c5460; font-size: 15px; line-height: 1.5;">
                                            <strong>This email includes a calendar file (meeting-invitation.ics)</strong><br>
                                            Click the attachment to add this meeting to your calendar automatically
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Professional Instructions -->
                    <tr>
                        <td style="padding: 0 30px 30px 30px;">
                            <table cellpadding="0" cellspacing="0" border="0" width="100%">
                                <tr>
                                    <td>
                                        <h3 style="margin: 0 0 20px 0; color: #495057; font-size: 18px; font-weight: 600; text-align: center;">
                                            🎯 How to Accept This Invitation
                                        </h3>
                                        <table cellpadding="0" cellspacing="0" border="0" width="100%">
                                            <tr>
                                                <td style="padding: 15px; background-color: #ffffff; border: 2px solid #e9ecef; border-radius: 8px; margin-bottom: 10px; vertical-align: top; width: 25%; text-align: center;">
                                                    <div style="background: linear-gradient(135deg, #28a745 0%, #20c997 100%); color: #ffffff; width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 20px; margin-bottom: 10px; text-shadow: 0 2px 3px rgba(0,0,0,0.4);">1</div>
                                                    <p style="margin: 0; color: #495057; font-size: 14px; font-weight: 600;">Find ICS Attachment</p>
                                                </td>
                                                <td style="padding: 15px; background-color: #ffffff; border: 2px solid #e9ecef; border-radius: 8px; margin-bottom: 10px; vertical-align: top; width: 25%; text-align: center;">
                                                    <div style="background: linear-gradient(135deg, #17a2b8 0%, #138496 100%); color: #ffffff; width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 20px; margin-bottom: 10px; text-shadow: 0 2px 3px rgba(0,0,0,0.4);">2</div>
                                                    <p style="margin: 0; color: #495057; font-size: 14px; font-weight: 600;">Click to Open</p>
                                                </td>
                                                <td style="padding: 15px; background-color: #ffffff; border: 2px solid #e9ecef; border-radius: 8px; margin-bottom: 10px; vertical-align: top; width: 25%; text-align: center;">
                                                    <div style="background: linear-gradient(135deg, #ffc107 0%, #fd7e14 100%); color: #ffffff; width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 20px; margin-bottom: 10px; text-shadow: 0 2px 3px rgba(0,0,0,0.4);">3</div>
                                                    <p style="margin: 0; color: #495057; font-size: 14px; font-weight: 600;">Accept Meeting</p>
                                                </td>
                                                <td style="padding: 15px; background-color: #ffffff; border: 2px solid #e9ecef; border-radius: 8px; margin-bottom: 10px; vertical-align: top; width: 25%; text-align: center;">
                                                    <div style="background: linear-gradient(135deg, #6f42c1 0%, #e83e8c 100%); color: #ffffff; width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 20px; margin-bottom: 10px; text-shadow: 0 2px 3px rgba(0,0,0,0.4);">4</div>
                                                    <p style="margin: 0; color: #495057; font-size: 14px; font-weight: 600;">Set Reminders</p>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Professional Footer -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%); padding: 25px 30px; text-align: center; border-top: 1px solid #dee2e6;">
                            <p style="margin: 0 0 8px 0; color: #6c757d; font-size: 14px; font-weight: 500;">
                                Professional calendar invitation powered by <strong style="color: #0078d4;">Calendit.ai</strong>
                            </p>
                            <p style="margin: 0; color: #adb5bd; font-size: 12px;">
                                ${isOrganizer ? 'You are the organizer of this meeting' : 'You are invited to this meeting'}
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
        `;
    }

    /**
     * Send calendar invitation with enhanced error handling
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
            console.log('🔧 Enhanced Calendar Service: Sending calendar invitations...');
            console.log(`📧 Meeting: ${meetingData.title}`);
            console.log(`👥 Recipients: Organizer + ${meetingData.attendees?.length || 0} attendees`);

            if (!this.transporter) {
                throw new Error('Email transporter not available');
            }

            // Create ICS content
            const icsContent = this.createICSContent(meetingData);
            const icsBuffer = Buffer.from(icsContent, 'utf8');

            const promises = [];

            // Function to send email with retry logic
            const sendEmailWithRetry = async (emailOptions, retries = 2) => {
                for (let i = 0; i <= retries; i++) {
                    try {
                        const result = await this.transporter.sendMail(emailOptions);
                        return result;
                    } catch (error) {
                        console.warn(`⚠️ Email send attempt ${i + 1} failed:`, error.message);
                        if (i === retries) throw error;
                        await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1))); // Wait before retry
                    }
                }
            };

            // Send to ORGANIZER (Business-focused email)
            if (meetingData.organizer?.email) {
                const organizerPromise = (async () => {
                    try {
                        const organizerHtml = this.createOrganizerEmailTemplate(meetingData);

                        const organizerMailOptions = {
                            from: config.EMAIL_FROM,
                            to: meetingData.organizer.email,
                            subject: `📋 New Meeting Scheduled: ${meetingData.title}`,
                            html: organizerHtml,
                            attachments: [
                                {
                                    filename: 'meeting-invitation.ics',
                                    content: icsBuffer,
                                    contentType: 'text/calendar; charset=utf-8; method=REQUEST'
                                }
                            ]
                        };

                        const organizerResult = await sendEmailWithRetry(organizerMailOptions);
                        console.log(`✅ Enhanced: Business email sent to ORGANIZER: ${meetingData.organizer.email}`);

                        return {
                            recipient: meetingData.organizer.email,
                            type: 'organizer',
                            success: true,
                            messageId: organizerResult.messageId
                        };
                    } catch (error) {
                        console.error(`❌ Enhanced: Failed to send to organizer: ${error.message}`);
                        return {
                            recipient: meetingData.organizer.email,
                            type: 'organizer',
                            success: false,
                            error: error.message
                        };
                    }
                })();

                promises.push(organizerPromise);
            }

            // Send to CUSTOMERS/ATTENDEES (Invitation-focused email)
            if (meetingData.attendees && meetingData.attendees.length > 0) {
                for (const attendee of meetingData.attendees) {
                    const attendeePromise = (async () => {
                        try {
                            const customerHtml = this.createCustomerEmailTemplate(meetingData);

                            const attendeeMailOptions = {
                                from: config.EMAIL_FROM,
                                to: attendee.email,
                                subject: `📅 Meeting Invitation: ${meetingData.title}`,
                                html: customerHtml,
                                attachments: [
                                    {
                                        filename: 'meeting-invitation.ics',
                                        content: icsBuffer,
                                        contentType: 'text/calendar; charset=utf-8; method=REQUEST'
                                    }
                                ]
                            };

                            const attendeeResult = await sendEmailWithRetry(attendeeMailOptions);
                            console.log(`✅ Enhanced: Meeting invitation sent to CUSTOMER: ${attendee.email}`);

                            return {
                                recipient: attendee.email,
                                type: 'customer',
                                success: true,
                                messageId: attendeeResult.messageId
                            };
                        } catch (error) {
                            console.error(`❌ Enhanced: Failed to send to attendee ${attendee.email}: ${error.message}`);
                            return {
                                recipient: attendee.email,
                                type: 'attendee',
                                success: false,
                                error: error.message
                            };
                        }
                    })();

                    promises.push(attendeePromise);
                }
            }

            // Wait for all emails to be sent
            const results = await Promise.all(promises);
            const successCount = results.filter(r => r.success).length;
            const totalCount = results.length;

            console.log(`🎉 Enhanced: Calendar invitations sent: ${successCount}/${totalCount}`);
            console.log('📧 Enhanced: Recipients will receive ICS files they can accept');

            return {
                success: successCount > 0,
                results: results,
                successCount: successCount,
                totalCount: totalCount,
                hasICS: true,
                icsContent: icsContent,
                method: 'Enhanced ICS Calendar Files',
                message: `Enhanced calendar invitations sent to ${successCount}/${totalCount} recipients`
            };

        } catch (error) {
            console.error('❌ Enhanced calendar invitation failed:', error);
            return {
                success: false,
                error: error.message,
                hasICS: false,
                method: 'Enhanced Failed',
                message: 'Enhanced calendar invitation system failed'
            };
        }
    }
}

module.exports = EnhancedCalendarService;
