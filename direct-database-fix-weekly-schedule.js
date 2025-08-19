/**
 * 🔧 DIRECT DATABASE FIX FOR WEEKLY SCHEDULE ISSUE
 * 
 * This script directly updates the MongoDB database to fix the issue where
 * all weekdays are enabled when they should be disabled.
 * 
 * This bypasses authentication and directly modifies the database.
 */

const mongoose = require('mongoose');

// Define the CalendarSettings schema (simplified for this fix)
const calendarSettingsSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, required: true },
    meetingTypeId: { type: mongoose.Schema.Types.ObjectId, default: null },
    weeklySchedule: {
        monday: { enabled: Boolean, timeSlots: Array },
        tuesday: { enabled: Boolean, timeSlots: Array },
        wednesday: { enabled: Boolean, timeSlots: Array },
        thursday: { enabled: Boolean, timeSlots: Array },
        friday: { enabled: Boolean, timeSlots: Array },
        saturday: { enabled: Boolean, timeSlots: Array },
        sunday: { enabled: Boolean, timeSlots: Array }
    },
    organizerTimezone: { type: String, default: 'UTC' },
    bufferSettings: Object,
    bookingRestrictions: Object,
    blockedDates: Array,
    smartFeatures: Object,
    isGlobal: { type: Boolean, default: false }
}, { timestamps: true });

const CalendarSettings = mongoose.model('CalendarSettings', calendarSettingsSchema);

async function fixWeeklyScheduleInDatabase() {
    console.log('🔧 DIRECT DATABASE FIX FOR WEEKLY SCHEDULE ISSUE');
    console.log('================================================\n');

    try {
        // Connect to MongoDB
        await mongoose.connect('mongodb://localhost:27017/meetslot', {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('✅ Connected to MongoDB\n');

        // Find the problematic settings
        const settings = await CalendarSettings.findOne({
            userId: new mongoose.Types.ObjectId('688a368e5376d5826e2f8fcf'),
            meetingTypeId: new mongoose.Types.ObjectId('688a36bf5376d5826e2f8ff7')
        });

        if (!settings) {
            console.log('❌ Settings not found');
            return;
        }

        console.log('🔍 CURRENT SETTINGS:');
        console.log(`   - User ID: ${settings.userId}`);
        console.log(`   - Meeting Type ID: ${settings.meetingTypeId}`);
        console.log(`   - Timezone: ${settings.organizerTimezone}`);
        console.log(`   - Last Updated: ${settings.updatedAt}\n`);

        console.log('📅 CURRENT WEEKLY SCHEDULE:');
        const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
        weekdays.forEach(day => {
            const dayConfig = settings.weeklySchedule[day];
            const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
            console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
        });

        console.log('\n🔧 APPLYING FIX:');
        console.log('   - Disabling all weekdays except Thursday');
        console.log('   - Setting Thursday with specific time slot (2:00 PM - 6:00 PM)');
        console.log('   - Clearing time slots for disabled days\n');

        // Apply the fix - only enable Thursday with specific time slot
        settings.weeklySchedule = {
            monday: { enabled: false, timeSlots: [] },
            tuesday: { enabled: false, timeSlots: [] },
            wednesday: { enabled: false, timeSlots: [] },
            thursday: { 
                enabled: true, 
                timeSlots: [
                    {
                        startTime: '14:00',
                        endTime: '18:00',
                        timezone: settings.organizerTimezone
                    }
                ]
            },
            friday: { enabled: false, timeSlots: [] },
            saturday: { enabled: false, timeSlots: [] },
            sunday: { enabled: false, timeSlots: [] }
        };

        // Save the changes
        await settings.save();

        console.log('✅ Settings updated successfully!\n');

        console.log('🎉 FIXED WEEKLY SCHEDULE:');
        weekdays.forEach(day => {
            const dayConfig = settings.weeklySchedule[day];
            const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
            console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
            
            if (dayConfig.enabled && dayConfig.timeSlots.length > 0) {
                dayConfig.timeSlots.forEach((slot, index) => {
                    console.log(`     Slot ${index + 1}: ${slot.startTime} - ${slot.endTime} (${slot.timezone})`);
                });
            }
        });

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.connection.close();
        console.log('\n🔌 Disconnected from MongoDB');
    }
}

async function verifyFix() {
    console.log('\n✔️  VERIFYING THE FIX');
    console.log('=====================\n');

    try {
        // Test the public API to see if the fix worked
        const axios = require('axios');
        
        const response = await axios.get('http://localhost:5000/api/v1/calendar-settings/public', {
            params: {
                userId: '688a368e5376d5826e2f8fcf',
                meetingTypeId: '688a36bf5376d5826e2f8ff7'
            }
        });

        if (response.data.success) {
            const settings = response.data.data.settings;
            console.log('✅ Public API Response:');
            
            const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            let enabledCount = 0;
            
            weekdays.forEach(day => {
                const dayConfig = settings.weeklySchedule[day];
                const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
                
                if (dayConfig.enabled) enabledCount++;
                
                console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
                
                if (dayConfig.enabled && dayConfig.timeSlots.length > 0) {
                    dayConfig.timeSlots.forEach((slot, index) => {
                        console.log(`     Slot ${index + 1}: ${slot.startTime} - ${slot.endTime}`);
                    });
                }
            });

            console.log('\n🎯 VERIFICATION RESULT:');
            if (enabledCount === 1 && settings.weeklySchedule.thursday.enabled) {
                console.log('   ✅ SUCCESS: Only Thursday is enabled');
                console.log('   ✅ SUCCESS: PublicScheduling will now show only Thursday slots');
                console.log('   ✅ SUCCESS: Other days will show "No available times"');
            } else {
                console.log('   ❌ ISSUE: Fix did not work as expected');
                console.log(`   ❌ ISSUE: ${enabledCount} days enabled, expected 1 (Thursday only)`);
            }
        } else {
            console.log('❌ Failed to verify via public API');
        }

    } catch (error) {
        console.error('❌ Error during verification:', error.message);
    }
}

// Run the fix
async function main() {
    await fixWeeklyScheduleInDatabase();
    
    // Wait a moment for the changes to propagate
    setTimeout(async () => {
        await verifyFix();
        process.exit(0);
    }, 2000);
}

main();
