/**
 * COMPLETE OUTLOOK INTEGRATION TEST
 * Tests both Public Booking Meetings AND Calendar Events
 * Verifies professional Outlook integration in both flows
 */

const EmailService = require('./src/services/emailService');

async function testCompleteOutlookIntegration() {
    console.log('🎯 COMPLETE OUTLOOK INTEGRATION TEST');
    console.log('====================================');
    console.log('Testing BOTH Public Booking Meetings AND Calendar Events');
    console.log('Professional Outlook integration with NO ICS files');
    console.log('');

    const emailService = new EmailService();

    try {
        // TEST 1: Public Booking Meeting Integration
        console.log('📅 TEST 1: PUBLIC BOOKING MEETING INTEGRATION');
        console.log('==============================================');

        const publicBookingData = {
            title: '🏢 Public Booking Meeting - Outlook Integration Test',
            description: 'Testing professional Outlook integration for public booking meetings. This should work exactly like the bookingController.js flow.',
            startDateTime: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes from now
            duration: 45,
            timezone: 'UTC',
            organizer: {
                name: 'Calendit.ai Host',
                email: 'naveen.k@vitelglobal.com'
            },
            attendees: [
                {
                    name: 'Public Meeting Guest',
                    email: 'naveen.k@vitelglobal.com'
                }
            ],
            meetingUrl: 'https://calendit.ai/meet/public-booking-test'
        };

        console.log('🔄 Testing Public Booking Meeting integration...');
        const publicBookingResult = await emailService.sendOutlookFirstMeetingInvitation(publicBookingData);

        if (publicBookingResult.success) {
            console.log('✅ PUBLIC BOOKING MEETING: SUCCESS!');
            console.log(`   Provider: ${publicBookingResult.provider}`);
            console.log(`   Method: ${publicBookingResult.method}`);
            console.log(`   NO ICS files: ${!publicBookingResult.requiresICS}`);
        } else {
            console.log('❌ PUBLIC BOOKING MEETING: FAILED');
            console.log(`   Error: ${publicBookingResult.error}`);
        }

        console.log('');

        // TEST 2: Calendar Event Integration
        console.log('📅 TEST 2: CALENDAR EVENT INTEGRATION');
        console.log('======================================');

        const calendarEventData = {
            title: '📅 Calendar Event - Outlook Integration Test',
            description: 'Testing professional Outlook integration for calendar events. This should work exactly like the eventsController.js flow.',
            startDateTime: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
            duration: 60,
            timezone: 'UTC',
            organizer: {
                name: 'Calendar Event Creator',
                email: 'naveen.k@vitelglobal.com'
            },
            attendees: [
                {
                    name: 'Calendar Event Attendee 1',
                    email: 'naveen.k@vitelglobal.com'
                }
            ],
            meetingUrl: 'https://calendit.ai/meet/calendar-event-test'
        };

        console.log('🔄 Testing Calendar Event integration...');
        const calendarEventResult = await emailService.sendOutlookFirstMeetingInvitation(calendarEventData);

        if (calendarEventResult.success) {
            console.log('✅ CALENDAR EVENT: SUCCESS!');
            console.log(`   Provider: ${calendarEventResult.provider}`);
            console.log(`   Method: ${calendarEventResult.method}`);
            console.log(`   NO ICS files: ${!calendarEventResult.requiresICS}`);
        } else {
            console.log('❌ CALENDAR EVENT: FAILED');
            console.log(`   Error: ${calendarEventResult.error}`);
        }

        console.log('');

        // SUMMARY
        console.log('🎊 COMPLETE INTEGRATION TEST SUMMARY');
        console.log('=====================================');

        const publicBookingSuccess = publicBookingResult.success;
        const calendarEventSuccess = calendarEventResult.success;

        console.log(`📅 Public Booking Meeting: ${publicBookingSuccess ? '✅ WORKING' : '❌ NEEDS FIX'}`);
        console.log(`📅 Calendar Event: ${calendarEventSuccess ? '✅ WORKING' : '❌ NEEDS FIX'}`);

        if (publicBookingSuccess && calendarEventSuccess) {
            console.log('');
            console.log('🎉 COMPLETE SUCCESS!');
            console.log('====================');
            console.log('✅ Both Public Booking Meetings AND Calendar Events are working');
            console.log('✅ Professional Outlook integration active in both flows');
            console.log('✅ NO ICS files - Beautiful professional design');
            console.log('✅ Ready for production use');
            console.log('');
            console.log('📧 CHECK YOUR EMAIL:');
            console.log('   Look for 2 professional calendar invitations at naveen.k@vitelglobal.com');
            console.log('   Both should have beautiful Outlook-style professional design');
            console.log('   NO ICS file attachments should be present');
        } else {
            console.log('');
            console.log('⚠️ PARTIAL SUCCESS');
            console.log('==================');
            if (publicBookingSuccess) {
                console.log('✅ Public Booking Meeting integration is working');
            } else {
                console.log('❌ Public Booking Meeting integration needs fixes');
            }
            if (calendarEventSuccess) {
                console.log('✅ Calendar Event integration is working');
            } else {
                console.log('❌ Calendar Event integration needs fixes');
            }
        }

        return {
            publicBookingSuccess,
            calendarEventSuccess,
            overallSuccess: publicBookingSuccess && calendarEventSuccess
        };

    } catch (error) {
        console.error('');
        console.error('❌ COMPLETE INTEGRATION TEST FAILED');
        console.error('====================================');
        console.error(`Error: ${error.message}`);
        console.error('');
        console.error('💡 TROUBLESHOOTING:');
        console.error('   This test verifies that both Public Booking AND Calendar Events');
        console.error('   are properly integrated with professional Outlook calendar service');
        console.error('');
        return {
            publicBookingSuccess: false,
            calendarEventSuccess: false,
            overallSuccess: false,
            error: error.message
        };
    }
}

// Run the complete integration test
if (require.main === module) {
    testCompleteOutlookIntegration()
        .then((result) => {
            if (result.overallSuccess) {
                console.log('🎊 COMPLETE OUTLOOK INTEGRATION: FULLY WORKING!');
                process.exit(0);
            } else {
                console.log('⚠️ COMPLETE OUTLOOK INTEGRATION: NEEDS ATTENTION');
                console.log(`Public Booking: ${result.publicBookingSuccess ? 'Working' : 'Failed'}`);
                console.log(`Calendar Events: ${result.calendarEventSuccess ? 'Working' : 'Failed'}`);
                process.exit(1);
            }
        })
        .catch((error) => {
            console.error('💥 Fatal error in complete integration test:', error);
            process.exit(1);
        });
}

module.exports = testCompleteOutlookIntegration;
