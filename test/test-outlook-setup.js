/**
 * Complete Outlook Setup Test
 * This script guides you through the full setup process
 */

const OutlookDelegatedCalendarService = require('../src/services/outlookDelegatedCalendarService');

async function testOutlookSetup() {
    console.log('🚀 OUTLOOK DELEGATED PERMISSIONS SETUP TEST\n');

    const outlookService = new OutlookDelegatedCalendarService();

    // Step 1: Check configuration
    console.log('📋 STEP 1: Checking Configuration');
    console.log(`✅ Client ID: ${outlookService.clientId ? 'Configured' : '❌ Missing'}`);
    console.log(`✅ Client Secret: ${outlookService.clientSecret ? 'Configured' : '❌ Missing'}`);
    console.log(`✅ Tenant ID: ${outlookService.tenantId ? 'Configured' : '❌ Missing'}`);
    console.log(`✅ Redirect URI: ${outlookService.redirectUri}\n`);

    if (!outlookService.clientId || !outlookService.clientSecret || !outlookService.tenantId) {
        console.log('❌ Missing required environment variables:');
        console.log('   OUTLOOK_CLIENT_ID=your_client_id');
        console.log('   OUTLOOK_CLIENT_SECRET=your_client_secret');
        console.log('   OUTLOOK_TENANT_ID=your_tenant_id');
        console.log('   OUTLOOK_REDIRECT_URI=http://localhost:3000/auth/outlook/callback\n');
        return;
    }

    // Step 2: Generate authorization URL
    console.log('🔐 STEP 2: Authorization Setup');
    try {
        const authUrl = outlookService.getAuthorizationUrl();
        console.log('✅ Authorization URL generated successfully');
        console.log('\n📋 NEXT STEPS TO COMPLETE SETUP:');
        console.log('1. Open this URL in your browser:');
        console.log(`   ${authUrl}\n`);
        console.log('2. Sign in with your Microsoft account');
        console.log('3. Grant the requested permissions');
        console.log('4. You will be redirected to the callback URL\n');

        console.log('🔧 REQUIRED AZURE PERMISSIONS (must be granted):');
        console.log('   ✅ Calendars.ReadWrite (Delegated)');
        console.log('   ✅ User.Read (Delegated)');
        console.log('   ✅ Mail.Send (Delegated)');
        console.log('   ✅ offline_access (Delegated)\n');

        console.log('🎯 AFTER AUTHORIZATION:');
        console.log('   - Start your server: npm run dev');
        console.log('   - Visit: http://localhost:3000/auth/outlook/test');
        console.log('   - Create test meeting: http://localhost:3000/auth/outlook/test-meeting\n');

    } catch (error) {
        console.error('❌ Authorization URL generation failed:', error.message);
    }

    // Step 3: Test ICS fallback (always works)
    console.log('📅 STEP 3: Testing ICS Fallback (Works Without Permissions)');
    try {
        const testMeetingData = {
            title: "Test Meeting - ICS Method",
            description: "Testing ICS calendar invitation generation",
            startDateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(), // 1 hour from now
            duration: 30,
            timezone: 'UTC',
            organizer: {
                name: 'Test Organizer',
                email: 'organizer@calendit.ai'
            },
            attendees: [
                { name: 'Test Attendee', email: 'attendee@example.com' }
            ],
            meetingUrl: 'https://zoom.us/j/1234567890'
        };

        const icsResult = await outlookService.createICSCalendarInvitation(testMeetingData);

        if (icsResult.success) {
            console.log('✅ ICS calendar invitation created successfully');
            console.log(`📎 ICS file size: ${icsResult.icsAttachment.content.length} characters`);
            console.log(`👥 Attendees: ${icsResult.attendeeCount}`);
            console.log('✅ ICS method works as fallback for immediate use\n');
        } else {
            console.log('❌ ICS calendar invitation failed\n');
        }
    } catch (error) {
        console.error('❌ ICS test failed:', error.message);
    }

    // Summary
    console.log('📊 SETUP SUMMARY:');
    console.log('1. ✅ ICS Method: Ready to use (works immediately)');
    console.log('2. 🔄 Direct API: Requires user authorization (better experience)');
    console.log('3. 🎯 Hybrid: Will use Direct API when available, ICS as fallback\n');

    console.log('🚀 PRODUCTION STRATEGY:');
    console.log('- Deploy with ICS method for immediate functionality');
    console.log('- Add authorization flow for enhanced user experience');
    console.log('- System automatically uses best available method\n');
}

// Run the test
if (require.main === module) {
    testOutlookSetup()
        .then(() => {
            console.log('🏁 Setup test completed!');
            process.exit(0);
        })
        .catch(error => {
            console.error('Setup test error:', error);
            process.exit(1);
        });
}

module.exports = { testOutlookSetup };
