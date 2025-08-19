/**
 * Test API Call - Direct Backend Test
 * Use this to test the backend without the frontend
 */

const axios = require('axios');

async function testDirectAPI() {
    try {
        const response = await axios.post('http://localhost:5000/api/v1/booking', {
            organizerId: "6762f6c8c7bdf5e8aaa3fe8e", // Replace with actual organizer ID
            meetingTypeId: "6762f7014a1a57df33e4e98b", // Replace with actual meeting type ID
            startTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
            timezone: "America/New_York",
            guestName: "API Test Customer",
            guestEmail: "kandulanaveennaidu017@gmail.com", // YOUR REAL EMAIL
            guestPhone: "+1234567890",
            guestMessage: "Direct API test booking"
        }, {
            headers: {
                'Content-Type': 'application/json'
            }
        });

        console.log('✅ API Test Response:', response.data);
        console.log('📧 Check your email for calendar invitation!');
    } catch (error) {
        console.error('❌ API Test Failed:', error.response?.data || error.message);
    }
}

testDirectAPI();