/**
 * 🗓️ CALENDAR SETTINGS CONTROLLER
 * 
 * Handles all calendar features including:
 * - Weekly scheduling management
 * - Buffer time configurations
 * - Booking restrictions and limits
 * - Blocked dates management
 * - Smart calendar controls
 * 
 * This controller provides complete calendar control for organizers.
 */

const CalendarSettings = require('../models/CalendarSettings');
const MeetingType = require('../models/MeetingType');
const Meeting = require('../models/Meeting');
const moment = require('moment-timezone');
const GoogleMeetMeetingSyncy = require('../services/GoogleMeetMeetingSyncy');
const TeamsMeetingSyncy = require('../services/TeamsMeetingSyncy');

// @desc    Get calendar settings for a user
// @route   GET /api/v1/calendar-settings
// @access  Private
const getCalendarSettings = async (req, res, next) => {
    try {
        const { meetingTypeId } = req.query;
        const userId = req.user._id;

        console.log(`🔍 Fetching calendar settings for user: ${userId}`, { meetingTypeId });

        // Get settings for specific meeting type or global settings
        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        // If no specific settings found, create default ones
        if (!settings) {
            settings = await CalendarSettings.getOrCreateDefaultSettings(userId, meetingTypeId || null);
            console.log('✅ Created default calendar settings');
        }

        res.status(200).json({
            success: true,
            message: 'Calendar settings retrieved successfully',
            data: {
                settings: settings,
                enabledWeekdays: settings.enabledWeekdays,
                totalBlockedDates: settings.blockedDates.length,
                isGlobal: settings.isGlobal
            }
        });
    } catch (error) {
        console.error('❌ Error fetching calendar settings:', error);
        next(error);
    }
};

// @desc    Update calendar settings
// @route   PUT /api/v1/calendar-settings
// @access  Private
const updateCalendarSettings = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const {
            meetingTypeId,
            weeklySchedule,
            bufferSettings,
            bookingRestrictions,
            smartFeatures,
            organizerTimezone,
            isGlobal = true
        } = req.body;

        console.log(`🔄 Updating calendar settings for user: ${userId}`, {
            meetingTypeId,
            isGlobal,
            timezoneChange: !!organizerTimezone,
            hasWeeklySchedule: !!weeklySchedule
        });

        // Find existing settings or create new ones
        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        const isTimezoneOnlyUpdate = organizerTimezone && !weeklySchedule && !bufferSettings && !bookingRestrictions;

        if (!settings) {
            settings = new CalendarSettings({
                userId: userId,
                meetingTypeId: meetingTypeId || null,
                isGlobal: isGlobal
            });
        }

        // **ENHANCED TIMEZONE UPDATE LOGIC**: Preserve existing weekly schedule
        if (organizerTimezone && settings.organizerTimezone !== organizerTimezone) {
            console.log(`🔄 Timezone change detected: ${settings.organizerTimezone} → ${organizerTimezone}`);

            // Store the old timezone for logging
            const oldTimezone = settings.organizerTimezone;

            // Update the organizer timezone
            settings.organizerTimezone = organizerTimezone;

            // **CRITICAL**: Preserve existing weekly schedule but update slot timezones
            if (settings.weeklySchedule && !weeklySchedule) {
                console.log('🔄 Preserving existing weekly schedule, updating only timezones...');

                const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
                let updatedSlots = 0;

                weekdays.forEach(day => {
                    if (settings.weeklySchedule[day] && settings.weeklySchedule[day].timeSlots) {
                        settings.weeklySchedule[day].timeSlots.forEach(slot => {
                            if (slot.timezone === oldTimezone || !slot.timezone) {
                                slot.timezone = organizerTimezone;
                                updatedSlots++;
                            }
                        });
                    }
                });

                console.log(`✅ Updated ${updatedSlots} time slot timezones to ${organizerTimezone}`);

                // Log the preserved schedule
                const enabledDays = weekdays.filter(day => settings.weeklySchedule[day]?.enabled === true);
                console.log(`✅ Preserved weekly schedule with ${enabledDays.length} enabled days: ${enabledDays.join(', ')}`);
            }
        }

        // Update settings
        if (weeklySchedule) {
            console.log('🔄 Updating weekly schedule...');
            settings.weeklySchedule = weeklySchedule;

            // Ensure new weekly schedule uses correct timezone
            if (settings.organizerTimezone) {
                const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
                weekdays.forEach(day => {
                    if (settings.weeklySchedule[day] && settings.weeklySchedule[day].timeSlots) {
                        settings.weeklySchedule[day].timeSlots.forEach(slot => {
                            slot.timezone = settings.organizerTimezone;
                        });
                    }
                });
            }
        }
        if (bufferSettings) settings.bufferSettings = { ...settings.bufferSettings, ...bufferSettings };
        if (bookingRestrictions) settings.bookingRestrictions = { ...settings.bookingRestrictions, ...bookingRestrictions };
        if (smartFeatures) settings.smartFeatures = { ...settings.smartFeatures, ...smartFeatures };
        if (organizerTimezone) settings.organizerTimezone = organizerTimezone;

        await settings.save();

        // **VALIDATION**: Check what we just saved
        const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
        const enabledDays = weekdays.filter(day => settings.weeklySchedule[day]?.enabled === true);

        console.log('✅ Calendar settings updated successfully');
        console.log(`   - Timezone: ${settings.organizerTimezone}`);
        console.log(`   - Enabled days: ${enabledDays.length > 0 ? enabledDays.join(', ') : 'NONE'}`);

        if (enabledDays.length === 0 && isTimezoneOnlyUpdate) {
            console.log('⚠️ WARNING: No enabled days after timezone update');
            console.log('   User may need to reconfigure weekly schedule');
        }

        // If this is a global setting, sync with all meeting types
        if (isGlobal && !meetingTypeId) {
            await syncGlobalSettingsToMeetingTypes(userId, settings);
        }

        // If this is for a specific meeting type, update the meeting type settings
        if (meetingTypeId) {
            await syncSettingsToMeetingType(meetingTypeId, settings);
        }

        res.status(200).json({
            success: true,
            message: 'Calendar settings updated successfully',
            data: {
                settings: settings,
                enabledWeekdays: settings.enabledWeekdays,
                syncedWithMeetingTypes: isGlobal && !meetingTypeId,
                // Add helpful debug info
                debug: {
                    enabledDaysCount: enabledDays.length,
                    enabledDays: enabledDays,
                    timezone: settings.organizerTimezone,
                    wasTimezoneOnlyUpdate: isTimezoneOnlyUpdate
                }
            }
        });
    } catch (error) {
        console.error('❌ Error updating calendar settings:', error);
        next(error);
    }
};

// @desc    Update weekly schedule
// @route   PATCH /api/v1/calendar-settings/weekly-schedule
// @access  Private
const updateWeeklySchedule = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const { meetingTypeId, weeklySchedule } = req.body;

        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        if (!settings) {
            settings = await CalendarSettings.getOrCreateDefaultSettings(userId, meetingTypeId || null);
        }

        settings.weeklySchedule = weeklySchedule;
        await settings.save();

        // Sync with public booking system
        await syncScheduleWithBookingSystem(userId, settings);

        res.status(200).json({
            success: true,
            message: 'Weekly schedule updated successfully',
            data: {
                weeklySchedule: settings.weeklySchedule,
                enabledWeekdays: settings.enabledWeekdays
            }
        });
    } catch (error) {
        console.error('❌ Error updating weekly schedule:', error);
        next(error);
    }
};

