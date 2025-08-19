/**
 * Send Test Calendar Invitation to Naveen
 * Uses the working ICS method to send calendar invitation
 */

const EmailService = require('../src/services/emailService');

async function sendTestCalendarToNaveen() {
    console.log('📧 SENDING TEST CALENDAR INVITATION TO NAVEEN\n');

    const emailService = new EmailService();

    // Meeting data for Naveen's test
    const meetingData = {
        guestEmail: 'naveen.k@vitelglobal.com',
        guestName: 'Naveen Kandula',
        hostName: 'Calendit.ai Development Team',
        meetingTitle: '🎯 Outlook Calendar Integration Test',
        scheduledAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(), // 3 hours from now
        duration: 30, // 30 minutes
        meetingLink: 'https://zoom.us/j/1234567890?pwd=testpassword123',
        notes: 'This is a test of the Outlook calendar integration. You should receive this as a calendar invitation that you can add directly to your Outlook calendar. If you see this meeting in your calendar, the integration is working correctly!',
        timezone: 'UTC',
        date: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().split('T')[0],
        time: new Date(Date.now() + 3 * 60 * 60 * 1000).toTimeString().split(' ')[0].slice(0, 5)
    };

    console.log('📅 Test Meeting Details:');
    console.log(`   📝 Title: ${meetingData.meetingTitle}`);
    console.log(`   📧 To: ${meetingData.guestEmail}`);
    console.log(`   👤 From: ${meetingData.hostName}`);
    console.log(`   🕒 Time: ${new Date(meetingData.scheduledAt).toLocaleString()}`);
    console.log(`   ⏱️  Duration: ${meetingData.duration} minutes`);
    console.log(`   🔗 Meeting URL: ${meetingData.meetingLink}`);
    console.log(`   📝 Notes: ${meetingData.notes}\n`);

    try {
        console.log('📧 Sending calendar invitation email...');

        await emailService.sendBookingConfirmation(meetingData);

        console.log('🎉 SUCCESS! Calendar invitation sent!');
        console.log('📧 Email sent to: naveen.k@vitelglobal.com');
        console.log('📎 Includes: Calendar ICS attachment');
        console.log('✅ You should be able to add this directly to your Outlook calendar');

        console.log('\n📋 What to expect:');
        console.log('1. Check your email: naveen.k@vitelglobal.com');
        console.log('2. You should see a meeting confirmation email');
        console.log('3. The email will have a calendar attachment (.ics file)');
        console.log('4. Click the attachment to add to your calendar');
        console.log('5. The meeting should appear in your Outlook calendar');

        console.log('\n🎯 This proves the integration works!');
        console.log('🔧 For direct calendar events (no ICS), follow the Azure guide');

    } catch (error) {
        console.error('❌ Failed to send calendar invitation:', error.message);
        console.log('\n🔍 Possible issues:');
        console.log('- Email service not configured');
        console.log('- SMTP settings need adjustment');
        console.log('- Network connectivity issues');
    }

    // Also try the Outlook-first service
    console.log('\n🔄 Testing Outlook-first service...');
    try {
        const result = await emailService.sendOutlookFirstMeetingInvitation(meetingData);

        if (result.success) {
            console.log('✅ Outlook-first service also successful!');
            console.log(`📧 Method used: ${result.method || 'Unknown'}`);
            console.log(`📅 Event ID: ${result.eventId || 'Unknown'}`);
        }
    } catch (outlookError) {
        console.log('⚠️ Outlook-first service info:', outlookError.message);
    }
}

// Run the test
if (require.main === module) {
    sendTestCalendarToNaveen()
        .then(() => {
            console.log('\n🏁 Test calendar invitation completed!');
            console.log('\n💡 NEXT STEPS:');
            console.log('1. Check naveen.k@vitelglobal.com for the calendar invitation');
            console.log('2. Add the meeting to your calendar using the ICS attachment');
            console.log('3. Follow AZURE_FIX_GUIDE.md for direct calendar integration');
            console.log('4. Once Azure is fixed, you\'ll get native calendar events!');
            process.exit(0);
        })
        .catch(error => {
            console.error('Test error:', error);
            process.exit(1);
        });
}

module.exports = { sendTestCalendarToNaveen };
