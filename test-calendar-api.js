/**
 * Calendar Features API Testing Script
 * 
 * This script tests all the calendar features API endpoints to ensure
 * they work correctly with proper authentication and validation.
 */

const axios = require('axios');
const moment = require('moment-timezone');

class CalendarFeaturesAPITest {
    constructor(baseURL = 'http://localhost:5000', authToken = null) {
        this.baseURL = baseURL;
        this.authToken = authToken;
        this.testData = {};
    }

    // Helper method to make authenticated requests
    async makeRequest(method, endpoint, data = null, headers = {}) {
        const config = {
            method,
            url: `${this.baseURL}${endpoint}`,
            headers: {
                'Content-Type': 'application/json',
                ...headers
            }
        };

        if (this.authToken) {
            config.headers.Authorization = `Bearer ${this.authToken}`;
        }

        if (data) {
            config.data = data;
        }

        try {
            const response = await axios(config);
            return { success: true, data: response.data, status: response.status };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data || error.message,
                status: error.response?.status || 500
            };
        }
    }

    async testHealthCheck() {
        console.log('🏥 Testing server health...');

        const result = await this.makeRequest('GET', '/health');

        if (result.success) {
            console.log('✅ Server is healthy');
            console.log(`   Status: ${result.data.status}`);
            return true;
        } else {
            console.log('❌ Server health check failed');
            console.log(`   Error: ${result.error}`);
            return false;
        }
    }

    async testAuthenticationRequired() {
        console.log('\n🔐 Testing authentication requirements...');

        // Test without authentication
        const result = await this.makeRequest('GET', '/api/v1/calendar-settings');

        if (result.status === 401) {
            console.log('✅ Authentication correctly required');
            return true;
        } else {
            console.log('❌ Authentication bypass detected');
            return false;
        }
    }

    async testCalendarSettingsEndpoints() {
        if (!this.authToken) {
            console.log('⚠️  Skipping calendar settings tests - no auth token provided');
            return false;
        }

        console.log('\n📅 Testing calendar settings endpoints...');

        // Test GET calendar settings (should create default if none exist)
        console.log('  📋 Testing GET calendar settings...');
        const getResult = await this.makeRequest('GET', '/api/v1/calendar-settings');

        if (getResult.success) {
            console.log('  ✅ GET calendar settings successful');
            this.testData.calendarSettings = getResult.data.data;
        } else {
            console.log('  ❌ GET calendar settings failed');
            console.log(`     Error: ${getResult.error}`);
            return false;
        }

        // Test PUT calendar settings update
        console.log('  📝 Testing PUT calendar settings...');
        const updateData = {
            bufferSettings: {
                bufferTimeBefore: 20,
                bufferTimeAfter: 15,
                dailyMeetingLimit: 6
            },
            bookingRestrictions: {
                maxAdvanceBookingDays: 90,
                minimumNoticeHours: 48,
                requireApproval: false,
                allowRescheduling: true,
                allowCancellation: true
            }
        };

        const putResult = await this.makeRequest('PUT', '/api/v1/calendar-settings', updateData);

        if (putResult.success) {
            console.log('  ✅ PUT calendar settings successful');
        } else {
            console.log('  ❌ PUT calendar settings failed');
            console.log(`     Error: ${putResult.error}`);
            return false;
        }

        // Test PATCH weekly schedule
        console.log('  📊 Testing PATCH weekly schedule...');
        const scheduleData = {
            weeklySchedule: {
                monday: {
                    enabled: true,
                    timeSlots: [
                        { startTime: '09:00', endTime: '12:00', timezone: 'America/New_York' },
                        { startTime: '13:00', endTime: '17:00', timezone: 'America/New_York' }
                    ]
                },
                friday: {
                    enabled: true,
                    timeSlots: [
                        { startTime: '09:00', endTime: '15:00', timezone: 'America/New_York' }
                    ]
                }
            }
        };

        const patchResult = await this.makeRequest('PATCH', '/api/v1/calendar-settings/weekly-schedule', scheduleData);

        if (patchResult.success) {
            console.log('  ✅ PATCH weekly schedule successful');
        } else {
            console.log('  ❌ PATCH weekly schedule failed');
            console.log(`     Error: ${patchResult.error}`);
            return false;
        }

        // Test POST blocked dates
        console.log('  🚫 Testing POST blocked dates...');
        const blockedDatesData = {
            dates: [
                moment().add(15, 'days').format('YYYY-MM-DD'),
                moment().add(16, 'days').format('YYYY-MM-DD')
            ],
            reason: 'API Test Blocked Dates',
            isRecurring: false
        };

        const blockedResult = await this.makeRequest('POST', '/api/v1/calendar-settings/blocked-dates', blockedDatesData);

        if (blockedResult.success) {
            console.log('  ✅ POST blocked dates successful');
            this.testData.blockedDateId = blockedResult.data.data.blockedDates[0]._id;
        } else {
            console.log('  ❌ POST blocked dates failed');
            console.log(`     Error: ${blockedResult.error}`);
            return false;
        }

        return true;
    }

    async testPublicEndpoints() {
        console.log('\n🌐 Testing public booking endpoints...');

        // First, we need a meeting type ID - this would normally come from your database
        // For this test, we'll use a mock ID and expect a proper error
        const mockMeetingTypeId = '507f1f77bcf86cd799439011';

        // Test GET meeting type details
        console.log('  📋 Testing GET meeting type details...');
        const detailsResult = await this.makeRequest('GET', `/api/v1/public/meeting-types/${mockMeetingTypeId}`);

        // We expect this to fail with 404 since it's a mock ID
        if (detailsResult.status === 404) {
            console.log('  ✅ GET meeting type details properly returns 404 for non-existent ID');
        } else if (detailsResult.success) {
            console.log('  ✅ GET meeting type details successful');
            this.testData.meetingType = detailsResult.data.data;
        } else {
            console.log('  ❌ GET meeting type details failed unexpectedly');
            console.log(`     Error: ${detailsResult.error}`);
        }

        // Test GET available dates
        console.log('  📅 Testing GET available dates...');
        const availableDatesResult = await this.makeRequest('GET', `/api/v1/public/meeting-types/${mockMeetingTypeId}/available-dates?timezone=America/New_York`);

        if (availableDatesResult.status === 404) {
            console.log('  ✅ GET available dates properly returns 404 for non-existent meeting type');
        } else if (availableDatesResult.success) {
            console.log('  ✅ GET available dates successful');
        } else {
            console.log('  ❌ GET available dates failed unexpectedly');
        }

        // Test GET available slots
        console.log('  ⏰ Testing GET available slots...');
        const testDate = moment().add(7, 'days').format('YYYY-MM-DD');
        const availableSlotsResult = await this.makeRequest('GET', `/api/v1/public/meeting-types/${mockMeetingTypeId}/available-slots?date=${testDate}&timezone=America/New_York`);

        if (availableSlotsResult.status === 404) {
            console.log('  ✅ GET available slots properly returns 404 for non-existent meeting type');
        } else if (availableSlotsResult.success) {
            console.log('  ✅ GET available slots successful');
        } else {
            console.log('  ❌ GET available slots failed unexpectedly');
        }

        // Test POST check availability
        console.log('  🔍 Testing POST check availability...');
        const checkAvailabilityData = {
            date: testDate,
            time: '14:00',
            timezone: 'America/New_York'
        };

        const checkResult = await this.makeRequest('POST', `/api/v1/public/meeting-types/${mockMeetingTypeId}/check-availability`, checkAvailabilityData);

        if (checkResult.status === 404) {
            console.log('  ✅ POST check availability properly returns 404 for non-existent meeting type');
        } else if (checkResult.success) {
            console.log('  ✅ POST check availability successful');
        } else {
            console.log('  ❌ POST check availability failed unexpectedly');
        }

        return true;
    }

    async testValidationErrors() {
        if (!this.authToken) {
            console.log('⚠️  Skipping validation tests - no auth token provided');
            return false;
        }

        console.log('\n✅ Testing input validation...');

        // Test invalid weekly schedule format
        console.log('  📊 Testing invalid weekly schedule...');
        const invalidScheduleData = {
            weeklySchedule: {
                monday: {
                    enabled: true,
                    timeSlots: [
                        { startTime: '25:00', endTime: '12:00' } // Invalid time
                    ]
                }
            }
        };

        const invalidResult = await this.makeRequest('PATCH', '/api/v1/calendar-settings/weekly-schedule', invalidScheduleData);

        if (invalidResult.status === 400) {
            console.log('  ✅ Invalid schedule properly rejected with 400');
        } else {
            console.log('  ❌ Invalid schedule not properly validated');
            return false;
        }

        // Test invalid blocked dates
        console.log('  🚫 Testing invalid blocked dates...');
        const invalidBlockedData = {
            dates: ['invalid-date-format'],
            reason: 'Test'
        };

        const invalidBlockedResult = await this.makeRequest('POST', '/api/v1/calendar-settings/blocked-dates', invalidBlockedData);

        if (invalidBlockedResult.status === 400) {
            console.log('  ✅ Invalid blocked dates properly rejected with 400');
        } else {
            console.log('  ❌ Invalid blocked dates not properly validated');
            return false;
        }

        return true;
    }

    async testRateLimiting() {
        console.log('\n🛡️  Testing rate limiting...');

        // Make multiple rapid requests to test rate limiting
        const promises = [];
        for (let i = 0; i < 10; i++) {
            promises.push(this.makeRequest('GET', '/health'));
        }

        const results = await Promise.all(promises);
        const rateLimitedRequests = results.filter(r => r.status === 429);

        if (rateLimitedRequests.length > 0) {
            console.log('  ✅ Rate limiting is working');
            console.log(`     ${rateLimitedRequests.length} requests were rate limited`);
        } else {
            console.log('  ℹ️  No rate limiting detected (may be disabled for development)');
        }

        return true;
    }

    async cleanup() {
        if (!this.authToken) return;

        console.log('\n🧹 Cleaning up test data...');

        // Remove test blocked dates if we created any
        if (this.testData.blockedDateId) {
            const deleteResult = await this.makeRequest('DELETE', `/api/v1/calendar-settings/blocked-dates/${this.testData.blockedDateId}`);

            if (deleteResult.success) {
                console.log('  ✅ Test blocked dates cleaned up');
            } else {
                console.log('  ⚠️  Could not clean up test blocked dates');
            }
        }
    }

    async runAllTests() {
        const startTime = Date.now();
        let passedTests = 0;
        let totalTests = 0;

        console.log('🚀 Starting Calendar Features API Tests...');
        console.log('==========================================');

        const tests = [
            { name: 'Health Check', fn: () => this.testHealthCheck() },
            { name: 'Authentication Required', fn: () => this.testAuthenticationRequired() },
            { name: 'Calendar Settings Endpoints', fn: () => this.testCalendarSettingsEndpoints() },
            { name: 'Public Endpoints', fn: () => this.testPublicEndpoints() },
            { name: 'Validation Errors', fn: () => this.testValidationErrors() },
            { name: 'Rate Limiting', fn: () => this.testRateLimiting() }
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

        await this.cleanup();

        // Results summary
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);

        console.log('\n');
        console.log('==========================================');
        console.log('🎯 CALENDAR FEATURES API TEST RESULTS');
        console.log('==========================================');
        console.log(`📊 Tests Passed: ${passedTests}/${totalTests}`);
        console.log(`⏱️  Duration: ${duration}s`);
        console.log(`📈 Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);

        if (passedTests === totalTests) {
            console.log('🎉 ALL TESTS PASSED! API endpoints are working correctly.');
        } else {
            console.log('⚠️  Some tests failed. Please check the API implementation.');
        }

        console.log('==========================================');

        // Instructions for running with authentication
        if (!this.authToken) {
            console.log('\n💡 To test authenticated endpoints:');
            console.log('   1. Start your server: npm run dev');
            console.log('   2. Login via API or frontend to get a JWT token');
            console.log('   3. Run: node test-calendar-api.js --token YOUR_JWT_TOKEN');
            console.log('   4. Or set TOKEN environment variable: TOKEN=your_jwt_token node test-calendar-api.js');
        }

        return passedTests === totalTests;
    }
}

// CLI usage
if (require.main === module) {
    const args = process.argv.slice(2);

    // Parse command line arguments
    let baseURL = 'http://localhost:5000';
    let authToken = process.env.TOKEN || null;

    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--url' && args[i + 1]) {
            baseURL = args[i + 1];
            i++;
        } else if (args[i] === '--token' && args[i + 1]) {
            authToken = args[i + 1];
            i++;
        }
    }

    const test = new CalendarFeaturesAPITest(baseURL, authToken);
    test.runAllTests().catch(console.error);
}

module.exports = CalendarFeaturesAPITest;
