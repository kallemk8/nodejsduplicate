/**
 * Quick Azure Diagnostic - Check exact authentication status
 */

const axios = require('axios');
const config = require('./src/config/config');

async function quickAzureDiagnostic() {
    console.log('🔍 QUICK AZURE DIAGNOSTIC');
    console.log('=========================');
    console.log(`Client ID: ${config.OUTLOOK_CLIENT_ID}`);
    console.log(`Tenant ID: ${config.OUTLOOK_TENANT_ID}`);
    console.log(`Object ID: ${config.OUTLOOK_OBJECT_ID}`);
    console.log('');

    try {
        // Test token acquisition
        const tokenData = {
            grant_type: 'client_credentials',
            client_id: config.OUTLOOK_CLIENT_ID,
            client_secret: config.OUTLOOK_CLIENT_SECRET,
            scope: 'https://graph.microsoft.com/.default'
        };

        const authUrl = `https://login.microsoftonline.com/${config.OUTLOOK_TENANT_ID}/oauth2/v2.0/token`;

        console.log('🔄 Testing token acquisition...');
        const tokenResponse = await axios.post(authUrl, new URLSearchParams(tokenData), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });

        if (tokenResponse.data.access_token) {
            console.log('✅ Token acquired successfully');
            console.log(`Token type: ${tokenResponse.data.token_type}`);
            console.log(`Expires in: ${tokenResponse.data.expires_in} seconds`);
            console.log('');

            // Test user access
            console.log('🔄 Testing user access...');
            try {
                const userResponse = await axios.get(
                    `https://graph.microsoft.com/v1.0/users/${config.OUTLOOK_OBJECT_ID}`,
                    {
                        headers: {
                            'Authorization': `Bearer ${tokenResponse.data.access_token}`
                        }
                    }
                );

                console.log('✅ User access successful');
                console.log(`User: ${userResponse.data.displayName || 'N/A'} (${userResponse.data.mail || userResponse.data.userPrincipalName})`);
                console.log('');

                // Test mail endpoint
                console.log('🔄 Testing mail send endpoint...');
                const testMailData = {
                    message: {
                        subject: 'Test - Please Ignore',
                        body: {
                            contentType: 'text',
                            content: 'This is a test message to verify mail permissions.'
                        },
                        toRecipients: [{
                            emailAddress: {
                                address: 'naveen.k@vitelglobal.com',
                                name: 'Test'
                            }
                        }]
                    }
                };

                const mailResponse = await axios.post(
                    `https://graph.microsoft.com/v1.0/users/${config.OUTLOOK_OBJECT_ID}/sendMail`,
                    testMailData,
                    {
                        headers: {
                            'Authorization': `Bearer ${tokenResponse.data.access_token}`,
                            'Content-Type': 'application/json'
                        }
                    }
                );

                console.log('✅ Mail send test successful!');
                console.log('🎉 All permissions are working correctly!');

            } catch (mailError) {
                console.log('❌ Mail send test failed');
                console.log(`Status: ${mailError.response?.status}`);
                console.log(`Error: ${mailError.response?.data?.error?.message || mailError.message}`);
            }

        } else {
            console.log('❌ No access token received');
        }

    } catch (error) {
        console.error('❌ Diagnostic failed:');
        console.error(`Status: ${error.response?.status}`);
        console.error(`Error: ${error.response?.data?.error?.message || error.message}`);
    }
}

quickAzureDiagnostic();
