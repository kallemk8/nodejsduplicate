/**
 * Availability Controller - Comprehensive Meeting Scheduling System
 * Handles organizer availability configuration, weekday management, and booking restrictions
 */

const { validationResult } = require('express-validator');
const AvailabilitySettings = require('../models/AvailabilitySettings');
const Meeting = require('../models/Meeting');
const MeetingType = require('../models/MeetingType');
const moment = require('moment-timezone');

// @desc    Get organizer availability settings
// @route   GET /api/v1/availability
// @access  Private
const getAvailabilitySettings = async (req, res, next) => {
    try {
        let settings = await AvailabilitySettings.findOne({ userId: req.user._id });

        if (!settings) {
            // Create default settings if none exist
            settings = await AvailabilitySettings.createDefaultSettings(req.user._id);
        }

        res.status(200).json({
            success: true,
            data: {
                availability: settings,
                enabledWeekdays: settings.enabledWeekdays,
                totalBlockedDates: settings.blockedDates.length,
                connectedCalendars: settings.calendarIntegrations.filter(cal => cal.enabled).length
            }
        });
    } catch (error) {
        console.error('❌ Error fetching availability settings:', error);
        next(error);
    }
};

// @desc    Get availability settings for a specific organizer (public)
// @route   GET /api/v1/availability/:organizerId
// @access  Public
const getOrganizerAvailability = async (req, res, next) => {
    try {
        const { organizerId } = req.params;

        // Validate ObjectId format to prevent casting errors
        if (!organizerId.match(/^[a-f\d]{24}$/i)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid organizer ID format'
            });
        }

        const settings = await AvailabilitySettings.findOne({
            userId: organizerId,
            'systemSettings.isActive': true
        }).select('-calendarIntegrations.accessToken -calendarIntegrations.refreshToken');

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: 'Organizer availability settings not found'
            });
        }

        // Return only public information
        res.status(200).json({
            success: true,
            data: {
                organizerId,
                organizerTimezone: settings.organizerTimezone,
                weeklySchedule: settings.weeklySchedule,
                bufferSettings: settings.bufferSettings,
                bookingRestrictions: {
                    maxAdvanceBookingDays: settings.bookingRestrictions.maxAdvanceBookingDays,
                    minimumNoticeHours: settings.bookingRestrictions.minimumNoticeHours,
                    requireApproval: settings.bookingRestrictions.requireApproval
                },
                enabledWeekdays: settings.enabledWeekdays,
                timezone: settings.organizerTimezone // Use organizer timezone as primary
            }
        });
    } catch (error) {
        console.error('❌ Error fetching organizer availability:', error);
        next(error);
    }
};

// @desc    Create or update organizer availability settings
// @route   POST /api/v1/availability
// @access  Private
const createOrUpdateAvailability = async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const {
            organizerTimezone,
            weeklySchedule,
            bufferSettings,
            bookingRestrictions,
            blockedDates,
            defaultSchedule,
            smartFeatures
        } = req.body;

        let settings = await AvailabilitySettings.findOne({ userId: req.user._id });

        if (!settings) {
            // Create new settings
            settings = new AvailabilitySettings({
                userId: req.user._id,
                organizerTimezone: organizerTimezone || 'UTC',
                weeklySchedule,
                bufferSettings,
                bookingRestrictions,
                blockedDates,
                defaultSchedule,
                smartFeatures
            });
        } else {
            // Update existing settings
            if (organizerTimezone) settings.organizerTimezone = organizerTimezone;
            if (weeklySchedule) settings.weeklySchedule = weeklySchedule;
            if (bufferSettings) settings.bufferSettings = { ...settings.bufferSettings, ...bufferSettings };
            if (bookingRestrictions) settings.bookingRestrictions = { ...settings.bookingRestrictions, ...bookingRestrictions };
            if (blockedDates) settings.blockedDates = blockedDates;
            if (defaultSchedule) settings.defaultSchedule = { ...settings.defaultSchedule, ...defaultSchedule };
            if (smartFeatures) settings.smartFeatures = { ...settings.smartFeatures, ...smartFeatures };
        }

        await settings.save();

        res.status(200).json({
            success: true,
            message: 'Availability settings updated successfully',
            data: {
                availability: settings,
                enabledWeekdays: settings.enabledWeekdays
            }
        });
    } catch (error) {
        console.error('❌ Error updating availability settings:', error);
        next(error);
    }
};

