/**
 * Test Direct Outlook with Environment Check
 * This ensures credentials are loaded properly
 */

require('dotenv').config();
const OutlookFirstCalendarService = require('./src/services/outlookFirstCalendarService');

async function testWithCredentialCheck() {
    console.log('🔍 CREDENTIAL CHECK & DIRECT OUTLOOK TEST');
    console.log('='.repeat(50));

    // Check environment variables
    console.log('📋 Environment Variables Check:');
    console.log(`✅ OUTLOOK_CLIENT_ID: ${process.env.OUTLOOK_CLIENT_ID ? 'Set' : '❌ Missing'}`);
    console.log(`✅ OUTLOOK_CLIENT_SECRET: ${process.env.OUTLOOK_CLIENT_SECRET ? 'Set' : '❌ Missing'}`);
    console.log(`✅ OUTLOOK_TENANT_ID: ${process.env.OUTLOOK_TENANT_ID ? 'Set' : '❌ Missing'}`);
    console.log(`✅ OUTLOOK_OBJECT_ID: ${process.env.OUTLOOK_OBJECT_ID ? 'Set' : '❌ Missing'}`);
    console.log(`✅ EMAIL_FROM: ${process.env.EMAIL_FROM ? 'Set' : '❌ Missing'}`);

    if (!process.env.OUTLOOK_CLIENT_ID || !process.env.OUTLOOK_CLIENT_SECRET || !process.env.OUTLOOK_TENANT_ID) {
        console.log('\n❌ Missing required credentials');
        console.log('💡 Direct Graph API requires all Outlook credentials');
        console.log('🔄 Will test ICS method only...');
    } else {
        console.log('\n✅ All credentials available');
        console.log('🔄 Will test direct Graph API integration...');
    }

    try {
        const outlookService = new OutlookFirstCalendarService();

        const testMeeting = {
            title: 'Quick Direct Test',
            description: 'Testing direct Outlook integration',
            startDateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
            duration: 30,
            organizer: {
                name: 'Test Organizer',
                email: process.env.EMAIL_FROM || 'test@example.com'
            },
            attendees: [
                { name: 'Test Attendee', email: 'test@example.com' }
            ],
            meetingUrl: 'https://zoom.us/j/1234567890'
        };

        console.log('\n🚀 Creating meeting invitation...');
        const result = await outlookService.createOutlookMeetingInvitation(testMeeting);

        if (result.success) {
            console.log('\n🎉 SUCCESS!');
            console.log(`Provider: ${result.calendarProvider}`);
            console.log(`Method: ${result.method}`);
            console.log(`Direct Integration: ${result.calendarProvider === 'outlook-direct' ? 'YES' : 'NO (using fallback)'}`);

            if (result.calendarProvider === 'outlook-direct') {
                console.log('\n🏆 PERFECT: Direct Outlook calendar invitations working!');
                console.log('✅ Native Outlook invitations (no ICS files)');
                console.log('✅ Attendees receive direct calendar invitations');
            } else {
                console.log('\n✅ WORKING: Using ICS fallback method');
                console.log('💡 For direct integration, ensure Azure AD permissions');
            }
        } else {
            console.log('\n❌ FAILED');
        }

    } catch (error) {
        console.error('\n❌ Error:', error.message);
    }
}

testWithCredentialCheck();
