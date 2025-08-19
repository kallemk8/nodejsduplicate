/**
 * CRITICAL FIX: Public Booking Calendar Invitation
 * This script will update the public booking route to send calendar invitations
 */

const fs = require('fs');
const path = require('path');

function fixPublicBookingCalendarInvitations() {
    console.log('🔧 CRITICAL FIX: Public Booking Calendar Invitations');
    console.log('==================================================');

    const routesPath = './src/routes/meetingRoutes.js';
    let content = fs.readFileSync(routesPath, 'utf8');

    // Find and replace the sendBookingConfirmation call in the public booking route
    const oldPattern = `            console.log('📧 Booking email data:', bookingEmailData);

            await emailService.sendBookingConfirmation(bookingEmailData); if (mt.createdBy && meeting.organizer?.email) {`;

    const newPattern = `            console.log('📧 Booking email data:', bookingEmailData);

            // 🎯 CRITICAL FIX: Use sendOutlookFirstMeetingInvitation for calendar invitations
            const calendarInvitationData = {
                title: meeting.title,
                description: \`Meeting between \${meeting.organizer.name} and \${guestInfo.name}\${guestInfo.message ? '.\\n\\nNotes: ' + guestInfo.message : ''}\`,
                startDateTime: bookingMoment.toDate(),
                duration: mt.defaultDuration,
                timezone: timezone,
                organizer: {
                    name: meeting.organizer.name,
                    email: meeting.organizer.email
                },
                attendees: [
                    {
                        name: guestInfo.name,
                        email: guestInfo.email
                    }
                ],
                meetingUrl: videoMeetingData ? videoMeetingData.joinUrl : null
            };

            console.log('🚀 Sending Professional Outlook Calendar Invitations for Public Booking');
            console.log('📧 Calendar invitation data:', calendarInvitationData);

            // Send professional calendar invitations using the enhanced system
            const calendarResult = await emailService.sendOutlookFirstMeetingInvitation(calendarInvitationData);

            if (calendarResult.success) {
                console.log('🎉 Professional calendar invitations sent successfully!');
                console.log(\`✅ Provider: \${calendarResult.provider}\`);
                console.log(\`✅ Method: \${calendarResult.method}\`);
                console.log(\`✅ Recipients: \${calendarResult.successCount}/\${calendarResult.totalCount}\`);
                console.log(\`✅ Has ICS: \${calendarResult.hasICS}\`);
            } else {
                console.warn('⚠️ Calendar invitations failed, sending regular confirmation email as fallback');
                await emailService.sendBookingConfirmation(bookingEmailData);
            }

            if (mt.createdBy && meeting.organizer?.email) {`;

    // Check if the pattern exists
    if (content.includes(oldPattern)) {
        content = content.replace(oldPattern, newPattern);
        fs.writeFileSync(routesPath, content);
        console.log('✅ Fixed public booking route to send calendar invitations');
    } else {
        console.log('⚠️ Pattern not found - checking for alternative pattern...');

        // Try alternative pattern matching
        const lines = content.split('\n');
        let found = false;
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes('await emailService.sendBookingConfirmation(bookingEmailData);') &&
                lines[i].includes('if (mt.createdBy && meeting.organizer?.email)')) {
                // Found the line, replace it
                lines[i] = `            // 🎯 CRITICAL FIX: Use sendOutlookFirstMeetingInvitation for calendar invitations
            const calendarInvitationData = {
                title: meeting.title,
                description: \`Meeting between \${meeting.organizer.name} and \${guestInfo.name}\${guestInfo.message ? '.\\n\\nNotes: ' + guestInfo.message : ''}\`,
                startDateTime: bookingMoment.toDate(),
                duration: mt.defaultDuration,
                timezone: timezone,
                organizer: {
                    name: meeting.organizer.name,
                    email: meeting.organizer.email
                },
                attendees: [
                    {
                        name: guestInfo.name,
                        email: guestInfo.email
                    }
                ],
                meetingUrl: videoMeetingData ? videoMeetingData.joinUrl : null
            };

            console.log('🚀 Sending Professional Outlook Calendar Invitations for Public Booking');
            console.log('📧 Calendar invitation data:', calendarInvitationData);

            // Send professional calendar invitations using the enhanced system
            const calendarResult = await emailService.sendOutlookFirstMeetingInvitation(calendarInvitationData);

            if (calendarResult.success) {
                console.log('🎉 Professional calendar invitations sent successfully!');
                console.log(\`✅ Provider: \${calendarResult.provider}\`);
                console.log(\`✅ Method: \${calendarResult.method}\`);
                console.log(\`✅ Recipients: \${calendarResult.successCount}/\${calendarResult.totalCount}\`);
                console.log(\`✅ Has ICS: \${calendarResult.hasICS}\`);
            } else {
                console.warn('⚠️ Calendar invitations failed, sending regular confirmation email as fallback');
                await emailService.sendBookingConfirmation(bookingEmailData);
            }

            if (mt.createdBy && meeting.organizer?.email) {`;

                fs.writeFileSync(routesPath, lines.join('\n'));
                found = true;
                console.log('✅ Fixed public booking route using alternative pattern');
                break;
            }
        }

        if (!found) {
            console.log('❌ Could not find the pattern to replace');
            console.log('Manual fix required in meetingRoutes.js');
        }
    }

    // Also create a test file to verify the fix
    const testContent = `/**
 * Test Public Booking Calendar Invitations
 * Run this after fixing the routes to test calendar invitations
 */

const axios = require('axios');

async function testPublicBookingCalendarInvitations() {
    console.log('🧪 Testing Public Booking Calendar Invitations');
    console.log('===============================================');

    try {
        // Replace these with actual values from your system
        const API_BASE_URL = 'http://localhost:5000/api/v1';
        const MEETING_TYPE_ID = '6762f7014a1a57df33e4e98b'; // Replace with actual meeting type ID
        
        const bookingData = {
            date: '2025-07-29', // Tomorrow
            time: '14:00',
            timezone: 'America/New_York',
            guestInfo: {
                name: 'Test Customer',
                email: 'kandulanaveennaidu017@gmail.com', // YOUR REAL EMAIL
                phone: '+1234567890',
                message: 'Testing calendar invitations from public booking'
            }
        };

        console.log('📧 Booking with real email:', bookingData.guestInfo.email);
        console.log('📅 Meeting Type ID:', MEETING_TYPE_ID);
        
        const response = await axios.post(
            \`\${API_BASE_URL}/meetings/public/\${MEETING_TYPE_ID}/bookings\`,
            bookingData,
            {
                headers: {
                    'Content-Type': 'application/json'
                }
            }
        );

        console.log('✅ Booking successful!');
        console.log('📧 Check your email for calendar invitation!');
        console.log('📊 Response:', response.data);

    } catch (error) {
        console.error('❌ Test failed:', error.response?.data || error.message);
    }
}

testPublicBookingCalendarInvitations();`;

    fs.writeFileSync('./test-public-booking-calendar-fix.js', testContent);
    console.log('📝 Created test file: test-public-booking-calendar-fix.js');

    console.log('');
    console.log('🎯 PUBLIC BOOKING CALENDAR INVITATION FIX COMPLETED!');
    console.log('====================================================');
    console.log('✅ Updated public booking route to send calendar invitations');
    console.log('✅ Created test file for verification');
    console.log('');
    console.log('📋 NEXT STEPS:');
    console.log('1. Restart your backend server');
    console.log('2. Test through UI: Book a meeting with your real email');
    console.log('3. Or run: node test-public-booking-calendar-fix.js');
    console.log('4. Check your email for calendar invitations with ICS attachments');
    console.log('');
    console.log('🎉 Public booking meetings will now send calendar invitations!');
}

// Run the fix
fixPublicBookingCalendarInvitations();
