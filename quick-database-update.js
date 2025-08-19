/**
 * 🔧 QUICK DATABASE UPDATE
 * Using backend's existing structure to update the problematic record
 */

const express = require('express');
const mongoose = require('mongoose');

// Import the existing CalendarSettings model
const CalendarSettings = require('./src/models/CalendarSettings');

async function quickDatabaseUpdate() {
    console.log('🔧 QUICK DATABASE UPDATE');
    console.log('======================\n');

    try {
        // Connect using existing connection string (check your server.js or app.js)
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/meetslot', {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('✅ Connected to MongoDB');

        // Find the problematic record
        const existingRecord = await CalendarSettings.findOne({
            userId: '688a368e5376d5826e2f8fcf',
            meetingTypeId: '688a36bf5376d5826e2f8ff7'
        });

        if (!existingRecord) {
            console.log('❌ Record not found');
            return;
        }

        console.log('📝 Current state (BEFORE update):');
        const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
        weekdays.forEach(day => {
            const dayConfig = existingRecord.weeklySchedule[day];
            const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
            console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
        });

        // Update the record - ONLY Thursday should be enabled
        existingRecord.weeklySchedule = {
            monday: { enabled: false, timeSlots: [] },
            tuesday: { enabled: false, timeSlots: [] },
            wednesday: { enabled: false, timeSlots: [] },
            thursday: {
                enabled: true,
                timeSlots: [{
                    startTime: '14:00',
                    endTime: '18:00',
                    timezone: 'Asia/Kolkata'
                }]
            },
            friday: { enabled: false, timeSlots: [] },
            saturday: { enabled: false, timeSlots: [] },
            sunday: { enabled: false, timeSlots: [] }
        };

        await existingRecord.save();

        console.log('\n✅ UPDATED SUCCESSFULLY!');
        console.log('📝 New state (AFTER update):');
        weekdays.forEach(day => {
            const dayConfig = existingRecord.weeklySchedule[day];
            const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
            console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
        });

        console.log('\n🎯 RESULT: Only Thursday is now enabled with 2:00 PM - 6:00 PM slot');

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.connection.close();
        console.log('\n🔌 Disconnected from MongoDB');
        process.exit(0);
    }
}

// Run the update
quickDatabaseUpdate();
