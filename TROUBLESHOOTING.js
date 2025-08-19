/**
 * 🔧 TROUBLESHOOTING GUIDE
 * 
 * If you encounter any issues with the Calendar Settings + Public Booking integration,
 * here are the most common solutions:
 */

// ISSUE 1: "Cannot read properties of undefined"
// SOLUTION: Check if meeting type has valid createdBy field
const debugMeetingType = `
// In meetingRoutes.js, add this debug logging:
console.log('Debug Meeting Type:', {
    id: meetingType._id,
    createdBy: meetingType.createdBy,
    hasCreatedBy: !!meetingType.createdBy,
    createdByType: typeof meetingType.createdBy
});
`;

// ISSUE 2: "Calendar settings not found"
// SOLUTION: Ensure default settings are created
const debugCalendarSettings = `
// In calendarSettingsController.js, verify:
if (!settings) {
    console.log('Creating default settings for user:', userId);
    settings = await CalendarSettings.getOrCreateDefaultSettings(userId, meetingTypeId || null);
}
`;

// ISSUE 3: "No available slots returned"
// SOLUTION: Check if weekly schedule is properly configured
const debugWeeklySchedule = `
// Verify weekly schedule has enabled days:
console.log('Weekly Schedule Debug:', {
    hasWeeklySchedule: !!settings.weeklySchedule,
    enabledDays: Object.keys(settings.weeklySchedule || {}).filter(day => 
        settings.weeklySchedule[day]?.enabled
    ),
    scheduleData: settings.weeklySchedule
});
`;

// ISSUE 4: "Timezone conversion errors"
// SOLUTION: Ensure moment-timezone is properly configured
const debugTimezone = `
// Add timezone debugging:
const moment = require('moment-timezone');
console.log('Timezone Debug:', {
    requestedTimezone: timezone,
    organizerTimezone: settings.organizerTimezone,
    momentSupported: moment.tz.names().includes(timezone),
    currentTime: moment().tz(timezone).format('YYYY-MM-DD HH:mm:ss')
});
`;

// ISSUE 5: Frontend "availableTimezones.map is not a function"
// SOLUTION: Already fixed with Array.isArray() checks, but if it persists:
const debugFrontendTimezones = `
// In PublicScheduling.js, add safety check:
console.log('Timezone Response Debug:', {
    responseSuccess: response.success,
    responseData: response.data,
    isArray: Array.isArray(response.data),
    dataType: typeof response.data,
    dataKeys: Object.keys(response.data || {})
});
`;

console.log('🔧 Troubleshooting guide ready!');
console.log('📖 Check the debug snippets above for common issues');

module.exports = {
    debugMeetingType,
    debugCalendarSettings,
    debugWeeklySchedule,
    debugTimezone,
    debugFrontendTimezones
};
