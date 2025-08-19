/**
 * Test Azure AD Permissions After Configuration
 * Run this AFTER configuring permissions in Azure Portal
 */

require('dotenv').config();
const axios = require('axios');

async function testPermissionsFix() {
    console.log('🔧 TESTING: Azure AD Permissions Fix');
    console.log('='.repeat(50));

    const clientId = process.env.OUTLOOK_CLIENT_ID;
    const clientSecret = process.env.OUTLOOK_CLIENT_SECRET;
    const tenantId = process.env.OUTLOOK_TENANT_ID;

    console.log('📋 Credentials Check:');
    console.log(`✅ Client ID: ${clientId ? 'Configured' : '❌ Missing'}`);
    console.log(`✅ Client Secret: ${clientSecret ? 'Configured' : '❌ Missing'}`);
    console.log(`✅ Tenant ID: ${tenantId ? 'Configured' : '❌ Missing'}`);

    try {
        // Get access token
        console.log('\n🔐 Step 1: Getting access token...');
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

        // Test calendar permissions
        console.log('\n📅 Step 2: Testing calendar permissions...');

        // Test 1: List calendars
        try {
            const calendarsUrl = 'https://graph.microsoft.com/v1.0/me/calendars';
            const calendarsResponse = await axios.get(calendarsUrl, {
                headers: { 'Authorization': `Bearer ${accessToken}` }
            });

            console.log('✅ Calendar read access: SUCCESS');
            console.log(`📊 Found ${calendarsResponse.data.value?.length || 0} calendars`);

        } catch (calError) {
            if (calError.response?.status === 403) {
                console.log('❌ Calendar read access: FORBIDDEN (403)');
                console.log('💡 Need to grant admin consent for Calendars.ReadWrite permission');
            } else {
                console.log(`⚠️  Calendar access: ${calError.response?.status} - ${calError.message}`);
            }
        }

        // Test 2: Create a test calendar event
        console.log('\n📝 Step 3: Testing calendar write permissions...');

        try {
            const testEvent = {
                subject: 'PERMISSION TEST - Safe to Delete',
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
                    content: '<p>This is a test event to verify calendar permissions. Safe to delete.</p>'
                }
            };

            const createEventUrl = 'https://graph.microsoft.com/v1.0/me/events';
            const eventResponse = await axios.post(createEventUrl, testEvent, {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                }
            });

            if (eventResponse.status === 201) {
                console.log('✅ Calendar write access: SUCCESS');
                console.log(`📅 Test event created: ${eventResponse.data.id}`);
                console.log('🎉 CALENDAR PERMISSIONS ARE WORKING!');

                // Clean up test event
                try {
                    await axios.delete(`https://graph.microsoft.com/v1.0/me/events/${eventResponse.data.id}`, {
                        headers: { 'Authorization': `Bearer ${accessToken}` }
                    });
                    console.log('🧹 Test event cleaned up');
                } catch (deleteError) {
                    console.log('ℹ️  Test event cleanup: Manual deletion may be needed');
                }

                return { success: true, message: 'All permissions working correctly!' };
            }

        } catch (writeError) {
            if (writeError.response?.status === 403) {
                console.log('❌ Calendar write access: FORBIDDEN (403)');
                console.log('💡 Admin consent required for Calendars.ReadWrite');
                return {
                    success: false,
                    error: 'Calendar write permissions not granted',
                    action: 'Grant admin consent in Azure Portal'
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
    testPermissionsFix()
        .then(result => {
            if (result.success) {
                console.log('\n🎉 PERMISSIONS FIX: SUCCESS!');
                console.log('✅ Your Outlook integration is ready to use');
                console.log('✅ Calendar events can be created');
                console.log('✅ Meeting invitations will work');
            } else {
                console.log('\n❌ PERMISSIONS FIX: Still needs work');
                console.log(`Error: ${result.error}`);
                if (result.action) {
                    console.log(`Action needed: ${result.action}`);
                }
                console.log('\n📋 CHECKLIST:');
                console.log('1. ✅ Go to Azure Portal');
                console.log('2. ✅ Find your app registration');
                console.log('3. ✅ Add API permissions');
                console.log('4. ❌ Grant admin consent (THIS IS CRITICAL)');
                console.log('5. ❌ Wait 5-10 minutes for propagation');
            }
        })
        .catch(error => {
            console.error('Test execution failed:', error);
        });
}

module.exports = { testPermissionsFix };
