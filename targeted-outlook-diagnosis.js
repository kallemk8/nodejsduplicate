/**
 * 🔧 TARGETED OUTLOOK SYNC ISSUE DIAGNOSIS
 * 
 * This script specifically investigates why calendar events are not being synced from Outlook
 */

require('dotenv').config();
const axios = require('axios');
const mongoose = require('mongoose');
const CalendarEvent = require('./src/models/CalendarEvent');
const Meeting = require('./src/models/Meeting');

class TargetedOutlookDiagnosis {
    constructor() {
        this.graphBaseUrl = 'https://graph.microsoft.com/v1.0';
        this.accessToken = null;
    }

    async runDiagnosis() {
        console.log('🔍 TARGETED OUTLOOK SYNC ISSUE DIAGNOSIS');
        console.log('========================================');

        try {
            // Connect to database
            await mongoose.connect(process.env.MONGODB_URI);
            console.log('✅ Database connected');

            // Step 1: Check current calendar events in database
            await this.checkCurrentCalendarEvents();

            // Step 2: Get access token and test API
            await this.getAccessTokenAndTest();

            // Step 3: Check if calendar events are being created without Outlook sync
            await this.analyzeEventSources();

            // Step 4: Test Outlook API directly for known users
            await this.testOutlookAPIDirectly();

            // Step 5: Identify the core issue
            await this.identifyCoreIssue();

        } catch (error) {
            console.error('❌ Diagnosis failed:', error.message);
        } finally {
            await mongoose.disconnect();
        }
    }

    async checkCurrentCalendarEvents() {
        console.log('\n📊 Step 1: Analyzing Current Calendar Events');
        console.log('===========================================');

        try {
            const totalEvents = await CalendarEvent.countDocuments();
            const outlookSyncedEvents = await CalendarEvent.countDocuments({ syncedFromOutlook: true });
            const undefinedOrganizerEvents = await CalendarEvent.countDocuments({ organizerEmail: { $in: [null, undefined] } });
            const missingOrganizerEvents = await CalendarEvent.countDocuments({ organizerEmail: { $exists: false } });

            console.log(`📊 Total calendar events: ${totalEvents}`);
            console.log(`📊 Outlook synced events: ${outlookSyncedEvents}`);
            console.log(`📊 Events with undefined organizer: ${undefinedOrganizerEvents}`);
            console.log(`📊 Events missing organizer field: ${missingOrganizerEvents}`);

            // Get sample events to understand the data structure
            const sampleEvents = await CalendarEvent.find()
                .sort({ createdAt: -1 })
                .limit(5)
                .select('title organizerEmail organizerName date syncedFromOutlook outlookEventId createdAt uid');

            console.log('\n📋 Sample Recent Events:');
            sampleEvents.forEach((event, index) => {
                console.log(`   ${index + 1}. "${event.title}"`);
                console.log(`      Organizer Email: ${event.organizerEmail || 'UNDEFINED'}`);
                console.log(`      Organizer Name: ${event.organizerName || 'UNDEFINED'}`);
                console.log(`      Outlook Synced: ${event.syncedFromOutlook ? '✅' : '❌'}`);
                console.log(`      Outlook Event ID: ${event.outlookEventId || 'NONE'}`);
                console.log(`      UID: ${event.uid || 'NONE'}`);
                console.log(`      Created: ${event.createdAt}`);
                console.log('');
            });

        } catch (error) {
            console.error('❌ Failed to analyze calendar events:', error.message);
        }
    }

