/**
 * CRITICAL FIX: Real Email Address Enforcer
 * This script will update the email services to ensure real emails are used
 */

const fs = require('fs');
const path = require('path');

function enforceRealEmailAddresses() {
    console.log('🔧 CRITICAL FIX: Enforcing Real Email Addresses');
    console.log('===============================================');

    // Fix 1: Update Enhanced Calendar Service to log email addresses
    const enhancedServicePath = './src/services/enhancedCalendarService.js';
    let enhancedContent = fs.readFileSync(enhancedServicePath, 'utf8');

    // Add email address validation and logging
    const emailValidationCode = `
    /**
     * Validate and log email addresses to prevent fake emails
     */
    validateEmailAddresses(meetingData) {
        console.log('🔍 VALIDATING EMAIL ADDRESSES...');
        
        const organizerEmail = meetingData.organizer?.email;
        const attendeeEmails = meetingData.attendees?.map(a => a.email) || [];
        
        console.log('📧 Organizer Email:', organizerEmail);
        console.log('📧 Attendee Emails:', attendeeEmails);
        
        // Check for fake/test emails
        const fakeEmails = [organizerEmail, ...attendeeEmails].filter(email => 
            email && (
                email.includes('test@example.com') ||
                email.includes('fake@') ||
                email.includes('dummy@') ||
                email.includes('@test.') ||
                email.includes('@example.')
            )
        );
        
        if (fakeEmails.length > 0) {
            console.warn('⚠️ DETECTED FAKE EMAIL ADDRESSES:', fakeEmails);
            console.warn('⚠️ Calendar invitations will NOT be delivered to fake emails!');
        } else {
            console.log('✅ All email addresses appear to be real');
        }
        
        return {
            isValid: fakeEmails.length === 0,
            fakeEmails,
            organizerEmail,
            attendeeEmails
        };
    }`;

    // Add validation call in sendCalendarInvitation method
    if (!enhancedContent.includes('validateEmailAddresses')) {
        enhancedContent = enhancedContent.replace(
            'async sendCalendarInvitation(meetingData) {',
            `async sendCalendarInvitation(meetingData) {
        // Validate email addresses first
        const emailValidation = this.validateEmailAddresses(meetingData);
        if (!emailValidation.isValid) {
            console.error('❌ Cannot send calendar invitations to fake email addresses!');
            console.error('❌ Fake emails detected:', emailValidation.fakeEmails);
            return {
                success: false,
                error: 'Fake email addresses detected',
                fakeEmails: emailValidation.fakeEmails,
                message: 'Calendar invitations blocked due to fake email addresses'
            };
        }`
        );

        enhancedContent = enhancedContent.replace(
            'class EnhancedCalendarService {',
            `class EnhancedCalendarService {
    ${emailValidationCode}`
        );
    }

    fs.writeFileSync(enhancedServicePath, enhancedContent);
    console.log('✅ Enhanced Calendar Service updated with email validation');

    // Fix 2: Update Bulletproof Calendar Service with same validation
    const bulletproofServicePath = './src/services/bulletproofCalendarService.js';
    let bulletproofContent = fs.readFileSync(bulletproofServicePath, 'utf8');

    if (!bulletproofContent.includes('validateEmailAddresses')) {
        bulletproofContent = bulletproofContent.replace(
            'class BulletproofCalendarService {',
            `class BulletproofCalendarService {
    ${emailValidationCode}`
        );

        bulletproofContent = bulletproofContent.replace(
            'async sendCalendarInvitation(meetingData) {',
            `async sendCalendarInvitation(meetingData) {
        // Validate email addresses first
        const emailValidation = this.validateEmailAddresses(meetingData);
        if (!emailValidation.isValid) {
            console.error('❌ Cannot send calendar invitations to fake email addresses!');
            console.error('❌ Fake emails detected:', emailValidation.fakeEmails);
            return {
                success: false,
                error: 'Fake email addresses detected',
                fakeEmails: emailValidation.fakeEmails,
                message: 'Calendar invitations blocked due to fake email addresses'
            };
        }`
        );
    }

    fs.writeFileSync(bulletproofServicePath, bulletproofContent);
    console.log('✅ Bulletproof Calendar Service updated with email validation');

    // Fix 3: Create a real email test file that you can run with your actual emails
    const realEmailTestContent = `/**
 * REAL EMAIL TEST - USE YOUR ACTUAL EMAIL ADDRESSES
 * Replace the email addresses below with your real emails
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const EmailService = require('./src/services/emailService');

async function testRealEmails() {
    console.log('📧 TESTING WITH REAL EMAIL ADDRESSES');
    console.log('====================================');
    
    // 🎯 IMPORTANT: Replace these with your REAL email addresses
    const ORGANIZER_EMAIL = 'kandulanaveennaidu017@gmail.com'; // YOUR REAL EMAIL
    const CUSTOMER_EMAIL = 'kandulanaveennaidu017@gmail.com';  // CUSTOMER'S REAL EMAIL
    
    console.log('📧 Organizer Email:', ORGANIZER_EMAIL);
    console.log('📧 Customer Email:', CUSTOMER_EMAIL);
    console.log('⚠️ Make sure these are REAL email addresses!');
    console.log('');

    try {
        const emailService = new EmailService();

        // Test 1: Public Booking Meeting
        const bookingData = {
            title: 'REAL EMAIL TEST - Public Booking',
            description: 'Testing with real email addresses - Public Booking Flow',
            startDateTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
            duration: 30,
            timezone: 'America/New_York',
            organizer: {
                name: 'Naveen Kandula',
                email: ORGANIZER_EMAIL
            },
            attendees: [
                {
                    name: 'Test Customer',
                    email: CUSTOMER_EMAIL
                }
            ],
            meetingUrl: 'https://us05web.zoom.us/j/123456789?pwd=testpassword'
        };

        console.log('🚀 Sending Public Booking calendar invitations...');
        const bookingResult = await emailService.sendOutlookFirstMeetingInvitation(bookingData);
        
        console.log('📊 Public Booking Result:');
        console.log('Success:', bookingResult.success);
        console.log('Provider:', bookingResult.provider);
        console.log('Method:', bookingResult.method);
        console.log('Recipients:', bookingResult.successCount + '/' + bookingResult.totalCount);
        console.log('Has ICS:', bookingResult.hasICS);
        console.log('');

        // Test 2: Calendar Event Meeting
        const eventData = {
            title: 'REAL EMAIL TEST - Calendar Event',
            description: 'Testing with real email addresses - Calendar Event Flow',
            startDateTime: new Date(Date.now() + 3 * 60 * 60 * 1000),
            duration: 45,
            timezone: 'America/New_York',
            organizer: {
                name: 'Naveen Kandula',
                email: ORGANIZER_EMAIL
            },
            attendees: [
                {
                    name: 'Event Attendee',
                    email: CUSTOMER_EMAIL
                }
            ],
            meetingUrl: 'https://meet.google.com/abc-defg-hij'
        };

        console.log('🚀 Sending Calendar Event invitations...');
        const eventResult = await emailService.sendOutlookFirstMeetingInvitation(eventData);
        
        console.log('📊 Calendar Event Result:');
        console.log('Success:', eventResult.success);
        console.log('Provider:', eventResult.provider);
        console.log('Method:', eventResult.method);
        console.log('Recipients:', eventResult.successCount + '/' + eventResult.totalCount);
        console.log('Has ICS:', eventResult.hasICS);
        console.log('');

        // Summary
        if (bookingResult.success && eventResult.success) {
            console.log('🎉 SUCCESS! Calendar invitations sent to REAL email addresses!');
            console.log('📧 CHECK YOUR EMAIL INBOX:');
            console.log('- Look for calendar invitations with ICS attachments');
            console.log('- Check spam/junk folder if not in inbox');
            console.log('- You should be able to accept the meetings in your calendar');
        } else {
            console.log('❌ Some invitations failed. Check the logs above for details.');
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

testRealEmails();`;

    fs.writeFileSync('./test-real-emails-final.js', realEmailTestContent);
    console.log('✅ Created test-real-emails-final.js with real email validation');

    console.log('');
    console.log('🎯 CRITICAL FIX COMPLETED!');
    console.log('==========================');
    console.log('✅ Email validation added to all calendar services');
    console.log('✅ Fake email detection implemented');
    console.log('✅ Real email test file created');
    console.log('');
    console.log('📋 NEXT STEPS:');
    console.log('1. Run: node test-real-emails-final.js');
    console.log('2. Check your email for calendar invitations');
    console.log('3. If you still don\'t receive them, check frontend code');
    console.log('4. Ensure UI is sending real email addresses to backend');
}

// Run the fix
enforceRealEmailAddresses();
