const fetch = require('node-fetch');

const testAPI = async () => {
    console.log('🧪 Testing Calendar Settings API with valid user ID...');
    
    const userId = '6888b0da04794ba9e311d983'; // Valid user ID from database
    const date = '2025-07-31';
    const timezone = 'America/New_York';
    
    console.log('🔗 Testing parameters:');
    console.log(`   - userId: ${userId}`);
    console.log(`   - date: ${date}`);
    console.log(`   - timezone: ${timezone}`);
    
    try {
        // Test the available-slots endpoint
        const params = new URLSearchParams({
            userId,
            date,
            timezone,
            duration: '30'
        });
        
        const url = `http://localhost:5000/api/v1/calendar-settings/available-slots?${params}`;
        console.log(`🌐 Testing URL: ${url}`);
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            }
        });
        
        const result = await response.json();
        
        console.log('📊 API Response:');
        console.log(JSON.stringify(result, null, 2));
        
        if (result.success) {
            console.log('✅ API call successful!');
            const slots = result.data?.availableSlots || result.data || [];
            console.log(`📅 Found ${slots.length} available slots`);
            
            if (slots.length > 0) {
                console.log('🕒 First 3 slots:');
                slots.slice(0, 3).forEach(slot => {
                    console.log(`   - ${slot.time || slot} (${slot.displayTime || 'N/A'})`);
                });
            }
        } else {
            console.log('❌ API call failed');
            console.log('🔍 Error details:', result.message, result.errors);
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
    
    // Also test the public endpoint
    try {
        console.log('\n🧪 Testing public calendar settings endpoint...');
        const publicUrl = `http://localhost:5000/api/v1/calendar-settings/public?userId=${userId}`;
        console.log(`🌐 Public URL: ${publicUrl}`);
        
        const response = await fetch(publicUrl, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            }
        });
        
        const result = await response.json();
        
        console.log('📊 Public API Response:');
        console.log(JSON.stringify(result, null, 2));
        
        if (result.success) {
            console.log('✅ Public API call successful!');
        } else {
            console.log('❌ Public API call failed');
        }
        
    } catch (error) {
        console.error('❌ Public API test failed:', error.message);
    }
};

testAPI();
