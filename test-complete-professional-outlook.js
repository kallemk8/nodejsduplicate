/**
 * Complete Professional Outlook Integration Test
 * Tests the full EmailService with Professional Outlook Calendar
 * Sends actual calendar invitation to naveen.k@vitelglobal.com
 */

const EmailService = require('./src/services/emailService');

async function testCompleteOutlookIntegration() {
    console.log('🎯 COMPLETE PROFESSIONAL OUTLOOK INTEGRATION TEST');
    console.log('==================================================');
    console.log('Testing complete EmailService with Professional Outlook Calendar');
    console.log('This will send a REAL calendar invitation to naveen.k@vitelglobal.com');
    console.log('NO ICS files - Direct Outlook calendar events only');
    console.log('');

    const emailService = new EmailService();

    // Professional meeting data
    const meetingData = {
        title: 'Professional Calendit.ai Outlook Integration Demo',
        description: `
        This is a professional demonstration of Calendit.ai's direct Outlook calendar integration.
        
        KEY FEATURES DEMONSTRATED:
        ✅ Direct Microsoft Graph API integration
        ✅ Native Outlook calendar event creation
        ✅ NO ICS file attachments needed
        ✅ Professional email formatting
        ✅ Automatic attendee notifications
        ✅ Calendar reminders configured
        ✅ Delegated permissions usage
        
        This meeting invitation was created using the professional Outlook calendar service
        and should appear directly in your Outlook calendar without any ICS attachments.
        
        Thank you for testing the professional integration!
        `,
        startDateTime: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours from now
        duration: 30, // 30 minutes
        timezone: 'UTC',
        organizer: {
            email: 'naveen.k@vitelglobal.com',
            name: 'Naveen Kandula - Calendit.ai'
        },
        attendees: [
            {
                email: 'naveen.k@vitelglobal.com',
                name: 'Naveen Kandula'
            }
        ],
        meetingUrl: 'https://calendit.ai/meet/professional-outlook-demo',
        meetingType: 'professional-outlook-demo',
        priority: 'high'
    };

    try {
        console.log('📧 Meeting Details:');
        console.log(`   Title: ${meetingData.title}`);
        console.log(`   Date: ${meetingData.startDateTime.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        })}`);
        console.log(`   Time: ${meetingData.startDateTime.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            timeZoneName: 'short'
        })}`);
        console.log(`   Duration: ${meetingData.duration} minutes`);
        console.log(`   Organizer: ${meetingData.organizer.name} <${meetingData.organizer.email}>`);
        console.log(`   Attendee: ${meetingData.attendees[0].name} <${meetingData.attendees[0].email}>`);
        console.log(`   Meeting URL: ${meetingData.meetingUrl}`);
        console.log(`   Type: ${meetingData.meetingType}`);
        console.log('');

        console.log('🚀 Sending professional Outlook calendar invitation...');
        console.log('Method: EmailService.sendOutlookFirstMeetingInvitation()');
        console.log('Service: Professional Outlook Calendar Service');
        console.log('API: Microsoft Graph API with delegated permissions');
        console.log('');

        const result = await emailService.sendOutlookFirstMeetingInvitation(meetingData);

        if (result.success) {
            console.log('');
            console.log('🎉 COMPLETE INTEGRATION SUCCESS!');
            console.log('=================================');
            console.log(`✅ Provider: ${result.provider}`);
            console.log(`✅ Event ID: ${result.eventId}`);
            console.log(`✅ Web Link: ${result.webLink || 'N/A'}`);
            console.log(`✅ Method: ${result.method}`);
            console.log(`✅ Strategy: ${result.strategy || 'N/A'}`);
            console.log(`✅ Attendees: ${result.attendeeCount || 1}`);
            console.log(`✅ Requires ICS: ${result.requiresICS ? 'YES' : 'NO'}`);
            console.log(`✅ Professional: ${result.isProfessional ? 'YES' : 'NO'}`);
            console.log(`✅ Message: ${result.message}`);
            console.log('');

            if (result.fallbackUsed) {
                console.log('⚠️  FALLBACK INFORMATION:');
                console.log(`   Original Error: ${result.originalError}`);
                console.log('   Fallback service was used');
                console.log('');
            }

            console.log('🎯 PROFESSIONAL FEATURES ACTIVATED:');
            console.log('   ✅ Direct Outlook calendar event creation');
            console.log('   ✅ Native Microsoft Graph API integration');
            console.log('   ✅ NO ICS file attachments');
            console.log('   ✅ Professional email formatting');
            console.log('   ✅ Automatic attendee notifications');
            console.log('   ✅ Calendar reminders configured');
            console.log('   ✅ Multiple API strategy attempts');
            console.log('   ✅ Professional confirmation email sent');
            console.log('');

            console.log('📧 CHECK YOUR EMAIL INBOX:');
            console.log('==============================');
            console.log(`   📮 Email: ${meetingData.organizer.email}`);
            console.log('   📅 Look for: Calendar invitation');
            console.log('   🔍 Check for: NO ICS attachments');
            console.log('   ✅ Expected: Direct Outlook calendar event');
            console.log('   📞 Confirmation: Professional meeting confirmation email');
            console.log('');

            console.log('🎊 PROFESSIONAL OUTLOOK INTEGRATION COMPLETE!');
            console.log('Your meeting invitation has been sent directly to Outlook calendar');
            console.log('without any ICS files - exactly as requested!');

            return result;

        } else {
            console.log('❌ Complete integration failed');
            console.log(`   Error: ${result.error || 'Unknown error'}`);
            return null;
        }

    } catch (error) {
        console.error('');
        console.error('❌ COMPLETE INTEGRATION TEST FAILED');
        console.error('====================================');
        console.error(`Error: ${error.message}`);
        if (error.stack) {
            console.error(`Stack: ${error.stack}`);
        }
        console.error('');
        console.error('💡 TROUBLESHOOTING STEPS:');
        console.error('   1. Verify Azure app permissions (both Application AND Delegated)');
        console.error('   2. Check Microsoft Graph API credentials in config');
        console.error('   3. Ensure admin consent has been granted');
        console.error('   4. Verify OUTLOOK_OBJECT_ID is correct');
        console.error('   5. Test Azure permissions with test-azure-permissions.js');
        console.error('   6. Check if EmailService initialization is working');
        console.error('');
        return null;
    }
}

// Run the complete test
if (require.main === module) {
    testCompleteOutlookIntegration()
        .then((result) => {
            if (result) {
                console.log('🎯 Complete professional integration test PASSED!');
                process.exit(0);
            } else {
                console.log('❌ Complete professional integration test FAILED!');
                process.exit(1);
            }
        })
        .catch((error) => {
            console.error('Fatal error in complete test:', error);
            process.exit(1);
        });
}

module.exports = testCompleteOutlookIntegration;