// @desc    Add blocked dates
// @route   POST /api/v1/calendar-settings/blocked-dates
// @access  Private
const addBlockedDates = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const {
            meetingTypeId,
            dates,
            reason = 'Blocked date',
            isRecurring = false,
            recurrencePattern = null,
            recurrenceEnd = null
        } = req.body;

        if (!dates || !Array.isArray(dates) || dates.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'At least one date is required'
            });
        }

        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        if (!settings) {
            settings = await CalendarSettings.getOrCreateDefaultSettings(userId, meetingTypeId || null);
        }

        // Add blocked dates
        const newBlockedDates = dates.map(date => ({
            date: new Date(date),
            reason: reason,
            isRecurring: isRecurring,
            recurrencePattern: isRecurring ? recurrencePattern : undefined,
            recurrenceEnd: isRecurring ? new Date(recurrenceEnd) : undefined
        }));

        settings.blockedDates.push(...newBlockedDates);
        await settings.save();

        // Cancel any existing meetings on blocked dates
        await cancelMeetingsOnBlockedDates(userId, newBlockedDates);

        res.status(200).json({
            success: true,
            message: `${dates.length} blocked date(s) added successfully`,
            data: {
                blockedDates: settings.blockedDates,
                totalBlockedDates: settings.blockedDates.length,
                cancelledMeetings: await getCancelledMeetingsCount(userId, newBlockedDates)
            }
        });
    } catch (error) {
        console.error('❌ Error adding blocked dates:', error);
        next(error);
    }
};

// @desc    Remove blocked date
// @route   DELETE /api/v1/calendar-settings/blocked-dates/:dateIndex
// @access  Private
const removeBlockedDate = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const { dateIndex } = req.params;
        const { meetingTypeId } = req.query;

        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: 'Calendar settings not found'
            });
        }

        const index = parseInt(dateIndex);
        if (index < 0 || index >= settings.blockedDates.length) {
            return res.status(400).json({
                success: false,
                message: 'Invalid date index'
            });
        }

        settings.blockedDates.splice(index, 1);
        await settings.save();

        res.status(200).json({
            success: true,
            message: 'Blocked date removed successfully',
            data: {
                blockedDates: settings.blockedDates,
                totalBlockedDates: settings.blockedDates.length
            }
        });
    } catch (error) {
        console.error('❌ Error removing blocked date:', error);
        next(error);
    }
};

// @desc    Get available time slots for a specific date
// @route   GET /api/v1/calendar-settings/available-slots
// @access  Public
const getAvailableSlots = async (req, res, next) => {
    try {
        const { userId, meetingTypeId, date, duration, timezone = 'UTC' } = req.query;

        if (!userId || !date) {
            return res.status(400).json({
                success: false,
                message: 'User ID and date are required'
            });
        }

        // **SECURITY CHECK**: Verify user exists and allows public booking
        const User = require('../models/User');
        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
                error: 'INVALID_USER_ID'
            });
        }

        // **AUTHORIZATION CHECK**: Verify user allows public scheduling
        // This prevents unauthorized access to user's calendar slots
        if (user.accountStatus !== 'active') {
            return res.status(403).json({
                success: false,
                message: 'User account is not active for public booking',
                error: 'ACCOUNT_INACTIVE'
            });
        }

        console.log(`🔍 Valid public booking request for user: ${user.email} (${userId})`);

        // **DYNAMIC DURATION FIX**: Get duration from meeting type if not provided
        let meetingDuration = duration ? parseInt(duration) : 30; // Default fallback

        if (meetingTypeId) {
            const MeetingType = require('../models/MeetingType');
            const meetingType = await MeetingType.findById(meetingTypeId);

            if (meetingType) {
                meetingDuration = meetingType.duration || meetingType.defaultDuration || 30;
                console.log(`🎯 Using meeting type duration: ${meetingDuration} minutes (from ${meetingType.name})`);
            } else {
                console.log(`⚠️ Meeting type ${meetingTypeId} not found, using default duration: ${meetingDuration} minutes`);
            }
        } else {
            console.log(`📏 Using query duration parameter: ${meetingDuration} minutes`);
        }

        // Get calendar settings - try specific meeting type first, then fall back to global
        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId
        });

        // If no specific settings found, try global settings
        if (!settings) {
            settings = await CalendarSettings.findOne({
                userId: userId,
                meetingTypeId: null
            });
        }

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: 'Calendar settings not found'
            });
        }

        // Get existing bookings for the date
        const targetDate = moment.tz(date, timezone);

        console.log(`🔍 BOOKING QUERY DEBUG - Searching for existing bookings with:`);
        console.log(`   - meetingOwnerId: ${userId}`);
        console.log(`   - date: ${targetDate.format('YYYY-MM-DD')}`);
        console.log(`   - status: ['scheduled', 'confirmed']`);

        const existingBookings = await Meeting.find({
            meetingOwnerId: userId,
            date: targetDate.format('YYYY-MM-DD'),
            status: { $in: ['scheduled', 'confirmed'] }
        }).select('time duration meetingOwnerId date status');

        console.log(`📅 Found ${existingBookings.length} existing bookings for ${targetDate.format('YYYY-MM-DD')}:`);
        if (existingBookings.length > 0) {
            existingBookings.forEach((booking, index) => {
                console.log(`   ${index + 1}. Time: ${booking.time}, Duration: ${booking.duration}min, Owner: ${booking.meetingOwnerId}, Date: ${booking.date}, Status: ${booking.status}`);
            });
        } else {
            console.log('   No existing bookings found - checking if there are ANY meetings for this user...');

            // Debug: Check if there are any meetings for this user at all
            const allUserMeetings = await Meeting.find({ meetingOwnerId: userId }).select('date time status');
            console.log(`   Total meetings for user ${userId}: ${allUserMeetings.length}`);
            if (allUserMeetings.length > 0) {
                console.log(`   Recent meetings:`, allUserMeetings.slice(0, 3).map(m => `${m.date} ${m.time} (${m.status})`));
            }
        }

        // **DYNAMIC FIX**: Pass the actual meeting type duration to slot generation
        const allSlots = settings.getAvailableSlotsForDate(
            targetDate.toDate(),
            meetingDuration, // **FIXED**: Use dynamic duration, not hardcoded
            [] // Don't filter out bookings at model level - we'll handle this manually
        );

        // Create a set of booked time slots for quick lookup
        const bookedSlots = new Set();
        existingBookings.forEach(booking => {
            bookedSlots.add(booking.time);
        });

        console.log(`🚫 Booked time slots:`, Array.from(bookedSlots));

        // Mark slots as available/unavailable based on existing bookings
        const availableSlots = allSlots.map(slot => {
            const isBooked = bookedSlots.has(slot.time);
            return {
                ...slot,
                available: !isBooked,
                isBooked: isBooked
            };
        });

        console.log(`✅ Processed ${availableSlots.length} slots with ${meetingDuration}-minute duration, ${availableSlots.filter(s => s.available).length} available, ${availableSlots.filter(s => s.isBooked).length} booked`);

        res.status(200).json({
            success: true,
            message: 'Available slots retrieved successfully',
            data: {
                date: targetDate.format('YYYY-MM-DD'),
                timezone: timezone,
                duration: meetingDuration, // **FIXED**: Return actual duration used
                totalSlots: availableSlots.length,
                availableSlotsCount: availableSlots.filter(s => s.available).length,
                bookedSlotsCount: availableSlots.filter(s => s.isBooked).length,
                availableSlots: availableSlots.map(slot => {
                    // **FIX**: Proper timezone conversion for display time
                    // Convert the slot time to the requested timezone
                    const slotMoment = moment.tz(slot.dateTime, 'UTC').tz(timezone);

                    return {
                        time: slot.time,
                        displayTime: slotMoment.format('h:mm A'),
                        available: slot.available,
                        isBooked: slot.isBooked || false,
                        duration: slot.duration || meetingDuration, // Include duration in each slot
                        // **DEBUG**: Add debug info
                        debug: {
                            originalDateTime: slot.dateTime.toISOString(),
                            convertedTime: slotMoment.format('YYYY-MM-DD HH:mm:ss z'),
                            requestedTimezone: timezone,
                            meetingTypeDuration: meetingDuration
                        }
                    };
                })
            }
        });
    } catch (error) {
        console.error('❌ Error getting available slots:', error);
        next(error);
    }
};

