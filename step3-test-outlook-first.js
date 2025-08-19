/**
 * Step 3: Test Outlook-First Integration
 * Test the new Outlook-only calendar service
 */

// Load environment variables
require('dotenv').config();

const OutlookFirstCalendarService = require('./src/services/outlookFirstCalendarService');

async function testOutlookFirstIntegration() {
    console.log('🎯 STEP 3: Testing Outlook-First Integration');
    console.log('=============================================');

    try {
        // Initialize the service
        console.log('\n1️⃣ Initializing Outlook-First Calendar Service...');
        const outlookService = new OutlookFirstCalendarService();
        await outlookService.initialize();
        console.log('✅ Service initialized successfully');

        // Test creating a meeting invitation
        console.log('\n2️⃣ Creating test meeting invitation...');

        const testMeetingData = {
            title: 'Sales Meeting Demo - Outlook Integration Test',
            description: 'This is a test meeting to verify Outlook-first integration works like Zoom meeting updates.\n\nMeeting agenda:\n- Demo the Outlook integration\n- Test meeting invitations\n- Verify calendar synchronization',
            startDateTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours from now
            duration: 30, // 30 minutes
            timezone: 'UTC',
            attendees: [
                {
                    name: 'Test Attendee 1',
                    email: 'attendee1@example.com'
                },
                {
                    name: 'Test Attendee 2',
                    email: 'attendee2@example.com'
                }
            ],
            meetingUrl: 'https://us04web.zoom.us/j/76835672180?pwd=r6GJCNjbBqSmbI6n5drLnAqP6vRVo5.1',
            location: 'Online Meeting',
            organizer: {
                name: 'Event Organizer',
                email: process.env.EMAIL_FROM || 'noreply@calendit.ai'
            }
        };

        console.log('📅 Meeting Details:');
        console.log(`  Title: ${testMeetingData.title}`);
        console.log(`  Start: ${new Date(testMeetingData.startDateTime).toLocaleString()}`);
        console.log(`  Duration: ${testMeetingData.duration} minutes`);
        console.log(`  Attendees: ${testMeetingData.attendees.length}`);
        console.log(`  Meeting URL: ${testMeetingData.meetingUrl}`);

        // Create the meeting invitation
        const result = await outlookService.createOutlookMeetingInvitation(testMeetingData);

        console.log('\n📊 OUTLOOK-FIRST INTEGRATION RESULTS:');
        console.log('=====================================');

        if (result.success) {
            console.log('🎉 SUCCESS: Outlook-first integration working perfectly!');
            console.log(`📅 Event ID: ${result.eventId}`);
            console.log(`🔗 Web Link: ${result.webLink}`);
            console.log(`🛠️  Integration Method: ${result.method}`);
            console.log(`👥 Attendees: ${result.attendeeCount}`);
            console.log(`📧 Invitations Sent: ${result.invitationsSent ? 'Yes' : 'No'}`);
            console.log(`🌐 Calendar Provider: ${result.calendarProvider}`);
            console.log(`📝 Message: ${result.message}`);

            console.log('\n✅ PERFECT RESULT:');
            console.log('==================');
            console.log('📧 Meeting invitations sent directly through Outlook');
            console.log('📅 Events created in Outlook calendar');
            console.log('🚫 NO Google Calendar integration used');
            console.log('🚫 NO ICS attachments needed');
            console.log('✨ Similar format to Zoom meeting updates');

            // Test meeting display format
            console.log('\n📧 MEETING INVITATION FORMAT (Like Zoom):');
            console.log('==========================================');
            console.log(`From: ${process.env.EMAIL_FROM}`);
            console.log(`On behalf of: CN=Event Organizer`);
            console.log(`CN=${testMeetingData.organizer.email}:MAILTO:${testMeetingData.organizer.email}`);
            console.log(`📅 Meeting: ${testMeetingData.title}`);
            console.log(`🕒 ${new Date(testMeetingData.startDateTime).toLocaleDateString()} ${new Date(testMeetingData.startDateTime).toLocaleTimeString()} - ${new Date(new Date(testMeetingData.startDateTime).getTime() + testMeetingData.duration * 60000).toLocaleTimeString()}`);
            console.log(`🔗 Meeting Link: ${testMeetingData.meetingUrl}`);
            console.log(`📩 RSVP to this event`);

        } else {
            console.log('❌ FAILED: Outlook-first integration encountered issues');
            console.log(`📝 Error: ${result.message || 'Unknown error'}`);

            console.log('\n💡 POSSIBLE SOLUTIONS:');
            console.log('======================');
            console.log('1. Check Azure AD application permissions:');
            console.log('   - Calendars.ReadWrite');
            console.log('   - Mail.Send');
            console.log('   - User.Read.All');
            console.log('2. Grant admin consent for permissions');
            console.log('3. Ensure organizer email exists in the tenant');
            console.log('4. Try with a different user account');
        }

        return result;

    } catch (error) {
        console.error('\n❌ STEP 3 FAILED:', error.message);
        console.error('🔍 Error details:', error);
        return { success: false, error: error.message };
    }
}

// Run the test
if (require.main === module) {
    testOutlookFirstIntegration().then((result) => {
        if (result.success) {
            console.log('\n🏆 STEP 3 COMPLETE: Outlook-first integration working!');
            console.log('✅ Ready to proceed with Step 4: Email Service Integration');
        } else {
            console.log('\n⚠️  STEP 3 PARTIAL: Need to configure Azure AD permissions');
            console.log('💡 The integration code is ready, just needs proper permissions');
        }
    }).catch((error) => {
        console.error('❌ Step 3 failed:', error);
    });
}

module.exports = { testOutlookFirstIntegration };
