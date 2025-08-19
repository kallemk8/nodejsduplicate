/**
 * Quick test for the fixed calendar settings API endpoints
 */

const axios = require('axios');

const API_BASE = 'http://localhost:5000/api/v1/calendar-settings';

// Test the previously failing endpoints
async function testEndpoints() {
    console.log('🧪 Testing Calendar Settings API Endpoints...\n');

    try {
        // Test blocked dates endpoint
        console.log('📅 Testing GET /blocked-dates...');
        const blockedDatesResponse = await axios.get(`${API_BASE}/blocked-dates`, {
            headers: {
                'Authorization': 'Bearer dummy-token-for-test'
            }
        }).catch(err => {
            console.log('Response status:', err.response?.status);
            console.log('Response message:', err.response?.data?.message);
            return err.response;
        });

        if (blockedDatesResponse?.status === 404 && blockedDatesResponse?.data?.message === 'Route not found') {
            console.log('❌ Still getting "Route not found" for blocked-dates');
        } else {
            console.log('✅ Blocked dates endpoint is responding (status:', blockedDatesResponse?.status, ')');
        }

        // Test timezones endpoint
        console.log('\n🌍 Testing GET /timezones...');
        const timezonesResponse = await axios.get(`${API_BASE}/timezones`).catch(err => {
            console.log('Response status:', err.response?.status);
            console.log('Response message:', err.response?.data?.message);
            return err.response;
        });

        if (timezonesResponse?.status === 404 && timezonesResponse?.data?.message === 'Route not found') {
            console.log('❌ Still getting "Route not found" for timezones');
        } else {
            console.log('✅ Timezones endpoint is responding (status:', timezonesResponse?.status, ')');
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Run the test if server is accessible
testEndpoints();