// @desc    Check if a specific time slot is available
// @route   POST /api/v1/calendar-settings/check-availability
// @access  Public
const checkTimeSlotAvailability = async (req, res, next) => {
    try {
        const { userId, meetingTypeId, dateTime, duration } = req.body;

        if (!userId || !dateTime) {
            return res.status(400).json({
                success: false,
                message: 'User ID and dateTime are required'
            });
        }

        // **DYNAMIC DURATION FIX**: Get duration from meeting type if not provided
        let meetingDuration = duration ? parseInt(duration) : 30;

        if (meetingTypeId && !duration) {
            const MeetingType = require('../models/MeetingType');
            const meetingType = await MeetingType.findById(meetingTypeId);

            if (meetingType) {
                meetingDuration = meetingType.duration || meetingType.defaultDuration || 30;
                console.log(`🎯 Using meeting type duration for availability check: ${meetingDuration} minutes`);
            }
        }

        // Get calendar settings
        const settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: 'Calendar settings not found'
            });
        }

        // Check basic availability using dynamic duration
        const isAvailable = settings.isTimeSlotAvailable(new Date(dateTime), meetingDuration);

        if (!isAvailable) {
            return res.status(200).json({
                success: true,
                data: {
                    available: false,
                    reason: 'Time slot is outside available hours or on blocked date',
                    duration: meetingDuration
                }
            });
        }

        // Check for conflicts with existing bookings
        const requestedDateTime = moment(dateTime);
        const endDateTime = requestedDateTime.clone().add(meetingDuration, 'minutes');

        const existingBooking = await Meeting.findOne({
            meetingOwnerId: userId,
            date: requestedDateTime.format('YYYY-MM-DD'),
            time: requestedDateTime.format('HH:mm'),
            status: { $in: ['scheduled', 'confirmed'] }
        });

        if (existingBooking) {
            return res.status(200).json({
                success: true,
                data: {
                    available: false,
                    reason: 'Time slot is already booked',
                    duration: meetingDuration,
                    conflictingBooking: {
                        id: existingBooking._id,
                        duration: existingBooking.duration
                    }
                }
            });
        }

        res.status(200).json({
            success: true,
            data: {
                available: true,
                dateTime: requestedDateTime.toISOString(),
                endDateTime: endDateTime.toISOString(),
                duration: meetingDuration
            }
        });
    } catch (error) {
        console.error('❌ Error checking time slot availability:', error);
        next(error);
    }
};

// @desc    Get calendar settings summary
// @route   GET /api/v1/calendar-settings/summary
// @access  Private
const getCalendarSettingsSummary = async (req, res, next) => {
    try {
        const userId = req.user._id;

        // Get global settings
        const globalSettings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: null
        });

        // Get meeting type specific settings
        const meetingTypeSettings = await CalendarSettings.find({
            userId: userId,
            meetingTypeId: { $ne: null }
        }).populate('meetingTypeId', 'name color');

        // Get summary statistics
        const totalBlockedDates = globalSettings ? globalSettings.blockedDates.length : 0;
        const enabledWeekdays = globalSettings ? globalSettings.enabledWeekdays.length : 0;

        res.status(200).json({
            success: true,
            message: 'Calendar settings summary retrieved successfully',
            data: {
                hasGlobalSettings: !!globalSettings,
                meetingTypeCount: meetingTypeSettings.length,
                totalBlockedDates: totalBlockedDates,
                enabledWeekdays: enabledWeekdays,
                organizerTimezone: globalSettings?.organizerTimezone || 'UTC',
                globalSettings: globalSettings,
                meetingTypeSettings: meetingTypeSettings
            }
        });
    } catch (error) {
        console.error('❌ Error getting calendar settings summary:', error);
        next(error);
    }
};

// Helper function to create a basic working schedule for new users
const createWorkingScheduleForNewUser = async (userId, meetingTypeId, timezone = 'UTC') => {
    console.log('🔧 Creating basic working schedule for new user...');

    // Create a standard Monday-Friday 9 AM to 5 PM schedule
    const basicWorkingSchedule = {
        monday: {
            enabled: true,
            timeSlots: [{ startTime: '09:00', endTime: '17:00', timezone: timezone }]
        },
        tuesday: {
            enabled: true,
            timeSlots: [{ startTime: '09:00', endTime: '17:00', timezone: timezone }]
        },
        wednesday: {
            enabled: true,
            timeSlots: [{ startTime: '09:00', endTime: '17:00', timezone: timezone }]
        },
        thursday: {
            enabled: true,
            timeSlots: [{ startTime: '09:00', endTime: '17:00', timezone: timezone }]
        },
        friday: {
            enabled: true,
            timeSlots: [{ startTime: '09:00', endTime: '17:00', timezone: timezone }]
        },
        saturday: { enabled: false, timeSlots: [] },
        sunday: { enabled: false, timeSlots: [] }
    };

    const settings = new CalendarSettings({
        userId: userId,
        meetingTypeId: meetingTypeId,
        organizerTimezone: timezone,
        weeklySchedule: basicWorkingSchedule,
        bufferSettings: {
            bufferTimeBefore: 0,
            bufferTimeAfter: 0,
            dailyMeetingLimit: 10
        },
        bookingRestrictions: {
            maxAdvanceBookingDays: 30,
            minimumNoticeHours: 24,
            requireApproval: false,
            allowRescheduling: true,
            allowCancellation: true
        },
        smartFeatures: {
            preventDoubleBooking: true,
            intelligentSlotSuggestions: false,
            autoTimezoneDetection: false,
            smartBufferAdjustment: false
        },
        blockedDates: [],
        isGlobal: meetingTypeId === null
    });

    await settings.save();
    console.log('✅ Created basic working schedule (Mon-Fri 9 AM - 5 PM)');

    return settings;
};

// Helper function to sync global settings to all meeting types
const syncGlobalSettingsToMeetingTypes = async (userId, settings) => {
    try {
        const meetingTypes = await MeetingType.find({ userId: userId, isActive: true });

        for (const meetingType of meetingTypes) {
            // Update meeting type settings based on calendar settings
            meetingType.settings = {
                ...meetingType.settings,
                bufferTimeBefore: settings.bufferSettings.bufferTimeBefore,
                bufferTimeAfter: settings.bufferSettings.bufferTimeAfter,
                allowRescheduling: settings.bookingRestrictions.allowRescheduling,
                allowCancellation: settings.bookingRestrictions.allowCancellation,
                requireApproval: settings.bookingRestrictions.requireApproval,
                maxAdvanceBooking: settings.bookingRestrictions.maxAdvanceBookingDays
            };

            await meetingType.save();
        }

        console.log(`✅ Synced global calendar settings to ${meetingTypes.length} meeting types`);
    } catch (error) {
        console.error('❌ Error syncing global settings:', error);
    }
};

