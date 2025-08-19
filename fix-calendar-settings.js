// Create a simple internal script to fix calendar settings
const CalendarSettings = require('./src/models/CalendarSettings');
const mongoose = require('mongoose');

async function fixCalendarSettings() {
    console.log('🔧 FIXING CALENDAR SETTINGS');
    console.log('');

    try {
        console.log('1️⃣ Connecting to database...');

        // Use the connection string from your app
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/meetslot_ai');
        console.log('✅ Connected to database');

        console.log('');
        console.log('2️⃣ Finding calendar settings for user...');

        const userId = '6888b0da04794ba9e311d983';

        // Find or create calendar settings
        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: null
        });

        if (!settings) {
            console.log('   Creating new calendar settings...');
            settings = new CalendarSettings({
                userId: userId,
                meetingTypeId: null,
                isGlobal: true
            });
        } else {
            console.log('   Found existing settings:', settings._id);
        }

        console.log('');
        console.log('3️⃣ Updating weekly schedule to enable Monday-Friday...');

        // Create the correct weekly schedule
        const fixedWeeklySchedule = {
            monday: {
                enabled: true,
                timeSlots: [{
                    startTime: "09:00",
                    endTime: "17:00",
                    timezone: "Asia/Kolkata"
                }]
            },
            tuesday: {
                enabled: true,
                timeSlots: [{
                    startTime: "09:00",
                    endTime: "17:00",
                    timezone: "Asia/Kolkata"
                }]
            },
            wednesday: {
                enabled: true,
                timeSlots: [{
                    startTime: "09:00",
                    endTime: "17:00",
                    timezone: "Asia/Kolkata"
                }]
            },
            thursday: {
                enabled: true,
                timeSlots: [{
                    startTime: "09:00",
                    endTime: "17:00",
                    timezone: "Asia/Kolkata"
                }]
            },
            friday: {
                enabled: true,
                timeSlots: [{
                    startTime: "09:00",
                    endTime: "17:00",
                    timezone: "Asia/Kolkata"
                }]
            },
            saturday: {
                enabled: false,
                timeSlots: []
            },
            sunday: {
                enabled: false,
                timeSlots: []
            }
        };

        settings.weeklySchedule = fixedWeeklySchedule;
        settings.organizerTimezone = "Asia/Kolkata";

        await settings.save();

        console.log('✅ Calendar settings updated successfully!');
        console.log('   📅 Enabled: Monday, Tuesday, Wednesday, Thursday, Friday');
        console.log('   🕒 Time: 09:00-17:00 (Asia/Kolkata)');

        console.log('');
        console.log('4️⃣ Verifying enabled weekdays...');
        const enabledDays = settings.enabledWeekdays;
        console.log('   Enabled weekdays:', enabledDays);

        if (enabledDays.includes('monday') && enabledDays.includes('wednesday') && enabledDays.includes('friday')) {
            console.log('✅ Monday-Friday are properly enabled!');
        } else {
            console.log('❌ Issue with enabled weekdays calculation');
        }

        console.log('');
        console.log('🎉 CALENDAR SETTINGS FIX COMPLETE!');
        console.log('');
        console.log('📋 NOW TEST:');
        console.log('1. API: http://localhost:5000/api/v1/calendar-settings/available-slots?userId=6888b0da04794ba9e311d983&date=2025-07-30&timezone=Asia/Kolkata&duration=30');
        console.log('2. Frontend: http://localhost:3000/public-scheduling/6888b0da04794ba9e311d983');

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.connection.close();
        console.log('📴 Database connection closed');
    }
}

fixCalendarSettings();