    async getAccessTokenAndTest() {
        console.log('\n🔐 Step 2: Testing Outlook API Access');
        console.log('====================================');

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

                // Test basic API connectivity
                const usersResponse = await axios.get(`${this.graphBaseUrl}/users`, {
                    headers: { 'Authorization': `Bearer ${this.accessToken}` },
                    params: { '$top': 3 }
                });

                console.log(`✅ Graph API accessible - found ${usersResponse.data.value?.length || 0} users`);

                if (usersResponse.data.value?.length > 0) {
                    console.log('📋 Available users:');
                    usersResponse.data.value.forEach((user, index) => {
                        console.log(`   ${index + 1}. ${user.displayName} (${user.mail || user.userPrincipalName})`);
                    });
                }
            }
        } catch (error) {
            console.error('❌ Failed to get access token or test API:', error.response?.data || error.message);
        }
    }

    async analyzeEventSources() {
        console.log('\n🔍 Step 3: Analyzing Event Sources');
        console.log('=================================');

        try {
            // Check meetings table
            const totalMeetings = await Meeting.countDocuments();
            const recentMeetings = await Meeting.find()
                .sort({ createdAt: -1 })
                .limit(5)
                .select('title organizerEmail organizerName attendees startTime createdAt');

            console.log(`📊 Total meetings in system: ${totalMeetings}`);
            console.log('\n📋 Recent Meetings:');

            recentMeetings.forEach((meeting, index) => {
                console.log(`   ${index + 1}. "${meeting.title}"`);
                console.log(`      Organizer Email: ${meeting.organizerEmail || 'UNDEFINED'}`);
                console.log(`      Organizer Name: ${meeting.organizerName || 'UNDEFINED'}`);
                console.log(`      Attendees: ${meeting.attendees?.length || 0}`);
                console.log(`      Start Time: ${meeting.startTime}`);
                console.log(`      Created: ${meeting.createdAt}`);
                console.log('');
            });

            // Check if calendar events are created from meetings
            console.log('\n🔍 Checking correlation between meetings and calendar events...');

            for (const meeting of recentMeetings) {
                const relatedEvent = await CalendarEvent.findOne({
                    title: meeting.title,
                    organizerEmail: meeting.organizerEmail
                });

                console.log(`Meeting "${meeting.title}" -> Calendar Event: ${relatedEvent ? '✅ EXISTS' : '❌ MISSING'}`);
            }

        } catch (error) {
            console.error('❌ Failed to analyze event sources:', error.message);
        }
    }

    async testOutlookAPIDirectly() {
        console.log('\n📅 Step 4: Testing Outlook API Directly');
        console.log('======================================');

        if (!this.accessToken) {
            console.log('❌ No access token available for testing');
            return;
        }

        const testEmails = [
            'noreply@calendit.ai',
            'kandulanaveennaidu017@gmail.com'
        ];

        for (const email of testEmails) {
            console.log(`\n🔍 Testing calendar access for: ${email}`);

            const strategies = [
                { name: 'calendar/events', endpoint: `${this.graphBaseUrl}/users/${email}/calendar/events` },
                { name: 'events', endpoint: `${this.graphBaseUrl}/users/${email}/events` },
                { name: 'calendarview', endpoint: `${this.graphBaseUrl}/users/${email}/calendarview` }
            ];

            for (const strategy of strategies) {
                try {
                    const params = new URLSearchParams({
                        '$top': '5',
                        '$select': 'id,subject,start,end,organizer'
                    });

                    const response = await axios.get(`${strategy.endpoint}?${params}`, {
                        headers: { 'Authorization': `Bearer ${this.accessToken}` },
                        timeout: 10000
                    });

                    console.log(`   ✅ ${strategy.name}: Found ${response.data.value?.length || 0} events`);

                    if (response.data.value?.length > 0) {
                        console.log(`      Sample events:`);
                        response.data.value.slice(0, 2).forEach((event, index) => {
                            console.log(`         ${index + 1}. ${event.subject} (${event.start?.dateTime})`);
                        });
                    }
                    break; // If one strategy works, no need to try others
                } catch (error) {
                    console.log(`   ❌ ${strategy.name}: ${error.response?.status} - ${error.response?.data?.error?.message || error.message}`);
                }
            }
        }
    }

    async identifyCoreIssue() {
        console.log('\n🎯 Step 5: Core Issue Identification');
        console.log('===================================');

        // Check if the sync service is actually being used
        const outlookSyncedCount = await CalendarEvent.countDocuments({ syncedFromOutlook: true });
        const undefinedOrganizerCount = await CalendarEvent.countDocuments({
            organizerEmail: { $in: [null, undefined, ''] }
        });

        console.log('\n📊 DIAGNOSIS RESULTS:');
        console.log('====================');

        if (outlookSyncedCount === 0) {
            console.log('❌ ISSUE: No events marked as synced from Outlook');
            console.log('   🔧 POSSIBLE CAUSES:');
            console.log('      1. Outlook sync service not running during event creation');
            console.log('      2. Events created before sync service was implemented');
            console.log('      3. Calendar events created from different source (not Outlook)');
            console.log('      4. Sync service running but failing silently');
        }

        if (undefinedOrganizerCount > 0) {
            console.log('❌ ISSUE: Events with undefined organizer emails');
            console.log('   🔧 POSSIBLE CAUSES:');
            console.log('      1. Events created without proper organizer information');
            console.log('      2. Data corruption or missing fields during creation');
            console.log('      3. Events created by system without user context');
        }

        console.log('\n🚀 RECOMMENDED ACTIONS:');
        console.log('======================');
        console.log('1. Force sync all events with valid organizer emails');
        console.log('2. Update existing events to include proper organizer information');
        console.log('3. Verify event creation process includes Outlook sync');
        console.log('4. Check if events are created from meeting bookings vs Outlook invitations');
    }
}

// Run the diagnosis
async function runTargetedDiagnosis() {
    const diagnosis = new TargetedOutlookDiagnosis();
    await diagnosis.runDiagnosis();
    process.exit(0);
}

runTargetedDiagnosis().catch(console.error);
