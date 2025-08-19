/**
 * Step 1: Test Outlook Authentication with Your Specific Credentials
 * This will verify the credentials work before building the integration
 */

// Load environment variables
require('dotenv').config();

const axios = require('axios');

async function testOutlookCredentials() {
    console.log('🔐 STEP 1: Testing Outlook Credentials');
    console.log('====================================');

    const clientId = process.env.OUTLOOK_CLIENT_ID;
    const clientSecret = process.env.OUTLOOK_CLIENT_SECRET;
    const tenantId = process.env.OUTLOOK_TENANT_ID;
    const objectId = process.env.OUTLOOK_OBJECT_ID;

    console.log('📋 Using Your Credentials:');
    console.log(`  Client ID: ${clientId}`);
    console.log(`  Tenant ID: ${tenantId}`);
    console.log(`  Object ID: ${objectId}`);
    console.log(`  Client Secret: ${clientSecret ? '***configured***' : 'Missing'}`);

    try {
        // Test authentication
        console.log('\n🔗 Testing Microsoft Graph API authentication...');

        const authUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

        const tokenData = {
            grant_type: 'client_credentials',
            client_id: clientId,
            client_secret: clientSecret,
            scope: 'https://graph.microsoft.com/.default'
        };

        const response = await axios.post(authUrl, new URLSearchParams(tokenData), {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            timeout: 15000
        });

        if (response.status === 200 && response.data.access_token) {
            console.log('✅ SUCCESS: Authentication successful with your credentials!');
            console.log(`🔑 Token type: ${response.data.token_type}`);
            console.log(`⏰ Expires in: ${response.data.expires_in} seconds`);
            console.log(`🎯 Scope: ${response.data.scope || 'Default scope'}`);

            // Test basic Graph API access
            console.log('\n📊 Testing Graph API access...');

            const accessToken = response.data.access_token;

            // Try to get organization info
            try {
                const orgResponse = await axios.get('https://graph.microsoft.com/v1.0/organization', {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 10000
                });

                if (orgResponse.status === 200) {
                    console.log('✅ Organization access successful');
                    console.log(`🏢 Organization: ${orgResponse.data.value[0]?.displayName || 'Unknown'}`);
                }
            } catch (orgError) {
                console.log(`ℹ️  Organization access: ${orgError.response?.status} (this is normal for some tenants)`);
            }

            // Test calendar access with the service account
            console.log('\n📅 Testing calendar access...');

            try {
                // Try accessing calendars
                const calendarResponse = await axios.get('https://graph.microsoft.com/v1.0/me/calendars', {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 10000
                });

                if (calendarResponse.status === 200) {
                    console.log('✅ Calendar access successful!');
                    console.log(`📊 Available calendars: ${calendarResponse.data.value?.length || 0}`);

                    if (calendarResponse.data.value?.length > 0) {
                        console.log(`📅 Primary calendar: ${calendarResponse.data.value[0].name}`);
                    }
                }
            } catch (calendarError) {
                console.log(`⚠️  Calendar access: ${calendarError.response?.status} - ${calendarError.message}`);
                console.log('💡 This might require different permissions or user context');
            }

            return {
                success: true,
                accessToken: accessToken,
                message: 'Outlook credentials are working perfectly!'
            };

        } else {
            console.log('❌ FAILED: No access token received');
            return { success: false, message: 'Authentication failed' };
        }

    } catch (error) {
        console.error('❌ Authentication failed:', error.message);
        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        }
        return { success: false, error: error.message };
    }
}

// Run the test
if (require.main === module) {
    testOutlookCredentials().then((result) => {
        if (result.success) {
            console.log('\n🎉 STEP 1 COMPLETE: Your Outlook credentials are working!');
            console.log('✅ Ready to proceed with Step 2: Calendar Integration');
        } else {
            console.log('\n❌ STEP 1 FAILED: Need to fix credentials first');
        }
        process.exit(result.success ? 0 : 1);
    }).catch((error) => {
        console.error('❌ Step 1 failed:', error);
        process.exit(1);
    });
}

module.exports = { testOutlookCredentials };
