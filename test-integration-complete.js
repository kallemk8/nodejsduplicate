/**
 * INTEGRATION VERIFICATION TEST
 * Tests the complete Calendar Settings → Public Booking integration
 * Verifies that public booking system uses organizer's calendar settings exclusively
 */

const axios = require('axios');
const { performance } = require('perf_hooks');

const BASE_URL = 'http://localhost:5000/api/v1';

// Console color helpers
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
};

function log(message, color = colors.reset) {
    console.log(`${color}${message}${colors.reset}`);
}

async function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

class IntegrationTester {
    constructor() {
        this.userId = null;
        this.meetingTypeId = null;
        this.authToken = null;
        this.testResults = [];
    }

    async runTest(testName, testFn) {
        const start = performance.now();
        log(`\n🧪 Running: ${testName}`, colors.cyan);

        try {
            await testFn();
            const duration = Math.round(performance.now() - start);
            log(`✅ PASSED: ${testName} (${duration}ms)`, colors.green);
            this.testResults.push({ test: testName, status: 'PASSED', duration });
            return true;
        } catch (error) {
            const duration = Math.round(performance.now() - start);
            log(`❌ FAILED: ${testName} (${duration}ms)`, colors.red);
            log(`   Error: ${error.message}`, colors.red);
            this.testResults.push({ test: testName, status: 'FAILED', duration, error: error.message });
            return false;
        }
    }

    async testCalendarSettingsAPI() {
        // Test Calendar Settings API endpoints
        const response = await axios.get(`${BASE_URL}/calendar-settings`, {
            headers: { 'Authorization': `Bearer ${this.authToken}` }
        });

        if (response.status !== 200) {
            throw new Error(`Calendar Settings API returned ${response.status}`);
        }

        log(`   📊 Calendar Settings response: ${JSON.stringify(response.data).substring(0, 100)}...`, colors.blue);
    }

    async testPublicCalendarSettingsAPI() {
        // Test public calendar settings endpoint (no auth required)
        const response = await axios.get(`${BASE_URL}/calendar-settings/public`, {
            params: { userId: this.userId, meetingTypeId: this.meetingTypeId }
        });

        if (response.status !== 200) {
            throw new Error(`Public Calendar Settings API returned ${response.status}`);
        }

        const settings = response.data;
        if (!settings.workingHours || !settings.timeZone) {
            throw new Error('Public calendar settings missing required fields');
        }

        log(`   🌐 Public settings timezone: ${settings.timeZone}`, colors.blue);
        log(`   📅 Working hours: ${Object.keys(settings.workingHours || {}).length} days configured`, colors.blue);
    }

    async testMeetingTypeAPI() {
        // Test meeting type retrieval
        const response = await axios.get(`${BASE_URL}/meeting-types/${this.meetingTypeId}`, {
            headers: { 'Authorization': `Bearer ${this.authToken}` }
        });

        if (response.status !== 200) {
            throw new Error(`Meeting Type API returned ${response.status}`);
        }

        const meetingType = response.data;
        if (!meetingType._id || !meetingType.title) {
            throw new Error('Meeting type missing required fields');
        }

        log(`   📋 Meeting Type: ${meetingType.title}`, colors.blue);
        log(`   👤 Created by: ${meetingType.createdBy?._id || meetingType.createdBy}`, colors.blue);
    }

    async testAvailableTimesIntegration() {
        // Test that available times endpoint uses Calendar Settings
        const today = new Date();
        const testDate = new Date(today.getTime() + (24 * 60 * 60 * 1000)); // Tomorrow
        const dateStr = testDate.toISOString().split('T')[0];

        const response = await axios.get(`${BASE_URL}/meetings/public/${this.meetingTypeId}/available-times`, {
            params: {
                date: dateStr,
                timezone: 'America/New_York'
            }
        });

        if (response.status !== 200) {
            throw new Error(`Available Times API returned ${response.status}`);
        }

        const data = response.data;
        log(`   ⏰ Available slots for ${dateStr}: ${data.availableSlots?.length || 0}`, colors.blue);

        if (data.settings) {
            log(`   ⚙️  Using Calendar Settings: YES`, colors.green);
            log(`   🕒 Settings timezone: ${data.settings.timeZone}`, colors.blue);
        } else {
            throw new Error('Available times not using Calendar Settings');
        }
    }

    async testTimezoneAPI() {
        // Test timezone API endpoint
        const response = await axios.get(`${BASE_URL}/timezones`);

        if (response.status !== 200) {
            throw new Error(`Timezone API returned ${response.status}`);
        }

        const timezones = response.data;
        if (!Array.isArray(timezones) || timezones.length === 0) {
            throw new Error('Timezone API returned invalid data');
        }

        log(`   🌍 Available timezones: ${timezones.length}`, colors.blue);
    }

