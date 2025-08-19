/**
 * 🔧 IMMEDIATE FIX: Update Existing Database Record
 * 
 * This script directly updates the problematic calendar settings record
 * to fix the PublicScheduling API response immediately.
 */

const mongoose = require('mongoose');

async function fixExistingRecord() {
    console.log('🔧 FIXING EXISTING DATABASE RECORD');
    console.log('==================================\n');

    try {
        // Connect to MongoDB
        await mongoose.connect('mongodb://localhost:27017/meetslot', {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('✅ Connected to MongoDB');

        // Direct update using MongoDB operations
        const result = await mongoose.connection.db.collection('calendarsettings').updateOne(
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

        if (result.modifiedCount > 0) {
            console.log('✅ Successfully updated the calendar settings record');
            console.log('   - Only Thursday is now enabled (2:00 PM - 6:00 PM)');
            console.log('   - All other days are disabled');
        } else {
            console.log('⚠️ No records were modified (record may not exist)');
        }

        // Verify the update
        const updatedRecord = await mongoose.connection.db.collection('calendarsettings').findOne({
            userId: new mongoose.Types.ObjectId('688a368e5376d5826e2f8fcf'),
            meetingTypeId: new mongoose.Types.ObjectId('688a36bf5376d5826e2f8ff7')
        });

        if (updatedRecord) {
            console.log('\n✅ VERIFICATION - Updated Record:');
            const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            weekdays.forEach(day => {
                const dayConfig = updatedRecord.weeklySchedule[day];
                const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
                console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
            });
        }

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.connection.close();
        console.log('\n🔌 Disconnected from MongoDB');
    }
}

// Run the fix
fixExistingRecord();