// @desc    Update weekday availability
// @route   PATCH /api/v1/availability/weekdays
// @access  Private
const updateWeekdayAvailability = async (req, res, next) => {
    try {
        const { weekdays } = req.body;

        if (!weekdays || typeof weekdays !== 'object') {
            return res.status(400).json({
                success: false,
                message: 'Weekdays configuration is required'
            });
        }

        let settings = await AvailabilitySettings.findOne({ userId: req.user._id });

        if (!settings) {
            settings = await AvailabilitySettings.createDefaultSettings(req.user._id);
        }

        // Update weekday settings
        Object.keys(weekdays).forEach(day => {
            if (settings.weeklySchedule[day]) {
                settings.weeklySchedule[day] = {
                    ...settings.weeklySchedule[day],
                    ...weekdays[day]
                };
            }
        });

        await settings.save();

        res.status(200).json({
            success: true,
            message: 'Weekday availability updated successfully',
            data: {
                weeklySchedule: settings.weeklySchedule,
                enabledWeekdays: settings.enabledWeekdays
            }
        });
    } catch (error) {
        console.error('❌ Error updating weekday availability:', error);
        next(error);
    }
};

// @desc    Add blocked dates or recurring patterns
// @route   POST /api/v1/availability/blocked-dates
// @access  Private
const addBlockedDates = async (req, res, next) => {
    try {
        const { dates, reason, isRecurring, recurrencePattern, recurrenceEnd } = req.body;

        if (!dates || !Array.isArray(dates) || dates.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'At least one date is required'
            });
        }

        let settings = await AvailabilitySettings.findOne({ userId: req.user._id });

        if (!settings) {
            settings = await AvailabilitySettings.createDefaultSettings(req.user._id);
        }

        // Add blocked dates
        const newBlockedDates = dates.map(date => ({
            date: new Date(date),
            reason: reason || 'Blocked date',
            isRecurring: isRecurring || false,
            recurrencePattern: recurrencePattern || null,
            recurrenceEnd: recurrenceEnd ? new Date(recurrenceEnd) : null
        }));

        settings.blockedDates.push(...newBlockedDates);
        await settings.save();

        res.status(200).json({
            success: true,
            message: `${dates.length} blocked date(s) added successfully`,
            data: {
                blockedDates: settings.blockedDates,
                totalBlockedDates: settings.blockedDates.length
            }
        });
    } catch (error) {
        console.error('❌ Error adding blocked dates:', error);
        next(error);
    }
};

// @desc    Remove blocked dates
// @route   DELETE /api/v1/availability/blocked-dates/:dateId
// @access  Private
const removeBlockedDate = async (req, res, next) => {
    try {
        const { dateId } = req.params;

        const settings = await AvailabilitySettings.findOne({ userId: req.user._id });

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: 'Availability settings not found'
            });
        }

        const dateIndex = settings.blockedDates.findIndex(date => date._id.toString() === dateId);

        if (dateIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Blocked date not found'
            });
        }

        settings.blockedDates.splice(dateIndex, 1);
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

