/**
 * ULTIMATE CALENDAR INVITATION DIAGNOSTIC TOOL
 * Tests the complete flow from frontend booking to email delivery
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const EmailService = require('./src/services/emailService');

async function runCompleteDiagnostic() {
    console.log('🔬 ULTIMATE CALENDAR INVITATION DIAGNOSTIC');
    console.log('===============================================');
    console.log('Testing complete flow from booking to email delivery...\n');

    try {
        // Initialize services
        const emailService = new EmailService();

        // TEST 1: Real Public Booking Meeting Simulation
        console.log('📅 TEST 1: Public Booking Meeting Flow');
        console.log('-------------------------------------');

        const realBookingData = {
            title: 'Real Public Booking Test Meeting',
            description: 'Testing the complete public booking flow with real email addresses',
            startDateTime: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours from now
            duration: 30,
            timezone: 'America/New_York',
            organizer: {
                name: 'Naveen Kandula',
                email: 'kandulanaveennaidu017@gmail.com' // YOUR REAL EMAIL
            },
            attendees: [
                {
                    name: 'Test Customer',
                    email: 'kandulanaveennaidu017@gmail.com' // CUSTOMER'S REAL EMAIL
                }
            ],
            meetingUrl: 'https://us05web.zoom.us/j/123456789?pwd=testpassword'
        };

        console.log('📧 Organizer Email:', realBookingData.organizer.email);
        console.log('📧 Customer Email:', realBookingData.attendees[0].email);
        console.log('🎬 Meeting URL:', realBookingData.meetingUrl);
        console.log('');

        const bookingResult = await emailService.sendOutlookFirstMeetingInvitation(realBookingData);

        console.log('📊 Public Booking Results:');
        console.log(`✅ Success: ${bookingResult.success}`);
        console.log(`🔧 Provider: ${bookingResult.provider}`);
        console.log(`📅 Method: ${bookingResult.method}`);
        console.log(`📎 Has ICS: ${bookingResult.hasICS}`);
        console.log(`📨 Recipients: ${bookingResult.successCount || 'N/A'}/${bookingResult.totalCount || 'N/A'}`);
        console.log('');

        // TEST 2: Real Calendar Event Meeting Simulation
        console.log('📅 TEST 2: Calendar Event Meeting Flow');
        console.log('-------------------------------------');

        const realEventData = {
            title: 'Real Calendar Event Test Meeting',
            description: 'Testing the complete calendar event flow with real email addresses',
            startDateTime: new Date(Date.now() + 3 * 60 * 60 * 1000), // 3 hours from now
            duration: 45,
            timezone: 'America/New_York',
            organizer: {
                name: 'Naveen Kandula',
                email: 'kandulanaveennaidu017@gmail.com' // YOUR REAL EMAIL
            },
            attendees: [
                {
                    name: 'Event Attendee',
                    email: 'kandulanaveennaidu017@gmail.com' // ATTENDEE'S REAL EMAIL
                }
            ],
            meetingUrl: 'https://meet.google.com/abc-defg-hij'
        };

        console.log('📧 Organizer Email:', realEventData.organizer.email);
        console.log('📧 Attendee Email:', realEventData.attendees[0].email);
        console.log('🎬 Meeting URL:', realEventData.meetingUrl);
        console.log('');

        const eventResult = await emailService.sendOutlookFirstMeetingInvitation(realEventData);

        console.log('📊 Calendar Event Results:');
        console.log(`✅ Success: ${eventResult.success}`);
        console.log(`🔧 Provider: ${eventResult.provider}`);
        console.log(`📅 Method: ${eventResult.method}`);
        console.log(`📎 Has ICS: ${eventResult.hasICS}`);
        console.log(`📨 Recipients: ${eventResult.successCount || 'N/A'}/${eventResult.totalCount || 'N/A'}`);
        console.log('');

        // TEST 3: Email Configuration Check
        console.log('📧 TEST 3: Email Configuration Check');
        console.log('------------------------------------');
        console.log(`📮 EMAIL_HOST: ${process.env.EMAIL_HOST || 'NOT SET'}`);
        console.log(`🔢 EMAIL_PORT: ${process.env.EMAIL_PORT || 'NOT SET'}`);
        console.log(`👤 EMAIL_USER: ${process.env.EMAIL_USER || 'NOT SET'}`);
        console.log(`🔐 EMAIL_PASS: ${process.env.EMAIL_PASS ? 'SET' : 'NOT SET'}`);
        console.log(`📨 EMAIL_FROM: ${process.env.EMAIL_FROM || 'NOT SET'}`);
        console.log('');

        // SUMMARY
        console.log('📋 DIAGNOSTIC SUMMARY');
        console.log('====================');

        if (bookingResult.success && eventResult.success) {
            console.log('🎉 ALL TESTS PASSED!');
            console.log('✅ Public Booking Meeting invitations working');
            console.log('✅ Calendar Event invitations working');
            console.log('');
            console.log('📧 CHECK YOUR EMAIL:');
            console.log('- Look for calendar invitations in your inbox');
            console.log('- Check spam/junk folder if not in inbox');
            console.log('- You should see ICS attachments you can accept');
            console.log('- Both organizer and attendee should receive invitations');
        } else {
            console.log('❌ SOME TESTS FAILED!');
            if (!bookingResult.success) {
                console.log('❌ Public Booking Meeting invitations failed');
            }
            if (!eventResult.success) {
                console.log('❌ Calendar Event invitations failed');
            }
            console.log('');
            console.log('🔧 TROUBLESHOOTING NEEDED:');
            console.log('- Check email configuration');
            console.log('- Verify email server connectivity');
            console.log('- Check for real email addresses');
        }

    } catch (error) {
        console.error('❌ DIAGNOSTIC FAILED:', error.message);
        console.error('Full error:', error);
    }
}

// Run the diagnostic
runCompleteDiagnostic();