// Helper function to sync settings to a specific meeting type
const syncSettingsToMeetingType = async (meetingTypeId, settings) => {
    try {
        const meetingType = await MeetingType.findById(meetingTypeId);

        if (meetingType) {
            meetingType.settings = {
                ...meetingType.settings,
                bufferTimeBefore: settings.bufferSettings.bufferTimeBefore,
                bufferTimeAfter: settings.bufferSettings.bufferTimeAfter,
                allowRescheduling: settings.bookingRestrictions.allowRescheduling,
                allowCancellation: settings.bookingRestrictions.allowCancellation,
                requireApproval: settings.bookingRestrictions.requireApproval,
                maxAdvanceBooking: settings.bookingRestrictions.maxAdvanceBookingDays
            };

            await meetingType.save();
            console.log(`✅ Synced calendar settings to meeting type: ${meetingType.name}`);
        }
    } catch (error) {
        console.error('❌ Error syncing to meeting type:', error);
    }
};

// Helper function to sync schedule with public booking system
const syncScheduleWithBookingSystem = async (userId, settings) => {
    try {
        // This function would integrate with the existing public booking system
        // to ensure that the availability shown to customers matches the calendar settings
        console.log(`🔄 Syncing schedule with booking system for user: ${userId}`);

        // Implementation would depend on how the public booking system works
        // This is a placeholder for future integration
    } catch (error) {
        console.error('❌ Error syncing with booking system:', error);
    }
};

// Helper function to cancel meetings on blocked dates
const cancelMeetingsOnBlockedDates = async (userId, blockedDates) => {
    try {
        let cancelledCount = 0;

        for (const blockedDate of blockedDates) {
            const dateStr = moment(blockedDate.date).format('YYYY-MM-DD');

            const meetingsToCancel = await Meeting.find({
                meetingOwnerId: userId,
                date: dateStr,
                status: { $in: ['scheduled', 'confirmed'] }
            });

            for (const meeting of meetingsToCancel) {
                meeting.status = 'cancelled';
                meeting.notes = `${meeting.notes}\n\nCancelled due to blocked date: ${blockedDate.reason}`.trim();
                await meeting.save();
                cancelledCount++;
            }
        }

        console.log(`✅ Cancelled ${cancelledCount} meetings on blocked dates`);
        return cancelledCount;
    } catch (error) {
        console.error('❌ Error cancelling meetings on blocked dates:', error);
        return 0;
    }
};

// Helper function to get cancelled meetings count
const getCancelledMeetingsCount = async (userId, blockedDates) => {
    try {
        let count = 0;
        for (const blockedDate of blockedDates) {
            const dateStr = moment(blockedDate.date).format('YYYY-MM-DD');
            const meetingsOnDate = await Meeting.countDocuments({
                meetingOwnerId: userId,
                date: dateStr,
                status: { $in: ['scheduled', 'confirmed'] }
            });
            count += meetingsOnDate;
        }
        return count;
    } catch (error) {
        console.error('❌ Error counting cancelled meetings:', error);
        return 0;
    }
};

// @desc    Get all blocked dates for user
// @route   GET /api/v1/calendar-settings/blocked-dates
// @access  Private
const getBlockedDates = async (req, res, next) => {
    try {
        const { meetingTypeId } = req.query;
        const userId = req.user._id;

        console.log(`🔍 Fetching blocked dates for user: ${userId}`, { meetingTypeId });

        // Get settings for specific meeting type or global settings
        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        if (!settings) {
            settings = await CalendarSettings.getOrCreateDefaultSettings(userId, meetingTypeId || null);
        }

        // Transform blocked dates to include IDs for easier management
        const blockedDatesWithIds = settings.blockedDates.map((date, index) => ({
            id: date._id || index.toString(),
            type: 'single', // Default type
            startDate: date.date || date.startDate,
            endDate: date.endDate || null,
            reason: date.reason || '',
            createdAt: date.createdAt || new Date()
        }));

        res.status(200).json({
            success: true,
            message: 'Blocked dates retrieved successfully',
            data: blockedDatesWithIds
        });

    } catch (error) {
        console.error('❌ Error getting blocked dates:', error);
        res.status(500).json({
            success: false,
            message: 'Error retrieving blocked dates',
            error: error.message
        });
    }
};

// @desc    Get supported timezones
// @route   GET /api/v1/calendar-settings/timezones
// @access  Public
const getSupportedTimezones = async (req, res, next) => {
    try {
        // Common timezones with proper labels
        const timezones = [
            // US Timezones
            { value: 'America/New_York', label: 'Eastern Time (US & Canada)' },
            { value: 'America/Chicago', label: 'Central Time (US & Canada)' },
            { value: 'America/Denver', label: 'Mountain Time (US & Canada)' },
            { value: 'America/Los_Angeles', label: 'Pacific Time (US & Canada)' },
            { value: 'America/Phoenix', label: 'Arizona Time' },
            { value: 'America/Anchorage', label: 'Alaska Time' },
            { value: 'Pacific/Honolulu', label: 'Hawaii Time' },

            // International Timezones
            { value: 'UTC', label: 'Coordinated Universal Time (UTC)' },
            { value: 'Europe/London', label: 'London (GMT/BST)' },
            { value: 'Europe/Paris', label: 'Paris (CET/CEST)' },
            { value: 'Europe/Berlin', label: 'Berlin (CET/CEST)' },
            { value: 'Europe/Rome', label: 'Rome (CET/CEST)' },
            { value: 'Europe/Amsterdam', label: 'Amsterdam (CET/CEST)' },
            { value: 'Europe/Zurich', label: 'Zurich (CET/CEST)' },
            { value: 'Europe/Madrid', label: 'Madrid (CET/CEST)' },
            { value: 'Europe/Stockholm', label: 'Stockholm (CET/CEST)' },

            // Asia Pacific
            { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
            { value: 'Asia/Shanghai', label: 'Shanghai (CST)' },
            { value: 'Asia/Hong_Kong', label: 'Hong Kong (HKT)' },
            { value: 'Asia/Singapore', label: 'Singapore (SGT)' },
            { value: 'Asia/Kolkata', label: 'Mumbai/Delhi (IST)' },
            { value: 'Asia/Dubai', label: 'Dubai (GST)' },
            { value: 'Asia/Seoul', label: 'Seoul (KST)' },
            { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
            { value: 'Australia/Melbourne', label: 'Melbourne (AEST/AEDT)' },
            { value: 'Pacific/Auckland', label: 'Auckland (NZST/NZDT)' },

            // Americas
            { value: 'America/Toronto', label: 'Toronto (EST/EDT)' },
            { value: 'America/Vancouver', label: 'Vancouver (PST/PDT)' },
            { value: 'America/Mexico_City', label: 'Mexico City (CST/CDT)' },
            { value: 'America/Sao_Paulo', label: 'São Paulo (BRT)' },
            { value: 'America/Buenos_Aires', label: 'Buenos Aires (ART)' },
            { value: 'America/Santiago', label: 'Santiago (CLT/CLST)' },

            // Others
            { value: 'Africa/Cairo', label: 'Cairo (EET/EEST)' },
            { value: 'Africa/Johannesburg', label: 'Johannesburg (SAST)' },
            { value: 'Asia/Tehran', label: 'Tehran (IRST/IRDT)' },
            { value: 'Europe/Moscow', label: 'Moscow (MSK)' }
        ];

        res.status(200).json({
            success: true,
            message: 'Supported timezones retrieved successfully',
            data: timezones
        });

    } catch (error) {
        console.error('❌ Error getting supported timezones:', error);
        res.status(500).json({
            success: false,
            message: 'Error retrieving supported timezones',
            error: error.message
        });
    }
};

// @desc    Update user timezone
// @route   PATCH /api/v1/calendar-settings/timezone
// @access  Private
const updateTimezone = async (req, res, next) => {
    try {
        const { timezone, meetingTypeId, scope = 'global' } = req.body;
        const userId = req.user._id;

        console.log(`🌍 Updating timezone for user: ${userId} to ${timezone}`, {
            meetingTypeId,
            scope
        });

        // Determine the scope of the timezone update
        let targetMeetingTypeId = null;

        if (scope === 'meeting-specific' && meetingTypeId) {
            targetMeetingTypeId = meetingTypeId;
            console.log(`📍 Updating timezone for specific meeting type: ${meetingTypeId}`);
        } else if (scope === 'global') {
            targetMeetingTypeId = null;
            console.log(`🌍 Updating global timezone setting`);
        } else {
            // Default behavior - update only the current context
            targetMeetingTypeId = meetingTypeId || null;
            console.log(`🎯 Updating timezone for current context: ${targetMeetingTypeId || 'global'}`);
        }

        // Get or create calendar settings for the specific scope
        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: targetMeetingTypeId
        });

        if (!settings) {
            settings = await CalendarSettings.getOrCreateDefaultSettings(userId, targetMeetingTypeId);
            console.log(`✅ Created new settings for scope: ${targetMeetingTypeId || 'global'}`);
        }

        // Store the previous timezone for logging
        const previousTimezone = settings.organizerTimezone;

        // Update the timezone
        settings.organizerTimezone = timezone;
        await settings.save();

        console.log(`🔄 Timezone updated from ${previousTimezone} to ${timezone} for scope: ${targetMeetingTypeId || 'global'}`);

        res.status(200).json({
            success: true,
            message: 'Timezone updated successfully',
            data: {
                timezone: settings.organizerTimezone,
                scope: scope,
                meetingTypeId: targetMeetingTypeId,
                previousTimezone: previousTimezone,
                affectedScope: targetMeetingTypeId ? 'meeting-specific' : 'global'
            }
        });

    } catch (error) {
        console.error('❌ Error updating timezone:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating timezone',
            error: error.message
        });
    }
};

