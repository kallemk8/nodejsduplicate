/**
 * CALENDAR INVITATION DIAGNOSTIC TOOL
 * This script will help identify and fix calendar invitation issues
 */

const mongoose = require('mongoose');
require('dotenv').config();

async function runDiagnostic() {
    try {
        console.log('🔍 Starting Calendar Invitation Diagnostic...\n');

        // Connect to database
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Connected to MongoDB\n');

        // Import models
        const Meeting = require('./src/models/Meeting');
        const CalendarEvent = require('./src/models/CalendarEvent');
        const MeetingType = require('./src/models/MeetingType');
        const User = require('./src/models/User');

        // 1. Check recent meetings
        console.log('📋 Checking recent meetings...');
        const recentMeetings = await Meeting.find()
            .sort({ createdAt: -1 })
            .limit(5)
            .populate('meetingOwnerId', 'firstName lastName email')
            .populate('meetingTypeId', 'name duration');

        console.log(`Found ${recentMeetings.length} recent meetings:`);
        recentMeetings.forEach((meeting, index) => {
            console.log(`  ${index + 1}. ${meeting.title} - ${meeting.status} - ${meeting.startTime}`);
            console.log(`     Owner: ${meeting.meetingOwnerId?.email || 'N/A'}`);
            console.log(`     Guest: ${meeting.guestInfo?.email || 'N/A'}`);
        });
        console.log('');

        // 2. Check calendar events
        console.log('📅 Checking calendar events...');
        const calendarEvents = await CalendarEvent.find()
            .sort({ createdAt: -1 })
            .limit(5);

        console.log(`Found ${calendarEvents.length} calendar events:`);
        calendarEvents.forEach((event, index) => {
            console.log(`  ${index + 1}. ${event.title} - ${event.status}`);
            console.log(`     UID: ${event.calendarUID || 'MISSING UID!'}`);
            console.log(`     Date: ${event.date} ${event.time}`);
            console.log(`     Attendees: ${event.attendees?.length || 0}`);
        });
        console.log('');

        // 3. Check for orphaned meetings (meetings without calendar events)
        console.log('🔍 Checking for orphaned meetings...');
        const meetingsWithoutCalendarEvents = await Meeting.find({
            _id: { $nin: await CalendarEvent.distinct('meetingId') }
        }).limit(10);

        if (meetingsWithoutCalendarEvents.length > 0) {
            console.log(`⚠️  Found ${meetingsWithoutCalendarEvents.length} meetings without calendar events:`);
            meetingsWithoutCalendarEvents.forEach((meeting, index) => {
                console.log(`  ${index + 1}. ${meeting.title} - ${meeting.startTime} - ${meeting.status}`);
            });
        } else {
            console.log('✅ All meetings have corresponding calendar events');
        }
        console.log('');

        // 4. Check calendar UID consistency
        console.log('🔍 Checking UID consistency...');
        const eventsWithoutUID = await CalendarEvent.find({
            $or: [
                { calendarUID: { $exists: false } },
                { calendarUID: null },
                { calendarUID: '' }
            ]
        });

        if (eventsWithoutUID.length > 0) {
            console.log(`⚠️  Found ${eventsWithoutUID.length} calendar events without UID!`);
            eventsWithoutUID.forEach((event, index) => {
                console.log(`  ${index + 1}. ${event.title} - ${event.date}`);
            });
        } else {
            console.log('✅ All calendar events have proper UIDs');
        }
        console.log('');

        // 5. Test email service configuration
        console.log('📧 Testing email service configuration...');
        const EmailService = require('./src/services/emailService');
        const emailService = new EmailService();

        try {
            // Test if email service is properly configured
            const testResult = await emailService.testEmailConfiguration();
            console.log('✅ Email service configuration: OK');
        } catch (emailError) {
            console.log('❌ Email service configuration: FAILED');
            console.log(`   Error: ${emailError.message}`);
        }
        console.log('');

        // 6. Test enhanced calendar service
        console.log('📅 Testing Enhanced Calendar Service...');
        try {
            const EnhancedCalendarService = require('./src/services/enhancedCalendarService');
            const enhancedCalendarService = new EnhancedCalendarService();

            // Test ICS generation
            const testMeetingData = {
                title: 'Test Meeting',
                startDateTime: new Date(),
                duration: 30,
                timezone: 'UTC',
                organizer: { name: 'Test Organizer', email: 'test@example.com' },
                attendees: [{ name: 'Test Attendee', email: 'attendee@example.com' }],
                calendarUID: 'test-uid-12345@calendit.ai'
            };

            const icsContent = enhancedCalendarService.createICSContent(testMeetingData);
            console.log('✅ Enhanced Calendar Service: ICS generation working');
            console.log(`   Generated ICS size: ${icsContent.length} characters`);

            // Check if UID is properly included
            if (icsContent.includes('UID:test-uid-12345@calendit.ai')) {
                console.log('✅ UID properly included in ICS content');
            } else {
                console.log('❌ UID missing in ICS content!');
            }

        } catch (calendarError) {
            console.log('❌ Enhanced Calendar Service: FAILED');
            console.log(`   Error: ${calendarError.message}`);
        }
        console.log('');

        // 7. Recommendations
        console.log('💡 RECOMMENDATIONS:');

        if (meetingsWithoutCalendarEvents.length > 0) {
            console.log('   🔧 FIX NEEDED: Create calendar events for orphaned meetings');
        }

        if (eventsWithoutUID.length > 0) {
            console.log('   🔧 FIX NEEDED: Generate UIDs for calendar events missing them');
        }

        console.log('   📋 Ensure booking controller creates both Meeting AND CalendarEvent records');
        console.log('   📧 Verify email service is sending calendar invitations with proper ICS attachments');
        console.log('   🔗 Check that UID generation is consistent between database and ICS files');
        console.log('   📅 Confirm Google Calendar compatibility headers are included');

        console.log('\n🎯 Diagnostic complete!');

    } catch (error) {
        console.error('❌ Diagnostic failed:', error.message);
    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
}

runDiagnostic();
