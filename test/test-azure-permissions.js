/**
 * Direct Azure Permission Test
 * Shows exactly why direct calendar creation fails
 */

const axios = require('axios');
const config = require('../src/config/config');

async function testAzurePermissions() {
    console.log('🔍 AZURE PERMISSIONS ANALYSIS\n');

    const clientId = config.OUTLOOK_CLIENT_ID;
    const clientSecret = config.OUTLOOK_CLIENT_SECRET;
    const tenantId = config.OUTLOOK_TENANT_ID;
    const objectId = config.OUTLOOK_OBJECT_ID;

    console.log('📋 Your Configuration:');
    console.log(`✅ Client ID: ${clientId}`);
    console.log(`✅ Tenant ID: ${tenantId}`);
    console.log(`✅ Object ID: ${objectId}\n`);

    try {
        // Step 1: Get Application Token
        console.log('🔐 Step 1: Getting Application Token...');
        const tokenData = {
            grant_type: 'client_credentials',
            client_id: clientId,
            client_secret: clientSecret,
            scope: 'https://graph.microsoft.com/.default'
        };

        const tokenResponse = await axios.post(
            `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
            new URLSearchParams(tokenData),
            {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 10000
            }
        );

        const accessToken = tokenResponse.data.access_token;
        console.log('✅ Application token obtained successfully\n');

        // Step 2: Test Calendar Access
        console.log('📅 Step 2: Testing Calendar Access...');

        const testEndpoints = [
            {
                name: 'User Calendar (/me/events)',
                url: 'https://graph.microsoft.com/v1.0/me/events',
                expected: 'FAIL - Requires delegated auth'
            },
            {
                name: 'User Specific (/users/{id}/events)',
                url: `https://graph.microsoft.com/v1.0/users/${objectId}/events`,
                expected: 'FAIL - Requires delegated permissions'
            },
            {
                name: 'User Calendar (/users/{id}/calendar/events)',
                url: `https://graph.microsoft.com/v1.0/users/${objectId}/calendar/events`,
                expected: 'FAIL - Requires delegated permissions'
            }
        ];

        for (const endpoint of testEndpoints) {
            try {
                console.log(`🔄 Testing: ${endpoint.name}`);

                const response = await axios.get(endpoint.url, {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 5000
                });

                console.log(`✅ ${endpoint.name}: SUCCESS (unexpected!)`);

            } catch (error) {
                const status = error.response?.status;
                const errorMsg = error.response?.data?.error?.message || error.message;

                console.log(`❌ ${endpoint.name}: ${status} - ${errorMsg}`);

                if (status === 400 && errorMsg.includes('delegated')) {
                    console.log('   💡 This confirms the issue: Need delegated authentication');
                } else if (status === 401) {
                    console.log('   💡 This confirms the issue: Insufficient permissions');
                }
            }
        }

        // Step 3: Show the solution
        console.log('\n🎯 SOLUTION ANALYSIS:');
        console.log('❌ Current Setup: APPLICATION permissions');
        console.log('   - Can authenticate as the app itself');
        console.log('   - Cannot access user calendars');
        console.log('   - Cannot create calendar events for users');

        console.log('\n✅ Required Setup: DELEGATED permissions');
        console.log('   - App acts on behalf of signed-in user');
        console.log('   - Can access user calendars');
        console.log('   - Can create calendar events');

        console.log('\n🔧 Azure Portal Fix Required:');
        console.log('1. Go to Azure Portal → App Registrations');
        console.log('2. Find your app: ' + clientId);
        console.log('3. Go to API Permissions');
        console.log('4. Remove all current permissions');
        console.log('5. Add these DELEGATED permissions:');
        console.log('   - Calendars.ReadWrite (Delegated)');
        console.log('   - User.Read (Delegated)');
        console.log('   - Mail.Send (Delegated)');
        console.log('6. Grant admin consent');
        console.log('7. Implement OAuth user consent flow');

        console.log('\n📧 IMMEDIATE WORKAROUND:');
        console.log('Since you want calendar invitations NOW, let me send you');
        console.log('an email with calendar attachment to naveen.k@vitelglobal.com');

        // Try to send email with calendar
        await sendEmailWithCalendar();

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

async function sendEmailWithCalendar() {
    try {
        console.log('\n📧 Sending test email to naveen.k@vitelglobal.com...');

        const EmailService = require('../src/services/emailService');
        const emailService = new EmailService();

        const bookingData = {
            guestEmail: 'naveen.k@vitelglobal.com',
            guestName: 'Naveen Kandula',
            hostName: 'Calendit.ai Team',
            meetingTitle: '🎯 Calendar Integration Test Meeting',
            scheduledAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
            duration: 30,
            meetingLink: 'https://zoom.us/j/1234567890?pwd=testpassword',
            notes: 'This email contains a calendar invitation attachment. You should be able to add this to your calendar.',
            timezone: 'UTC'
        };

        await emailService.sendBookingConfirmation(bookingData);
        console.log('✅ Email sent with calendar attachment!');
        console.log('📧 Check naveen.k@vitelglobal.com for the calendar invitation');

    } catch (emailError) {
        console.error('❌ Email sending failed:', emailError.message);
    }
}

// Run the test
if (require.main === module) {
    testAzurePermissions()
        .then(() => {
            console.log('\n🏁 Azure permissions analysis completed!');
            process.exit(0);
        })
        .catch(error => {
            console.error('Analysis error:', error);
            process.exit(1);
        });
}

module.exports = { testAzurePermissions };
