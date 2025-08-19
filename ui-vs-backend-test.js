/**
 * UI vs Backend Calendar Invitation Test
 * This test simulates exactly what happens when booking through the UI
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const EmailService = require('./src/services/emailService');

async function testUIBookingFlow() {
    console.log('🎯 UI vs Backend Calendar Invitation Test');
    console.log('==========================================');
    console.log('Simulating exact UI booking flow...\n');

    try {
        const emailService = new EmailService();

        // SIMULATE PUBLIC BOOKING MEETING (like from frontend form)
        console.log('📅 SIMULATING PUBLIC BOOKING MEETING');
        console.log('------------------------------------');

        const publicBookingData = {
            title: 'UI Public Booking Test',
            description: 'Meeting booked through public booking form',
            startDateTime: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours from now
            duration: 30,
            timezone: 'America/New_York',
            organizer: {
                name: 'Naveen Kandula',
                email: 'kandulanaveennaidu017@gmail.com' // REPLACE WITH YOUR ACTUAL EMAIL
            },
            attendees: [
                {
                    name: 'Customer Name',
                    email: 'kandulanaveennaidu017@gmail.com' // REPLACE WITH CUSTOMER'S ACTUAL EMAIL
                }
            ],
            meetingUrl: 'https://us05web.zoom.us/j/123456789?pwd=testpassword'
        };

        console.log('📧 Sending invitations to REAL email addresses:');
        console.log(`   Organizer: ${publicBookingData.organizer.email}`);
        console.log(`   Customer: ${publicBookingData.attendees[0].email}`);
        console.log('');

        const bookingResult = await emailService.sendOutlookFirstMeetingInvitation(publicBookingData);

        console.log('📊 PUBLIC BOOKING RESULTS:');
        console.log(`   Success: ${bookingResult.success}`);
        console.log(`   Provider: ${bookingResult.provider}`);
        console.log(`   Method: ${bookingResult.method}`);
        console.log(`   Recipients: ${bookingResult.successCount}/${bookingResult.totalCount}`);
        console.log(`   Has ICS: ${bookingResult.hasICS}`);
        console.log('');

        // SIMULATE CALENDAR EVENT MEETING (like from calendar events)
        console.log('📅 SIMULATING CALENDAR EVENT MEETING');
        console.log('------------------------------------');

        const calendarEventData = {
            title: 'UI Calendar Event Test',
            description: 'Meeting created through calendar events',
            startDateTime: new Date(Date.now() + 3 * 60 * 60 * 1000), // 3 hours from now
            duration: 45,
            timezone: 'America/New_York',
            organizer: {
                name: 'Naveen Kandula',
                email: 'kandulanaveennaidu017@gmail.com' // REPLACE WITH YOUR ACTUAL EMAIL
            },
            attendees: [
                {
                    name: 'Event Attendee',
                    email: 'kandulanaveennaidu017@gmail.com' // REPLACE WITH ATTENDEE'S ACTUAL EMAIL
                }
            ],
            meetingUrl: 'https://meet.google.com/abc-defg-hij'
        };

        console.log('📧 Sending invitations to REAL email addresses:');
        console.log(`   Organizer: ${calendarEventData.organizer.email}`);
        console.log(`   Attendee: ${calendarEventData.attendees[0].email}`);
        console.log('');

        const eventResult = await emailService.sendOutlookFirstMeetingInvitation(calendarEventData);

        console.log('📊 CALENDAR EVENT RESULTS:');
        console.log(`   Success: ${eventResult.success}`);
        console.log(`   Provider: ${eventResult.provider}`);
        console.log(`   Method: ${eventResult.method}`);
        console.log(`   Recipients: ${eventResult.successCount}/${eventResult.totalCount}`);
        console.log(`   Has ICS: ${eventResult.hasICS}`);
        console.log('');

        // FINAL ANALYSIS
        console.log('🔍 ROOT CAUSE ANALYSIS');
        console.log('======================');

        if (bookingResult.success && eventResult.success) {
            console.log('✅ BACKEND EMAIL SYSTEM IS WORKING CORRECTLY!');
            console.log('');
            console.log('🎯 POSSIBLE ISSUES IN UI:');
            console.log('1. Frontend might be sending test@example.com emails');
            console.log('2. Form validation might be blocking real emails');
            console.log('3. UI might not be calling the correct backend endpoint');
            console.log('4. Email addresses from frontend forms might be sanitized incorrectly');
            console.log('');
            console.log('📋 NEXT STEPS:');
            console.log('1. Check browser network tab when booking through UI');
            console.log('2. Verify email addresses in frontend forms');
            console.log('3. Check backend logs during UI booking');
            console.log('4. Look for email validation in frontend code');
        } else {
            console.log('❌ BACKEND EMAIL SYSTEM HAS ISSUES!');
            console.log('');
            console.log('🔧 BACKEND PROBLEMS TO FIX:');
            if (!bookingResult.success) {
                console.log('- Public booking email system failed');
            }
            if (!eventResult.success) {
                console.log('- Calendar event email system failed');
            }
        }

        console.log('');
        console.log('📧 CHECK YOUR EMAIL NOW:');
        console.log('- Look in inbox for calendar invitations');
        console.log('- Check spam/junk folders');
        console.log('- Look for ICS attachments you can accept');
        console.log('- You should receive invitations for both test meetings');

    } catch (error) {
        console.error('❌ TEST FAILED:', error.message);
        console.error('Full error:', error);
    }
}

// Run the test
testUIBookingFlow();