    async testPublicBookingFlow() {
        // Test the complete public booking flow
        const today = new Date();
        const testDate = new Date(today.getTime() + (24 * 60 * 60 * 1000));
        const dateStr = testDate.toISOString().split('T')[0];

        // Step 1: Get available slots
        const slotsResponse = await axios.get(`${BASE_URL}/calendar-settings/available-slots`, {
            params: {
                userId: this.userId,
                meetingTypeId: this.meetingTypeId,
                date: dateStr,
                timezone: 'America/New_York'
            }
        });

        if (slotsResponse.status !== 200) {
            throw new Error(`Available slots API returned ${slotsResponse.status}`);
        }

        log(`   📅 Available slots retrieved: ${slotsResponse.data.availableSlots?.length || 0}`, colors.blue);

        // Step 2: Check time slot availability
        if (slotsResponse.data.availableSlots && slotsResponse.data.availableSlots.length > 0) {
            const testSlot = slotsResponse.data.availableSlots[0];

            const checkResponse = await axios.post(`${BASE_URL}/calendar-settings/check-availability`, {
                userId: this.userId,
                meetingTypeId: this.meetingTypeId,
                date: dateStr,
                time: testSlot,
                timezone: 'America/New_York'
            });

            if (checkResponse.status !== 200) {
                throw new Error(`Availability check returned ${checkResponse.status}`);
            }

            const isAvailable = checkResponse.data.available;
            log(`   ✅ Time slot ${testSlot} availability: ${isAvailable}`, colors.blue);
        }
    }

    async testIntegrationEndToEnd() {
        log('\n🚀 RUNNING COMPLETE INTEGRATION TEST', colors.bright + colors.magenta);
        log('Testing Calendar Settings → Public Booking Integration', colors.magenta);

        // Test sample data
        this.userId = '507f1f77bcf86cd799439011'; // Sample user ID
        this.meetingTypeId = '507f1f77bcf86cd799439012'; // Sample meeting type ID
        this.authToken = 'sample_token'; // We'll test public endpoints mainly

        const tests = [
            { name: 'Calendar Settings API', fn: () => this.testCalendarSettingsAPI() },
            { name: 'Public Calendar Settings API', fn: () => this.testPublicCalendarSettingsAPI() },
            { name: 'Meeting Type API', fn: () => this.testMeetingTypeAPI() },
            { name: 'Timezone API', fn: () => this.testTimezoneAPI() },
            { name: 'Available Times Integration', fn: () => this.testAvailableTimesIntegration() },
            { name: 'Public Booking Flow', fn: () => this.testPublicBookingFlow() }
        ];

        let passed = 0;
        let failed = 0;

        for (const test of tests) {
            const result = await this.runTest(test.name, test.fn);
            if (result) passed++;
            else failed++;

            await delay(500); // Small delay between tests
        }

        // Print summary
        log('\n📊 INTEGRATION TEST SUMMARY', colors.bright + colors.yellow);
        log('=' * 50, colors.yellow);
        log(`✅ Tests Passed: ${passed}`, colors.green);
        log(`❌ Tests Failed: ${failed}`, colors.red);
        log(`🎯 Success Rate: ${Math.round((passed / (passed + failed)) * 100)}%`, colors.cyan);

        if (failed === 0) {
            log('\n🎉 ALL TESTS PASSED! Integration is working correctly.', colors.bright + colors.green);
            log('✅ Calendar Settings → Public Booking integration is COMPLETE', colors.green);
        } else {
            log('\n⚠️  Some tests failed. Please check the issues above.', colors.yellow);
        }

        // Detailed results
        log('\n📋 Detailed Results:', colors.blue);
        this.testResults.forEach(result => {
            const status = result.status === 'PASSED' ? '✅' : '❌';
            log(`${status} ${result.test} (${result.duration}ms)`, result.status === 'PASSED' ? colors.green : colors.red);
            if (result.error) {
                log(`    Error: ${result.error}`, colors.red);
            }
        });
    }
}

// Health check first
async function healthCheck() {
    try {
        log('🏥 Performing health check...', colors.cyan);
        const response = await axios.get(`${BASE_URL}/health`);
        log(`✅ Backend server is healthy (${response.status})`, colors.green);
        return true;
    } catch (error) {
        log(`❌ Backend server health check failed: ${error.message}`, colors.red);
        log('🔧 Please ensure the backend server is running on port 5000', colors.yellow);
        return false;
    }
}

// Main execution
async function main() {
    log('🎯 CALENDAR SETTINGS ↔ PUBLIC BOOKING INTEGRATION TEST', colors.bright + colors.magenta);
    log('Testing complete integration between Calendar Settings and Public Booking', colors.magenta);
    log('This test verifies that public booking uses organizer settings exclusively', colors.magenta);

    const isHealthy = await healthCheck();
    if (!isHealthy) {
        process.exit(1);
    }

    const tester = new IntegrationTester();
    await tester.testIntegrationEndToEnd();

    log('\n🎊 Integration test completed!', colors.bright + colors.cyan);
}

if (require.main === module) {
    main().catch(error => {
        log(`💥 Test runner crashed: ${error.message}`, colors.red);
        process.exit(1);
    });
}

module.exports = { IntegrationTester };
