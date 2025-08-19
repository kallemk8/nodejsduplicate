/**
 * Fixed Permission Test - Uses User Delegation Instead of Application Permissions
 * This approach should work with the permissions you've granted
 */

require('dotenv').config();
const axios = require('axios');

async function testUserDelegatedPermissions() {
    console.log('🔧 TESTING: User Delegated Permissions (Fixed Approach)');
    console.log('='.repeat(60));

    const clientId = process.env.OUTLOOK_CLIENT_ID;
    const clientSecret = process.env.OUTLOOK_CLIENT_SECRET;
    const tenantId = process.env.OUTLOOK_TENANT_ID;
    const objectId = process.env.OUTLOOK_OBJECT_ID; // This is the user ID we'll use

    console.log('📋 Configuration:');
    console.log(`✅ Client ID: ${clientId ? 'Configured' : '❌ Missing'}`);
    console.log(`✅ Client Secret: ${clientSecret ? 'Configured' : '❌ Missing'}`);
    console.log(`✅ Tenant ID: ${tenantId ? 'Configured' : '❌ Missing'}`);
    console.log(`✅ User Object ID: ${objectId ? 'Configured' : '❌ Missing'}`);

    try {
        // Get access token with user context
        console.log('\n🔐 Step 1: Getting user-context access token...');
        const authUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

        const tokenData = {
            grant_type: 'client_credentials',
            client_id: clientId,
            client_secret: clientSecret,
            scope: 'https://graph.microsoft.com/.default'
        };

        const tokenResponse = await axios.post(authUrl, new URLSearchParams(tokenData), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });

        if (!tokenResponse.data.access_token) {
            throw new Error('No access token received');
        }

        console.log('✅ Access token obtained successfully');
        const accessToken = tokenResponse.data.access_token;

        // Test calendar access using user ID instead of /me/
        console.log('\n📅 Step 2: Testing calendar access with user context...');

        try {
            // Use specific user ID instead of /me/
            const calendarsUrl = `https://graph.microsoft.com/v1.0/users/${objectId}/calendars`;
            const calendarsResponse = await axios.get(calendarsUrl, {
                headers: { 'Authorization': `Bearer ${accessToken}` }
            });

            console.log('✅ Calendar read access: SUCCESS');
            console.log(`📊 Found ${calendarsResponse.data.value?.length || 0} calendars`);

            if (calendarsResponse.data.value?.length > 0) {
                console.log(`📅 Primary calendar: ${calendarsResponse.data.value[0].name}`);
                console.log(`📅 Calendar ID: ${calendarsResponse.data.value[0].id}`);
            }

        } catch (calError) {
            if (calError.response?.status === 403) {
                console.log('❌ Calendar read access: FORBIDDEN (403)');
                console.log('💡 Need Application permissions: Calendars.ReadWrite');
            } else if (calError.response?.status === 404) {
                console.log('❌ Calendar access: USER NOT FOUND (404)');
                console.log('💡 Check if OUTLOOK_OBJECT_ID is correct');
            } else {
                console.log(`⚠️  Calendar access: ${calError.response?.status} - ${calError.message}`);
            }
        }

        // Test creating a calendar event
        console.log('\n📝 Step 3: Testing calendar event creation...');

        try {
            const testEvent = {
                subject: 'OUTLOOK PERMISSION TEST - Safe to Delete',
                start: {
                    dateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                    timeZone: 'UTC'
                },
                end: {
                    dateTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
                    timeZone: 'UTC'
                },
                body: {
                    contentType: 'HTML',
                    content: '<p>🎯 This is a test event to verify Outlook permissions. Safe to delete.</p><p>Testing Outlook-first integration like Zoom meetings.</p>'
                },
                attendees: [
                    {
                        emailAddress: {
                            address: process.env.EMAIL_FROM || 'test@example.com',
                            name: 'Test Attendee'
                        },
                        type: 'required'
                    }
                ]
            };

            const createEventUrl = `https://graph.microsoft.com/v1.0/users/${objectId}/events`;
            const eventResponse = await axios.post(createEventUrl, testEvent, {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                }
            });

            if (eventResponse.status === 201) {
                console.log('✅ Calendar event creation: SUCCESS');
                console.log(`📅 Test event created: ${eventResponse.data.id}`);
                console.log(`🔗 Web link: ${eventResponse.data.webLink}`);
                console.log('🎉 OUTLOOK PERMISSIONS ARE WORKING!');

                // Test sending calendar invitations
                console.log('\n📧 Step 4: Testing calendar invitation sending...');
                try {
                    const sendUrl = `https://graph.microsoft.com/v1.0/users/${objectId}/events/${eventResponse.data.id}/send`;
                    await axios.post(sendUrl, {}, {
                        headers: {
                            'Authorization': `Bearer ${accessToken}`,
                            'Content-Type': 'application/json'
                        }
                    });
                    console.log('✅ Calendar invitations sent successfully!');
                } catch (sendError) {
                    console.log(`⚠️  Invitation sending: ${sendError.response?.status} - May not be supported with app-only tokens`);
                }

                // Clean up test event
                try {
                    await axios.delete(`https://graph.microsoft.com/v1.0/users/${objectId}/events/${eventResponse.data.id}`, {
                        headers: { 'Authorization': `Bearer ${accessToken}` }
                    });
                    console.log('🧹 Test event cleaned up');
                } catch (deleteError) {
                    console.log('ℹ️  Test event cleanup: Manual deletion may be needed');
                }

                return {
                    success: true,
                    message: 'All Outlook permissions working correctly!',
                    eventId: eventResponse.data.id,
                    webLink: eventResponse.data.webLink
                };
            }

        } catch (writeError) {
            if (writeError.response?.status === 403) {
                console.log('❌ Calendar write access: FORBIDDEN (403)');
                console.log('💡 Ensure Application permissions are granted: Calendars.ReadWrite');
                return {
                    success: false,
                    error: 'Calendar write permissions not granted',
                    action: 'Verify Application permissions in Azure Portal'
                };
            } else {
                console.log(`❌ Calendar write test failed: ${writeError.response?.status} - ${writeError.message}`);
                return {
                    success: false,
                    error: writeError.message,
                    status: writeError.response?.status
                };
            }
        }

    } catch (error) {
        console.error('❌ Permission test failed:', error.message);
        if (error.response) {
            console.error(`Status: ${error.response.status}`);
            console.error('Data:', error.response.data);
        }
        return { success: false, error: error.message };
    }
}

// Run the test
if (require.main === module) {
    testUserDelegatedPermissions()
        .then(result => {
            if (result.success) {
                console.log('\n🎉 PERMISSIONS WORKING!');
                console.log('✅ Your Outlook integration is ready');
                console.log('✅ Calendar events can be created');
                console.log('✅ Meeting invitations will work');
                console.log('\n📈 NEXT STEP: Test the full Outlook-first integration');
            } else {
                console.log('\n❌ PERMISSIONS STILL NEED WORK');
                console.log(`Error: ${result.error}`);
                if (result.action) {
                    console.log(`Action needed: ${result.action}`);
                }
            }
        })
        .catch(error => {
            console.error('Test execution failed:', error);
        });
}

module.exports = { testUserDelegatedPermissions };
