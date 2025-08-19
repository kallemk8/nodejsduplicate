/**
 * Test Outlook User Verification
 */

// Load environment variables
require('dotenv').config();

const axios = require('axios');

async function testOutlookUser() {
    console.log('👤 Testing Outlook User Verification...');
    console.log('========================================');

    const clientId = process.env.OUTLOOK_CLIENT_ID;
    const clientSecret = process.env.OUTLOOK_CLIENT_SECRET;
    const tenantId = process.env.OUTLOOK_TENANT_ID || 'common';
    const organizerEmail = process.env.EMAIL_FROM || 'noreply@calendit.ai';

    console.log('📋 Configuration:');
    console.log(`  User Email: ${organizerEmail}`);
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

        // Step 2: Check if user exists
        console.log('\n2️⃣ Checking if user exists...');

        try {
            const userUrl = `https://graph.microsoft.com/v1.0/users/${organizerEmail}`;
            console.log(`🔗 User check URL: ${userUrl}`);

            const userResponse = await axios.get(userUrl, {
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                },
                timeout: 10000
            });

            if (userResponse.status === 200) {
                console.log('✅ User found!');
                console.log(`👤 Display Name: ${userResponse.data.displayName}`);
                console.log(`📧 Email: ${userResponse.data.mail || userResponse.data.userPrincipalName}`);
                console.log(`🆔 User ID: ${userResponse.data.id}`);

                // Step 3: Check calendar permissions
                console.log('\n3️⃣ Checking calendar access...');

                try {
                    const calendarUrl = `https://graph.microsoft.com/v1.0/users/${organizerEmail}/calendar`;

                    const calendarResponse = await axios.get(calendarUrl, {
                        headers: {
                            'Authorization': `Bearer ${accessToken}`,
                            'Content-Type': 'application/json'
                        },
                        timeout: 10000
                    });

                    if (calendarResponse.status === 200) {
                        console.log('✅ Calendar access confirmed!');
                        console.log(`📅 Calendar Name: ${calendarResponse.data.name}`);
                        console.log(`🆔 Calendar ID: ${calendarResponse.data.id}`);

                        console.log('\n🎉 VERIFICATION SUCCESSFUL!');
                        console.log('============================');
                        console.log('✅ User exists in tenant');
                        console.log('✅ Calendar access is available');
                        console.log('✅ Ready for event creation');

                    } else {
                        console.log(`⚠️  Unexpected calendar response: ${calendarResponse.status}`);
                    }

                } catch (calendarError) {
                    console.error(`❌ Calendar access failed: ${calendarError.response?.status} - ${calendarError.message}`);
                    if (calendarError.response?.data) {
                        console.error('Calendar error details:', calendarError.response.data);
                    }
                }

            } else {
                console.log(`⚠️  Unexpected user response: ${userResponse.status}`);
            }

        } catch (userError) {
            console.error(`❌ User check failed: ${userError.response?.status} - ${userError.message}`);
            if (userError.response?.data) {
                console.error('User error details:', userError.response.data);
            }

            if (userError.response?.status === 404) {
                console.log('\n💡 User not found in tenant. Possible solutions:');
                console.log('   1. Use a different email that exists in the tenant');
                console.log('   2. Create the user in Azure AD');
                console.log('   3. Use a shared mailbox or service account');
            }
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);

        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', JSON.stringify(error.response.data, null, 2));
        }
    }

    console.log('\n🏁 Test completed');
}

// Run the test
if (require.main === module) {
    testOutlookUser().then(() => {
        process.exit(0);
    }).catch((error) => {
        console.error('❌ Test script failed:', error);
        process.exit(1);
    });
}

module.exports = { testOutlookUser };
