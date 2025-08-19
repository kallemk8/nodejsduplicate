/**
 * Direct Calendar Invitation Service - No Email Template
 * Sends only calendar invitations via Outlook without additional email content
 * Also handles cancellations and reschedules with proper calendar updates
 */

const axios = require('axios');
const icalGenerator = require('ical-generator');
const { v4: uuidv4 } = require('uuid');
const nodemailer = require('nodemailer');

class DirectCalendarInvitationService {
    constructor() {
        this.isInitialized = false;
        this.transporter = null;
        this.setupEmailTransporter();
    }

    setupEmailTransporter() {
        // Use the same email configuration as the main system
        // but only for sending calendar invitations
        const {
            EMAIL_HOST,
            EMAIL_PORT,
            EMAIL_USER,
            EMAIL_PASS,
            EMAIL_FROM
        } = process.env;

        if (EMAIL_USER && EMAIL_PASS) {
            this.transporter = nodemailer.createTransport({
                host: EMAIL_HOST,
                port: parseInt(EMAIL_PORT) || 587,
                secure: false,
                auth: {
                    user: EMAIL_USER,
                    pass: EMAIL_PASS
                },
                tls: {
                    rejectUnauthorized: false
                }
            });

            this.isInitialized = true;
        } else {
            console.warn('⚠️ Email credentials not provided. Calendar invitation service will be disabled.');
            this.transporter = null;
        }
    }

    /**
     * Send a calendar invitation directly without using email templates
     * @param {Object} eventData - Meeting/event data
     * @returns {Object} Result of the operation
     */
    async sendDirectCalendarInvitation(eventData) {
        try {
            console.log('📅 Direct Calendar Invitation: Starting...');

            if (!this.isInitialized || !this.transporter) {
                console.error('📅 Direct Calendar Invitation: Not initialized or no transporter available');
                return {
                    success: false,
                    message: 'Calendar invitation service not initialized'
                };
            }

            // Extract required data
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

            // Generate the ICS calendar content
            const calendarContent = this.generateCalendarContent(eventData);
            if (!calendarContent) {
                return {
                    success: false,
                    message: 'Failed to generate calendar content'
                };
            }

            // Format subject and minimal email text
            const meetingSubject = summary || 'Meeting Invitation';

            // Send to each attendee
            const sentInvitations = [];
            for (const attendee of [organizer, ...attendees]) {
                // Skip duplicates
                if (sentInvitations.includes(attendee.email)) continue;

                try {
                    // Send minimal email with calendar attachment
                    const mailOptions = {
                        from: {
                            name: organizer.name,
                            address: process.env.EMAIL_FROM || organizer.email
                        },
                        to: attendee.email,
                        subject: meetingSubject,
                        text: 'Your calendar invitation is attached.',
                        icalEvent: {
                            filename: 'invitation.ics',
                            method: 'REQUEST',
                            content: calendarContent
                        },
                        headers: {
                            'X-Unseen': 1,
                            'X-Auto-Response-Suppress': 'OOF, DR, RN, NRN, AutoReply'
                        }
                    };

                    await this.transporter.sendMail(mailOptions);
                    sentInvitations.push(attendee.email);
                    console.log(`📅 Direct Calendar Invitation: Sent to ${attendee.email}`);
                } catch (error) {
                    console.error(`📅 Direct Calendar Invitation: Error sending to ${attendee.email}:`, error.message);
                }
            }

            return {
                success: sentInvitations.length > 0,
                sentTo: sentInvitations,
                attendeeCount: sentInvitations.length,
                message: sentInvitations.length > 0
                    ? `Calendar invitations sent to ${sentInvitations.length} recipients`
                    : 'Failed to send calendar invitations'
            };

        } catch (error) {
            console.error('📅 Direct Calendar Invitation: Error:', error.message);
            return {
                success: false,
                message: `Calendar invitation error: ${error.message}`
            };
        }
    }

