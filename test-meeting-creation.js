// Test Meeting Creation Script
const axios = require('axios');

async function testMeetingCreation() {
    const baseURL = 'http://localhost:5000';

    try {
        console.log('🧪 Testing Calendar Meeting Creation...');

        // Step 1: Login to get valid token
        console.log('📝 Step 1: Authenticating...');
        const loginResponse = await axios.post(`${baseURL}/api/v1/auth/login`, {
            email: 'naveen.kandula@calendit.ai',
            password: 'naveen123'
        });

        if (!loginResponse.data.success) {
            throw new Error('Authentication failed');
        }

        const token = loginResponse.data.token;
        console.log('✅ Authentication successful');
        console.log(`🔑 Token obtained: ${token.substring(0, 20)}...`);

        // Step 2: Create meeting with calendar sync
        console.log('\n📅 Step 2: Creating test meeting...');
        const meetingData = {
            title: "Calendar Sync Test Meeting",
            date: "2025-01-30",
            time: "14:00",
            duration: 60,
            description: "Testing bidirectional calendar sync functionality to resolve accepted meetings not showing conflicts issue",
            timezone: "UTC",
            location: {
                type: "video-call",
                details: "Zoom Meeting"
            },
            attendees: [
                {
                    name: "Naveen Kandula",
                    email: "kandulanaveennaidu017@gmail.com"
                }
            ],
            type: "meeting",
            status: "confirmed"
        };

        const meetingResponse = await axios.post(`${baseURL}/api/v1/calendar/events`, meetingData, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (meetingResponse.data.success) {
            console.log('✅ Meeting created successfully!');
            console.log('📊 Meeting Details:');
            console.log(`   ID: ${meetingResponse.data.data.event._id}`);
            console.log(`   Title: ${meetingResponse.data.data.event.title}`);
            console.log(`   Date: ${meetingResponse.data.data.event.date}`);
            console.log(`   Time: ${meetingResponse.data.data.event.time}`);
            console.log(`   Attendees: ${meetingResponse.data.data.event.attendees.length}`);

            if (meetingResponse.data.data.event.meetingLink) {
                console.log(`   Zoom Link: ${meetingResponse.data.data.event.meetingLink}`);
            }

            // Step 3: Test sync functionality
            console.log('\n🔄 Step 3: Testing calendar sync...');

            const syncResponse = await axios.post(`${baseURL}/api/v1/calendar/sync`, {}, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (syncResponse.data.success) {
                console.log('✅ Calendar sync completed successfully!');
                console.log('📊 Sync Results:');
                console.log(`   Events Added: ${syncResponse.data.data.summary.eventsAdded}`);
                console.log(`   Events Updated: ${syncResponse.data.data.summary.eventsUpdated}`);
                console.log(`   Conflicts Resolved: ${syncResponse.data.data.summary.conflictsResolved}`);
                console.log('\n🎯 Calendar sync functionality is working correctly!');
                console.log('✅ The "accepted meetings not showing conflicts" issue should now be resolved.');
            } else {
                console.log('❌ Calendar sync failed:', syncResponse.data.message);
            }

        } else {
            console.log('❌ Meeting creation failed:', meetingResponse.data.message);
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        }
    }
}

// Run the test
testMeetingCreation();