// @desc    Trigger calendar sync
// @route   POST /api/v1/calendar-settings/sync
// @access  Private
const triggerCalendarSync = async (req, res, next) => {
    try {
        const userId = req.user._id;

        console.log(`🔄 Triggering calendar sync for user: ${userId}`);

        // Get user's calendar settings
        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: null
        });
        console.log(`🔄 Calendar settings found for user: ${userId}`, settings);
        if (!settings) {
            settings = await CalendarSettings.getOrCreateDefaultSettings(userId, null);
        }

        // Check if user has integration token and wants to sync
        const { syncProvider, forceSync, meetingIds } = req.body;
        console.log(`🔄 Sync provider: ${syncProvider || 'default (Google)'}`);
        console.log(`🔄 Force sync: ${forceSync ? 'Yes' : 'No'}`);
        
        if (syncProvider === 'google' || !syncProvider) {
            try {
                // Get user's meetings to sync
                let meetings;
                if (meetingIds && meetingIds.length > 0) {
                    // Sync specific meetings
                    meetings = await Meeting.find({ 
                        _id: { $in: meetingIds },
                        userId: userId,
                        scheduledAt: { $gte: new Date() } // Only future meetings
                    }).sort({ scheduledAt: 1 });
                } else {
                    // Sync all future meetings
                    meetings = await Meeting.find({ 
                        userId: userId,
                        scheduledAt: { $gte: new Date() } // Only future meetings
                    }).sort({ scheduledAt: 1 });
                }

                console.log(`📅 Found ${meetings.length} meetings to sync to Google Calendar`);

                // Attempt Google Calendar sync
                if (meetings.length > 0) {
                    let syncResult;
                    
                    if (forceSync && meetingIds && meetingIds.length > 0) {
                        // Force sync specific meetings
                        syncResult = await GoogleMeetMeetingSyncy.forceSyncMeetings(userId, meetingIds);
                    } else {
                        // Normal sync (skips already synced)
                        syncResult = await GoogleMeetMeetingSyncy.syncToGoogle(userId, meetings);
                    }
                    
                    if (syncResult.success) {
                        console.log('✅ Google Calendar sync successful');
                        
                        // Update last sync time
                        settings.lastSyncTime = new Date();
                        settings.lastSyncProvider = 'google';
                        settings.syncStatus = 'completed';
                        await settings.save();

                        return res.status(200).json({
                            success: true,
                            message: forceSync ? 'Google Calendar force sync completed successfully' : 'Google Calendar sync completed successfully',
                            data: {
                                lastSyncTime: settings.lastSyncTime,
                                syncStatus: 'completed',
                                provider: 'google',
                                totalMeetings: syncResult.totalProcessed || meetings.length,
                                syncedCount: syncResult.syncedCount || 0,
                                updatedCount: syncResult.updatedCount || 0,
                                skippedCount: syncResult.skippedCount || 0,
                                mappings: syncResult.mappings,
                                forceSync: forceSync || false
                            }
                        });
                    }
                }
            } catch (googleSyncError) {
                console.warn('⚠️ Google Calendar sync failed, continuing with basic sync:', googleSyncError.message);
                
                // If Google sync fails, still update basic settings
                settings.lastSyncTime = new Date();
                settings.syncStatus = 'failed';
                settings.lastSyncError = googleSyncError.message;
                await settings.save();

                return res.status(200).json({
                    success: true,
                    message: 'Calendar sync attempted - Google sync failed but settings updated',
                    data: {
                        lastSyncTime: settings.lastSyncTime,
                        syncStatus: 'partial',
                        provider: 'local',
                        error: googleSyncError.message
                    }
                });
            }
        } else if (syncProvider === 'microsoft' || syncProvider === 'outlook' || syncProvider === 'teams') {
            console.log(`🔄 Syncing with Microsoft Outlook Calendar for user: ${userId}`);
            try {
                // Get user's meetings to sync
                let meetings;
                if (meetingIds && meetingIds.length > 0) {
                    // Sync specific meetings
                    meetings = await Meeting.find({ 
                        _id: { $in: meetingIds },
                        userId: userId,
                        scheduledAt: { $gte: new Date() } // Only future meetings
                    }).sort({ scheduledAt: 1 });
                } else {
                    // Sync all future meetings
                    meetings = await Meeting.find({ 
                        userId: userId,
                        scheduledAt: { $gte: new Date() } // Only future meetings
                    }).sort({ scheduledAt: 1 });
                }

                console.log(`📅 Found ${meetings.length} meetings to sync to Microsoft Outlook Calendar`);

                // Attempt Microsoft Outlook Calendar sync
                if (meetings.length > 0) {
                    let syncResult;
                    
                    if (forceSync && meetingIds && meetingIds.length > 0) {
                        // Force sync specific meetings
                        syncResult = await TeamsMeetingSyncy.forceSyncMicrosoftMeetings(userId, meetingIds);
                    } else {
                        // Normal sync (skips already synced)
                        syncResult = await TeamsMeetingSyncy.syncToMicrosoft(userId, meetings);
                    }
                    
                    if (syncResult.success) {
                        console.log('✅ Microsoft Outlook Calendar sync successful');
                        
                        // Update last sync time
                        settings.lastSyncTime = new Date();
                        settings.lastSyncProvider = 'microsoft';
                        settings.syncStatus = 'completed';
                        await settings.save();

                        return res.status(200).json({
                            success: true,
                            message: forceSync ? 'Microsoft Outlook Calendar force sync completed successfully' : 'Microsoft Outlook Calendar sync completed successfully',
                            data: {
                                lastSyncTime: settings.lastSyncTime,
                                syncStatus: 'completed',
                                provider: 'microsoft',
                                totalMeetings: syncResult.totalProcessed || meetings.length,
                                syncedCount: syncResult.syncedCount || 0,
                                updatedCount: syncResult.updatedCount || 0,
                                skippedCount: syncResult.skippedCount || 0,
                                mappings: syncResult.mappings,
                                forceSync: forceSync || false
                            }
                        });
                    }
                }
            } catch (microsoftSyncError) {
                console.warn('⚠️ Microsoft Outlook Calendar sync failed, continuing with basic sync:', microsoftSyncError.message);
                
                // If Microsoft sync fails, still update basic settings
                settings.lastSyncTime = new Date();
                settings.syncStatus = 'failed';
                settings.lastSyncError = microsoftSyncError.message;
                await settings.save();

                return res.status(200).json({
                    success: true,
                    message: 'Calendar sync attempted - Microsoft sync failed but settings updated',
                    data: {
                        lastSyncTime: settings.lastSyncTime,
                        syncStatus: 'partial',
                        provider: 'local',
                        error: microsoftSyncError.message
                    }
                });
            }
        }

        // Default sync (just update timestamp)
        settings.lastSyncTime = new Date();
        settings.syncStatus = 'completed';
        await settings.save();

        res.status(200).json({
            success: true,
            message: 'Calendar sync triggered successfully',
            data: {
                lastSyncTime: settings.lastSyncTime,
                syncStatus: 'completed',
                provider: 'local'
            }
        });

    } catch (error) {
        console.error('❌ Error triggering calendar sync:', error);
        res.status(500).json({
            success: false,
            message: 'Error triggering calendar sync',
            error: error.message
        });
    }
};

