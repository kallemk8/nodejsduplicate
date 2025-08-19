/**
 * COMPREHENSIVE CALENDAR INVITATION DEBUG TEST
 * Tests actual email delivery and identifies the root cause
 */

console.log('🔍 COMPREHENSIVE CALENDAR INVITATION DEBUG TEST');
console.log('='.repeat(60));

async function debugCalendarInvitations() {
    try {
        // Test actual email configuration first
        console.log('📧 STEP 1: Testing Email Configuration');
        console.log('-'.repeat(40));

        const config = require('./src/config/config');
        console.log('Email Configuration:');
        console.log(`   Host: ${config.EMAIL_HOST}`);
        console.log(`   Port: ${config.EMAIL_PORT}`);
        console.log(`   User: ${config.EMAIL_USER ? config.EMAIL_USER.substring(0, 10) + '...' : 'NOT SET'}`);
        console.log(`   Pass: ${config.EMAIL_PASS ? 'SET (' + config.EMAIL_PASS.length + ' chars)' : 'NOT SET'}`);
        console.log(`   From: ${config.EMAIL_FROM}`);
        console.log('');

        // Test nodemailer directly
        console.log('📧 STEP 2: Testing Direct Nodemailer');
        console.log('-'.repeat(40));

        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
            host: config.EMAIL_HOST,
            port: parseInt(config.EMAIL_PORT),
            secure: false,
            auth: {
                user: config.EMAIL_USER,
                pass: config.EMAIL_PASS
            },
            tls: {
                rejectUnauthorized: false
            }
        });

        // Verify transporter
        try {
            await transporter.verify();
            console.log('✅ Email transporter verified successfully');
        } catch (verifyError) {
            console.error('❌ Email transporter verification failed:', verifyError.message);
        }

        // Test simple email sending
        console.log('📧 STEP 3: Testing Simple Email');
        console.log('-'.repeat(40));

        try {
            const testEmail = {
                from: config.EMAIL_FROM,
                to: 'test@example.com', // Change this to your actual email
                subject: 'Test Email - Calendar Invitation Debug',
                text: 'This is a test email to verify email delivery works.',
                html: '<h1>Test Email</h1><p>This is a test email to verify email delivery works.</p>'
            };

            const emailResult = await transporter.sendMail(testEmail);
            console.log('✅ Simple email sent successfully:', emailResult.messageId);
            console.log('📧 Check your email for the test message');
        } catch (emailError) {
            console.error('❌ Simple email sending failed:', emailError.message);
        }

        // Test bulletproof calendar service
        console.log('📅 STEP 4: Testing Bulletproof Calendar Service');
        console.log('-'.repeat(40));

        const BulletproofCalendarService = require('./src/services/bulletproofCalendarService');
        const bulletproofService = new BulletproofCalendarService();

        const testMeetingData = {
            title: 'DEBUG Test Meeting - Calendar Invitation',
            description: 'This is a debug test to verify calendar invitations work properly.',
            startDateTime: new Date(Date.now() + (2 * 60 * 60 * 1000)), // 2 hours from now
            duration: 30,
            timezone: 'America/New_York',
            organizer: {
                name: 'Debug Organizer',
                email: 'organizer@test.com' // Change to your actual email
            },
            attendees: [
                {
                    name: 'Debug Customer',
                    email: 'customer@test.com' // Change to your actual email
                }
            ],
            meetingUrl: 'https://zoom.us/j/123456789?pwd=testpassword'
        };

        const bulletproofResult = await bulletproofService.sendCalendarInvitation(testMeetingData);
        console.log('📊 Bulletproof Service Results:');
        console.log(`   Success: ${bulletproofResult.success}`);
        console.log(`   Method: ${bulletproofResult.method}`);
        console.log(`   Has ICS: ${bulletproofResult.hasICS}`);
        console.log(`   Message: ${bulletproofResult.message}`);

        if (bulletproofResult.results) {
            console.log('📧 Individual Results:');
            bulletproofResult.results.forEach((result, index) => {
                console.log(`   ${index + 1}. ${result.recipient} (${result.type}): ${result.success ? '✅ Success' : '❌ Failed'}`);
                if (result.error) {
                    console.log(`      Error: ${result.error}`);
                }
                if (result.messageId) {
                    console.log(`      Message ID: ${result.messageId}`);
                }
            });
        }

        // Test EmailService integration
        console.log('📧 STEP 5: Testing EmailService Integration');
        console.log('-'.repeat(40));

        const EmailService = require('./src/services/emailService');
        const emailService = new EmailService();

        const emailServiceResult = await emailService.sendOutlookFirstMeetingInvitation(testMeetingData);
        console.log('📊 EmailService Results:');
        console.log(`   Success: ${emailServiceResult.success}`);
        console.log(`   Provider: ${emailServiceResult.provider}`);
        console.log(`   Method: ${emailServiceResult.method}`);
        console.log(`   Has ICS: ${emailServiceResult.hasICS}`);
        console.log(`   Message: ${emailServiceResult.message}`);

        // Test actual booking flow
        console.log('📋 STEP 6: Testing Complete Booking Flow');
        console.log('-'.repeat(40));

        // Simulate actual booking data
        const bookingData = {
            organizerId: '507f1f77bcf86cd799439011', // Mock ObjectId
            meetingTypeId: '507f1f77bcf86cd799439012', // Mock ObjectId
            startTime: new Date(Date.now() + (3 * 60 * 60 * 1000)).toISOString(),
            timezone: 'America/New_York',
            guestName: 'Debug Customer',
            guestEmail: 'customer@test.com', // Change to your actual email
            guestPhone: '+1234567890',
            guestMessage: 'This is a debug test booking'
        };

        console.log('📋 Booking Data:');
        console.log(`   Organizer ID: ${bookingData.organizerId}`);
        console.log(`   Meeting Type ID: ${bookingData.meetingTypeId}`);
        console.log(`   Start Time: ${bookingData.startTime}`);
        console.log(`   Guest Email: ${bookingData.guestEmail}`);

        // Summary and recommendations
        console.log('📋 STEP 7: Summary and Recommendations');
        console.log('='.repeat(60));

        console.log('🔍 Debug Results Summary:');
        console.log(`   Email Config: ${config.EMAIL_USER && config.EMAIL_PASS ? '✅ Complete' : '❌ Missing'}`);
        console.log(`   Bulletproof Service: ${bulletproofResult.success ? '✅ Working' : '❌ Failed'}`);
        console.log(`   EmailService Integration: ${emailServiceResult.success ? '✅ Working' : '❌ Failed'}`);

        if (bulletproofResult.success && emailServiceResult.success) {
            console.log('🎉 SYSTEM STATUS: Calendar invitations should be working!');
            console.log('📧 Please check your email for:');
            console.log('   1. Test email message');
            console.log('   2. Calendar invitation with ICS attachment');
            console.log('   3. Meeting details and accept button');
        } else {
            console.log('❌ SYSTEM STATUS: Calendar invitations are not working properly');
            console.log('🔧 RECOMMENDED FIXES:');

            if (!config.EMAIL_USER || !config.EMAIL_PASS) {
                console.log('   1. ❌ Fix email configuration in .env file');
            }

            if (!bulletproofResult.success) {
                console.log('   2. ❌ Fix bulletproof calendar service');
                console.log(`      Error: ${bulletproofResult.error || bulletproofResult.message}`);
            }

            if (!emailServiceResult.success) {
                console.log('   3. ❌ Fix email service integration');
                console.log(`      Error: ${emailServiceResult.message}`);
            }
        }

        console.log('');
        console.log('🎯 NEXT STEPS:');
        console.log('   1. Book a real meeting through the frontend');
        console.log('   2. Check email for calendar invitations');
        console.log('   3. Try accepting the ICS file in your calendar app');
        console.log('   4. Verify meeting appears in calendar with reminders');

    } catch (error) {
        console.error('❌ Debug test failed:', error.message);
        console.error('Stack:', error.stack);
    }
}

// Run the comprehensive debug test
debugCalendarInvitations();
