/**
 * 🎯 FIXED OUTLOOK CALENDAR SYNC SERVICE
 * 
 * This service solves the critical issue:
 * "When customers accept meetings, they don't appear in Calendar Events listing"
 * 
 * FIXES IMPLEMENTED:
 * ✅ Fixed initialization to be singleton pattern
 * ✅ Better error handling and user validation
 * ✅ Improved calendar access logic
 * ✅ Added fallback strategies for different email types
 * ✅ Enhanced debugging and monitoring
 */

const axios = require('axios');
const CalendarEvent = require('../models/CalendarEvent');
const Meeting = require('../models/Meeting');
const User = require('../models/User');
const moment = require('moment-timezone');

class FixedOutlookCalendarSyncService {
    constructor() {
        // Singleton pattern to prevent multiple instances
        if (FixedOutlookCalendarSyncService.instance) {
            return FixedOutlookCalendarSyncService.instance;
        }

        this.graphBaseUrl = 'https://graph.microsoft.com/v1.0';
        this.accessToken = null;
        this.isInitialized = false;
        this.syncInterval = null;
        this.syncInProgress = new Set();
        this.lastTokenRefresh = null;
        this.tokenExpiresAt = null;

        FixedOutlookCalendarSyncService.instance = this;
    }

    /**
     * Get singleton instance
     */
    static getInstance() {
        if (!FixedOutlookCalendarSyncService.instance) {
            FixedOutlookCalendarSyncService.instance = new FixedOutlookCalendarSyncService();
        }
        return FixedOutlookCalendarSyncService.instance;
    }

    /**
     * Initialize the Outlook Calendar Sync Service
     */
    async initialize() {
        if (this.isInitialized) {
            console.log('🔄 Outlook Calendar Sync Service already initialized');
            return true;
        }

        try {
            console.log('🔄 Initializing Fixed Outlook Calendar Sync Service...');

            // Validate environment variables
            if (!this.validateEnvironment()) {
                console.error('❌ Environment validation failed');
                return false;
            }

            // Get access token for Microsoft Graph API
            const tokenResult = await this.getApplicationAccessToken();
            if (!tokenResult.success) {
                console.error('❌ Failed to get Outlook access token');
                return false;
            }

            this.accessToken = tokenResult.token;
            this.tokenExpiresAt = tokenResult.expiresAt;
            this.isInitialized = true;

            console.log('✅ Fixed Outlook Calendar Sync Service initialized successfully');
            console.log('🔄 Ready to sync accepted meetings from Outlook');

            // Start automatic sync every 10 minutes (less frequent to avoid rate limits)
            this.startAutomaticSync();

            return true;
        } catch (error) {
            console.error('❌ Outlook Calendar Sync initialization failed:', error.message);
            return false;
        }
    }

    /**
     * Validate required environment variables
     */
    validateEnvironment() {
        const required = ['OUTLOOK_CLIENT_ID', 'OUTLOOK_CLIENT_SECRET', 'OUTLOOK_TENANT_ID'];
        const missing = required.filter(key => !process.env[key]);

        if (missing.length > 0) {
            console.error(`❌ Missing environment variables: ${missing.join(', ')}`);
            return false;
        }

        console.log('✅ Environment variables validated');
        return true;
    }

