/**
 * REAL CALENDAR INVITATION TEST
 * Uses actual email addresses to test calendar invitations
 * Replace the email addresses below with your real email addresses
 */

console.log('📧 REAL CALENDAR INVITATION TEST');
console.log('='.repeat(50));

async function testRealCalendarInvitations() {
    try {
        // ⚠️ IMPORTANT: Replace these with your actual email addresses
        const ORGANIZER_EMAIL = 'kandulanaveennaidu017@gmail.com'; // Replace with organizer's real email
        const CUSTOMER_EMAIL = 'kandulanaveennaidu017@gmail.com';  // Replace with customer's real email

        console.log('📧 Testing with REAL email addresses:');
        console.log(`   Organizer: ${ORGANIZER_EMAIL}`);
        console.log(`   Customer: ${CUSTOMER_EMAIL}`);
        console.log('');

        // Test the bulletproof calendar service with real emails
        const BulletproofCalendarService = require('./src/services/bulletproofCalendarService');
        const bulletproofService = new BulletproofCalendarService();

        const realMeetingData = {
            title: 'REAL TEST: Calendar Invitation',
            description: 'This is a REAL test meeting to verify calendar invitations work. You should receive an ICS file that you can accept in your calendar app.',
            startDateTime: new Date(Date.now() + (2 * 60 * 60 * 1000)), // 2 hours from now
            duration: 30,
            timezone: 'America/New_York',
            organizer: {
                name: 'Test Organizer',
                email: ORGANIZER_EMAIL
            },
            attendees: [
                {
                    name: 'Test Customer',
                    email: CUSTOMER_EMAIL
                }
            ],
            meetingUrl: 'https://zoom.us/j/123456789?pwd=testpassword'
        };

        console.log('📅 Sending REAL calendar invitations...');
        console.log(`📧 Meeting: ${realMeetingData.title}`);
        console.log(`📅 Date: ${realMeetingData.startDateTime.toLocaleDateString()}`);
        console.log(`🕐 Time: ${realMeetingData.startDateTime.toLocaleTimeString()}`);
        console.log('');

        const result = await bulletproofService.sendCalendarInvitation(realMeetingData);

        console.log('📊 RESULTS:');
        console.log(`   Success: ${result.success}`);
        console.log(`   Method: ${result.method}`);
        console.log(`   Has ICS: ${result.hasICS}`);
        console.log(`   Recipients: ${result.successCount}/${result.totalCount}`);
        console.log(`   Message: ${result.message}`);
        console.log('');

        if (result.results) {
            console.log('📧 Individual Email Results:');
            result.results.forEach((emailResult, index) => {
                console.log(`   ${index + 1}. ${emailResult.recipient} (${emailResult.type})`);
                console.log(`      Status: ${emailResult.success ? '✅ Sent' : '❌ Failed'}`);
                if (emailResult.messageId) {
                    console.log(`      Message ID: ${emailResult.messageId}`);
                }
                if (emailResult.error) {
                    console.log(`      Error: ${emailResult.error}`);
                }
            });
            console.log('');
        }

        // Instructions for user
        if (result.success && result.successCount > 0) {
            console.log('🎉 SUCCESS: Calendar invitations sent to REAL email addresses!');
            console.log('');
            console.log('📱 WHAT TO DO NEXT:');
            console.log('   1. Check your email inbox');
            console.log('   2. Look for emails with subject "Meeting Invitation: REAL TEST: Calendar Invitation"');
            console.log('   3. Look for ICS attachment: "meeting-invitation.ics"');
            console.log('   4. Click the ICS file or "Accept" button');
            console.log('   5. Meeting should appear in your calendar app');
            console.log('   6. Check for 15-minute reminder before meeting');
            console.log('');
            console.log('📧 If you receive the email but NO ICS attachment:');
            console.log('   ❌ Problem: Email server is blocking ICS files');
            console.log('   🔧 Solution: Configure email server to allow ICS attachments');
            console.log('');
            console.log('📧 If you receive NO email at all:');
            console.log('   ❌ Problem: Email delivery is failing');
            console.log('   🔧 Solution: Check email server configuration');
        } else {
            console.log('❌ FAILURE: Calendar invitations failed');
            console.log('');
            console.log('🔧 TROUBLESHOOTING:');
            console.log('   1. Check email server configuration');
            console.log('   2. Verify email credentials');
            console.log('   3. Check for firewall blocking SMTP');
            console.log('   4. Test with different email provider');
        }

        // Also test via EmailService integration
        console.log('🔄 Testing via EmailService Integration...');
        const EmailService = require('./src/services/emailService');
        const emailService = new EmailService();

        const emailServiceResult = await emailService.sendOutlookFirstMeetingInvitation(realMeetingData);

        console.log('📊 EmailService Results:');
        console.log(`   Success: ${emailServiceResult.success}`);
        console.log(`   Provider: ${emailServiceResult.provider}`);
        console.log(`   Method: ${emailServiceResult.method}`);
        console.log(`   Has ICS: ${emailServiceResult.hasICS}`);

    } catch (error) {
        console.error('❌ Real test failed:', error.message);
        console.error('Stack:', error.stack);
    }
}

// Run the real test
testRealCalendarInvitations();
