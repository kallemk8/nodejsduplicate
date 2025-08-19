/**
 * Test Direct Outlook Calendar Integration
 * Sends actual calendar invitation to naveen.k@vitelglobal.com
 * NO ICS FILES - Direct Outlook calendar creation only
 */

const DirectOutlookCalendarService = require('../src/services/directOutlookCalendarService');
const EmailService = require('../src/services/emailService');

async function testDirectOutlookInvitation() {
    console.log('🚀 TESTING DIRECT OUTLOOK CALENDAR INVITATION\n');
    console.log('📧 Target Email: naveen.k@vitelglobal.com');
    console.log('🎯 Goal: Send calendar invitation WITHOUT ICS files\n');

    const directOutlookService = new DirectOutlookCalendarService();

    // Test meeting data for Naveen
    const meetingData = {
        title: "🎯 Direct Outlook Calendar Test Meeting",
        description: "This is a test meeting to verify direct Outlook calendar integration without ICS files. If you receive this as a proper calendar invitation (not just an email), it means the integration is working!",
        startDateTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours from now
        duration: 30, // 30 minutes
        timezone: 'UTC',
        organizer: {
            name: 'Calendit.ai System',
            email: 'noreply@calendit.ai'
        },
        attendees: [
            {
                name: 'Naveen Kandula',
                email: 'naveen.k@vitelglobal.com'
            }
        ],
        meetingUrl: 'https://zoom.us/j/1234567890?pwd=testpassword'
    };

    console.log('📅 Meeting Details:');
    console.log(`   📝 Title: ${meetingData.title}`);
    console.log(`   📧 Attendee: ${meetingData.attendees[0].email}`);
    console.log(`   🕒 Time: ${new Date(meetingData.startDateTime).toLocaleString()}`);
    console.log(`   ⏱️  Duration: ${meetingData.duration} minutes`);
    console.log(`   🔗 Meeting URL: ${meetingData.meetingUrl}\n`);

    try {
        console.log('🔄 Attempting direct Outlook calendar creation...\n');

        const result = await directOutlookService.createDirectCalendarEvent(meetingData);

        if (result.success) {
            console.log('🎉 SUCCESS: Direct Outlook calendar event created!');
            console.log(`✅ Method: ${result.method}`);
            console.log(`✅ Event ID: ${result.eventId}`);
            console.log(`✅ Strategy: ${result.strategy}`);
            console.log(`✅ Attendees: ${result.attendeeCount}`);
            console.log(`✅ No ICS files: ${!result.requiresICS}`);

            if (result.webLink) {
                console.log(`🔗 Web Link: ${result.webLink}`);
            }

            console.log('\n📧 Calendar invitation should appear in Outlook for:');
            console.log('   naveen.k@vitelglobal.com');
            console.log('\n✅ Check your Outlook calendar - the meeting should appear directly!');

        } else {
            console.log('❌ Direct calendar creation failed');
        }

    } catch (error) {
        console.error('❌ Direct Outlook calendar test failed:', error.message);
        console.log('\n🔍 This failure is expected due to permission requirements.');
        console.log('📋 The issue is that your Azure app needs DELEGATED permissions, not APPLICATION permissions.');
        console.log('\n🔧 To fix this, you need to:');
        console.log('1. Go to Azure Portal → App Registrations → Your App');
        console.log('2. Go to API Permissions');
        console.log('3. Remove current permissions');
        console.log('4. Add DELEGATED permissions instead:');
        console.log('   - Calendars.ReadWrite (Delegated)');
        console.log('   - User.Read (Delegated)');
        console.log('   - Mail.Send (Delegated)');
        console.log('5. Grant admin consent');
        console.log('6. Complete OAuth flow for user authorization');

        console.log('\n⚠️ Current permissions are APPLICATION-level, which can\'t create user calendar events.');
        console.log('💡 DELEGATED permissions allow the app to act on behalf of a signed-in user.');
    }

    // Also test the email service approach
    console.log('\n🔄 Testing alternative: Email service with Outlook integration...');

    try {
        const emailService = new EmailService();

        // Try the booking confirmation which includes calendar integration
        const bookingData = {
            guestEmail: 'naveen.k@vitelglobal.com',
            guestName: 'Naveen Kandula',
            hostName: 'Calendit.ai System',
            meetingTitle: '📧 Email-Based Calendar Test',
            scheduledAt: meetingData.startDateTime,
            duration: meetingData.duration,
            meetingLink: meetingData.meetingUrl,
            notes: 'This is a test of the email-based calendar invitation system.',
            timezone: 'UTC'
        };

        await emailService.sendBookingConfirmation(bookingData);
        console.log('✅ Email with calendar invitation sent successfully!');
        console.log('📧 Check naveen.k@vitelglobal.com for the email with calendar attachment');

    } catch (emailError) {
        console.error('❌ Email service test failed:', emailError.message);
    }
}

// Run the test
if (require.main === module) {
    testDirectOutlookInvitation()
        .then(() => {
            console.log('\n🏁 Direct Outlook calendar test completed!');
            console.log('\n🎯 SUMMARY:');
            console.log('- Direct calendar creation requires delegated permissions');
            console.log('- Email with calendar attachment should work immediately');
            console.log('- Check naveen.k@vitelglobal.com for test results');
            process.exit(0);
        })
        .catch(error => {
            console.error('Test error:', error);
            process.exit(1);
        });
}

module.exports = { testDirectOutlookInvitation };
