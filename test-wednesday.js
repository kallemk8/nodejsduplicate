const fetch = require('node-fetch');

const testAPIWithWednesday = async () => {
    console.log('🧪 Testing API with Wednesday (which is enabled)...');
    
    const userId = '6888b0da04794ba9e311d983';
    const date = '2025-07-30'; // Today (Wednesday)
    const timezone = 'America/New_York';
    
    console.log('🔗 Testing parameters:');
    console.log(`   - userId: ${userId}`);
    console.log(`   - date: ${date} (Wednesday - should be enabled)`);
    console.log(`   - timezone: ${timezone}`);
    
    try {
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
            const slots = result.data?.availableSlots || [];
            console.log(`📅 Found ${slots.length} available slots`);
            
            if (slots.length > 0) {
                console.log('🕒 All slots:');
                slots.forEach(slot => {
                    console.log(`   - ${slot.time} → ${slot.displayTime}`);
                    if (slot.debug) {
                        console.log(`     Debug: ${slot.debug.convertedTime}`);
                    }
                });
                
                // Check if time display is correct
                const firstSlot = slots[0];
                if (firstSlot.time === '09:00' && firstSlot.displayTime.includes('9:')) {
                    console.log('✅ Time display looks correct!');
                } else {
                    console.log('❌ Time display still has issues');
                }
            }
        } else {
            console.log('❌ API call failed');
            console.log('🔍 Error details:', result.message, result.error);
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
};

testAPIWithWednesday();
