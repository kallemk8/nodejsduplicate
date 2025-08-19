/**
 * QUICK INTEGRATION TEST
 * Tests the Calendar Settings → Public Booking integration with proper data
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api/v1';

// Test credentials and IDs
const TEST_USER = {
    email: 'test@calendit.ai',
    password: 'Test123!'
};

let authToken = null;
let userId = null;
let meetingTypeId = null;

async function login() {
    try {
        console.log('🔐 Logging in...');
        const response = await axios.post(`${BASE_URL}/auth/login`, TEST_USER);

        if (response.data.success) {
            authToken = response.data.data.token;
            userId = response.data.data.user._id;
            console.log(`✅ Logged in as ${response.data.data.user.email}`);
            console.log(`👤 User ID: ${userId}`);
            return true;
        }
        return false;
    } catch (error) {
        console.log('❌ Login failed, will create test user...');
        return false;
    }
}

async function createTestUser() {
    try {
        console.log('👤 Creating test user...');
        const response = await axios.post(`${BASE_URL}/auth/register`, {
            name: 'Test User',
            email: TEST_USER.email,
            password: TEST_USER.password
        });

        if (response.data.success) {
            authToken = response.data.data.token;
            userId = response.data.data.user._id;
            console.log(`✅ Test user created: ${response.data.data.user.email}`);
            return true;
        }
        return false;
    } catch (error) {
        console.log('❌ Failed to create test user:', error.response?.data?.message || error.message);
        return false;
    }
}

async function createTestMeetingType() {
    try {
        console.log('📅 Creating test meeting type...');
        const response = await axios.post(`${BASE_URL}/meeting-types`, {
            title: 'Integration Test Meeting',
            description: 'Test meeting for Calendar Settings integration',
            duration: 30,
            bufferTime: 5,
            isActive: true,
            availability: {
                type: 'recurring',
                schedule: [
                    {
                        day: 'monday',
                        startTime: '09:00',
                        endTime: '17:00'
                    },
                    {
                        day: 'tuesday',
                        startTime: '09:00',
                        endTime: '17:00'
                    }
                ]
            }
        }, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.data.success || response.data._id) {
            meetingTypeId = response.data._id || response.data.data._id;
            console.log(`✅ Meeting type created: ${meetingTypeId}`);
            return true;
        }
        return false;
    } catch (error) {
        console.log('❌ Failed to create meeting type:', error.response?.data?.message || error.message);
        return false;
    }
}

async function testTimezoneAPI() {
    try {
        console.log('\n🌍 Testing Timezone API...');
        const response = await axios.get(`${BASE_URL}/timezones`);

        if (response.data.success && response.data.data) {
            console.log(`✅ Timezone API working - ${response.data.data.all?.length || 0} timezones available`);
            return true;
        }
        console.log('❌ Timezone API returned unexpected format');
        return false;
    } catch (error) {
        console.log('❌ Timezone API failed:', error.message);
        return false;
    }
}

async function testCalendarSettings() {
    try {
        console.log('\n⚙️  Testing Calendar Settings...');

        // First, try to get existing settings
        let response = await axios.get(`${BASE_URL}/calendar-settings`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.status === 200) {
            console.log('✅ Calendar Settings API working');
            return true;
        }

        return false;
    } catch (error) {
        // If no settings exist, create default ones
        if (error.response?.status === 404) {
            console.log('📝 Creating default calendar settings...');
            try {
                const createResponse = await axios.post(`${BASE_URL}/calendar-settings`, {
                    timeZone: 'America/New_York',
                    workingHours: {
                        monday: { enabled: true, start: '09:00', end: '17:00' },
                        tuesday: { enabled: true, start: '09:00', end: '17:00' },
                        wednesday: { enabled: true, start: '09:00', end: '17:00' },
                        thursday: { enabled: true, start: '09:00', end: '17:00' },
                        friday: { enabled: true, start: '09:00', end: '17:00' }
                    },
                    bufferTime: 5,
                    meetingTypeId: meetingTypeId
                }, {
                    headers: { 'Authorization': `Bearer ${authToken}` }
                });

                if (createResponse.status === 201 || createResponse.status === 200) {
                    console.log('✅ Calendar Settings created and working');
                    return true;
                }
            } catch (createError) {
                console.log('❌ Failed to create Calendar Settings:', createError.response?.data?.message || createError.message);
            }
        } else {
            console.log('❌ Calendar Settings API failed:', error.response?.data?.message || error.message);
        }
        return false;
    }
}

async function testPublicCalendarSettings() {
    try {
        console.log('\n🌐 Testing Public Calendar Settings...');
        const response = await axios.get(`${BASE_URL}/calendar-settings/public`, {
            params: { userId, meetingTypeId }
        });

        if (response.status === 200 && response.data) {
            console.log('✅ Public Calendar Settings API working');
            console.log(`   Timezone: ${response.data.timeZone || 'Not set'}`);
            console.log(`   Working hours configured: ${Object.keys(response.data.workingHours || {}).length} days`);
            return true;
        }
        return false;
    } catch (error) {
        console.log('❌ Public Calendar Settings failed:', error.response?.data?.message || error.message);
        return false;
    }
}

async function testPublicBookingFlow() {
    try {
        console.log('\n📅 Testing Public Booking Flow...');

        // Test available slots
        const today = new Date();
        const testDate = new Date(today.getTime() + (24 * 60 * 60 * 1000)); // Tomorrow
        const dateStr = testDate.toISOString().split('T')[0];

        const response = await axios.get(`${BASE_URL}/calendar-settings/available-slots`, {
            params: {
                userId,
                meetingTypeId,
                date: dateStr,
                timezone: 'America/New_York'
            }
        });

        if (response.status === 200) {
            console.log(`✅ Available slots API working - ${response.data.availableSlots?.length || 0} slots found`);
            return true;
        }
        return false;
    } catch (error) {
        console.log('❌ Public Booking Flow failed:', error.response?.data?.message || error.message);
        return false;
    }
}

async function testMeetingTypeAPI() {
    try {
        console.log('\n📋 Testing Meeting Type API...');
        const response = await axios.get(`${BASE_URL}/meeting-types/${meetingTypeId}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.status === 200 && response.data) {
            console.log('✅ Meeting Type API working');
            console.log(`   Title: ${response.data.title}`);
            console.log(`   Duration: ${response.data.duration} minutes`);
            return true;
        }
        return false;
    } catch (error) {
        console.log('❌ Meeting Type API failed:', error.response?.data?.message || error.message);
        return false;
    }
}

async function testAvailableTimesIntegration() {
    try {
        console.log('\n⏰ Testing Available Times Integration...');

        const today = new Date();
        const testDate = new Date(today.getTime() + (24 * 60 * 60 * 1000));
        const dateStr = testDate.toISOString().split('T')[0];

        const response = await axios.get(`${BASE_URL}/meetings/public/${meetingTypeId}/available-times`, {
            params: {
                date: dateStr,
                timezone: 'America/New_York'
            }
        });

        if (response.status === 200) {
            console.log('✅ Available Times Integration working');
            console.log(`   Available slots: ${response.data.availableSlots?.length || 0}`);

            if (response.data.settings) {
                console.log('✅ Using Calendar Settings data');
            } else {
                console.log('⚠️  May not be using Calendar Settings');
            }
            return true;
        }
        return false;
    } catch (error) {
        console.log('❌ Available Times Integration failed:', error.response?.data?.message || error.message);
        return false;
    }
}

async function runCompleteTest() {
    console.log('🎯 CALENDAR SETTINGS ↔ PUBLIC BOOKING INTEGRATION TEST');
    console.log('=====================================================\n');

    // Step 1: Authentication
    let authenticated = await login();
    if (!authenticated) {
        authenticated = await createTestUser();
    }

    if (!authenticated) {
        console.log('❌ Could not authenticate. Test aborted.');
        process.exit(1);
    }

    // Step 2: Create test meeting type
    const meetingTypeCreated = await createTestMeetingType();
    if (!meetingTypeCreated) {
        console.log('❌ Could not create meeting type. Test aborted.');
        process.exit(1);
    }

    // Step 3: Run integration tests
    const tests = [
        { name: 'Timezone API', fn: testTimezoneAPI },
        { name: 'Calendar Settings', fn: testCalendarSettings },
        { name: 'Public Calendar Settings', fn: testPublicCalendarSettings },
        { name: 'Meeting Type API', fn: testMeetingTypeAPI },
        { name: 'Available Times Integration', fn: testAvailableTimesIntegration },
        { name: 'Public Booking Flow', fn: testPublicBookingFlow }
    ];

    let passed = 0;
    let failed = 0;

    for (const test of tests) {
        const result = await test.fn();
        if (result) passed++;
        else failed++;
    }

    // Results
    console.log('\n📊 INTEGRATION TEST RESULTS');
    console.log('============================');
    console.log(`✅ Tests Passed: ${passed}`);
    console.log(`❌ Tests Failed: ${failed}`);
    console.log(`🎯 Success Rate: ${Math.round((passed / (passed + failed)) * 100)}%`);

    if (failed === 0) {
        console.log('\n🎉 ALL TESTS PASSED! Calendar Settings → Public Booking integration is working!');
    } else {
        console.log('\n⚠️  Some tests failed. Check the issues above.');
    }

    console.log(`\n📋 Test completed with User ID: ${userId} and Meeting Type ID: ${meetingTypeId}`);
}

runCompleteTest().catch(console.error);