// @desc    Get sync status
// @route   GET /api/v1/calendar-settings/sync-status
// @access  Private
const getSyncStatus = async (req, res, next) => {
    try {
        const userId = req.user._id;

        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: null
        });

        if (!settings) {
            settings = await CalendarSettings.getOrCreateDefaultSettings(userId, null);
        }

        res.status(200).json({
            success: true,
            message: 'Sync status retrieved successfully',
            data: {
                lastSyncTime: settings.lastSyncTime || null,
                syncStatus: settings.syncStatus || 'ready',
                lastSyncProvider: settings.lastSyncProvider || null,
                lastSyncError: settings.lastSyncError || null,
                nextSyncTime: null, // Would be calculated based on sync schedule
                isGoogleConnected: req.user.googleAccessToken ? true : false,
                isMicrosoftConnected: req.user.outlookAccessToken ? true : false
            }
        });

    } catch (error) {
        console.error('❌ Error getting sync status:', error);
        res.status(500).json({
            success: false,
            message: 'Error retrieving sync status',
            error: error.message
        });
    }
};

// @desc    Validate calendar settings
// @route   POST /api/v1/calendar-settings/validate
// @access  Private
const validateCalendarSettings = async (req, res, next) => {
    try {
        const settingsData = req.body;
        const errors = [];

        // Validate weekly schedule
        if (settingsData.weeklySchedule) {
            for (const [day, dayData] of Object.entries(settingsData.weeklySchedule)) {
                if (dayData.enabled && dayData.timeSlots) {
                    for (const slot of dayData.timeSlots) {
                        if (slot.startTime >= slot.endTime) {
                            errors.push(`${day}: Start time must be before end time`);
                        }
                    }
                }
            }
        }

        // Validate buffer settings
        if (settingsData.bufferSettings) {
            if (settingsData.bufferSettings.beforeMeeting < 0 || settingsData.bufferSettings.beforeMeeting > 120) {
                errors.push('Buffer before meeting must be between 0 and 120 minutes');
            }
            if (settingsData.bufferSettings.afterMeeting < 0 || settingsData.bufferSettings.afterMeeting > 120) {
                errors.push('Buffer after meeting must be between 0 and 120 minutes');
            }
        }

        // Validate booking restrictions
        if (settingsData.bookingRestrictions) {
            if (settingsData.bookingRestrictions.minAdvanceNotice < 0) {
                errors.push('Minimum advance notice cannot be negative');
            }
            if (settingsData.bookingRestrictions.maxAdvanceNotice < 1) {
                errors.push('Maximum advance notice must be at least 1 day');
            }
            if (settingsData.bookingRestrictions.maxDailyBookings < 1) {
                errors.push('Maximum daily bookings must be at least 1');
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors
            });
        }

        res.status(200).json({
            success: true,
            message: 'Calendar settings validation passed',
            data: { valid: true }
        });

    } catch (error) {
        console.error('❌ Error validating calendar settings:', error);
        res.status(500).json({
            success: false,
            message: 'Error validating calendar settings',
            error: error.message
        });
    }
};

// @desc    Bulk remove blocked dates
// @route   DELETE /api/v1/calendar-settings/blocked-dates/bulk
// @access  Private
const bulkRemoveBlockedDates = async (req, res, next) => {
    try {
        const { dateIds } = req.body;
        const { meetingTypeId } = req.query;
        const userId = req.user._id;

        console.log(`🗑️ Bulk removing blocked dates for user: ${userId}`, { dateIds, meetingTypeId });

        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: 'Calendar settings not found'
            });
        }

        // Remove blocked dates by IDs
        const initialCount = settings.blockedDates.length;
        settings.blockedDates = settings.blockedDates.filter(date =>
            !dateIds.includes(date._id.toString())
        );

        await settings.save();

        const removedCount = initialCount - settings.blockedDates.length;

        res.status(200).json({
            success: true,
            message: `Successfully removed ${removedCount} blocked date(s)`,
            data: {
                removedCount,
                remainingBlockedDates: settings.blockedDates.length
            }
        });

    } catch (error) {
        console.error('❌ Error bulk removing blocked dates:', error);
        res.status(500).json({
            success: false,
            message: 'Error removing blocked dates',
            error: error.message
        });
    }
};

// @desc    Create or update date-based weekly schedule
// @route   PUT /api/v1/calendar-settings/weekly-schedule/date-based
// @access  Private
const updateDateBasedWeeklySchedule = async (req, res, next) => {
    try {
        const { timezone, effectiveDate, weeklySchedule, meetingTypeId } = req.body;
        const userId = req.user._id;

        console.log(`🗓️ Creating/updating date-based weekly schedule for user: ${userId}`, {
            timezone,
            effectiveDate,
            meetingTypeId,
            weeklyScheduleDays: Object.keys(weeklySchedule || {}).length
        });

        // Validate required fields
        if (!timezone || !effectiveDate || !weeklySchedule) {
            return res.status(400).json({
                success: false,
                message: 'Timezone, effective date, and weekly schedule are required'
            });
        }

        // Validate effective date
        const parsedDate = moment(effectiveDate);
        if (!parsedDate.isValid()) {
            return res.status(400).json({
                success: false,
                message: 'Invalid effective date format'
            });
        }

        // Create date-based schedule configuration
        const scheduleConfig = {
            id: new Date().getTime().toString(), // Simple ID generation
            timezone,
            effectiveDate: parsedDate.format('YYYY-MM-DD'),
            weeklySchedule,
            meetingTypeId: meetingTypeId || null,
            createdAt: new Date().toISOString(),
            isActive: true
        };

        // Get or create calendar settings
        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        if (!settings) {
            settings = await CalendarSettings.getOrCreateDefaultSettings(userId, meetingTypeId || null);
        }

        // Initialize dateBasedSchedules array if it doesn't exist
        if (!settings.dateBasedSchedules) {
            settings.dateBasedSchedules = [];
        }

        // Add or update the configuration
        const existingIndex = settings.dateBasedSchedules.findIndex(
            config => config.effectiveDate === scheduleConfig.effectiveDate &&
                config.timezone === scheduleConfig.timezone
        );

        if (existingIndex >= 0) {
            settings.dateBasedSchedules[existingIndex] = scheduleConfig;
        } else {
            settings.dateBasedSchedules.push(scheduleConfig);
        }

        // Sort by effective date
        settings.dateBasedSchedules.sort((a, b) => new Date(a.effectiveDate) - new Date(b.effectiveDate));

        await settings.save();

        console.log('✅ Date-based weekly schedule saved successfully');

        res.status(200).json({
            success: true,
            message: 'Date-based weekly schedule saved successfully',
            data: scheduleConfig
        });

    } catch (error) {
        console.error('❌ Error updating date-based weekly schedule:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating date-based weekly schedule',
            error: error.message
        });
    }
};

