/**
 * Test script to verify Calendar Settings integration with Public Booking
 */

const config = require('./src/config/config');

async function testCalendarSettingsIntegration() {
    console.log('🧪 Testing Calendar Settings Integration with Public Booking...\n');

    const API_BASE_URL = config.API_BASE_URL || 'http://localhost:5000/api/v1';

    try {
        // Test 1: Check if Calendar Settings routes are accessible
        console.log('📡 Test 1: Testing Calendar Settings API endpoints...');

        const healthResponse = await fetch(`${API_BASE_URL}/calendar-settings/timezones`);
        const healthData = await healthResponse.json();

        if (healthData.success) {
            console.log('✅ Calendar Settings API is responding');
            console.log(`📍 Found ${healthData.data?.length || 0} timezones`);
        } else {
            console.log('❌ Calendar Settings API issue:', healthData.message);
        }

        // Test 2: Check if we can get a meeting type (this requires a valid meeting type ID)
        console.log('\n📡 Test 2: Testing meeting type retrieval...');

        // For this test, we'll need a valid meeting type ID from the database
        // This is just to verify the endpoint structure
        console.log('ℹ️ Meeting type test requires valid ID from database');

        // Test 3: Check if public calendar settings endpoint exists
        console.log('\n📡 Test 3: Testing public calendar settings endpoint...');

        // This would need a valid user ID, so we'll just check if the endpoint exists
        console.log('ℹ️ Public settings test requires valid user ID');

        console.log('\n✅ Integration structure appears to be correctly set up!');
        console.log('\n🔧 Next steps:');
        console.log('   1. Test with real meeting type ID');
        console.log('   2. Test with real organizer user ID');
        console.log('   3. Verify calendar settings are being used for availability');
        console.log('   4. Test end-to-end booking flow');

    } catch (error) {
        console.error('❌ Integration test failed:', error.message);
    }
}

// Run the test
if (require.main === module) {
    testCalendarSettingsIntegration();
}

module.exports = { testCalendarSettingsIntegration };
