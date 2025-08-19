/**
 * 🎯 DIRECT MONGOOSE UPDATE - Final Solution
 * This will directly update the database record using raw MongoDB operations
 */

const mongoose = require('mongoose');

async function directDatabaseFix() {
    console.log('🎯 DIRECT DATABASE FIX - FINAL SOLUTION');
    console.log('=======================================\n');

    try {
        // Connect to MongoDB directly
        await mongoose.connect('mongodb://localhost:27017/meetslot', {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('✅ Connected to MongoDB');

        // Direct raw update
        const collection = mongoose.connection.db.collection('calendarsettings');

        // Show current state first
        console.log('📝 BEFORE UPDATE:');
        const currentRecord = await collection.findOne({
            userId: new mongoose.Types.ObjectId('688a368e5376d5826e2f8fcf'),
            meetingTypeId: new mongoose.Types.ObjectId('688a36bf5376d5826e2f8ff7')
        });

        if (!currentRecord) {
            console.log('❌ Record not found!');
            process.exit(1);
        }

        // Display current weekdays
        const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
        weekdays.forEach(day => {
            const dayConfig = currentRecord.weeklySchedule[day];
            const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
            console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
        });

        // Perform the update
        console.log('\n🔧 UPDATING RECORD...');
        const updateResult = await collection.updateOne(
            {
                userId: new mongoose.Types.ObjectId('688a368e5376d5826e2f8fcf'),
                meetingTypeId: new mongoose.Types.ObjectId('688a36bf5376d5826e2f8ff7')
            },
            {
                $set: {
                    'weeklySchedule.monday.enabled': false,
                    'weeklySchedule.monday.timeSlots': [],
                    'weeklySchedule.tuesday.enabled': false,
                    'weeklySchedule.tuesday.timeSlots': [],
                    'weeklySchedule.wednesday.enabled': false,
                    'weeklySchedule.wednesday.timeSlots': [],
                    'weeklySchedule.thursday.enabled': true,
                    'weeklySchedule.thursday.timeSlots': [{
                        startTime: '14:00',
                        endTime: '18:00',
                        timezone: 'Asia/Kolkata'
                    }],
                    'weeklySchedule.friday.enabled': false,
                    'weeklySchedule.friday.timeSlots': [],
                    'weeklySchedule.saturday.enabled': false,
                    'weeklySchedule.saturday.timeSlots': [],
                    'weeklySchedule.sunday.enabled': false,
                    'weeklySchedule.sunday.timeSlots': [],
                    updatedAt: new Date()
                }
            }
        );

        console.log(`✅ Update result: ${updateResult.modifiedCount} record(s) modified`);

        // Verify the update
        console.log('\n📝 AFTER UPDATE:');
        const updatedRecord = await collection.findOne({
            userId: new mongoose.Types.ObjectId('688a368e5376d5826e2f8fcf'),
            meetingTypeId: new mongoose.Types.ObjectId('688a36bf5376d5826e2f8ff7')
        });

        weekdays.forEach(day => {
            const dayConfig = updatedRecord.weeklySchedule[day];
            const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
            console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
        });

        console.log('\n🎉 SUCCESS! Database updated successfully.');
        console.log('   Only Thursday should now be enabled in the PublicScheduling API.');

    } catch (error) {
        console.error('❌ Error:', error.message);
        console.error(error.stack);
    } finally {
        await mongoose.connection.close();
        console.log('\n🔌 Disconnected from MongoDB');
    }
}

// Run the fix
directDatabaseFix();