// @desc    Get date-based weekly schedules
// @route   GET /api/v1/calendar-settings/weekly-schedule/date-based
// @access  Private
const getDateBasedWeeklySchedules = async (req, res, next) => {
    try {
        const { meetingTypeId } = req.query;
        const userId = req.user._id;

        console.log(`🔍 Fetching date-based weekly schedules for user: ${userId}`, { meetingTypeId });

        const settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        const schedules = settings?.dateBasedSchedules || [];

        res.status(200).json({
            success: true,
            message: 'Date-based weekly schedules retrieved successfully',
            data: schedules
        });

    } catch (error) {
        console.error('❌ Error fetching date-based weekly schedules:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching date-based weekly schedules',
            error: error.message
        });
    }
};

// @desc    Delete a date-based weekly schedule
// @route   DELETE /api/v1/calendar-settings/weekly-schedule/date-based/:configId
// @access  Private
const deleteDateBasedWeeklySchedule = async (req, res, next) => {
    try {
        const { configId } = req.params;
        const { meetingTypeId } = req.query;
        const userId = req.user._id;

        console.log(`🗑️ Deleting date-based weekly schedule: ${configId} for user: ${userId}`, { meetingTypeId });

        const settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: 'Calendar settings not found'
            });
        }

        if (!settings.dateBasedSchedules) {
            settings.dateBasedSchedules = [];
        }

        const initialCount = settings.dateBasedSchedules.length;
        settings.dateBasedSchedules = settings.dateBasedSchedules.filter(
            config => config.id !== configId
        );

        if (settings.dateBasedSchedules.length === initialCount) {
            return res.status(404).json({
                success: false,
                message: 'Date-based schedule configuration not found'
            });
        }

        await settings.save();

        console.log('✅ Date-based weekly schedule deleted successfully');

        res.status(200).json({
            success: true,
            message: 'Date-based weekly schedule deleted successfully',
            data: {
                deletedConfigId: configId,
                remainingConfigs: settings.dateBasedSchedules.length
            }
        });

    } catch (error) {
        console.error('❌ Error deleting date-based weekly schedule:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting date-based weekly schedule',
            error: error.message
        });
    }
};

// @desc    Get public calendar settings for booking system (no auth required)
// @route   GET /api/v1/calendar-settings/public
// @access  Public
const getPublicCalendarSettings = async (req, res, next) => {
    try {
        const { userId, meetingTypeId } = req.query;

        if (!userId) {
            return res.status(400).json({
                success: false,
                message: 'User ID is required'
            });
        }

        console.log(`🌍 Public calendar settings request for user: ${userId}`, { meetingTypeId });

        // **ENHANCED LOGIC**: Always check for timezone sync
        const globalSettings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: null
        });

        let settings = await CalendarSettings.findOne({
            userId: userId,
            meetingTypeId: meetingTypeId || null
        });

        // **TIMEZONE SYNC CHECK**: If meeting-specific settings exist but timezone is mismatched, fix it
        if (settings && globalSettings && meetingTypeId &&
            settings.organizerTimezone !== globalSettings.organizerTimezone) {

            console.log(`🔄 Auto-fixing timezone mismatch: ${settings.organizerTimezone} → ${globalSettings.organizerTimezone}`);

            settings.organizerTimezone = globalSettings.organizerTimezone;

            // Fix slot timezones too
            if (settings.weeklySchedule) {
                const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
                for (const day of weekdays) {
                    if (settings.weeklySchedule[day] && settings.weeklySchedule[day].timeSlots) {
                        settings.weeklySchedule[day].timeSlots.forEach(slot => {
                            slot.timezone = globalSettings.organizerTimezone;
                        });
                    }
                }
            }

            await settings.save();
            console.log(`✅ Auto-synced timezone for meeting-specific settings`);
        }

        // If no specific settings found, try to get global settings
        if (!settings && meetingTypeId) {
            settings = globalSettings;
        }

        // **CRITICAL FIX**: Enhanced default settings creation
        if (!settings) {
            // Use already fetched globalSettings to inherit timezone
            const inheritedTimezone = globalSettings?.organizerTimezone || 'UTC';

            // **ENHANCED DYNAMIC APPROACH**: Check if user has ANY calendar settings first
            const anyUserSettings = await CalendarSettings.findOne({ userId: userId });

            if (anyUserSettings && anyUserSettings.weeklySchedule) {
                // User has existing settings, create new ones based on existing pattern
                console.log('🔄 Creating settings based on existing user configuration...');

                const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
                const existingEnabledDays = weekdays.filter(day =>
                    anyUserSettings.weeklySchedule[day]?.enabled === true
                );

                if (existingEnabledDays.length > 0) {
                    // Inherit the pattern from existing settings
                    const inheritedSchedule = JSON.parse(JSON.stringify(anyUserSettings.weeklySchedule));

                    // Update timezone in inherited schedule
                    weekdays.forEach(day => {
                        if (inheritedSchedule[day] && inheritedSchedule[day].timeSlots) {
                            inheritedSchedule[day].timeSlots.forEach(slot => {
                                slot.timezone = inheritedTimezone;
                            });
                        }
                    });

                    settings = new CalendarSettings({
                        userId: userId,
                        meetingTypeId: meetingTypeId || null,
                        organizerTimezone: inheritedTimezone,
                        weeklySchedule: inheritedSchedule,
                        bufferSettings: anyUserSettings.bufferSettings || {
                            bufferTimeBefore: 0,
                            bufferTimeAfter: 0,
                            dailyMeetingLimit: 10
                        },
                        bookingRestrictions: anyUserSettings.bookingRestrictions || {
                            maxAdvanceBookingDays: 30,
                            minimumNoticeHours: 24,
                            requireApproval: false,
                            allowRescheduling: true,
                            allowCancellation: true
                        }
                    });

                    await settings.save();
                    console.log(`✅ Created settings with inherited pattern from existing user settings`);
                } else {
                    // Fall back to creating with basic working schedule
                    settings = await createWorkingScheduleForNewUser(userId, meetingTypeId || null, inheritedTimezone);
                }
            } else {
                // **NEW USER DYNAMIC SETUP**: Create a basic working schedule instead of all disabled
                console.log('🆕 New user detected - creating basic working schedule...');
                settings = await createWorkingScheduleForNewUser(userId, meetingTypeId || null, inheritedTimezone);
            }

            console.log(`✅ Created default settings with inherited timezone: ${inheritedTimezone}`);
        }

        // **NEW VALIDATION**: Check if weekly schedule is completely empty and provide helpful response
        if (settings.weeklySchedule) {
            const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            const enabledDays = weekdays.filter(day => settings.weeklySchedule[day]?.enabled === true);

            // **CRITICAL CHECK**: If NO days are enabled, provide clear feedback
            if (enabledDays.length === 0) {
                console.log('⚠️ WARNING: No enabled days found in weekly schedule');
                console.log('   This means PublicScheduling will show no available slots');
                console.log('   User needs to configure their weekly availability in CalendarSettings');

                // Try to inherit from global settings as emergency fallback
                if (meetingTypeId && globalSettings?.weeklySchedule) {
                    const globalEnabledDays = weekdays.filter(day =>
                        globalSettings.weeklySchedule[day]?.enabled === true
                    );

                    if (globalEnabledDays.length > 0) {
                        console.log('🔄 Emergency fallback: Using global settings');
                        settings.weeklySchedule = JSON.parse(JSON.stringify(globalSettings.weeklySchedule));

                        // Update timezone in fallback schedule
                        weekdays.forEach(day => {
                            if (settings.weeklySchedule[day] && settings.weeklySchedule[day].timeSlots) {
                                settings.weeklySchedule[day].timeSlots.forEach(slot => {
                                    slot.timezone = settings.organizerTimezone;
                                });
                            }
                        });

                        await settings.save();
                        console.log('✅ Applied emergency fallback from global settings');
                    }
                }
            } else {
                console.log(`✅ Weekly schedule has ${enabledDays.length} enabled days: ${enabledDays.join(', ')}`);
            }
        }

        // **DEBUG**: Log the actual settings from database
        console.log('🔍 DEBUG - Raw settings from database:');
        console.log('   - Settings ID:', settings._id);
        console.log('   - Last updated:', settings.updatedAt);
        console.log('   - Organizer timezone:', settings.organizerTimezone);

        // Log enabled days
        if (settings.weeklySchedule) {
            const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            weekdays.forEach(day => {
                const dayConfig = settings.weeklySchedule[day];
                const status = dayConfig?.enabled ? '✅ ENABLED' : '❌ DISABLED';
                const slotsCount = dayConfig?.timeSlots?.length || 0;
                console.log(`   - ${day}: ${status} (${slotsCount} slots)`);
            });
        }

        // Return only the necessary public data (hide sensitive information)
        const publicSettings = {
            weeklySchedule: settings.weeklySchedule,
            bufferSettings: settings.bufferSettings,
            bookingRestrictions: settings.bookingRestrictions,
            blockedDates: settings.blockedDates,
            organizerTimezone: settings.organizerTimezone,
            isGlobal: settings.isGlobal,
            lastUpdated: settings.updatedAt
        };

        // **FINAL VALIDATION**: Double-check what we're returning
        if (publicSettings.weeklySchedule) {
            const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            const enabledDays = weekdays.filter(day => publicSettings.weeklySchedule[day]?.enabled === true);

            console.log('🔍 DEBUG - Public settings being returned:');
            console.log(`   - Enabled days: ${enabledDays.length > 0 ? enabledDays.join(', ') : 'NONE'}`);

            if (enabledDays.length === 0) {
                console.log('🚨 ALERT: Returning settings with NO enabled days!');
                console.log('   PublicScheduling will show no available slots');
                console.log('   User needs to configure weekly schedule in CalendarSettings');
            }
        }

        res.status(200).json({
            success: true,
            message: 'Public calendar settings retrieved successfully',
            data: {
                settings: publicSettings,
                userId: userId,
                meetingTypeId: meetingTypeId || null,
                // Add helpful metadata for debugging
                debug: {
                    hasEnabledDays: settings.weeklySchedule ?
                        ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
                            .filter(day => settings.weeklySchedule[day]?.enabled === true).length > 0 : false,
                    settingsSource: settings.isGlobal ? 'global' : 'meeting-specific',
                    timezone: settings.organizerTimezone
                }
            }
        });
    } catch (error) {
        console.error('❌ Error fetching public calendar settings:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching public calendar settings',
            error: error.message
        });
    }
};

