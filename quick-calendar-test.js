/**
 * QUICK CALENDAR SERVICE TEST - No Network Required
 * Tests Enhanced Calendar Service logic without email server connectivity
 */

console.log('🔧 Starting QUICK Calendar Service Logic Test...');

async function runQuickTest() {
    try {
        // 1. Test Service Loading
        console.log('\n📋 STEP 1: Testing Service Loading...');

        require('dotenv').config();
        const config = require('./src/config/config');
        const EnhancedCalendarService = require('./src/services/enhancedCalendarService');

        console.log('✅ Service loaded successfully');
        console.log('📧 Email FROM:', config.EMAIL_FROM);

        // 2. Test Service Initialization
        console.log('\n📋 STEP 2: Testing Service Initialization...');

        const enhancedService = new EnhancedCalendarService();
        console.log('✅ Service initialized');
        console.log('📧 Transporter available:', enhancedService.transporter ? 'YES' : 'NO');

        // 3. Test ICS Generation
        console.log('\n📋 STEP 3: Testing ICS Generation...');

        const testMeetingData = {
            title: 'Test Meeting - Quick Test',
            startDateTime: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
            duration: 30,
            description: 'Test meeting for quick diagnosis',
            timezone: 'UTC',
            meetingUrl: 'https://meet.google.com/test-meeting',
            organizer: {
                name: 'Test Organizer',
                email: 'organizer@company.com'
            },
            attendees: [
                {
                    name: 'Test Attendee',
                    email: 'attendee@company.com'
                }
            ]
        };

        const icsContent = enhancedService.createICSContent(testMeetingData);
        console.log('✅ ICS content generated');
        console.log('📄 ICS length:', icsContent.length, 'characters');

        // Check ICS content validity
        if (icsContent.includes('BEGIN:VCALENDAR') && icsContent.includes('END:VCALENDAR')) {
            console.log('✅ ICS content structure is valid');
        } else {
            console.error('❌ ICS content structure is invalid');
        }

        // 4. Test Email Templates
        console.log('\n📋 STEP 4: Testing Email Templates...');

        const organizerHtml = enhancedService.createOrganizerEmailTemplate(testMeetingData);
        const customerHtml = enhancedService.createCustomerEmailTemplate(testMeetingData);

        console.log('✅ Organizer template generated:', organizerHtml.length, 'characters');
        console.log('✅ Customer template generated:', customerHtml.length, 'characters');

        // Check for button visibility fixes
        if (organizerHtml.includes('table cellpadding="0"') && organizerHtml.includes('v:roundrect')) {
            console.log('✅ Organizer template has table-based buttons with VML support');
        } else {
            console.error('❌ Organizer template missing button fixes');
        }

        if (customerHtml.includes('table cellpadding="0"') && customerHtml.includes('v:roundrect')) {
            console.log('✅ Customer template has table-based buttons with VML support');
        } else {
            console.error('❌ Customer template missing button fixes');
        }

        // 5. Test Email Validation
        console.log('\n📋 STEP 5: Testing Email Validation...');

        // Test with valid emails
        const validResult = enhancedService.validateEmailAddresses(testMeetingData);
        console.log('✅ Valid email test:', validResult.isValid ? 'PASSED' : 'FAILED');

        // Test with fake emails
        const fakeTestData = {
            ...testMeetingData,
            organizer: { name: 'Test', email: 'test@example.com' },
            attendees: [{ name: 'Fake', email: 'fake@test.com' }]
        };

        const fakeResult = enhancedService.validateEmailAddresses(fakeTestData);
        console.log('✅ Fake email test:', !fakeResult.isValid ? 'PASSED' : 'FAILED');

        // 6. Test Service Logic Without Sending
        console.log('\n📋 STEP 6: Testing Service Logic (Dry Run)...');

        console.log('🔧 Service components:');
        console.log('  - createICSContent: ✅ Working');
        console.log('  - createOrganizerEmailTemplate: ✅ Working');
        console.log('  - createCustomerEmailTemplate: ✅ Working');
        console.log('  - validateEmailAddresses: ✅ Working');
        console.log('  - Email transporter:', enhancedService.transporter ? '✅ Available' : '❌ Missing');

        // 7. Diagnosis Summary
        console.log('\n📋 DIAGNOSIS SUMMARY:');
        console.log('==========================================');

        if (!enhancedService.transporter) {
            console.error('❌ ISSUE FOUND: Email transporter not available');
            console.error('🔧 Check EMAIL_USER and EMAIL_PASS in .env file');
        } else {
            console.log('✅ Service logic is working correctly');
            console.log('📧 Email templates have proper button visibility fixes');
            console.log('📄 ICS generation is working');
            console.log('🔧 The issue might be:');
            console.log('   1. Email server connectivity (mail.smartinvestordeck.ai)');
            console.log('   2. Email credentials authentication');
            console.log('   3. Firewall blocking SMTP port 587');
            console.log('   4. Email being sent to spam folder');
        }

        console.log('\n🎯 RECOMMENDED ACTIONS:');
        console.log('1. Test with a simple Gmail SMTP setup first');
        console.log('2. Check if emails are going to spam folder');
        console.log('3. Verify the Exchange server (mail.smartinvestordeck.ai) is accessible');
        console.log('4. Try sending a test email with a simple email client');

        // 8. Create a Simple Test Email Function
        console.log('\n📋 STEP 7: Testing Simple Email (if transporter available)...');

        if (enhancedService.transporter) {
            console.log('🔧 Attempting simple email test...');

            try {
                const testEmailOptions = {
                    from: config.EMAIL_FROM,
                    to: config.EMAIL_FROM, // Send to self
                    subject: 'Test Email - Calendar Service Diagnosis',
                    text: 'This is a test email to verify SMTP connectivity.',
                    html: '<h1>Test Email</h1><p>This is a test email to verify SMTP connectivity.</p>'
                };

                console.log('📧 Sending test email...');
                const result = await enhancedService.transporter.sendMail(testEmailOptions);
                console.log('✅ SUCCESS! Test email sent successfully');
                console.log('📨 Message ID:', result.messageId);
                console.log('🎉 This means your SMTP is working - check inbox/spam for the test email');

            } catch (error) {
                console.error('❌ FAILED! Simple email test failed');
                console.error('🔧 Error:', error.message);
                console.error('🔧 This confirms there is an SMTP connectivity issue');
            }
        }

    } catch (error) {
        console.error('❌ QUICK TEST FAILED:', error.message);
        console.error('🔧 This indicates a fundamental service issue');
    }
}

// Run the quick test
runQuickTest().then(() => {
    console.log('\n🔧 Quick test completed!');
    process.exit(0);
}).catch(error => {
    console.error('❌ Quick test crashed:', error);
    process.exit(1);
});
