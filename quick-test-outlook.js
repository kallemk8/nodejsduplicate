const OutlookFirstCalendarService = require('./src/services/outlookFirstCalendarService-working');

async function quickTest() {
    console.log('🧪 Quick Test: Outlook-First Integration');
    console.log('='.repeat(50));

    try {
        const service = new OutlookFirstCalendarService();
        await service.initialize();

        const testMeeting = {
            title: 'Test Outlook Meeting',
            description: 'Testing Outlook-first integration',
            startDateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
            duration: 30,
            organizer: {
                name: 'Test Organizer',
                email: 'test@example.com'
            },
            attendees: [
                { name: 'John Doe', email: 'john@example.com' }
            ],
            meetingUrl: 'https://zoom.us/j/1234567890?pwd=abcdef'
        };

        const result = await service.createOutlookMeetingInvitation(testMeeting);

        if (result.success) {
            console.log('✅ SUCCESS: Outlook integration working!');
            console.log(`📅 Event ID: ${result.eventId}`);
            console.log(`📧 Method: ${result.method}`);
            console.log(`👥 Attendees: ${result.attendeeCount}`);
            console.log(`📎 ICS Attachment: ${result.icsAttachment ? 'Yes' : 'No'}`);
        } else {
            console.log('❌ FAILED: Integration not working');
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

quickTest();
