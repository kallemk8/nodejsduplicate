const moment = require('moment-timezone');

class CalendarService {
    /**
     * Generate ICS calendar file content
     * @param {Object} eventData - Event details
     * @returns {string} ICS file content
     */
    generateICSContent(eventData) {
        const {
            title,
            description,
            startDateTime,
            endDateTime,
            location,
            organizer,
            attendee,
            timezone = 'UTC',
            meetingUrl = null,
            meetingType = 'Virtual Meeting'
        } = eventData;

        // Generate unique UID
        const uid = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}@calendit.ai`;

        // Format dates for ICS (UTC format)
        const formatICSDate = (date) => {
            return moment(date).utc().format('YYYYMMDDTHHmmss') + 'Z';
        };

        // Clean text for ICS format (escape special characters)
        const cleanText = (text) => {
            if (!text) return '';
            return text
                .replace(/\\/g, '\\\\')
                .replace(/;/g, '\\;')
                .replace(/,/g, '\\,')
                .replace(/\n/g, '\\n')
                .replace(/\r/g, '\\r');
        };

        // Enhanced description with meeting details
        let enhancedDescription = cleanText(description);
        if (meetingUrl) {
            enhancedDescription += `\\n\\nJoin ${meetingType}: ${meetingUrl}`;
        }

        const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//calendit.ai//Meeting Scheduler//EN
CALSCALE:GREGORIAN
METHOD:REQUEST
BEGIN:VEVENT
UID:${uid}
DTSTART:${formatICSDate(startDateTime)}
DTEND:${formatICSDate(endDateTime)}
SUMMARY:${cleanText(title)}
DESCRIPTION:${enhancedDescription}
LOCATION:${cleanText(location || meetingUrl || 'Virtual Meeting')}
ORGANIZER;CN="${cleanText(organizer.name)}":mailto:${organizer.email}
ATTENDEE;CN="${cleanText(attendee.name)}";RSVP=TRUE:mailto:${attendee.email}
STATUS:CONFIRMED
SEQUENCE:0
CLASS:PUBLIC
TRANSP:OPAQUE
BEGIN:VALARM
TRIGGER:-PT15M
DESCRIPTION:Meeting reminder - 15 minutes
ACTION:DISPLAY
END:VALARM
BEGIN:VALARM
TRIGGER:-PT24H
DESCRIPTION:Meeting reminder - 24 hours
ACTION:EMAIL
ATTENDEE:mailto:${attendee.email}
SUMMARY:Meeting reminder: ${cleanText(title)}
END:VALARM
END:VEVENT
END:VCALENDAR`;

        return icsContent;
    }

    /**
     * Create calendar event data from booking information
     * @param {Object} booking - Booking details
     * @returns {Object} Calendar event data
     */
    createEventFromBooking(booking) {
        const {
            title,
            date,
            time,
            duration,
            timezone,
            guestInfo,
            organizer,
            googleMeeting,
            zoomMeeting
        } = booking;

        // Create start and end datetime
        const startDateTime = moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone || 'UTC');
        const endDateTime = startDateTime.clone().add(duration, 'minutes');

        // Create description with meeting details
        let description = `Meeting with ${guestInfo.name}`;
        if (guestInfo.email) {
            description += `\nGuest Email: ${guestInfo.email}`;
        }
        if (guestInfo.phone) {
            description += `\nGuest Phone: ${guestInfo.phone}`;
        }
        if (guestInfo.notes) {
            description += `\nNotes: ${guestInfo.notes}`;
        }

        // Add meeting platform details
        let meetingUrl = null;
        let meetingType = 'Virtual Meeting';
        let location = 'Virtual Meeting';

        if (googleMeeting && googleMeeting.joinUrl) {
            description += `\n\nJoin Google Meet: ${googleMeeting.joinUrl}`;
            if (googleMeeting.meetingId) {
                description += `\nMeeting ID: ${googleMeeting.meetingId}`;
            }
            meetingUrl = googleMeeting.joinUrl;
            meetingType = 'Google Meet';
            location = googleMeeting.joinUrl;
        } else if (zoomMeeting && zoomMeeting.joinUrl) {
            description += `\n\nJoin Zoom Meeting: ${zoomMeeting.joinUrl}`;
            if (zoomMeeting.meetingId) {
                description += `\nMeeting ID: ${zoomMeeting.meetingId}`;
            }
            if (zoomMeeting.password) {
                description += `\nPassword: ${zoomMeeting.password}`;
            }
            meetingUrl = zoomMeeting.joinUrl;
            meetingType = 'Zoom Meeting';
            location = zoomMeeting.joinUrl;
        }

        return {
            uid: `booking-${Date.now()}-${Math.random().toString(36).substr(2, 9)}@calendit.ai`,
            title: title,
            description: description,
            startDateTime: startDateTime.toDate(),
            endDateTime: endDateTime.toDate(),
            location: location,
            meetingUrl: meetingUrl,
            meetingType: meetingType,
            organizer: {
                name: organizer?.name || 'Meeting Organizer',
                email: organizer?.email || 'no-reply@calendit.ai'
            },
            attendee: {
                name: guestInfo.name,
                email: guestInfo.email
            },
            timezone: timezone || 'UTC'
        };
    }

    /**
     * Generate calendar attachment for email
     * @param {Object} booking - Booking details
     * @returns {Object} Email attachment object
     */
    generateCalendarAttachment(booking) {
        const eventData = this.createEventFromBooking(booking);
        const icsContent = this.generateICSContent(eventData);

        return {
            filename: `meeting-${booking.date}-${booking.time.replace(':', '')}.ics`,
            content: icsContent,
            contentType: 'text/calendar; charset=utf-8; method=REQUEST'
        };
    }

    /**
     * Create Google Calendar URL for quick add
     * @param {Object} booking - Booking details
     * @returns {string} Google Calendar URL
     */
    createGoogleCalendarUrl(booking) {
        const eventData = this.createEventFromBooking(booking);

        const formatGoogleDate = (date) => {
            return moment(date).utc().format('YYYYMMDDTHHmmss') + 'Z';
        };

        const params = new URLSearchParams({
            action: 'TEMPLATE',
            text: eventData.title,
            dates: `${formatGoogleDate(eventData.startDateTime)}/${formatGoogleDate(eventData.endDateTime)}`,
            details: eventData.description,
            location: eventData.location,
            sf: true,
            output: 'xml'
        });

        return `https://calendar.google.com/calendar/render?${params.toString()}`;
    }

    /**
     * Create Outlook Calendar URL for quick add
     * @param {Object} booking - Booking details
     * @returns {string} Outlook Calendar URL
     */
    createOutlookCalendarUrl(booking) {
        const eventData = this.createEventFromBooking(booking);

        const formatOutlookDate = (date) => {
            return moment(date).utc().toISOString();
        };

        const params = new URLSearchParams({
            path: '/calendar/action/compose',
            rru: 'addevent',
            subject: eventData.title,
            startdt: formatOutlookDate(eventData.startDateTime),
            enddt: formatOutlookDate(eventData.endDateTime),
            body: eventData.description,
            location: eventData.location
        });

        return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
    }

    /**
     * Get all calendar URLs for a booking
     * @param {Object} booking - Booking details
     * @returns {Object} Calendar URLs
     */
    getCalendarUrls(booking) {
        return {
            google: this.createGoogleCalendarUrl(booking),
            outlook: this.createOutlookCalendarUrl(booking),
            ics: this.generateCalendarAttachment(booking)
        };
    }
}

module.exports = new CalendarService();
