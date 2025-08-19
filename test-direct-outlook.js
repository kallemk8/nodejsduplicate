/**
 * Test Direct Outlook Calendar Invitations (No ICS Files)
 * This tests native Outlook calendar invitation functionality
 */

const OutlookFirstCalendarService = require('./src/services/outlookFirstCalendarService');

async function testDirectOutlookIntegration() {
    console.log('🎯 TESTING: Direct Outlook Calendar Invitations');
    console.log('='.repeat(60));
    console.log('🎯 Goal: Send native Outlook invitations (no ICS files)');
    console.log('');

    try {
        // Initialize the service
        console.log('🔧 Step 1: Initializing Outlook service...');
        const outlookService = new OutlookFirstCalendarService();

        // Test meeting data with Zoom URL
        const testMeeting = {
            title: 'DIRECT Outlook Test - Sales Meeting',
            description: 'Testing direct Outlook calendar invitations without ICS files. This should send native Outlook calendar invitations just like creating meetings in Outlook directly.',
            startDateTime: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(), // 3 hours from now
            duration: 60, // 1 hour
            timezone: 'America/New_York',
            organizer: {
                name: 'Naveen Kandula',
                email: process.env.EMAIL_FROM || 'naveen@example.com'
            },
            attendees: [
                {
                    name: 'John Smith',
                    email: 'john.smith@example.com'
                },
                {
                    name: 'Sarah Johnson',
                    email: 'sarah.johnson@example.com'
                },
                {
                    name: 'Mike Chen',
                    email: 'mike.chen@example.com'
                }
            ],
            meetingUrl: 'https://zoom.us/j/1234567890?pwd=abcdef123456',
            location: 'Online Meeting'
        };

        console.log('📅 Step 2: Testing meeting details...');
        console.log(`📝 Title: ${testMeeting.title}`);
        console.log(`⏰ Start: ${new Date(testMeeting.startDateTime).toLocaleString()}`);
        console.log(`⏱️  Duration: ${testMeeting.duration} minutes`);
        console.log(`👤 Organizer: ${testMeeting.organizer.name} (${testMeeting.organizer.email})`);
        console.log(`👥 Attendees: ${testMeeting.attendees.length}`);
        testMeeting.attendees.forEach((attendee, index) => {
            console.log(`   ${index + 1}. ${attendee.name} (${attendee.email})`);
        });
        console.log(`🔗 Meeting URL: ${testMeeting.meetingUrl}`);
        console.log(`🌍 Timezone: ${testMeeting.timezone}`);

        console.log('\n🚀 Step 3: Creating DIRECT Outlook meeting invitation...');
        console.log('🎯 Priority: Direct Graph API (native invitations)');
        console.log('🔄 Fallback: ICS method if Graph API fails');

        const result = await outlookService.createOutlookMeetingInvitation(testMeeting);

        console.log('\n📊 RESULTS:');
        console.log('='.repeat(50));

        if (result.success) {
            console.log('🎉 SUCCESS! Meeting invitation created');
            console.log(`✅ Provider: ${result.calendarProvider}`);
            console.log(`📅 Event ID: ${result.eventId}`);
            console.log(`🔗 Web Link: ${result.webLink || 'N/A'}`);
            console.log(`📧 Method: ${result.method}`);
            console.log(`👥 Attendees: ${result.attendeeCount}`);
            console.log(`📬 Invitations Sent: ${result.invitationsSent ? 'Yes' : 'Automatic'}`);
            console.log(`📎 Uses ICS Files: ${result.requiresICS ? 'Yes (Fallback)' : 'No (Direct)'}`);
            console.log(`💬 Message: ${result.message}`);

            // Determine the integration type
            if (result.calendarProvider === 'outlook-direct') {
                console.log('\n🎉 EXCELLENT: Direct Outlook integration working!');
                console.log('✅ Native Outlook calendar invitations sent');
                console.log('✅ No ICS file attachments needed');
                console.log('✅ Attendees receive native Outlook invitations');
                console.log('✅ Calendar events appear directly in Outlook');
                console.log('✅ Same experience as creating meetings in Outlook');
            } else if (result.calendarProvider === 'outlook-ics') {
                console.log('\n⚠️  Using ICS fallback method');
                console.log('ℹ️  Direct Graph API not available (permission issue)');
                console.log('✅ ICS calendar attachments created');
                console.log('💡 To get direct integration, ensure Azure AD permissions');
            }

            return {
                success: true,
                isDirect: result.calendarProvider === 'outlook-direct',
                method: result.method,
                eventId: result.eventId
            };
        } else {
            console.log('❌ FAILED: Meeting invitation creation failed');
            console.log(`Error: ${result.message || 'Unknown error'}`);
            return { success: false };
        }

    } catch (error) {
        console.error('\n❌ Test failed with error:', error.message);

        if (error.message.includes('403') || error.message.includes('Forbidden')) {
            console.log('\n💡 PERMISSION ISSUE DETECTED:');
            console.log('1. Go to Azure Portal');
            console.log('2. Find your app registration');
            console.log('3. Go to API Permissions');
            console.log('4. Ensure these permissions are granted:');
            console.log('   - Calendars.ReadWrite (Application)');
            console.log('   - Mail.Send (Application)');
            console.log('   - User.Read.All (Application)');
            console.log('5. Click "Grant admin consent"');
            console.log('6. Wait 5-10 minutes for propagation');
        }

        return { success: false, error: error.message };
    }
}

// Run the test
if (require.main === module) {
    testDirectOutlookIntegration()
        .then(result => {
            if (result.success) {
                if (result.isDirect) {
                    console.log('\n🏆 PERFECT: Direct Outlook integration working!');
                    console.log('🚀 Native calendar invitations ready for production');
                } else {
                    console.log('\n✅ GOOD: ICS fallback method working');
                    console.log('💡 Set up Azure AD permissions for direct integration');
                }
            } else {
                console.log('\n💥 FAILED: Integration needs fixes');
                if (result.error) {
                    console.log(`Error: ${result.error}`);
                }
            }
        })
        .catch(error => {
            console.error('Test execution failed:', error);
        });
}

module.exports = { testDirectOutlookIntegration };