// @desc    Get available time slots for booking
// @route   GET /api/v1/availability/slots
// @access  Public
const getAvailableTimeSlots = async (req, res, next) => {
    try {
        const {
            organizerId,
            date,
            duration = 30,
            timezone = 'UTC',
            meetingTypeId
        } = req.query;

        if (!organizerId || !date) {
            return res.status(400).json({
                success: false,
                message: 'Organizer ID and date are required'
            });
        }

        // Validate ObjectId format to prevent casting errors
        if (!organizerId.match(/^[a-f\d]{24}$/i)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid organizer ID format'
            });
        }

        // Get availability settings
        const settings = await AvailabilitySettings.findOne({
            userId: organizerId,
            'systemSettings.isActive': true
        });

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: 'Organizer availability not found'
            });
        }

        // Get existing bookings for the date
        const targetDate = moment.tz(date, timezone);
        const existingBookings = await Meeting.find({
            meetingOwnerId: organizerId,
            startTime: {
                $gte: targetDate.startOf('day').toDate(),
                $lt: targetDate.endOf('day').toDate()
            },
            status: { $in: ['confirmed', 'pending'] }
        }).select('startTime endTime');

        // Get available slots
        const availableSlots = settings.getAvailableSlotsForDate(
            targetDate.toDate(),
            parseInt(duration),
            existingBookings
        );

        // Apply meeting type specific restrictions if provided
        let filteredSlots = availableSlots;
        if (meetingTypeId) {
            const meetingType = await MeetingType.findById(meetingTypeId);
            if (meetingType) {
                // Apply buffer times and other meeting type restrictions
                const bufferBefore = meetingType.settings?.bufferTimeBefore || settings.bufferSettings.bufferTimeBefore;
                const bufferAfter = meetingType.settings?.bufferTimeAfter || settings.bufferSettings.bufferTimeAfter;

                filteredSlots = availableSlots.filter(slot => {
                    // Add additional filtering logic based on meeting type settings
                    return true; // Placeholder for now
                });
            }
        }

        res.status(200).json({
            success: true,
            data: {
                date: targetDate.format('YYYY-MM-DD'),
                organizerId,
                duration: parseInt(duration),
                timezone,
                availableSlots: filteredSlots,
                totalSlots: filteredSlots.length,
                dailyLimit: settings.bufferSettings.dailyMeetingLimit,
                remainingSlots: Math.max(0, settings.bufferSettings.dailyMeetingLimit - existingBookings.length)
            }
        });
    } catch (error) {
        console.error('❌ Error getting available time slots:', error);
        next(error);
    }
};

// @desc    Connect calendar integration
// @route   POST /api/v1/availability/calendar/connect
// @access  Private
const connectCalendar = async (req, res, next) => {
    try {
        const { provider, accessToken, refreshToken, calendarId } = req.body;

        if (!provider || !accessToken) {
            return res.status(400).json({
                success: false,
                message: 'Provider and access token are required'
            });
        }

        let settings = await AvailabilitySettings.findOne({ userId: req.user._id });

        if (!settings) {
            settings = await AvailabilitySettings.createDefaultSettings(req.user._id);
        }

        // Check if integration already exists
        const existingIntegration = settings.calendarIntegrations.find(
            integration => integration.provider === provider
        );

        if (existingIntegration) {
            // Update existing integration
            existingIntegration.enabled = true;
            existingIntegration.accessToken = accessToken;
            existingIntegration.refreshToken = refreshToken;
            existingIntegration.calendarId = calendarId || 'primary';
            existingIntegration.lastSyncAt = new Date();
        } else {
            // Add new integration
            settings.calendarIntegrations.push({
                provider,
                enabled: true,
                accessToken,
                refreshToken,
                calendarId: calendarId || 'primary',
                syncEnabled: true,
                lastSyncAt: new Date()
            });
        }

        await settings.save();

        // Remove sensitive data from response
        const responseData = settings.toObject();
        responseData.calendarIntegrations.forEach(integration => {
            delete integration.accessToken;
            delete integration.refreshToken;
        });

        res.status(200).json({
            success: true,
            message: `${provider} calendar connected successfully`,
            data: {
                calendarIntegrations: responseData.calendarIntegrations,
                connectedCalendars: responseData.calendarIntegrations.filter(cal => cal.enabled).length
            }
        });
    } catch (error) {
        console.error('❌ Error connecting calendar:', error);
        next(error);
    }
};

