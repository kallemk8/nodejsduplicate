/**
 * Test Bulletproof Calendar Invitations
 * Tests the real calendar invitation system with ICS files
 */

console.log('🧪 Testing Bulletproof Calendar Invitations System...');
console.log('='.repeat(50));

async function testCalendarInvitations() {
    try {
        // Test data
        const testMeetingData = {
            title: 'Test Meeting - Calendar Invitation',
            description: 'This is a test meeting to verify calendar invitations work properly. You should receive an ICS file that you can accept in your calendar app.',
            startDateTime: new Date(Date.now() + (24 * 60 * 60 * 1000)), // Tomorrow
            duration: 30, // 30 minutes
            timezone: 'America/New_York',
            organizer: {
                name: 'Test Organizer',
                email: 'organizer@test.com'
            },
            attendees: [
                {
                    name: 'Test Customer',
                    email: 'customer@test.com'
                }
            ],
            meetingUrl: 'https://zoom.us/j/123456789?pwd=testpassword'
        };

        console.log('📅 Test Meeting Details:');
        console.log(`   Title: ${testMeetingData.title}`);
        console.log(`   Date: ${testMeetingData.startDateTime.toLocaleDateString()}`);
        console.log(`   Time: ${testMeetingData.startDateTime.toLocaleTimeString()}`);
        console.log(`   Duration: ${testMeetingData.duration} minutes`);
        console.log(`   Organizer: ${testMeetingData.organizer.email}`);
        console.log(`   Attendees: ${testMeetingData.attendees.length}`);
        console.log('');

        // Test 1: Direct bulletproof service
        console.log('🧪 Test 1: Direct Bulletproof Calendar Service');
        console.log('-'.repeat(40));

        const BulletproofCalendarService = require('./src/services/bulletproofCalendarService');
        const bulletproofService = new BulletproofCalendarService();

        const directResult = await bulletproofService.sendCalendarInvitation(testMeetingData);

        console.log('📊 Direct Service Results:');
        console.log(`   Success: ${directResult.success}`);
        console.log(`   Method: ${directResult.method}`);
        console.log(`   Recipients: ${directResult.successCount}/${directResult.totalCount}`);
        console.log(`   Has ICS: ${directResult.hasICS}`);
        console.log('');

        // Test 2: Via EmailService (integrated)
        console.log('🧪 Test 2: Via EmailService Integration');
        console.log('-'.repeat(40));

        const EmailService = require('./src/services/emailService');
        const emailService = new EmailService();

        const integratedResult = await emailService.sendOutlookFirstMeetingInvitation(testMeetingData);

        console.log('📊 Integrated Service Results:');
        console.log(`   Success: ${integratedResult.success}`);
        console.log(`   Provider: ${integratedResult.provider}`);
        console.log(`   Method: ${integratedResult.method}`);
        console.log(`   Has ICS: ${integratedResult.hasICS}`);
        if (integratedResult.successCount !== undefined) {
            console.log(`   Recipients: ${integratedResult.successCount}/${integratedResult.totalCount}`);
        }
        console.log('');

        // Summary
        console.log('📋 SUMMARY');
        console.log('='.repeat(50));
        console.log('✅ Bulletproof Calendar System Status:');
        console.log(`   Direct Service: ${directResult.success ? '✅ Working' : '❌ Failed'}`);
        console.log(`   Email Integration: ${integratedResult.success ? '✅ Working' : '❌ Failed'}`);
        console.log(`   ICS Files Generated: ${directResult.hasICS ? '✅ Yes' : '❌ No'}`);
        console.log('');

        if (directResult.success || integratedResult.success) {
            console.log('🎉 SUCCESS: Calendar invitations should be working!');
            console.log('📧 Check your email for calendar invitations with ICS attachments');
            console.log('📱 You should be able to ACCEPT the meetings in your calendar app');
        } else {
            console.log('❌ FAILURE: Calendar invitations are not working');
            console.log('🔧 Check email configuration and try again');
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
        console.error('Stack:', error.stack);
    }
}

// Run the test
testCalendarInvitations();
