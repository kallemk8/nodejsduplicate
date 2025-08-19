/**
 * Comprehensive Calendar Features Integration Test
 * 
 * This script tests the complete calendar features implementation to ensure
 * all components work together properly.
 */

const mongoose = require('mongoose');
const moment = require('moment-timezone');

// Import models and services
const CalendarSettings = require('./src/models/CalendarSettings');
const MeetingType = require('./src/models/MeetingType');
const User = require('./src/models/User');
const calendarFeatures = require('./src/services/calendarFeatures');
const calendarSettingsSyncService = require('./src/services/calendarSettingsSyncService');

// Import config
require('dotenv').config();
const { MONGODB_URI } = require('./src/config/config');

class CalendarFeaturesIntegrationTest {
    constructor() {
        this.testUserId = null;
        this.testMeetingTypeId = null;
        this.testCalendarSettingsId = null;
    }

    async init() {
        console.log('🚀 Starting Calendar Features Integration Test...');
        console.log('===================================================');

        try {
            // Connect to MongoDB
            await mongoose.connect(MONGODB_URI);
            console.log('✅ Connected to MongoDB');

            // Initialize calendar features
            await calendarFeatures.initialize();
            console.log('✅ Calendar features initialized');

            return true;
        } catch (error) {
            console.error('❌ Initialization failed:', error.message);
            return false;
        }
    }

    async createTestData() {
        console.log('\n📋 Creating test data...');

        try {
            // Create test user
            const testUser = new User({
                name: 'Test User',
                email: `test-${Date.now()}@example.com`,
                password: 'hashedpassword',
                emailVerified: true,
                timezone: 'America/New_York'
            });
            await testUser.save();
            this.testUserId = testUser._id;
            console.log('✅ Test user created');

            // Create test meeting type
            const testMeetingType = new MeetingType({
                name: 'Test Meeting',
                description: 'Test meeting for calendar features',
                duration: 30,
                userId: this.testUserId,
                slug: `test-meeting-${Date.now()}`,
                isActive: true,
                availability: {
                    timezone: 'America/New_York'
                }
            });
            await testMeetingType.save();
            this.testMeetingTypeId = testMeetingType._id;
            console.log('✅ Test meeting type created');

            return true;
        } catch (error) {
            console.error('❌ Test data creation failed:', error.message);
            return false;
        }
    }

    async testCalendarSettingsCreation() {
        console.log('\n📅 Testing calendar settings creation...');

        try {
            // Create calendar settings
            const calendarSettings = new CalendarSettings({
                userId: this.testUserId,
                meetingTypeId: this.testMeetingTypeId,
                organizerTimezone: 'America/New_York',
                weeklySchedule: {
                    monday: {
                        enabled: true,
                        timeSlots: [{
                            startTime: '09:00',
                            endTime: '17:00',
                            timezone: 'America/New_York'
                        }]
                    },
                    tuesday: {
                        enabled: true,
                        timeSlots: [{
                            startTime: '09:00',
                            endTime: '17:00',
                            timezone: 'America/New_York'
                        }]
                    },
                    wednesday: {
                        enabled: true,
                        timeSlots: [{
                            startTime: '09:00',
                            endTime: '17:00',
                            timezone: 'America/New_York'
                        }]
                    },
                    thursday: {
                        enabled: true,
                        timeSlots: [{
                            startTime: '09:00',
                            endTime: '17:00',
                            timezone: 'America/New_York'
                        }]
                    },
                    friday: {
                        enabled: true,
                        timeSlots: [{
                            startTime: '09:00',
                            endTime: '17:00',
                            timezone: 'America/New_York'
                        }]
                    },
                    saturday: { enabled: false, timeSlots: [] },
                    sunday: { enabled: false, timeSlots: [] }
                },
                bufferSettings: {
                    bufferTimeBefore: 15,
                    bufferTimeAfter: 10,
                    dailyMeetingLimit: 8
                },
                bookingRestrictions: {
                    maxAdvanceBookingDays: 60,
                    minimumNoticeHours: 24,
                    requireApproval: false,
                    allowRescheduling: true,
                    allowCancellation: true
                },
                smartFeatures: {
                    autoTimezoneDetection: true,
                    preventDoubleBooking: true,
                    intelligentSuggestions: true
                }
            });

            await calendarSettings.save();
            this.testCalendarSettingsId = calendarSettings._id;
            console.log('✅ Calendar settings created successfully');
            console.log(`   - Settings ID: ${this.testCalendarSettingsId}`);

            return true;
        } catch (error) {
            console.error('❌ Calendar settings creation failed:', error.message);
            return false;
        }
    }