// @desc    Get calendar sync status
// @route   GET /api/v1/availability/calendar/sync-status
// @access  Private
const getCalendarSyncStatus = async (req, res, next) => {
    try {
        const settings = await AvailabilitySettings.findOne({ userId: req.user._id })
            .select('-calendarIntegrations.accessToken -calendarIntegrations.refreshToken');

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: 'Availability settings not found'
            });
        }

        const syncStatus = settings.calendarIntegrations.map(integration => ({
            provider: integration.provider,
            enabled: integration.enabled,
            syncEnabled: integration.syncEnabled,
            lastSyncAt: integration.lastSyncAt,
            calendarId: integration.calendarId,
            status: integration.enabled ? 'connected' : 'disconnected'
        }));

        res.status(200).json({
            success: true,
            data: {
                syncStatus,
                totalConnected: syncStatus.filter(s => s.enabled).length,
                lastGlobalSync: Math.max(...syncStatus.map(s => new Date(s.lastSyncAt || 0)))
            }
        });
    } catch (error) {
        console.error('❌ Error getting calendar sync status:', error);
        next(error);
    }
};

// @desc    Validate booking request against availability
// @route   POST /api/v1/availability/validate-booking
// @access  Public
const validateBookingRequest = async (req, res, next) => {
    try {
        const { organizerId, startTime, duration, timezone } = req.body;

        if (!organizerId || !startTime || !duration) {
            return res.status(400).json({
                success: false,
                message: 'Organizer ID, start time, and duration are required'
            });
        }

        // Validate ObjectId format to prevent casting errors
        if (!organizerId.match(/^[a-f\d]{24}$/i)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid organizer ID format'
            });
        }

        const settings = await AvailabilitySettings.findOne({
            userId: organizerId,
            'systemSettings.isActive': true
        });

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: 'Organizer availability not found'
            });
        }

        const requestDateTime = moment.tz(startTime, timezone || 'UTC');

        // Check if time slot is available
        const isAvailable = settings.isTimeSlotAvailable(requestDateTime.toDate(), parseInt(duration));

        // Check minimum notice requirement
        const minimumNoticeHours = settings.bookingRestrictions.minimumNoticeHours;
        const now = moment.tz(timezone || 'UTC');
        const hoursUntilMeeting = requestDateTime.diff(now, 'hours');
        const meetsMinimumNotice = hoursUntilMeeting >= minimumNoticeHours;

        // Check maximum advance booking
        const maxAdvanceDays = settings.bookingRestrictions.maxAdvanceBookingDays;
        const daysUntilMeeting = requestDateTime.diff(now, 'days');
        const withinAdvanceLimit = daysUntilMeeting <= maxAdvanceDays;

        // Check existing bookings for conflicts
        const existingBooking = await Meeting.findOne({
            meetingOwnerId: organizerId,
            startTime: {
                $lt: new Date(requestDateTime.valueOf() + duration * 60000)
            },
            endTime: {
                $gt: requestDateTime.toDate()
            },
            status: { $in: ['confirmed', 'pending'] }
        });

        const hasConflict = !!existingBooking;

        const validationResult = {
            isValid: isAvailable && meetsMinimumNotice && withinAdvanceLimit && !hasConflict,
            checks: {
                timeSlotAvailable: isAvailable,
                meetsMinimumNotice,
                withinAdvanceLimit,
                noConflicts: !hasConflict
            },
            restrictions: {
                minimumNoticeHours,
                maxAdvanceBookingDays,
                requiresApproval: settings.bookingRestrictions.requireApproval
            },
            suggestedAlternatives: []
        };

        // If booking is invalid, suggest alternative times
        if (!validationResult.isValid) {
            const date = requestDateTime.format('YYYY-MM-DD');
            const alternativeSlots = settings.getAvailableSlotsForDate(
                requestDateTime.toDate(),
                parseInt(duration),
                []
            ).slice(0, 3); // Suggest up to 3 alternatives

            validationResult.suggestedAlternatives = alternativeSlots;
        }

        res.status(200).json({
            success: true,
            data: validationResult
        });
    } catch (error) {
        console.error('❌ Error validating booking request:', error);
        next(error);
    }
};

module.exports = {
    getAvailabilitySettings,
    getOrganizerAvailability,
    createOrUpdateAvailability,
    updateWeekdayAvailability,
    addBlockedDates,
    removeBlockedDate,
    getAvailableTimeSlots,
    connectCalendar,
    getCalendarSyncStatus,
    validateBookingRequest
};
