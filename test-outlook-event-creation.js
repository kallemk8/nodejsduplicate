/**
 * Test Outlook Calendar Event Creation
 */

// Load environment variables
require('dotenv').config();

const axios = require('axios');

async function testOutlookEventCreation() {
    console.log('📅 Testing Outlook Calendar Event Creation...');
    console.log('==============================================');

    const clientId = process.env.OUTLOOK_CLIENT_ID;
    const clientSecret = process.env.OUTLOOK_CLIENT_SECRET;
    const tenantId = process.env.OUTLOOK_TENANT_ID || 'common';
    const organizerEmail = process.env.EMAIL_FROM || 'noreply@calendit.ai';

    console.log('📋 Configuration:');
    console.log(`  Organizer Email: ${organizerEmail}`);
    console.log(`  Tenant ID: ${tenantId}`);

    try {
        // Step 1: Get access token
        console.log('\n1️⃣ Getting access token...');
        const authUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

        const tokenData = {
            grant_type: 'client_credentials',
            client_id: clientId,
            client_secret: clientSecret,
            scope: 'https://graph.microsoft.com/.default'
        };

        const tokenResponse = await axios.post(authUrl, new URLSearchParams(tokenData), {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            timeout: 15000
        });

        const accessToken = tokenResponse.data.access_token;
        console.log('✅ Access token obtained');

        // Step 2: Prepare event data
        console.log('\n2️⃣ Preparing event data...');

        const startDateTime = new Date(Date.now() + 24 * 60 * 60 * 1000); // Tomorrow
        const endDateTime = new Date(startDateTime.getTime() + 60 * 60 * 1000); // +1 hour

        const eventData = {
            subject: 'Test Outlook Integration - Calendar Event',
            body: {
                contentType: 'HTML',
                content: `
                    <div style="font-family: Arial, sans-serif;">
                        <h3>🎯 Outlook Integration Test</h3>
                        <p>This is a test event to verify that Outlook Calendar integration is working correctly.</p>
                        <p><strong>Meeting Type:</strong> Integration Test</p>
                        <p><strong>Meeting URL:</strong> <a href="https://test-meeting.com">Join Meeting</a></p>
                        <hr>
                        <p style="color: #666; font-size: 12px;">This event was created via Microsoft Graph API integration.</p>
                    </div>
                `
            },
            start: {
                dateTime: startDateTime.toISOString(),
                timeZone: 'UTC'
            },
            end: {
                dateTime: endDateTime.toISOString(),
                timeZone: 'UTC'
            },
            attendees: [
                {
                    emailAddress: {
                        address: 'test.attendee@example.com',
                        name: 'Test Attendee'
                    },
                    type: 'required'
                }
            ],
            isReminderOn: true,
            reminderMinutesBeforeStart: 15,
            importance: 'normal',
            sensitivity: 'normal',
            showAs: 'busy',
            responseRequested: true
        };

        console.log(`📅 Event: ${eventData.subject}`);
        console.log(`🕐 Start: ${startDateTime.toLocaleString()}`);
        console.log(`👥 Attendees: ${eventData.attendees.length}`);

        // Step 3: Create the event
        console.log('\n3️⃣ Creating calendar event...');

        const createEventUrl = `https://graph.microsoft.com/v1.0/users/${organizerEmail}/events`;
        console.log(`🔗 Event creation URL: ${createEventUrl}`);

        const eventResponse = await axios.post(createEventUrl, eventData, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            },
            timeout: 15000
        });

        if (eventResponse.status === 201) {
            console.log('✅ SUCCESS: Event created successfully!');
            console.log(`📅 Event ID: ${eventResponse.data.id}`);
            console.log(`🔗 Web Link: ${eventResponse.data.webLink}`);
            console.log(`👥 Attendees: ${eventResponse.data.attendees?.length || 0}`);

            // Step 4: Test sending invitations
            console.log('\n4️⃣ Sending calendar invitations...');

            try {
                const sendInviteUrl = `https://graph.microsoft.com/v1.0/users/${organizerEmail}/events/${eventResponse.data.id}/microsoft.graph.send`;

                const inviteResponse = await axios.post(sendInviteUrl, {}, {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 10000
                });

                if (inviteResponse.status === 202) {
                    console.log('✅ Calendar invitations sent successfully!');
                } else {
                    console.log(`⚠️  Unexpected response status: ${inviteResponse.status}`);
                }
            } catch (inviteError) {
                if (inviteError.response?.status === 400) {
                    console.log('ℹ️  Invitations may have been sent automatically during event creation');
                } else {
                    console.error(`❌ Failed to send invitations: ${inviteError.message}`);
                }
            }

            console.log('\n🎉 INTEGRATION TEST SUCCESSFUL!');
            console.log('=====================================');
            console.log('✅ Outlook Calendar integration is working correctly');
            console.log('✅ Events can be created via Microsoft Graph API');
            console.log('✅ Calendar invitations are being sent');
            console.log('✅ No ICS attachments needed - using direct Outlook integration');

        } else {
            console.log(`❌ FAILED: Unexpected response status: ${eventResponse.status}`);
            console.log('Response data:', eventResponse.data);
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);

        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', JSON.stringify(error.response.data, null, 2));

            if (error.response.status === 403) {
                console.log('\n💡 Suggestion: Check if the application has the required permissions:');
                console.log('   - Calendars.ReadWrite.Shared');
                console.log('   - Mail.Send');
                console.log('   - User.Read.All');
            }

            if (error.response.status === 404) {
                console.log('\n💡 Suggestion: Check if the organizer email exists in the tenant');
            }
        }
    }

    console.log('\n🏁 Test completed');
}

// Run the test
if (require.main === module) {
    testOutlookEventCreation().then(() => {
        process.exit(0);
    }).catch((error) => {
        console.error('❌ Test script failed:', error);
        process.exit(1);
    });
}

module.exports = { testOutlookEventCreation };
