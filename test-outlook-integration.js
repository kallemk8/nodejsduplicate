/**
 * Simple Test Script for Outlook Calendar Integration
 * Tests the direct Microsoft Graph API integration without ICS fallbacks
 */

// Load environment variables
require('dotenv').config();

const OutlookCalendarService = require('./src/services/outlookCalendarService');
const OutlookCalendarInvitationService = require('./src/services/outlookCalendarInvitationService');

async function testOutlookIntegration() {
    console.log('🧪 Testing Outlook Calendar Integration...');
    console.log('==========================================');

    try {
        // Test 1: Initialize Outlook Calendar Service
        console.log('\n1️⃣ Testing OutlookCalendarService initialization...');
        const outlookService = new OutlookCalendarService();
        await outlookService.initialize();
        console.log('✅ OutlookCalendarService initialized successfully');

        // Test 2: Initialize Outlook Calendar Invitation Service
        console.log('\n2️⃣ Testing OutlookCalendarInvitationService initialization...');
        const invitationService = new OutlookCalendarInvitationService();
        await invitationService.initialize();
        console.log('✅ OutlookCalendarInvitationService initialized successfully');

        // Test 3: Create a test calendar event
        console.log('\n3️⃣ Testing calendar event creation...');

        const testEventData = {
            title: 'Test Outlook Integration',
            description: 'This is a test event to verify Outlook integration works correctly',
            startDateTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Tomorrow
            duration: 60, // 1 hour
            timezone: 'UTC',
            organizer: {
                name: 'Test Organizer',
                email: process.env.ORGANIZER_EMAIL || process.env.EMAIL_FROM || 'test@example.com'
            },
            attendees: [
                {
                    name: 'Test Attendee',
                    email: 'test.attendee@example.com'
                }
            ],
            meetingUrl: 'https://test-meeting.com',
            meetingType: 'Test Meeting'
        };

        console.log('📅 Event data prepared:', {
            title: testEventData.title,
            organizer: testEventData.organizer.email,
            attendees: testEventData.attendees.length
        });

        // Use the invitation service (which wraps the main service)
        const result = await invitationService.createCalendarEventWithZoomAndNotifications(testEventData);

        console.log('\n📊 Test Results:');
        console.log('================');

        if (result.success) {
            console.log('✅ SUCCESS: Outlook Calendar integration is working!');
            console.log(`📅 Event ID: ${result.eventId}`);
            console.log(`👥 Attendees notified: ${result.attendeeCount}`);
            console.log(`🔔 Notifications sent: ${result.outlookCalendarNotifications ? 'Yes' : 'No'}`);
            console.log(`🎯 Calendar Provider: ${result.calendarProvider}`);
            console.log(`📝 Message: ${result.message}`);
        } else {
            console.log('❌ FAILED: Outlook Calendar integration is not working properly');
            console.log(`📝 Message: ${result.message || 'Unknown error'}`);

            if (result.icsAttachment) {
                console.log('⚠️  Falling back to ICS attachment (this should be avoided)');
            }
        }

    } catch (error) {
        console.error('\n❌ TEST FAILED with error:', error.message);
        console.error('🔍 Error details:', error);

        if (error.message.includes('OUTLOOK_CLIENT_ID')) {
            console.log('\n💡 Suggestion: Check that Outlook credentials are properly configured in .env file');
        }

        if (error.message.includes('axios')) {
            console.log('\n💡 Suggestion: Check internet connection and Microsoft Graph API accessibility');
        }
    }

    console.log('\n🏁 Test completed');
}

// Run the test
if (require.main === module) {
    testOutlookIntegration().then(() => {
        process.exit(0);
    }).catch((error) => {
        console.error('❌ Test script failed:', error);
        process.exit(1);
    });
}

module.exports = { testOutlookIntegration };
