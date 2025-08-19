const mongoose = require('mongoose');
require('./src/config/database');

async function checkEventStructure() {
    try {
        const CalendarEvent = require('./src/models/CalendarEvent');

        console.log('🔍 Checking detailed event structure...');

        // Get one recent event to examine its full structure
        const recentEvent = await CalendarEvent.findOne().sort({ createdAt: -1 });

        if (recentEvent) {
            console.log('📊 Most recent event structure:');
            console.log('- Event ID:', recentEvent._id);
            console.log('- Title:', recentEvent.title);
            console.log('- Created:', recentEvent.createdAt);
            console.log('- User ID:', recentEvent.userId);
            console.log('- Full organizer object:', JSON.stringify(recentEvent.organizer, null, 2));
            console.log('- Organizer name:', recentEvent.organizer?.name);
            console.log('- Organizer email:', recentEvent.organizer?.email);
            console.log('- Direct organizerEmail field:', recentEvent.organizerEmail);

            // Check if there's an organizerEmail field at root level
            if (recentEvent.organizerEmail !== undefined) {
                console.log('- Has root organizerEmail field:', true);
            } else {
                console.log('- Has root organizerEmail field:', false);
            }
        }

        // Check if there are events with organizer vs without
        const withOrganizerEmail = await CalendarEvent.countDocuments({ 'organizer.email': { $exists: true, $ne: null, $ne: '' } });
        const withoutOrganizerEmail = await CalendarEvent.countDocuments({ 'organizer.email': { $exists: false } });
        const withNullOrganizerEmail = await CalendarEvent.countDocuments({ 'organizer.email': { $in: [null, ''] } });

        console.log('\n📈 Organizer field statistics:');
        console.log('- Events with valid organizer.email:', withOrganizerEmail);
        console.log('- Events without organizer.email field:', withoutOrganizerEmail);
        console.log('- Events with null/empty organizer.email:', withNullOrganizerEmail);

        // Get a few recent events to check patterns
        const recentEvents = await CalendarEvent.find()
            .sort({ createdAt: -1 })
            .limit(5)
            .select('title createdAt organizer userId');

        console.log('\n📅 Recent 5 events organizer status:');
        recentEvents.forEach((event, index) => {
            console.log(`${index + 1}. ${event.title} - Organizer email: ${event.organizer?.email || 'UNDEFINED'}`);
        });

        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

checkEventStructure();
