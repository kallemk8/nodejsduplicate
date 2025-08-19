/**
 * OUTLOOK CALENDAR SYNC DIAGNOSTIC SCRIPT
 * 
 * This script helps us debug the Outlook calendar sync issue step by step
 */

require('dotenv').config();
const axios = require('axios');
const mongoose = require('mongoose');
const CalendarEvent = require('./src/models/CalendarEvent');

class OutlookSyncDiagnostic {
    constructor() {
        this.graphBaseUrl = 'https://graph.microsoft.com/v1.0';
        this.accessToken = null;
    }

    async initialize() {
        try {
            console.log('🔧 OUTLOOK CALENDAR SYNC DIAGNOSTIC');
            console.log('=====================================');

            // Step 1: Check environment variables
            this.checkEnvironmentVariables();

            // Step 2: Connect to database
            await this.connectToDatabase();

            // Step 3: Get access token
            await this.getAccessToken();

            // Step 4: Test basic API connectivity
            await this.testBasicConnectivity();

            // Step 5: Test calendar access for a sample user
            await this.testCalendarAccess();

            // Step 6: Check existing calendar events in database
            await this.checkDatabaseEvents();

            // Step 7: Identify the root cause
            await this.identifyRootCause();

        } catch (error) {
            console.error('❌ Diagnostic failed:', error.message);
        }
    }

    checkEnvironmentVariables() {
        console.log('\n📋 Step 1: Checking Environment Variables');
        console.log('=========================================');

        const requiredVars = [
            'OUTLOOK_CLIENT_ID',
            'OUTLOOK_CLIENT_SECRET',
            'OUTLOOK_TENANT_ID'
        ];

        for (const varName of requiredVars) {
            const value = process.env[varName];
            if (value) {
                console.log(`✅ ${varName}: ${varName === 'OUTLOOK_CLIENT_SECRET' ? '***HIDDEN***' : value}`);
            } else {
                console.log(`❌ ${varName}: Missing`);
            }
        }
    }

    async connectToDatabase() {
        console.log('\n📊 Step 2: Connecting to Database');
        console.log('=================================');

        try {
            await mongoose.connect(process.env.MONGODB_URI);
            console.log('✅ Database connected successfully');
        } catch (error) {
            console.error('❌ Database connection failed:', error.message);
            throw error;
        }
    }