    async testAvailabilitySlotGeneration() {
        console.log('\n⏰ Testing availability slot generation...');

        try {
            const calendarSettings = await CalendarSettings.findById(this.testCalendarSettingsId);

            // Test getting available slots for today + 7 days
            const testDate = moment().tz('America/New_York').add(7, 'days').format('YYYY-MM-DD');

            const availableSlots = await calendarSettings.getAvailableSlotsForDate(
                testDate,
                'America/New_York',
                30 // 30-minute duration
            );

            console.log(`✅ Generated ${availableSlots.length} available slots for ${testDate}`);

            if (availableSlots.length > 0) {
                console.log('   - Sample slots:');
                availableSlots.slice(0, 3).forEach(slot => {
                    console.log(`     ${slot.startTime} - ${slot.endTime}`);
                });
            }

            return availableSlots.length > 0;
        } catch (error) {
            console.error('❌ Slot generation failed:', error.message);
            return false;
        }
    }

    async testBlockedDatesFunction() {
        console.log('\n🚫 Testing blocked dates functionality...');

        try {
            const calendarSettings = await CalendarSettings.findById(this.testCalendarSettingsId);

            // Add a blocked date
            const blockedDate = moment().tz('America/New_York').add(10, 'days').format('YYYY-MM-DD');

            calendarSettings.blockedDates.push({
                date: blockedDate,
                reason: 'Test blocked date',
                isRecurring: false
            });

            await calendarSettings.save();
            console.log(`✅ Added blocked date: ${blockedDate}`);

            // Test that blocked date has no available slots
            const slotsOnBlockedDate = await calendarSettings.getAvailableSlotsForDate(
                blockedDate,
                'America/New_York',
                30
            );

            if (slotsOnBlockedDate.length === 0) {
                console.log('✅ Blocked date correctly returns no available slots');
                return true;
            } else {
                console.log('❌ Blocked date still has available slots');
                return false;
            }
        } catch (error) {
            console.error('❌ Blocked dates test failed:', error.message);
            return false;
        }
    }

    async testSyncService() {
        console.log('\n🔄 Testing sync service functionality...');

        try {
            // Test sync queue processing
            await calendarSettingsSyncService.queueCalendarSync({
                userId: this.testUserId,
                meetingTypeId: this.testMeetingTypeId,
                action: 'UPDATE_CALENDAR_SETTINGS'
            });

            console.log('✅ Calendar sync queued successfully');

            // Test booking validation
            const bookingRequest = {
                meetingTypeId: this.testMeetingTypeId,
                date: moment().tz('America/New_York').add(7, 'days').format('YYYY-MM-DD'),
                time: '14:00',
                timezone: 'America/New_York',
                duration: 30,
                attendeeInfo: {
                    name: 'Test Attendee',
                    email: 'attendee@example.com'
                }
            };

            const validationResult = await calendarSettingsSyncService.validateBookingRequest(bookingRequest);

            if (validationResult.isValid) {
                console.log('✅ Booking validation passed');
                return true;
            } else {
                console.log('❌ Booking validation failed:', validationResult.errors);
                return false;
            }
        } catch (error) {
            console.error('❌ Sync service test failed:', error.message);
            return false;
        }
    }

