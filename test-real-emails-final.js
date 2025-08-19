/**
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

testRealEmails();