    async getAccessToken() {
        console.log('\n🔐 Step 3: Getting Access Token');
        console.log('===============================');

        try {
            const tokenUrl = `https://login.microsoftonline.com/${process.env.OUTLOOK_TENANT_ID}/oauth2/v2.0/token`;

            const params = new URLSearchParams();
            params.append('client_id', process.env.OUTLOOK_CLIENT_ID);
            params.append('client_secret', process.env.OUTLOOK_CLIENT_SECRET);
            params.append('scope', 'https://graph.microsoft.com/.default');
            params.append('grant_type', 'client_credentials');

            const response = await axios.post(tokenUrl, params, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
            });

            if (response.data.access_token) {
                this.accessToken = response.data.access_token;
                console.log('✅ Access token obtained successfully');
                console.log(`📋 Token expires in: ${response.data.expires_in} seconds`);
                console.log(`📋 Token scope: ${response.data.scope}`);
            } else {
                console.error('❌ No access token in response');
            }
        } catch (error) {
            console.error('❌ Failed to get access token:', error.response?.data || error.message);
            throw error;
        }
    }

    async testBasicConnectivity() {
        console.log('\n🌐 Step 4: Testing Basic API Connectivity');
        console.log('=========================================');

        try {
            // Test basic Graph API connectivity
            const response = await axios.get(`${this.graphBaseUrl}/users`, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                },
                params: { '$top': 1 }
            });

            console.log('✅ Graph API connectivity successful');
            console.log(`📋 Found ${response.data.value?.length || 0} users (showing first 1)`);

            if (response.data.value?.length > 0) {
                const user = response.data.value[0];
                console.log(`📋 Sample user: ${user.displayName} (${user.mail || user.userPrincipalName})`);
            }
        } catch (error) {
            console.error('❌ Graph API connectivity failed:', error.response?.data || error.message);
            console.log('🔍 This might indicate permission issues or invalid credentials');
        }
    }

    async testCalendarAccess() {
        console.log('\n📅 Step 5: Testing Calendar Access');
        console.log('==================================');

        // Test with a few common email addresses
        const testEmails = [
            'noreply@calendit.ai', // From environment
            'kandulanaveennaidu017@gmail.com', // From Google config
            // Add any other emails that should have calendar access
        ];

        for (const email of testEmails) {
            console.log(`\n🔍 Testing calendar access for: ${email}`);

            try {
                const endpoint = `${this.graphBaseUrl}/users/${email}/calendar/events`;
                const params = new URLSearchParams({
                    '$top': '5',
                    '$select': 'id,subject,start,end,organizer'
                });

                const response = await axios.get(`${endpoint}?${params}`, {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 10000
                });

                console.log(`✅ Calendar accessible for ${email}`);
                console.log(`📋 Found ${response.data.value?.length || 0} events`);

                if (response.data.value?.length > 0) {
                    response.data.value.forEach((event, index) => {
                        console.log(`   ${index + 1}. ${event.subject} (${event.start.dateTime})`);
                    });
                }
            } catch (error) {
                console.error(`❌ Calendar access failed for ${email}:`, error.response?.status, error.response?.data?.error?.message || error.message);

                if (error.response?.status === 404) {
                    console.log('   🔍 User might not exist in the tenant');
                } else if (error.response?.status === 403) {
                    console.log('   🔍 Permission denied - check application permissions');
                }
            }
        }
    }

    async checkDatabaseEvents() {
        console.log('\n📊 Step 6: Checking Database Events');
        console.log('===================================');

        try {
            const totalEvents = await CalendarEvent.countDocuments();
            const outlookSyncedEvents = await CalendarEvent.countDocuments({ syncedFromOutlook: true });
            const recentEvents = await CalendarEvent.find()
                .sort({ createdAt: -1 })
                .limit(5)
                .select('title organizerEmail date syncedFromOutlook outlookEventId createdAt');

            console.log(`📊 Total events in database: ${totalEvents}`);
            console.log(`📊 Outlook synced events: ${outlookSyncedEvents}`);
            console.log(`📊 Recent events (last 5):`);

            recentEvents.forEach((event, index) => {
                console.log(`   ${index + 1}. ${event.title} - ${event.organizerEmail} (${event.date.toDateString()}) [Outlook: ${event.syncedFromOutlook ? '✅' : '❌'}]`);
            });

            if (outlookSyncedEvents === 0) {
                console.log('⚠️  No Outlook synced events found - this confirms the sync issue');
            }
        } catch (error) {
            console.error('❌ Database check failed:', error.message);
        }
    }

    async identifyRootCause() {
        console.log('\n🔍 Step 7: Root Cause Analysis');
        console.log('==============================');

        console.log('\n📋 FINDINGS:');

        if (!this.accessToken) {
            console.log('❌ ACCESS TOKEN ISSUE: Cannot authenticate with Microsoft Graph API');
            console.log('   🔧 Fix: Check OUTLOOK_CLIENT_ID, OUTLOOK_CLIENT_SECRET, and OUTLOOK_TENANT_ID');
            return;
        }

        console.log('✅ Authentication: Working');

        // Check if the OutlookCalendarSyncService is being initialized
        console.log('\n🔍 Checking if sync service is running...');
        try {
            const response = await axios.get('http://localhost:5000/api/v1/calendar-sync/outlook/health', {
                timeout: 5000
            });
            console.log('✅ Sync service health check passed');
            console.log('📋 Service status:', response.data);
        } catch (error) {
            console.log('❌ Sync service health check failed:', error.message);
            console.log('   🔧 This might indicate the service is not running or not properly initialized');
        }

        console.log('\n📝 NEXT STEPS:');
        console.log('1. Test manual sync trigger');
        console.log('2. Check calendar permissions for specific users');
        console.log('3. Verify calendar events are being created vs synced');
        console.log('4. Check automatic sync interval configuration');
    }

    async testManualSync() {
        console.log('\n🚀 Testing Manual Sync');
        console.log('======================');

        const testEmail = 'noreply@calendit.ai';

        try {
            const response = await axios.post('http://localhost:5000/api/v1/calendar-sync/outlook/trigger', {
                userEmail: testEmail
            }, {
                timeout: 30000
            });

            console.log('✅ Manual sync triggered successfully');
            console.log('📋 Response:', response.data);
        } catch (error) {
            console.log('❌ Manual sync failed:', error.response?.data || error.message);
        }
    }
}

// Run the diagnostic
async function runDiagnostic() {
    const diagnostic = new OutlookSyncDiagnostic();
    await diagnostic.initialize();

    // Also test manual sync
    await diagnostic.testManualSync();

    process.exit(0);
}

runDiagnostic().catch(console.error);