    /**
     * Get access token for Microsoft Graph API with better error handling
     */
    async getApplicationAccessToken() {
        try {
            const tokenUrl = `https://login.microsoftonline.com/${process.env.OUTLOOK_TENANT_ID}/oauth2/v2.0/token`;

            const params = new URLSearchParams();
            params.append('client_id', process.env.OUTLOOK_CLIENT_ID);
            params.append('client_secret', process.env.OUTLOOK_CLIENT_SECRET);
            params.append('scope', 'https://graph.microsoft.com/.default');
            params.append('grant_type', 'client_credentials');

            const response = await axios.post(tokenUrl, params, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 10000
            });

            if (response.data.access_token) {
                console.log('✅ Outlook access token obtained successfully');

                const expiresAt = new Date(Date.now() + (response.data.expires_in * 1000));
                this.lastTokenRefresh = new Date();

                return {
                    success: true,
                    token: response.data.access_token,
                    expiresAt: expiresAt
                };
            }

            throw new Error('No access token received');
        } catch (error) {
            console.error('❌ Failed to get Outlook access token:', error.response?.data || error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * Check if token needs refresh
     */
    async ensureValidToken() {
        if (!this.tokenExpiresAt || Date.now() >= this.tokenExpiresAt.getTime() - 60000) {
            console.log('🔄 Refreshing access token...');
            const tokenResult = await this.getApplicationAccessToken();
            if (tokenResult.success) {
                this.accessToken = tokenResult.token;
                this.tokenExpiresAt = tokenResult.expiresAt;
            } else {
                throw new Error('Failed to refresh access token');
            }
        }
    }

    /**
     * Start automatic sync every 10 minutes
     */
    startAutomaticSync() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
        }

        // Sync every 10 minutes (600000 ms)
        this.syncInterval = setInterval(async () => {
            console.log('🔄 Running automatic Outlook calendar sync...');
            await this.syncAllUserCalendars();
        }, 10 * 60 * 1000);

        console.log('🔄 Automatic Outlook sync started (every 10 minutes)');
    }

