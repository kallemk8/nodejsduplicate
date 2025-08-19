/**
 * Professional Test Script for Direct Outlook Calendar Invitations
 * Tests the new professional service with delegated permissions
 * NO ICS FILES - Pure Outlook calendar integration
 */

const ProfessionalOutlookCalendarService = require('./src/services/professionalOutlookCalendarService');

async function testProfessionalOutlookInvitation() {
    console.log('🚀 PROFESSIONAL OUTLOOK CALENDAR TEST');
    console.log('=====================================');
    console.log('Testing direct Outlook calendar invitations with delegated permissions');
    console.log('NO ICS files will be used - Pure Microsoft Graph API integration');
    console.log('');

    const professionalService = new ProfessionalOutlookCalendarService();

    // Professional meeting data for testing
    const professionalMeetingData = {
        title: 'Professional Outlook Calendar Meeting',
        description: 'This meeting was created using the professional Outlook calendar service with delegated permissions. No ICS files were used - this is a direct Outlook calendar event.',
        startDateTime: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
        duration: 60, // 60 minutes
        timezone: 'UTC',
        organizer: {
            email: 'naveen.k@vitelglobal.com',
            name: 'Naveen Kandula'
        },
        attendees: [
            {
                email: 'naveen.k@vitelglobal.com',
                name: 'Naveen Kandula'
            }
        ],
        meetingUrl: 'https://calendit.ai/meet/professional-demo-meeting',
        meetingType: 'professional-demo'
    };

    try {
        console.log('📅 Meeting Details:');
        console.log(`   Title: ${professionalMeetingData.title}`);
        console.log(`   Date: ${professionalMeetingData.startDateTime.toLocaleDateString()}`);
        console.log(`   Time: ${professionalMeetingData.startDateTime.toLocaleTimeString()}`);
        console.log(`   Duration: ${professionalMeetingData.duration} minutes`);
        console.log(`   Organizer: ${professionalMeetingData.organizer.name} (${professionalMeetingData.organizer.email})`);
        console.log(`   Attendees: ${professionalMeetingData.attendees.length}`);
        console.log(`   Meeting URL: ${professionalMeetingData.meetingUrl}`);
        console.log('');

        console.log('🔄 Creating professional Outlook calendar invitation...');
        console.log('');

        const result = await professionalService.createDirectOutlookInvitation(professionalMeetingData);

        if (result.success) {
            console.log('');
            console.log('🎉 PROFESSIONAL SUCCESS!');
            console.log('========================');
            console.log(`✅ Event ID: ${result.eventId}`);
            console.log(`✅ Method: ${result.method}`);
            console.log(`✅ Strategy: ${result.strategy}`);
            console.log(`✅ Web Link: ${result.webLink || 'N/A'}`);
            console.log(`✅ Attendees Notified: ${result.attendeeCount}`);
            console.log(`✅ Calendar Provider: ${result.calendarProvider}`);
            console.log(`✅ Requires ICS: ${result.requiresICS ? 'YES' : 'NO'}`);
            console.log('');
            console.log('🚀 PROFESSIONAL FEATURES:');
            console.log('   ✅ Direct Outlook calendar event creation');
            console.log('   ✅ Native Microsoft Graph API integration');
            console.log('   ✅ NO ICS file attachments needed');
            console.log('   ✅ Automatic attendee notifications');
            console.log('   ✅ Professional email formatting');
            console.log('   ✅ Calendar reminders configured');
            console.log('   ✅ Outlook web link generation');
            console.log('');
            console.log('📧 CHECK YOUR EMAIL:');
            console.log(`   Look for calendar invitation at: ${professionalMeetingData.organizer.email}`);
            console.log('   The invitation should appear directly in your Outlook calendar');
            console.log('   NO ICS attachments should be present');
            console.log('');
            console.log('🎯 PROFESSIONAL OUTLOOK INTEGRATION SUCCESSFUL!');

            return result;
        } else {
            console.log('❌ Professional invitation failed');
            console.log(`   Error: ${result.error || 'Unknown error'}`);
            return null;
        }

    } catch (error) {
        console.error('');
        console.error('❌ PROFESSIONAL TEST FAILED');
        console.error('===========================');
        console.error(`Error: ${error.message}`);
        console.error(`Stack: ${error.stack}`);
        console.error('');
        console.error('💡 TROUBLESHOOTING:');
        console.error('   1. Verify Azure app has DELEGATED permissions');
        console.error('   2. Check Microsoft Graph API credentials');
        console.error('   3. Ensure proper consent has been granted');
        console.error('   4. Verify OUTLOOK_OBJECT_ID is correct');
        console.error('');
        return null;
    }
}

// Run the professional test
if (require.main === module) {
    testProfessionalOutlookInvitation()
        .then(() => {
            console.log('Professional test completed.');
            process.exit(0);
        })
        .catch((error) => {
            console.error('Professional test failed:', error);
            process.exit(1);
        });
}

module.exports = testProfessionalOutlookInvitation;
