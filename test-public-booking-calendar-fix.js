/**
 * Test Public Booking Calendar Invitations
 * Run this after fixing the routes to test calendar invitations
 */

const axios = require('axios');

async function testPublicBookingCalendarInvitations() {
    console.log('🧪 Testing Public Booking Calendar Invitations');
    console.log('===============================================');

    try {
        // Replace these with actual values from your system
        const API_BASE_URL = 'http://localhost:5000/api/v1';
        const MEETING_TYPE_ID = '6762f7014a1a57df33e4e98b'; // Replace with actual meeting type ID
        
        const bookingData = {
            date: '2025-07-29', // Tomorrow
            time: '14:00',
            timezone: 'America/New_York',
            guestInfo: {
                name: 'Test Customer',
                email: 'kandulanaveennaidu017@gmail.com', // YOUR REAL EMAIL
                phone: '+1234567890',
                message: 'Testing calendar invitations from public booking'
            }
        };

        console.log('📧 Booking with real email:', bookingData.guestInfo.email);
        console.log('📅 Meeting Type ID:', MEETING_TYPE_ID);
        
        const response = await axios.post(
            `${API_BASE_URL}/meetings/public/${MEETING_TYPE_ID}/bookings`,
            bookingData,
            {
                headers: {
                    'Content-Type': 'application/json'
                }
            }
        );

        console.log('✅ Booking successful!');
        console.log('📧 Check your email for calendar invitation!');
        console.log('📊 Response:', response.data);

    } catch (error) {
        console.error('❌ Test failed:', error.response?.data || error.message);
    }
}

testPublicBookingCalendarInvitations();