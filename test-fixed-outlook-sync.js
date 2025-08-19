require('dotenv').config();
const mongoose = require('mongoose');
const CalendarEvent = require('./src/models/CalendarEvent');
const FixedOutlookCalendarSyncService = require('./src/services/fixedOutlookCalendarSyncService');

async function testFixedOutlookSync() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Database connected');

        console.log('🔧 TESTING FIXED OUTLOOK SYNC SERVICE');
        console.log('=====================================');

        // Initialize the sync service
        const syncService = FixedOutlookCalendarSyncService.getInstance();
        console.log('📞 Initializing sync service...');

        const initResult = await syncService.initialize();
        if (!initResult) {
            console.error('❌ Failed to initialize sync service');
            process.exit(1);
        }

        // Get users from our events to test sync
        console.log('\n🔍 Finding users with calendar events...');
        const userEmails = await CalendarEvent.distinct('organizer.email');
        console.log(`📊 Found ${userEmails.length} unique organizer emails:`, userEmails);

        if (userEmails.length === 0) {
            console.log('⚠️  No calendar events found with organizer emails');
            await mongoose.disconnect();
            process.exit(0);
        }

        // Test sync for the first user
        const testUserEmail = userEmails[0];
        console.log(`\n🎯 Testing sync for user: ${testUserEmail}`);

        // Get sync status before
        const statusBefore = await syncService.getSyncStatus(testUserEmail);
        console.log('📊 Sync status BEFORE:');
        console.log(`   - Last sync: ${statusBefore.lastSyncTime || 'Never'}`);
        console.log(`   - Total synced events: ${statusBefore.totalSyncedEvents}`);
        console.log(`   - Service initialized: ${statusBefore.serviceInitialized}`);
        console.log(`   - Has valid token: ${statusBefore.hasValidToken}`);

        // Test manual sync
        console.log('\n⚡ Triggering manual sync...');
        const syncResult = await syncService.syncUserCalendar(testUserEmail);

        if (syncResult.success) {
            console.log('✅ Sync completed successfully!');
            console.log(`📊 Events synced: ${syncResult.eventsCount || 0}`);
            console.log(`📊 Message: ${syncResult.message || 'No message'}`);
        } else {
            console.log('❌ Sync failed:');
            console.log(`📊 Error: ${syncResult.error || 'Unknown error'}`);
        }

        // Get sync status after
        const statusAfter = await syncService.getSyncStatus(testUserEmail);
        console.log('\n📊 Sync status AFTER:');
        console.log(`   - Last sync: ${statusAfter.lastSyncTime || 'Never'}`);
        console.log(`   - Total synced events: ${statusAfter.totalSyncedEvents}`);

        // Check for any newly synced events
        const syncedEvents = await CalendarEvent.find({
            'organizer.email': testUserEmail,
            syncedFromOutlook: true
        }).sort({ lastSyncedAt: -1 }).limit(5);

        console.log(`\n📅 Recent synced events from Outlook (${syncedEvents.length} found):`);
        syncedEvents.forEach((event, index) => {
            console.log(`${index + 1}. "${event.title}"`);
            console.log(`   - Date: ${event.date}`);
            console.log(`   - Last synced: ${event.lastSyncedAt}`);
            console.log(`   - Outlook ID: ${event.outlookEventId || 'N/A'}`);
        });

        console.log('\n🎯 TEST SUMMARY:');
        if (syncResult.success && statusAfter.totalSyncedEvents > statusBefore.totalSyncedEvents) {
            console.log('✅ OUTLOOK SYNC IS NOW WORKING!');
            console.log('📊 New events were successfully synced from Outlook');
        } else if (syncResult.success) {
            console.log('✅ Sync service is working but no new events to sync');
            console.log('📊 This could mean no new Outlook events or all events already synced');
        } else {
            console.log('❌ Sync service still has issues - check error details above');
        }

        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        console.error('❌ Test failed:', error);
        await mongoose.disconnect();
        process.exit(1);
    }
}

testFixedOutlookSync();