    /**
     * Generate the calendar content in ICS format
     * @param {Object} eventData - Meeting/event data
     * @returns {String} ICS calendar content
     */
    generateCalendarContent(eventData) {
        try {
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
            const calendar = icalGenerator.default({
                domain: 'calendit.ai',
                prodId: { company: 'Calendit.ai', product: 'Meeting Scheduler' }
            });

            // Format dates
            const startDate = new Date(startDateTime);
            const endDate = new Date(new Date(startDateTime).getTime() + (duration * 60000));

            // Prepare event description with meeting link if available
            let eventDescription = description || '';
            if (meetingUrl) {
                eventDescription += `\n\nJoin ${meetingType}: ${meetingUrl}`;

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

            // Create event
            const event = calendar.createEvent({
                start: startDate,
                end: endDate,
                summary: summary,
                description: eventDescription,
                organizer: organizer ? { name: organizer.name, email: organizer.email } : undefined,
                timezone: timezone,
                uid: uuidv4(),
                sequence: 0,
                method: 'REQUEST'
            });

            // Add location if meeting URL exists
            if (meetingUrl) {
                event.location(meetingUrl);
            }

            // Add attendees
            attendees.forEach(attendee => {
                event.createAttendee({
                    name: attendee.name,
                    email: attendee.email,
                    rsvp: true,
                    role: attendee.optional ? 'OPT-PARTICIPANT' : 'REQ-PARTICIPANT'
                });
            });

            // Add organizer as attendee if not already included
            const organizerIsAttendee = attendees.some(att => att.email === organizer.email);
            if (organizer && !organizerIsAttendee) {
                event.createAttendee({
                    name: organizer.name,
                    email: organizer.email,
                    rsvp: true,
                    role: 'REQ-PARTICIPANT'
                });
            }

            // Generate ICS content
            return calendar.toString();
        } catch (error) {
            console.error('📅 Calendar Content Generation Error:', error.message);
            return null;
        }
    }

    /**
     * Send a calendar cancellation notification
     * @param {Object} params - Cancellation parameters
     * @returns {Object} Result of the operation
     */
    async sendCancellationNotification(params) {
        try {
            const { meeting, cancelledBy, reason } = params;

            if (!this.isInitialized || !this.transporter) {
                console.error('📅 Calendar Cancellation: Service not initialized');
                return {
                    success: false,
                    message: 'Calendar service not initialized'
                };
            }

            // Extract meeting details
            const {
                title: summary,
                startTime,
                endTime,
                guestEmail,
                guestName,
                hostId
            } = meeting;

            // Get host details
            const hostEmail = meeting.hostEmail || (meeting.organizer ? meeting.organizer.email : null);
            const hostName = meeting.hostName || (meeting.organizer ? meeting.organizer.name : 'Meeting Host');

            // Create calendar event for cancellation
            const calendar = icalGenerator({
                prodId: { company: 'MeetSlot.ai', product: 'Scheduling' },
                domain: 'meetslot.ai',
                name: 'Meeting Cancellation'
            });

            // Create event with cancellation status
            const event = calendar.createEvent({
                id: meeting._id || uuidv4(),
                summary: `CANCELLED: ${summary}`,
                description: `This meeting has been cancelled by ${cancelledBy}.\n${reason ? `Reason: ${reason}` : ''}`,
                start: new Date(startTime),
                end: new Date(endTime),
                status: 'CANCELLED',
                method: 'CANCEL',
                organizer: {
                    name: hostName,
                    email: hostEmail
                },
                attendees: [
                    { name: guestName, email: guestEmail, rsvp: true }
                ],
                sequence: 1
            });

            // Generate ICS content
            const calendarContent = calendar.toString();

            // Send cancellation notifications
            const sentNotifications = [];
            const recipients = [
                { email: hostEmail, name: hostName },
                { email: guestEmail, name: guestName }
            ];

            for (const recipient of recipients) {
                // Skip duplicates
                if (sentNotifications.includes(recipient.email)) continue;

                const mailOptions = {
                    from: process.env.EMAIL_FROM || 'calendar@meetslot.ai',
                    to: `${recipient.name} <${recipient.email}>`,
                    subject: `CANCELLED: ${summary}`,
                    text: `This meeting has been cancelled.\n${reason ? `Reason: ${reason}` : ''}`,
                    icalEvent: {
                        filename: 'cancellation.ics',
                        method: 'CANCEL',
                        content: calendarContent
                    },
                    headers: {
                        'X-Unsent': '1',
                        'X-MS-Exchange-CalendarItemType': 'CanceledMeeting'
                    }
                };

                await this.transporter.sendMail(mailOptions);
                sentNotifications.push(recipient.email);
            }

            return {
                success: true,
                message: `Cancellation notifications sent to ${sentNotifications.length} recipients`,
                attendeeCount: sentNotifications.length
            };

        } catch (error) {
            console.error('📅 Calendar Cancellation Error:', error.message);
            return {
                success: false,
                message: `Failed to send cancellation: ${error.message}`
            };
        }
    }

    /**
     * Send a calendar reschedule notification
     * @param {Object} params - Reschedule parameters
     * @returns {Object} Result of the operation
     */
    async sendRescheduleNotification(params) {
        try {
            const {
                meeting,
                rescheduledBy,
                reason,
                oldStartTime,
                oldEndTime
            } = params;

            if (!this.isInitialized || !this.transporter) {
                console.error('📅 Calendar Reschedule: Service not initialized');
                return {
                    success: false,
                    message: 'Calendar service not initialized'
                };
            }

            // Extract meeting details
            const {
                title: summary,
                startTime: newStartTime,
                endTime: newEndTime,
                guestEmail,
                guestName,
                duration,
                timezone = 'UTC',
                meetingLink
            } = meeting;

            // Get host details
            const hostEmail = meeting.hostEmail || (meeting.organizer ? meeting.organizer.email : null);
            const hostName = meeting.hostName || (meeting.organizer ? meeting.organizer.name : 'Meeting Host');

            // First create a cancellation for the old time slot
            const cancelCalendar = icalGenerator({
                prodId: { company: 'MeetSlot.ai', product: 'Scheduling' },
                domain: 'meetslot.ai',
                name: 'Meeting Cancellation',
                method: 'CANCEL'
            });

            cancelCalendar.createEvent({
                id: `${meeting._id || uuidv4()}-old`,
                summary: `CANCELLED: ${summary}`,
                description: `This meeting has been rescheduled by ${rescheduledBy}.\n${reason ? `Reason: ${reason}` : ''}`,
                start: new Date(oldStartTime),
                end: new Date(oldEndTime),
                status: 'CANCELLED',
                method: 'CANCEL',
                organizer: {
                    name: hostName,
                    email: hostEmail
                },
                attendees: [
                    { name: guestName, email: guestEmail, rsvp: true }
                ],
                sequence: 1
            });

            // Then create a new invitation for the new time slot
            const newCalendar = icalGenerator({
                prodId: { company: 'MeetSlot.ai', product: 'Scheduling' },
                domain: 'meetslot.ai',
                name: 'Meeting Invitation',
                method: 'REQUEST'
            });

            // Prepare event data
            const eventData = {
                id: `${meeting._id || uuidv4()}-new`,
                summary: `${summary} (Rescheduled)`,
                description: `This meeting has been rescheduled by ${rescheduledBy}.\n${reason ? `Reason: ${reason}` : ''}`,
                start: new Date(newStartTime),
                end: new Date(newEndTime),
                location: meetingLink ? `Virtual: ${meetingLink}` : 'Online meeting',
                url: meetingLink,
                status: 'CONFIRMED',
                method: 'REQUEST',
                organizer: {
                    name: hostName,
                    email: hostEmail
                },
                attendees: [
                    { name: guestName, email: guestEmail, rsvp: true }
                ],
                sequence: 2
            };

            // Create the new event
            newCalendar.createEvent(eventData);

            // Generate ICS content for both calendars
            const cancelContent = cancelCalendar.toString();
            const newContent = newCalendar.toString();

            // Send reschedule notifications
            const sentNotifications = [];
            const recipients = [
                { email: hostEmail, name: hostName },
                { email: guestEmail, name: guestName }
            ];

            for (const recipient of recipients) {
                // Skip duplicates
                if (sentNotifications.includes(recipient.email)) continue;

                // First send cancellation
                const cancelMailOptions = {
                    from: process.env.EMAIL_FROM || 'calendar@meetslot.ai',
                    to: `${recipient.name} <${recipient.email}>`,
                    subject: `CANCELLED: ${summary} (Previous Time)`,
                    text: `Your previous meeting has been cancelled due to rescheduling.\n${reason ? `Reason: ${reason}` : ''}`,
                    icalEvent: {
                        filename: 'cancellation.ics',
                        method: 'CANCEL',
                        content: cancelContent
                    },
                    headers: {
                        'X-Unsent': '1',
                        'X-MS-Exchange-CalendarItemType': 'CanceledMeeting'
                    }
                };

                await this.transporter.sendMail(cancelMailOptions);

                // Then send new invitation
                const newMailOptions = {
                    from: process.env.EMAIL_FROM || 'calendar@meetslot.ai',
                    to: `${recipient.name} <${recipient.email}>`,
                    subject: `${summary} (Rescheduled)`,
                    text: `This meeting has been rescheduled.\nNew time: ${new Date(newStartTime).toLocaleString()}.\n${reason ? `Reason: ${reason}` : ''}`,
                    icalEvent: {
                        filename: 'invitation.ics',
                        method: 'REQUEST',
                        content: newContent
                    }
                };

                await this.transporter.sendMail(newMailOptions);
                sentNotifications.push(recipient.email);
            }

            return {
                success: true,
                message: `Reschedule notifications sent to ${sentNotifications.length} recipients`,
                attendeeCount: sentNotifications.length
            };

        } catch (error) {
            console.error('📅 Calendar Reschedule Error:', error.message);
            return {
                success: false,
                message: `Failed to send reschedule notification: ${error.message}`
            };
        }
    }
}

module.exports = DirectCalendarInvitationService;
