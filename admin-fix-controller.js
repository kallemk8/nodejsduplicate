/**
 * 🔧 TEMPORARY ADMIN ROUTE - Fix Calendar Settings
 * Add this route temporarily to fix the specific calendar settings issue
 */

// Add this to your calendarSettingsController.js or create a temporary admin controller

const CalendarSettings = require('../models/CalendarSettings');

/**
 * TEMPORARY ADMIN ENDPOINT: Fix specific calendar settings
 * POST /api/admin/fix-calendar-settings
 */
const fixSpecificCalendarSettings = async (req, res) => {
    try {
        console.log('🔧 ADMIN FIX: Updating specific calendar settings...');

        const userId = '688a368e5376d5826e2f8fcf';
        const meetingTypeId = '688a36bf5376d5826e2f8ff7';

        // Find the record
        const existingSettings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId
        });

        if (!existingSettings) {
            return res.status(404).json({
                success: false,
                message: 'Calendar settings not found'
            });
        }

        console.log('📝 BEFORE UPDATE:');
        const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
        weekdays.forEach(day => {
            const dayConfig = existingSettings.weeklySchedule[day];
            const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
            console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
        });

        // Update the record - ONLY Thursday should be enabled
        existingSettings.weeklySchedule = {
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

        // Save the changes
        await existingSettings.save();

        console.log('✅ AFTER UPDATE:');
        weekdays.forEach(day => {
            const dayConfig = existingSettings.weeklySchedule[day];
            const status = dayConfig.enabled ? '✅ ENABLED' : '❌ DISABLED';
            console.log(`   ${day.padEnd(10)}: ${status} (${dayConfig.timeSlots.length} slots)`);
        });

        res.json({
            success: true,
            message: 'Calendar settings fixed successfully',
            data: {
                userId: userId,
                meetingTypeId: meetingTypeId,
                fixedWeeklySchedule: existingSettings.weeklySchedule
            }
        });

    } catch (error) {
        console.error('❌ Admin fix error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fix calendar settings',
            error: error.message
        });
    }
};

module.exports = { fixSpecificCalendarSettings };

/*
To use this:
1. Add this route to your server:
   router.post('/api/admin/fix-calendar-settings', fixSpecificCalendarSettings);

2. Call the endpoint:
   POST http://localhost:5000/api/admin/fix-calendar-settings

3. Check the PublicScheduling API afterward to verify the fix
*/
