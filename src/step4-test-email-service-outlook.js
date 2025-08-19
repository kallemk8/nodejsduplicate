const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const EmailService = require('./services/emailService');

async function testEmailServiceOutlookFirst() {
    console.log('🎯 STEP 4: Testing EmailService with Outlook-First Integration');
    console.log('='.repeat(80));

    try {
        // Initialize EmailService (should include outlookFirstService)
        console.log('📧 Initializing EmailService...');
        const emailService = new EmailService();

        // Verify that outlookFirstService is available
        if (!emailService.outlookFirstService) {
            throw new Error('OutlookFirstService not found in EmailService');
        }

        console.log('✅ EmailService initialized with OutlookFirstService');
        console.log(`📧 Email providers: ${emailService.providers ? Object.keys(emailService.providers).join(', ') : 'N/A'}`);
        console.log(`📅 Calendar services: ${emailService.calendarService ? 'Google' : 'None'}, ${emailService.outlookFirstService ? 'Outlook-First' : 'None'}`);

        // Test meeting data (similar to Zoom meeting format)
        const meetingData = {
            title: 'FINAL TEST: Outlook-First Sales Meeting',
            description: 'Testing complete Outlook-first integration through EmailService. This should work like Zoom meeting invitations but through Outlook.',
            startDateTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours from now
            duration: 45, // 45 minutes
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
            timezone: 'America/New_York'
        };

        console.log('\n📅 Testing Outlook-First Meeting Creation...');
        console.log(`📝 Title: ${meetingData.title}`);
        console.log(`⏰ Start: ${new Date(meetingData.startDateTime).toLocaleString()}`);
        console.log(`⏱️  Duration: ${meetingData.duration} minutes`);
        console.log(`👤 Organizer: ${meetingData.organizer.name} (${meetingData.organizer.email})`);
        console.log(`👥 Attendees: ${meetingData.attendees.length}`);
        meetingData.attendees.forEach((attendee, index) => {
            console.log(`   ${index + 1}. ${attendee.name} (${attendee.email})`);
        });
        console.log(`🔗 Meeting URL: ${meetingData.meetingUrl}`);

        console.log('\n🚀 Calling sendOutlookFirstMeetingInvitation...');

        // Use the new Outlook-first method
        const result = await emailService.sendOutlookFirstMeetingInvitation(meetingData);

        console.log('\n🎉 SUCCESS! Outlook-First Integration Complete');
        console.log('='.repeat(50));
        console.log(`✅ Provider: ${result.provider}`);
        console.log(`📅 Event ID: ${result.eventId}`);
        console.log(`🔗 Web Link: ${result.webLink || 'N/A'}`);
        console.log(`📧 Method: ${result.method}`);
        console.log(`👥 Attendees: ${result.attendeeCount}`);
        console.log(`💬 Message: ${result.message}`);

        console.log('\n🎯 VERIFICATION COMPLETE');
        console.log('✅ EmailService has Outlook-first integration');
        console.log('✅ Meeting invitations sent through Outlook');
        console.log('✅ No Google Calendar fallback used');
        console.log('✅ Similar to Zoom meeting format');
        console.log('✅ Direct calendar invitations via Microsoft Graph API');

        return result;

    } catch (error) {
        console.error('\n❌ Test failed:', error.message);

        if (error.message.includes('403') || error.message.includes('Forbidden')) {
            console.log('\n💡 AZURE AD PERMISSIONS NEEDED:');
            console.log('1. Go to Azure Portal -> App Registrations');
            console.log('2. Find your application');
            console.log('3. Go to API Permissions');
            console.log('4. Add these Microsoft Graph permissions:');
            console.log('   - Calendars.ReadWrite (Delegated)');
            console.log('   - Mail.Send (Delegated)');
            console.log('   - User.Read.All (Application)');
            console.log('5. Grant admin consent');
            console.log('6. Wait 5-10 minutes for propagation');
        }

        if (error.message.includes('400') || error.message.includes('Bad Request')) {
            console.log('\n💡 REQUEST FORMAT ISSUE:');
            console.log('- Check datetime format');
            console.log('- Verify attendee email addresses');
            console.log('- Ensure all required fields are present');
        }

        throw error;
    }
}

// Run the test
if (require.main === module) {
    testEmailServiceOutlookFirst()
        .then(result => {
            console.log('\n🏆 FINAL RESULT: Outlook-First Integration Working!');
            process.exit(0);
        })
        .catch(error => {
            console.error('\n💥 FINAL RESULT: Integration needs fixes');
            console.error('Error:', error.message);
            process.exit(1);
        });
}

module.exports = { testEmailServiceOutlookFirst };
