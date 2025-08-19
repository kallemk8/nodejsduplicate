/**
 * COMPREHENSIVE CALENDAR INVITATION DIAGNOSIS
 * Tests all aspects of the Enhanced Calendar Service to identify the exact issue
 */

console.log('🔧 Starting COMPREHENSIVE CALENDAR INVITATION DIAGNOSIS...');
console.log('🔍 This will test all aspects of the Enhanced Calendar Service');

async function runComprehensiveDiagnosis() {
    try {
        // 1. Test Environment Setup
        console.log('\n📋 STEP 1: Testing Environment Setup...');

        require('dotenv').config();
        const config = require('./src/config/config');

        console.log('✅ Environment loaded');
        console.log('📧 Email Configuration:');
        console.log('  - EMAIL_FROM:', config.EMAIL_FROM || 'NOT SET');
        console.log('  - EMAIL_HOST:', config.EMAIL_HOST || 'NOT SET');
        console.log('  - EMAIL_PORT:', config.EMAIL_PORT || 'NOT SET');
        console.log('  - EMAIL_USER:', config.EMAIL_USER ? 'SET' : 'NOT SET');
        console.log('  - EMAIL_PASS:', config.EMAIL_PASS ? 'SET' : 'NOT SET');

        // 2. Test Service Initialization
        console.log('\n📋 STEP 2: Testing Service Initialization...');

        const EnhancedCalendarService = require('./src/services/enhancedCalendarService');
        const enhancedService = new EnhancedCalendarService();

        console.log('✅ Enhanced Calendar Service initialized');

        // 3. Test Email Transporter
        console.log('\n📋 STEP 3: Testing Email Transporter...');

        if (enhancedService.transporter) {
            console.log('✅ Email transporter is available');

            // Test connection
            try {
                await enhancedService.transporter.verify();
                console.log('✅ Email server connection successful');
            } catch (error) {
                console.error('❌ Email server connection failed:', error.message);
                console.error('🔧 This is likely the root cause of the issue!');
            }
        } else {
            console.error('❌ Email transporter is NOT available');
            console.error('🔧 This means email credentials are missing or invalid');
        }

        // 4. Test ICS Content Generation
        console.log('\n📋 STEP 4: Testing ICS Content Generation...');

        const testMeetingData = {
            title: 'Test Meeting - Calendar Diagnosis',
            startDateTime: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
            duration: 30,
            description: 'Test meeting for calendar invitation diagnosis',
            timezone: 'UTC',
            meetingUrl: 'https://meet.google.com/test-meeting',
            organizer: {
                name: 'Test Organizer',
                email: 'organizer@test.com'
            },
            attendees: [
                {
                    name: 'Test Attendee',
                    email: 'attendee@test.com'
                }
            ]
        };

        const icsContent = enhancedService.createICSContent(testMeetingData);
        console.log('✅ ICS content generated successfully');
        console.log('📄 ICS Preview (first 200 characters):');
        console.log(icsContent.substring(0, 200) + '...');

        // 5. Test Email Templates
        console.log('\n📋 STEP 5: Testing Email Templates...');

        const organizerHtml = enhancedService.createOrganizerEmailTemplate(testMeetingData);
        const customerHtml = enhancedService.createCustomerEmailTemplate(testMeetingData);

        console.log('✅ Organizer email template generated');
        console.log('✅ Customer email template generated');
        console.log('📄 Template sizes:');
        console.log('  - Organizer template:', organizerHtml.length, 'characters');
        console.log('  - Customer template:', customerHtml.length, 'characters');

        // 6. Test Email Validation
        console.log('\n📋 STEP 6: Testing Email Validation...');

        const validationResult = enhancedService.validateEmailAddresses(testMeetingData);
        console.log('✅ Email validation completed');
        console.log('📧 Validation result:', validationResult);

        // 7. Test Full Calendar Invitation (with safe emails)
        console.log('\n📋 STEP 7: Testing Full Calendar Invitation...');

        if (enhancedService.transporter && validationResult.isValid) {
            console.log('🚀 Attempting to send test calendar invitation...');

            // Use safe test email addresses
            const safeTestData = {
                ...testMeetingData,
                organizer: {
                    name: 'Test Organizer',
                    email: config.EMAIL_FROM || 'noreply@calendit.ai' // Use the FROM email as a safe test
                },
                attendees: [
                    {
                        name: 'Test Attendee',
                        email: config.EMAIL_FROM || 'noreply@calendit.ai' // Use the FROM email as a safe test
                    }
                ]
            };

            const invitationResult = await enhancedService.sendCalendarInvitation(safeTestData);

            console.log('📧 Calendar invitation result:');
            console.log(JSON.stringify(invitationResult, null, 2));

            if (invitationResult.success) {
                console.log('🎉 SUCCESS! Calendar invitation sent successfully!');
                console.log('✅ The Enhanced Calendar Service is working correctly');
                console.log('📨 Check the email inbox for the invitations');
            } else {
                console.error('❌ FAILED! Calendar invitation failed');
                console.error('🔧 Error details:', invitationResult.error);
                console.error('🔧 This indicates the root cause of your issue');
            }
        } else {
            console.warn('⚠️ Skipping full test due to missing transporter or invalid emails');
        }

        // 8. Provide Diagnosis Summary
        console.log('\n📋 DIAGNOSIS SUMMARY:');
        console.log('==========================================');

        if (!enhancedService.transporter) {
            console.error('❌ ROOT CAUSE: Email transporter not initialized');
            console.error('🔧 SOLUTION: Check EMAIL_USER and EMAIL_PASS in .env file');
        } else if (!validationResult.isValid) {
            console.error('❌ ROOT CAUSE: Invalid email addresses detected');
            console.error('🔧 SOLUTION: Use real email addresses instead of test/fake emails');
        } else {
            console.log('✅ Service appears to be configured correctly');
            console.log('🔧 If still having issues, check email server connectivity');
        }

        console.log('\n🎯 RECOMMENDED NEXT STEPS:');
        console.log('1. Verify email credentials in .env file');
        console.log('2. Test with real email addresses (not test@example.com)');
        console.log('3. Check email server firewall/port settings');
        console.log('4. Check spam/junk folders for sent emails');

    } catch (error) {
        console.error('❌ DIAGNOSIS FAILED:', error);
        console.error('🔧 This indicates a fundamental issue with the service');
        console.error('🔧 Error details:', error.message);
        console.error('🔧 Stack trace:', error.stack);
    }
}

// Run the diagnosis
runComprehensiveDiagnosis().then(() => {
    console.log('\n🔧 Comprehensive diagnosis completed!');
    process.exit(0);
}).catch(error => {
    console.error('❌ Diagnosis crashed:', error);
    process.exit(1);
});
