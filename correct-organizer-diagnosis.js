require('dotenv').config();
const mongoose = require('mongoose');
const CalendarEvent = require('./src/models/CalendarEvent');

async function correctOrganizerDiagnosis() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Database connected');

        console.log('🔍 CORRECTED ORGANIZER FIELD DIAGNOSIS');
        console.log('=====================================');

        // Check total events
        const totalEvents = await CalendarEvent.countDocuments();
        console.log(`📊 Total calendar events: ${totalEvents}`);

        // Check events with proper organizer.email field
        const withOrganizerEmail = await CalendarEvent.countDocuments({
            'organizer.email': { $exists: true, $ne: null, $ne: '' }
        });

        const withoutOrganizerEmail = await CalendarEvent.countDocuments({
            'organizer.email': { $exists: false }
        });

        const withNullOrganizerEmail = await CalendarEvent.countDocuments({
            'organizer.email': { $in: [null, ''] }
        });

        console.log(`✅ Events with valid organizer.email: ${withOrganizerEmail}`);
        console.log(`❌ Events without organizer.email field: ${withoutOrganizerEmail}`);
        console.log(`⚠️  Events with null/empty organizer.email: ${withNullOrganizerEmail}`);

        // Get sample events to examine
        console.log('\n📋 SAMPLE EVENT ANALYSIS:');
        const sampleEvents = await CalendarEvent.find()
            .sort({ createdAt: -1 })
            .limit(5)
            .select('title createdAt organizer userId');

        sampleEvents.forEach((event, index) => {
            console.log(`${index + 1}. "${event.title}"`);
            console.log(`   - Created: ${event.createdAt}`);
            console.log(`   - User ID: ${event.userId}`);
            console.log(`   - Organizer Name: ${event.organizer?.name || 'UNDEFINED'}`);
            console.log(`   - Organizer Email: ${event.organizer?.email || 'UNDEFINED'}`);
            console.log('');
        });

        // Check if any events have old organizerEmail field (incorrect field name)
        const withOldField = await CalendarEvent.countDocuments({
            organizerEmail: { $exists: true }
        });
        console.log(`🔍 Events with old 'organizerEmail' field: ${withOldField}`);

        // Summary
        console.log('\n🎯 DIAGNOSIS SUMMARY:');
        if (withOrganizerEmail === totalEvents) {
            console.log('✅ ALL EVENTS HAVE PROPER ORGANIZER INFORMATION!');
            console.log('📌 The issue may be in the sync service implementation.');
        } else {
            console.log(`❌ ${totalEvents - withOrganizerEmail} events missing organizer information.`);
            console.log('📌 Need to investigate why some events lack organizer data.');
        }

        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

correctOrganizerDiagnosis();
