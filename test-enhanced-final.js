/**
 * FINAL CALENDAR INVITATION TEST
 * Tests the enhanced calendar service with real email delivery
 */

console.log('🔧 FINAL ENHANCED CALENDAR INVITATION TEST');
console.log('='.repeat(50));

async function testEnhancedCalendarInvitations() {
    try {
        // Use your real email address
        const YOUR_EMAIL = 'kandulanaveennaidu017@gmail.com'; // Replace with your email

        console.log('📧 Testing Enhanced Calendar Service');
        console.log(`📧 Email: ${YOUR_EMAIL}`);
        console.log('');

        // Test the enhanced calendar service
        const EnhancedCalendarService = require('./src/services/enhancedCalendarService');
        const enhancedService = new EnhancedCalendarService();

        const testMeetingData = {
            title: 'FINAL TEST: Enhanced Calendar Invitation',
            description: 'This is the FINAL test of the enhanced calendar invitation system. You should receive an ICS file that works perfectly in your calendar app.',
            startDateTime: new Date(Date.now() + (1 * 60 * 60 * 1000)), // 1 hour from now
            duration: 30,
            timezone: 'America/New_York',
            organizer: {
                name: 'Enhanced Test Organizer',
                email: YOUR_EMAIL
            },
            attendees: [
                {
                    name: 'Enhanced Test Customer',
                    email: YOUR_EMAIL
                }
            ],
            meetingUrl: 'https://zoom.us/j/123456789?pwd=testpassword'
        };

        console.log('🔧 Sending Enhanced Calendar Invitations...');
        console.log(`📅 Meeting: ${testMeetingData.title}`);
        console.log(`📅 Date: ${testMeetingData.startDateTime.toLocaleDateString()}`);
        console.log(`🕐 Time: ${testMeetingData.startDateTime.toLocaleTimeString()}`);
        console.log('');

        const result = await enhancedService.sendCalendarInvitation(testMeetingData);

        console.log('📊 ENHANCED SERVICE RESULTS:');
        console.log(`   Success: ${result.success}`);
        console.log(`   Method: ${result.method}`);
        console.log(`   Has ICS: ${result.hasICS}`);
        if (result.successCount !== undefined) {
            console.log(`   Recipients: ${result.successCount}/${result.totalCount}`);
        }
        console.log(`   Message: ${result.message}`);
        console.log('');

        if (result.results) {
            console.log('📧 Email Delivery Results:');
            result.results.forEach((emailResult, index) => {
                console.log(`   ${index + 1}. ${emailResult.recipient}`);
                console.log(`      Type: ${emailResult.type}`);
                console.log(`      Status: ${emailResult.success ? '✅ Delivered' : '❌ Failed'}`);
                if (emailResult.messageId) {
                    console.log(`      Message ID: ${emailResult.messageId}`);
                }
                if (emailResult.error) {
                    console.log(`      Error: ${emailResult.error}`);
                }
            });
            console.log('');
        }

        // Test via EmailService integration
        console.log('📧 Testing via Enhanced EmailService Integration...');

        // Temporarily patch the EmailService to use enhanced service
        const EmailService = require('./src/services/emailService');
        const emailService = new EmailService();

        // Monkey patch for testing
        const originalMethod = emailService.sendOutlookFirstMeetingInvitation;
        emailService.sendOutlookFirstMeetingInvitation = async (meetingData) => {
            console.log('🔧 Using Enhanced Calendar Service via EmailService...');
            const enhancedResult = await enhancedService.sendCalendarInvitation(meetingData);
            return {
                success: enhancedResult.success,
                provider: 'enhanced-calendar-via-emailservice',
                method: enhancedResult.method,
                hasICS: enhancedResult.hasICS,
                successCount: enhancedResult.successCount,
                totalCount: enhancedResult.totalCount,
                message: enhancedResult.message
            };
        };

        const emailServiceResult = await emailService.sendOutlookFirstMeetingInvitation(testMeetingData);

        console.log('📊 EmailService Integration Results:');
        console.log(`   Success: ${emailServiceResult.success}`);
        console.log(`   Provider: ${emailServiceResult.provider}`);
        console.log(`   Method: ${emailServiceResult.method}`);
        console.log(`   Has ICS: ${emailServiceResult.hasICS}`);
        console.log('');

        // Final summary
        console.log('🎯 FINAL SUMMARY');
        console.log('='.repeat(50));

        if (result.success) {
            console.log('🎉 SUCCESS: Enhanced calendar invitations working!');
            console.log('');
            console.log('📧 CHECK YOUR EMAIL NOW:');
            console.log('   1. Look for email: "Meeting Invitation: FINAL TEST: Enhanced Calendar Invitation"');
            console.log('   2. Find attachment: "meeting-invitation.ics"');
            console.log('   3. Click the ICS file to open in calendar app');
            console.log('   4. Click "Accept" to add meeting to calendar');
            console.log('   5. Verify meeting appears with 15-minute reminder');
            console.log('');
            console.log('✅ If you receive the email with ICS attachment:');
            console.log('   🎯 PROBLEM SOLVED: Calendar invitations are working!');
            console.log('   📅 Both Public Bookings and Calendar Events will work');
            console.log('');
            console.log('❌ If you do NOT receive the email:');
            console.log('   🔧 Problem: Email delivery is failing');
            console.log('   📧 Check spam/junk folder');
            console.log('   🔄 Verify email server settings');
        } else {
            console.log('❌ FAILURE: Enhanced calendar invitations not working');
            console.log('🔧 Need to fix email delivery system');
        }

    } catch (error) {
        console.error('❌ Enhanced test failed:', error.message);
        console.error('Stack:', error.stack);
    }
}

// Run the final test
testEnhancedCalendarInvitations();