    async testMeetingTypeIntegration() {
        console.log('\n🔗 Testing MeetingType integration...');

        try {
            const meetingType = await MeetingType.findById(this.testMeetingTypeId);

            // Test sync with calendar settings
            await meetingType.syncWithCalendarSettings();
            console.log('✅ MeetingType sync completed');

            // Verify the availability was updated
            const updatedMeetingType = await MeetingType.findById(this.testMeetingTypeId);

            if (updatedMeetingType.availability && updatedMeetingType.calendarSettingsId) {
                console.log('✅ MeetingType calendar integration working');
                console.log(`   - Calendar Settings ID: ${updatedMeetingType.calendarSettingsId}`);
                return true;
            } else {
                console.log('❌ MeetingType calendar integration failed');
                return false;
            }
        } catch (error) {
            console.error('❌ MeetingType integration test failed:', error.message);
            return false;
        }
    }

    async testServiceStatus() {
        console.log('\n📊 Testing service status...');

        try {
            const status = calendarFeatures.getStatus();

            console.log('✅ Calendar Features Status:');
            console.log(`   - Initialized: ${status.isInitialized}`);
            console.log(`   - Version: ${status.version}`);
            console.log(`   - Components: ${status.components.length}`);

            return status.isInitialized;
        } catch (error) {
            console.error('❌ Service status test failed:', error.message);
            return false;
        }
    }

    async cleanup() {
        console.log('\n🧹 Cleaning up test data...');

        try {
            if (this.testCalendarSettingsId) {
                await CalendarSettings.findByIdAndDelete(this.testCalendarSettingsId);
                console.log('✅ Test calendar settings deleted');
            }

            if (this.testMeetingTypeId) {
                await MeetingType.findByIdAndDelete(this.testMeetingTypeId);
                console.log('✅ Test meeting type deleted');
            }

            if (this.testUserId) {
                await User.findByIdAndDelete(this.testUserId);
                console.log('✅ Test user deleted');
            }

            await mongoose.disconnect();
            console.log('✅ Disconnected from MongoDB');
        } catch (error) {
            console.error('❌ Cleanup failed:', error.message);
        }
    }

    async runAllTests() {
        const startTime = Date.now();
        let passedTests = 0;
        let totalTests = 0;

        try {
            // Initialize
            if (!(await this.init())) {
                throw new Error('Initialization failed');
            }

            // Run tests
            const tests = [
                { name: 'Create Test Data', fn: () => this.createTestData() },
                { name: 'Calendar Settings Creation', fn: () => this.testCalendarSettingsCreation() },
                { name: 'Availability Slot Generation', fn: () => this.testAvailabilitySlotGeneration() },
                { name: 'Blocked Dates Function', fn: () => this.testBlockedDatesFunction() },
                { name: 'Sync Service', fn: () => this.testSyncService() },
                { name: 'MeetingType Integration', fn: () => this.testMeetingTypeIntegration() },
                { name: 'Service Status', fn: () => this.testServiceStatus() }
            ];

            for (const test of tests) {
                totalTests++;
                console.log(`\n🧪 Running test: ${test.name}`);

                try {
                    const result = await test.fn();
                    if (result) {
                        passedTests++;
                        console.log(`✅ ${test.name} - PASSED`);
                    } else {
                        console.log(`❌ ${test.name} - FAILED`);
                    }
                } catch (error) {
                    console.log(`❌ ${test.name} - ERROR: ${error.message}`);
                }
            }

        } catch (error) {
            console.error('❌ Test suite failed:', error.message);
        } finally {
            await this.cleanup();
        }

        // Results summary
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);

        console.log('\n');
        console.log('===================================================');
        console.log('🎯 CALENDAR FEATURES INTEGRATION TEST RESULTS');
        console.log('===================================================');
        console.log(`📊 Tests Passed: ${passedTests}/${totalTests}`);
        console.log(`⏱️  Duration: ${duration}s`);
        console.log(`📈 Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);

        if (passedTests === totalTests) {
            console.log('🎉 ALL TESTS PASSED! Calendar features are working correctly.');
        } else {
            console.log('⚠️  Some tests failed. Please check the implementation.');
        }

        console.log('===================================================');

        process.exit(passedTests === totalTests ? 0 : 1);
    }
}

// Run the integration test
if (require.main === module) {
    const test = new CalendarFeaturesIntegrationTest();
    test.runAllTests().catch(console.error);
}

module.exports = CalendarFeaturesIntegrationTest;
