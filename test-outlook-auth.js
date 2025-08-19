/**
 * Simple Authentication Test for Outlook Calendar Integration
 */

// Load environment variables
require('dotenv').config();

const axios = require('axios');

async function testOutlookAuth() {
    console.log('🔐 Testing Outlook Authentication...');
    console.log('====================================');

    const clientId = process.env.OUTLOOK_CLIENT_ID;
    const clientSecret = process.env.OUTLOOK_CLIENT_SECRET;
    const tenantId = process.env.OUTLOOK_TENANT_ID || 'common';

    console.log('📋 Configuration:');
    console.log(`  Client ID: ${clientId ? clientId.substring(0, 8) + '...' : 'Not found'}`);
    console.log(`  Client Secret: ${clientSecret ? '***configured***' : 'Not found'}`);
    console.log(`  Tenant ID: ${tenantId}`);

    if (!clientId || !clientSecret) {
        console.log('❌ Missing Outlook credentials');
        return;
    }

    try {
        const authUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
        console.log(`\n🔗 Auth URL: ${authUrl}`);

        const tokenData = {
            grant_type: 'client_credentials',
            client_id: clientId,
            client_secret: clientSecret,
            scope: 'https://graph.microsoft.com/.default'
        };

        console.log('\n📡 Making token request...');
        const response = await axios.post(authUrl, new URLSearchParams(tokenData), {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            timeout: 15000
        });

        if (response.status === 200 && response.data.access_token) {
            console.log('✅ SUCCESS: Authentication successful!');
            console.log(`🔑 Token type: ${response.data.token_type}`);
            console.log(`⏰ Expires in: ${response.data.expires_in} seconds`);
            console.log(`🎯 Scope: ${response.data.scope}`);

            // Test a simple Graph API call
            console.log('\n📊 Testing Graph API call...');
            try {
                const testResponse = await axios.get('https://graph.microsoft.com/v1.0/me', {
                    headers: {
                        'Authorization': `Bearer ${response.data.access_token}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 10000
                });

                console.log('✅ Graph API call successful!');
                console.log(`👤 User: ${testResponse.data.displayName || 'Service Account'}`);
            } catch (apiError) {
                if (apiError.response?.status === 403) {
                    console.log('⚠️  Graph API call failed (403 Forbidden) - This is expected for service accounts');
                    console.log('✅ But authentication token is valid!');
                } else {
                    console.log(`⚠️  Graph API call failed: ${apiError.response?.status} - ${apiError.message}`);
                }
            }

        } else {
            console.log('❌ FAILED: No access token received');
            console.log('Response:', response.data);
        }

    } catch (error) {
        console.error('❌ Authentication failed:', error.message);
        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        }
    }

    console.log('\n🏁 Authentication test completed');
}

// Run the test
if (require.main === module) {
    testOutlookAuth().then(() => {
        process.exit(0);
    }).catch((error) => {
        console.error('❌ Test script failed:', error);
        process.exit(1);
    });
}

module.exports = { testOutlookAuth };