// @desc    Clear calendar sync data
// @route   DELETE /api/v1/calendar-settings/clear-sync
// @access  Private
const clearCalendarSyncData = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const { provider, meetingIds, deleteFromCalendar, searchQuery, timeMin, timeMax } = req.body;

        console.log(`🧹 Clearing calendar sync data for user: ${userId}`);
        console.log(`🔄 Provider: ${provider || 'all'}`);
        console.log(`📅 Meeting IDs: ${meetingIds ? meetingIds.length + ' specific meetings' : 'all meetings'}`);
        console.log(`🗑️ Delete from calendar: ${deleteFromCalendar ? 'Yes' : 'No'}`);

        let result;

        // Handle query-based deletion for Google Calendar
        if (provider === 'google' && searchQuery && deleteFromCalendar) {
            console.log(`🔍 Performing query-based Google Calendar deletion with query: "${searchQuery}"`);
            try {
                const queryResult = await GoogleMeetMeetingSyncy.deleteGoogleCalendarEventsByQuery(
                    userId, 
                    searchQuery, 
                    timeMin, 
                    timeMax
                );
                
                return res.status(200).json({
                    success: true,
                    message: `Google Calendar events deleted by query: ${queryResult.deletedCount} deleted, ${queryResult.failedCount} failed`,
                    data: {
                        provider: 'google',
                        deletedCount: queryResult.deletedCount,
                        failedCount: queryResult.failedCount,
                        totalFound: queryResult.totalFound,
                        searchQuery: queryResult.searchQuery,
                        method: 'query-based-deletion'
                    }
                });
            } catch (queryError) {
                console.error('❌ Query-based deletion failed:', queryError);
                return res.status(500).json({
                    success: false,
                    message: 'Query-based Google Calendar deletion failed',
                    error: queryError.message
                });
            }
        }

        // Handle regular sync data clearing
        if (provider === 'google') {
            // Clear only Google Calendar sync data
            result = await GoogleMeetMeetingSyncy.clearGoogleSyncData(userId, meetingIds || []);
        } else if (provider === 'microsoft' || provider === 'outlook') {
            // Clear only Microsoft Outlook sync data
            result = await TeamsMeetingSyncy.clearMicrosoftSyncData(userId, meetingIds || []);
        } else {
            // Clear all sync data (Google and Microsoft)
            result = await GoogleMeetMeetingSyncy.clearAllSyncData(userId, meetingIds || []);
        }

        if (result.success) {
            console.log(`✅ Calendar sync data cleared successfully: ${result.message}`);
            
            res.status(200).json({
                success: true,
                message: result.message,
                data: {
                    provider: provider || 'all',
                    clearedCount: result.clearedCount,
                    matchedCount: result.matchedCount,
                    deletedEventsCount: result.deletedGoogleEventsCount || result.deletedEventsCount || 0,
                    targetMeetings: meetingIds ? 'specific' : 'all',
                    calendarEventsDeleted: deleteFromCalendar !== false // Default true for backward compatibility
                }
            });
        } else {
            throw new Error('Failed to clear sync data');
        }
    } catch (error) {
        console.error('❌ Error clearing calendar sync data:', error);
        res.status(500).json({
            success: false,
            message: 'Error clearing calendar sync data',
            error: error.message
        });
    }
};

module.exports = {
    getCalendarSettings,
    updateCalendarSettings,
    updateWeeklySchedule,
    addBlockedDates,
    removeBlockedDate,
    getAvailableSlots,
    checkTimeSlotAvailability,
    getCalendarSettingsSummary,
    getBlockedDates,
    getSupportedTimezones,
    updateTimezone,
    triggerCalendarSync,
    getSyncStatus,
    validateCalendarSettings,
    bulkRemoveBlockedDates,
    updateDateBasedWeeklySchedule,
    getDateBasedWeeklySchedules,
    deleteDateBasedWeeklySchedule,
    getPublicCalendarSettings,
    clearCalendarSyncData
};
