/**
 * Simple Email Test to identify the root cause
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function simpleEmailTest() {
    console.log('🔍 Simple Email Configuration Test');
    console.log('================================');

    // Check environment variables
    console.log('EMAIL_HOST:', process.env.EMAIL_HOST);
    console.log('EMAIL_PORT:', process.env.EMAIL_PORT);
    console.log('EMAIL_USER:', process.env.EMAIL_USER);
    console.log('EMAIL_PASS:', process.env.EMAIL_PASS ? 'SET' : 'NOT SET');
    console.log('EMAIL_FROM:', process.env.EMAIL_FROM);
    console.log('');

    try {
        // Test basic email service initialization
        const EmailService = require('./src/services/emailService');
        const emailService = new EmailService();

        console.log('✅ EmailService initialized successfully');

        // Test basic meeting data structure
        const testMeetingData = {
            title: 'Quick Email Test',
            description: 'Testing email delivery',
            startDateTime: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
            duration: 30,
            timezone: 'UTC',
            organizer: {
                name: 'Test Organizer',
                email: 'kandulanaveennaidu017@gmail.com'
            },
            attendees: [
                {
                    name: 'Test Attendee',
                    email: 'kandulanaveennaidu017@gmail.com'
                }
            ]
        };

        console.log('📧 Testing with real email:', testMeetingData.organizer.email);

        // Call the email service
        const result = await emailService.sendOutlookFirstMeetingInvitation(testMeetingData);

        console.log('📊 Result:', JSON.stringify(result, null, 2));

    } catch (error) {
        console.error('❌ Error:', error.message);
        console.error('Stack:', error.stack);
    }
}

simpleEmailTest();