    /**
     * Sync calendars for all users with better user discovery
     */
    async syncAllUserCalendars() {
        try {
            // Get users from multiple sources
            const users = await this.discoverUsersToSync();

            console.log(`🔄 Syncing calendars for ${users.length} users`);

            for (const userEmail of users) {
                if (!this.syncInProgress.has(userEmail)) {
                    await this.syncUserCalendar(userEmail);
                    // Add small delay to avoid rate limits
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }
        } catch (error) {
            console.error('❌ Auto-sync failed:', error.message);
        }
    }

    /**
     * Discover users that should be synced
     */
    async discoverUsersToSync() {
        const users = new Set();

        try {
            // 1. Get organizer emails from recent meetings
            const recentMeetings = await Meeting.find({
                startTime: { $gte: moment().subtract(7, 'days').toDate() }
            }).distinct('organizerEmail');

            recentMeetings.forEach(email => users.add(email));

            // 2. Get emails from calendar events
            const recentEvents = await CalendarEvent.find({
                date: { $gte: moment().subtract(7, 'days').toDate() }
            }).distinct('organizer.email');

            recentEvents.forEach(email => users.add(email));

            // 3. Get emails from User model
            const activeUsers = await User.find({
                lastLoginAt: { $gte: moment().subtract(30, 'days').toDate() }
            }).distinct('email');

            activeUsers.forEach(email => users.add(email));

            // 4. Add known system emails
            const systemEmails = [
                process.env.EMAIL_FROM,
                process.env.GOOGLE_ORGANIZER_EMAIL,
                'noreply@calendit.ai'
            ].filter(Boolean);

            systemEmails.forEach(email => users.add(email));

            return Array.from(users).filter(email => email && email.includes('@'));
        } catch (error) {
            console.error('❌ User discovery failed:', error.message);
            return [];
        }
    }

    /**
     * Sync calendar for a specific user with improved error handling
     */
    async syncUserCalendar(userEmail) {
        if (this.syncInProgress.has(userEmail)) {
            console.log(`⚠️ Sync already in progress for ${userEmail}`);
            return { success: false, reason: 'sync_in_progress' };
        }

        this.syncInProgress.add(userEmail);

        try {
            console.log(`🔄 Syncing Outlook calendar for: ${userEmail}`);

            // Ensure we have a valid token
            await this.ensureValidToken();

            // Get events from Outlook calendar for the next 30 days
            const startDate = moment().startOf('day');
            const endDate = moment().add(30, 'days').endOf('day');

            const outlookEvents = await this.getOutlookEvents(userEmail, startDate, endDate);

            if (outlookEvents.length === 0) {
                console.log(`📅 No events found in Outlook calendar for ${userEmail}`);
                return { success: true, syncedEvents: 0, newEvents: 0, updatedEvents: 0 };
            }

            console.log(`📅 Found ${outlookEvents.length} events in Outlook calendar`);

            // Process each Outlook event
            let syncedEvents = 0;
            let newEvents = 0;
            let updatedEvents = 0;

            for (const outlookEvent of outlookEvents) {
                try {
                    const result = await this.processOutlookEvent(outlookEvent, userEmail);

                    if (result.action === 'created') {
                        newEvents++;
                    } else if (result.action === 'updated') {
                        updatedEvents++;
                    }

                    if (result.synced) {
                        syncedEvents++;
                    }
                } catch (eventError) {
                    console.error(`❌ Failed to process event ${outlookEvent.id}:`, eventError.message);
                }
            }

            console.log(`✅ Outlook sync completed for ${userEmail}`);
            console.log(`📊 Summary: ${syncedEvents} synced, ${newEvents} new, ${updatedEvents} updated`);

            return {
                success: true,
                syncedEvents,
                newEvents,
                updatedEvents,
                totalEvents: outlookEvents.length
            };

        } catch (error) {
            console.error(`❌ Outlook sync failed for ${userEmail}:`, error.message);
            return { success: false, error: error.message };
        } finally {
            this.syncInProgress.delete(userEmail);
        }
    }

    /**
     * Get events from Outlook calendar with improved error handling
     */
    async getOutlookEvents(userEmail, startDate, endDate) {
        try {
            const startIso = startDate.toISOString();
            const endIso = endDate.toISOString();

            // Try multiple endpoint strategies
            const strategies = [
                {
                    name: 'user_calendar',
                    endpoint: `${this.graphBaseUrl}/users/${userEmail}/calendar/events`
                },
                {
                    name: 'user_events',
                    endpoint: `${this.graphBaseUrl}/users/${userEmail}/events`
                },
                {
                    name: 'user_calendarview',
                    endpoint: `${this.graphBaseUrl}/users/${userEmail}/calendarview`
                }
            ];

            for (const strategy of strategies) {
                try {
                    console.log(`🔍 Trying ${strategy.name} for ${userEmail}...`);

                    const params = new URLSearchParams({
                        '$filter': `start/dateTime ge '${startIso}' and end/dateTime le '${endIso}'`,
                        '$select': 'id,subject,start,end,attendees,organizer,location,body,responseStatus,showAs',
                        '$orderby': 'start/dateTime',
                        '$top': '100'
                    });

                    const response = await axios.get(`${strategy.endpoint}?${params}`, {
                        headers: {
                            'Authorization': `Bearer ${this.accessToken}`,
                            'Content-Type': 'application/json'
                        },
                        timeout: 15000
                    });

                    if (response.status === 200 && response.data.value) {
                        console.log(`✅ ${strategy.name} succeeded for ${userEmail}`);
                        return response.data.value;
                    }
                } catch (strategyError) {
                    console.log(`⚠️ ${strategy.name} failed for ${userEmail}: ${strategyError.response?.status} ${strategyError.response?.data?.error?.message || strategyError.message}`);
                    continue;
                }
            }

            console.log(`📅 No accessible calendar found for ${userEmail}`);
            return [];
        } catch (error) {
            console.error(`❌ Failed to get Outlook events for ${userEmail}:`, error.response?.data || error.message);
            return [];
        }
    }

    /**
     * Process a single Outlook event and sync it to the database
     */
    async processOutlookEvent(outlookEvent, userEmail) {
        try {
            const {
                id: outlookEventId,
                subject,
                start,
                end,
                attendees = [],
                organizer,
                location,
                body,
                responseStatus,
                showAs
            } = outlookEvent;

            // Check if this event already exists in our database
            let existingEvent = await CalendarEvent.findOne({
                $or: [
                    { outlookEventId: outlookEventId },
                    {
                        title: subject,
                        date: {
                            $gte: moment(start.dateTime).startOf('day').toDate(),
                            $lte: moment(start.dateTime).endOf('day').toDate()
                        },
                        'organizer.email': userEmail
                    }
                ]
            });

            const eventData = {
                title: subject,
                date: moment(start.dateTime).toDate(),
                startTime: moment(start.dateTime).toDate(),
                endTime: moment(end.dateTime).toDate(),
                duration: moment(end.dateTime).diff(moment(start.dateTime), 'minutes'),
                timezone: start.timeZone || 'UTC',
                organizer: {
                    email: userEmail,
                    name: organizer?.emailAddress?.name || userEmail.split('@')[0]
                },
                location: location?.displayName || 'Not specified',
                description: body?.content ? this.stripHtml(body.content) : '',
                outlookEventId: outlookEventId,
                attendees: attendees.map(attendee => ({
                    email: attendee.emailAddress.address,
                    name: attendee.emailAddress.name || attendee.emailAddress.address.split('@')[0],
                    responseStatus: attendee.status?.response || 'none'
                })),
                status: this.mapOutlookStatus(showAs),
                syncedFromOutlook: true,
                outlookResponseStatus: responseStatus?.response || 'none',
                lastSyncedAt: new Date()
            };

            if (existingEvent) {
                // Update existing event
                await CalendarEvent.findByIdAndUpdate(existingEvent._id, eventData);
                console.log(`📅 Updated calendar event: ${subject}`);
                return { action: 'updated', synced: true };
            } else {
                // Create new event
                const userId = await this.getUserIdByEmail(userEmail);
                const newEvent = new CalendarEvent({
                    ...eventData,
                    userId: userId,
                    uid: `outlook-sync-${outlookEventId}@calendit.ai`,
                    createdAt: new Date()
                });

                await newEvent.save();
                console.log(`📅 Created new calendar event: ${subject}`);
                return { action: 'created', synced: true };
            }

        } catch (error) {
            console.error('❌ Failed to process Outlook event:', error.message);
            return { action: 'error', synced: false, error: error.message };
        }
    }

    /**
     * Get user ID by email address
     */
    async getUserIdByEmail(email) {
        try {
            const user = await User.findOne({ email: email });
            return user ? user._id : null;
        } catch (error) {
            console.error('❌ Failed to get user ID:', error.message);
            return null;
        }
    }

    /**
     * Map Outlook status to our calendar status
     */
    mapOutlookStatus(outlookStatus) {
        const statusMap = {
            'free': 'available',
            'tentative': 'tentative',
            'busy': 'busy',
            'oof': 'out-of-office',
            'workingElsewhere': 'busy'
        };

        return statusMap[outlookStatus] || 'busy';
    }

    /**
     * Strip HTML from description
     */
    stripHtml(html) {
        if (!html) return '';
        return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    }

    /**
     * Manually trigger sync for a specific user (for immediate testing)
     */
    async triggerSyncForUser(userEmail) {
        console.log(`🚀 Manually triggering Outlook sync for: ${userEmail}`);
        return await this.syncUserCalendar(userEmail);
    }

    /**
     * Get sync status for a user
     */
    async getSyncStatus(userEmail) {
        try {
            const lastSyncedEvent = await CalendarEvent.findOne({
                'organizer.email': userEmail,
                syncedFromOutlook: true
            }).sort({ lastSyncedAt: -1 });

            return {
                userEmail,
                lastSyncTime: lastSyncedEvent?.lastSyncedAt || null,
                syncInProgress: this.syncInProgress.has(userEmail),
                totalSyncedEvents: await CalendarEvent.countDocuments({
                    'organizer.email': userEmail,
                    syncedFromOutlook: true
                }),
                serviceInitialized: this.isInitialized,
                hasValidToken: !!this.accessToken,
                tokenExpiresAt: this.tokenExpiresAt
            };
        } catch (error) {
            return {
                userEmail,
                error: error.message,
                syncInProgress: false
            };
        }
    }

    /**
     * Stop automatic sync
     */
    stopAutomaticSync() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
            console.log('⏹️ Automatic Outlook sync stopped');
        }
    }

    /**
     * Get service health status
     */
    getHealthStatus() {
        return {
            initialized: this.isInitialized,
            hasAccessToken: !!this.accessToken,
            tokenExpiresAt: this.tokenExpiresAt,
            automaticSyncRunning: !!this.syncInterval,
            syncInProgressCount: this.syncInProgress.size,
            lastTokenRefresh: this.lastTokenRefresh
        };
    }
}

module.exports = FixedOutlookCalendarSyncService;
