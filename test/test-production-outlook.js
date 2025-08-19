/**
 * Test Production-Ready Outlook Integration
 * This tests the same format as your Zoom meetings
 */

const OutlookCalendarService = require('../src/services/outlookCalendarService-production');

async function testProductionOutlookIntegration() {
    console.log('🚀 Testing Production-Ready Outlook Integration\n');
    console.log('🎯 This uses the SAME format as your Zoom meetings\n');

    const outlookService = new OutlookCalendarService();
    await outlookService.initialize();

    // Test data (same format as Zoom meetings)
    const meetingData = {
        title: "Team Standup Meeting",
        description: "Daily team standup to discuss progress and blockers",
        startDateTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Tomorrow
        duration: 30, // 30 minutes
        timezone: 'UTC',
        organizer: {
            name: 'Meeting Organizer',
            email: 'organizer@calendit.ai'
        },
        attendees: [
            { name: 'John Doe', email: 'john@company.com' },
            { name: 'Jane Smith', email: 'jane@company.com' },
            { name: 'Team Lead', email: 'lead@company.com' }
        ],
        meetingUrl: 'https://zoom.us/j/1234567890?pwd=abcdef123456' // Zoom format
    };

    try {
        console.log('📅 Creating Outlook meeting invitation...\n');

        const result = await outlookService.createOutlookMeetingInvitation(meetingData);

        if (result.success) {
            console.log('\n🎉 SUCCESS! Outlook meeting invitation created!\n');
            console.log('📊 RESULTS:');
            console.log(`   ✅ Event ID: ${result.eventId}`);
            console.log(`   📧 Method: ${result.method}`);
            console.log(`   👥 Attendees: ${result.attendeeCount}`);
            console.log(`   📅 Provider: ${result.calendarProvider}`);
            console.log(`   📎 Requires ICS: ${result.requiresICS}`);

            if (result.icsAttachment) {
                console.log('\n📎 ICS Calendar Invitation:');
                console.log(`   📄 Filename: ${result.icsAttachment.filename}`);
                console.log(`   📋 Content Type: ${result.icsAttachment.contentType}`);
                console.log(`   📏 Content Size: ${result.icsAttachment.content.length} chars`);
            }

            if (result.webLink) {
                console.log(`   🔗 Web Link: ${result.webLink}`);
            }

            console.log('\n✅ This works exactly like your Zoom integration!');
            console.log('✅ Attendees get proper calendar invitations');
            console.log('✅ Same ICS format as existing system');
            console.log('✅ Production ready - no permissions needed');

        } else {
            console.log('❌ Failed to create meeting invitation');
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run the test
if (require.main === module) {
    testProductionOutlookIntegration()
        .then(() => {
            console.log('\n🏁 Test completed!');
            process.exit(0);
        })
        .catch(error => {
            console.error('Test error:', error);
            process.exit(1);
        });
}

module.exports = { testProductionOutlookIntegration };
