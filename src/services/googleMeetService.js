const { google } = require('googleapis');
const path = require('path');

class GoogleMeetService {
    constructor() {
        this.credentialsPath = process.env.GOOGLE_CREDENTIALS_PATH || path.join(__dirname, '../../config/google-credentials.json');
        this.scopes = [
            'https://www.googleapis.com/auth/calendar',
            'https://www.googleapis.com/auth/calendar.events'
        ];
        this.calendar = null;
        this.auth = null;
        this.isInitialized = false;
    }

    /**
     * Initialize Google Calendar API with enhanced error handling and clean logging
     */
    async initialize() {
        try {
            if (this.isInitialized) {
                console.log('📱 Google Meet: Already initialized');
                return true;
            }

            console.log('🔄 Google Meet: Initializing...');

            // Load credentials with proper logging
            let credentials;
            if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
                credentials = {
                    web: {
                        client_id: process.env.GOOGLE_CLIENT_ID,
                        client_secret: process.env.GOOGLE_CLIENT_SECRET,
                        project_id: process.env.GOOGLE_PROJECT_ID,
                        auth_uri: "https://accounts.google.com/o/oauth2/auth",
                        token_uri: "https://oauth2.googleapis.com/token",
                        auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs"
                    }
                };
                console.log('📱 Google Meet: Environment credentials loaded');

                // Log API key availability (for Google Calendar API)
                if (process.env.GOOGLE_API_KEY) {
                    console.log('📱 Google Meet: Google API key configured for enhanced calendar features');
                }
            } else {
                try {
                    credentials = require(this.credentialsPath);
                    console.log('📱 Google Meet: File credentials loaded');
                } catch (fileError) {
                    console.log('📱 Google Meet: No credentials configured - API will be unavailable');
                    throw new Error('Google credentials not configured');
                }
            }

            // Create OAuth2 client
            const { client_id, client_secret } = credentials.web;
            this.auth = new google.auth.OAuth2(
                client_id,
                client_secret,
                `${process.env.FRONTEND_URL}/auth/google/callback`
            );

            // Check for tokens
            const hasAccessToken = process.env.GOOGLE_ACCESS_TOKEN &&
                process.env.GOOGLE_ACCESS_TOKEN !== '' &&
                process.env.GOOGLE_ACCESS_TOKEN !== 'your_google_access_token_here';
            const hasRefreshToken = process.env.GOOGLE_REFRESH_TOKEN &&
                process.env.GOOGLE_REFRESH_TOKEN !== '' &&
                process.env.GOOGLE_REFRESH_TOKEN !== 'your_google_refresh_token_here';

            if (hasAccessToken) {
                console.log('📱 Google Meet: Setting up OAuth tokens...');

                const credentials = {
                    access_token: process.env.GOOGLE_ACCESS_TOKEN,
                    token_type: 'Bearer'
                };

                if (hasRefreshToken) {
                    credentials.refresh_token = process.env.GOOGLE_REFRESH_TOKEN;
                    credentials.scope = this.scopes.join(' ');
                    credentials.expiry_date = Date.now() + 3600000;
                }

                this.auth.setCredentials(credentials);

                if (hasRefreshToken && client_secret && client_secret !== '************') {
                    this.auth.on('tokens', (tokens) => {
                        if (tokens.access_token) {
                            console.log('📱 Google Meet: OAuth tokens refreshed automatically');
                        }
                    });
                }

                this.calendar = google.calendar({ version: 'v3', auth: this.auth });

                await this.testConnection();

                this.isInitialized = true;
                console.log('📱 Google Meet: ✅ Initialized and ready');
                return true;
            } else {
                console.log('📱 Google Meet: ⚠️  OAuth tokens not configured - requires authorization');
                return false;
            }

        } catch (error) {
            console.log(`📱 Google Meet: ❌ Failed to initialize - ${error.message}`);
            this.isInitialized = false;
            return false;
        }
    }

    /**
     * Check if service is configured
     */
    async isConfigured() {
        try {
            return await this.initialize();
        } catch (error) {
            return false;
        }
    }

    /**
     * Check connection status for provider management
     */
    async checkConnection() {
        try {
            const hasCredentials = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
            const hasTokens = !!(process.env.GOOGLE_ACCESS_TOKEN && process.env.GOOGLE_REFRESH_TOKEN);

            if (!hasCredentials) {
                return {
                    connected: false,
                    hasCredentials: false,
                    message: 'Google OAuth credentials not configured'
                };
            }

            if (!hasTokens) {
                return {
                    connected: false,
                    hasCredentials: true,
                    message: 'Google OAuth tokens not configured. Authorization required.'
                };
            }

            const initialized = await this.initialize();

            if (initialized) {
                return {
                    connected: true,
                    hasCredentials: true,
                    message: 'Google Meet connection verified'
                };
            } else {
                return {
                    connected: false,
                    hasCredentials: true,
                    message: 'Failed to authenticate with Google'
                };
            }
        } catch (error) {
            return {
                connected: false,
                hasCredentials: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
                message: error.message
            };
        }
    }

    /**
     * Get authorization URL for OAuth setup
     */
    async getAuthUrl(redirectUri) {
        try {
            if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
                throw new Error('Google OAuth credentials not configured');
            }

            const { client_id, client_secret } = {
                client_id: process.env.GOOGLE_CLIENT_ID,
                client_secret: process.env.GOOGLE_CLIENT_SECRET
            };

            const auth = new google.auth.OAuth2(
                client_id,
                client_secret,
                redirectUri || `${process.env.FRONTEND_URL}/auth/google/callback`
            );

            const authUrl = auth.generateAuthUrl({
                access_type: 'offline',
                scope: this.scopes,
                prompt: 'consent'
            });

            console.log('📱 Google Meet: OAuth authorization URL generated');
            return authUrl;
        } catch (error) {
            console.log(`📱 Google Meet: ❌ Failed to generate auth URL - ${error.message}`);
            throw new Error(`Failed to generate Google auth URL: ${error.message}`);
        }
    }

    /**
     * Handle OAuth callback and set tokens
     */
    async handleOAuthCallback(code, redirectUri) {
        try {
            console.log('📱 Google Meet: Processing OAuth callback...');

            if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
                throw new Error('Google OAuth credentials not configured');
            }

            const { client_id, client_secret } = {
                client_id: process.env.GOOGLE_CLIENT_ID,
                client_secret: process.env.GOOGLE_CLIENT_SECRET
            };

            const auth = new google.auth.OAuth2(
                client_id,
                client_secret,
                redirectUri || `${process.env.FRONTEND_URL}/auth/google/callback`
            );

            const { tokens } = await auth.getToken(code);

            process.env.GOOGLE_ACCESS_TOKEN = tokens.access_token;
            if (tokens.refresh_token) {
                process.env.GOOGLE_REFRESH_TOKEN = tokens.refresh_token;
            }

            console.log('📱 Google Meet: OAuth tokens stored successfully');

            const testConnection = await this.initialize();

            if (testConnection) {
                console.log('📱 Google Meet: ✅ OAuth connection verified');
                return {
                    success: true,
                    tokens: tokens,
                    userInfo: { connected: true }
                };
            } else {
                console.log('📱 Google Meet: ❌ OAuth connection verification failed');
                return {
                    success: false,
                    error: 'Failed to verify connection with new tokens'
                };
            }
        } catch (error) {
            console.log(`📱 Google Meet: ❌ OAuth callback failed - ${error.message}`);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Clear stored tokens
     */
    async clearTokens() {
        try {
            delete process.env.GOOGLE_ACCESS_TOKEN;
            delete process.env.GOOGLE_REFRESH_TOKEN;
            this.auth = null;
            this.calendar = null;
            this.isInitialized = false;
            console.log('📱 Google Meet: Tokens cleared successfully');
            return true;
        } catch (error) {
            console.log(`📱 Google Meet: ❌ Failed to clear tokens - ${error.message}`);
            return false;
        }
    }

    /**
     * Test Google Calendar connection with clean logging
     */
    async testConnection() {
        try {
            console.log('📱 Google Meet: Testing API connection...');

            const response = await this.calendar.calendarList.list({
                maxResults: 1
            });

            console.log(`📱 Google Meet: ✅ API connection successful (${response.data.items?.length || 0} calendars found)`);
            return true;
        } catch (error) {
            console.log(`📱 Google Meet: ❌ API connection failed - ${error.message}`);

            if (error.code === 401) {
                console.log('📱 Google Meet: Attempting to refresh access token...');

                try {
                    const hasClientSecret = process.env.GOOGLE_CLIENT_SECRET &&
                        process.env.GOOGLE_CLIENT_SECRET !== '************';

                    if (hasClientSecret && process.env.GOOGLE_REFRESH_TOKEN) {
                        const { credentials } = await this.auth.refreshAccessToken();
                        console.log('📱 Google Meet: ✅ Access token refreshed successfully');

                        const retryResponse = await this.calendar.calendarList.list({
                            maxResults: 1
                        });
                        console.log('📱 Google Meet: ✅ API connection successful after token refresh');
                        return true;
                    } else {
                        console.log('📱 Google Meet: ⚠️  Cannot refresh token - missing credentials');
                        throw new Error('Token expired and cannot be refreshed');
                    }
                } catch (refreshError) {
                    console.log(`📱 Google Meet: ❌ Token refresh failed - ${refreshError.message}`);
                    throw refreshError;
                }
            } else if (error.code === 403) {
                console.log('📱 Google Meet: ❌ Permission error - Calendar API may not be enabled');
            }

            throw error;
        }
    }

    /**
     * Create a Google Meet link with clean logging
     */
    async createMeeting(eventData) {
        try {
            console.log('📱 Google Meet: Creating meeting...');
            console.log(`📱 Google Meet: Event - ${eventData.summary}`);

            const initialized = await this.initialize();
            if (!initialized) {
                console.log('📱 Google Meet: ⚠️  API not available - using fallback');
                return this.createFallbackMeeting(eventData);
            }

            await this.refreshTokensIfNeeded();

            const startDateTime = new Date(`${eventData.startDateTime}:00`);
            const endDateTime = new Date(startDateTime.getTime() + (eventData.duration * 60000));

            console.log(`📱 Google Meet: Duration - ${eventData.duration} minutes`);

            let organizerEmail = process.env.GOOGLE_ORGANIZER_EMAIL || process.env.EMAIL_FROM;
            let isDashboardMeeting = false;

            if (eventData.attendees && eventData.attendees.length > 0) {
                const dashboardOrganizer = eventData.attendees.find(a => a.isOrganizer === true);
                if (dashboardOrganizer) {
                    isDashboardMeeting = true;
                    console.log('📱 Google Meet: Dashboard meeting detected');

                    const systemEmail = process.env.EMAIL_FROM;
                    if (dashboardOrganizer.email === systemEmail) {
                        organizerEmail = dashboardOrganizer.email;
                        console.log('📱 Google Meet: Using dashboard organizer as host');
                    } else {
                        organizerEmail = systemEmail;
                        console.log('📱 Google Meet: Using system account as host');
                    }
                }
            }

            if (!organizerEmail || organizerEmail === '' || organizerEmail === 'no-reply@example.com') {
                throw new Error('Organizer email not properly configured');
            }

            const attendees = [];

            attendees.push({
                email: organizerEmail,
                displayName: eventData.attendees?.find(a => a.email === organizerEmail)?.name || 'Meeting Organizer',
                organizer: true,
                responseStatus: 'accepted',
                resource: true
            });

            if (isDashboardMeeting) {
                const dashboardOrganizer = eventData.attendees.find(a => a.isOrganizer === true);
                if (dashboardOrganizer && dashboardOrganizer.email !== organizerEmail) {
                    attendees.push({
                        email: dashboardOrganizer.email,
                        displayName: dashboardOrganizer.name || 'Dashboard User',
                        responseStatus: 'accepted',
                        optional: false
                    });
                }
            }

            if (eventData.attendees && eventData.attendees.length > 0) {
                eventData.attendees.forEach(attendee => {
                    if (attendee.email !== organizerEmail &&
                        !(isDashboardMeeting && attendee.isOrganizer === true)) {
                        attendees.push({
                            email: attendee.email,
                            displayName: attendee.name || attendee.email.split('@')[0],
                            responseStatus: 'needsAction'
                        });
                    }
                });
            }

            console.log(`📱 Google Meet: Adding ${attendees.length} attendees`);

            const calendarEvent = {
                summary: eventData.summary,
                description: this.formatEventDescription(eventData),
                start: {
                    dateTime: startDateTime.toISOString(),
                    timeZone: eventData.timezone || 'UTC',
                },
                end: {
                    dateTime: endDateTime.toISOString(),
                    timeZone: eventData.timezone || 'UTC',
                },
                attendees: attendees,
                organizer: {
                    email: organizerEmail,
                    displayName: eventData.attendees?.find(a => a.email === organizerEmail)?.name || 'Meeting Organizer',
                    self: true
                },
                creator: {
                    email: organizerEmail,
                    displayName: eventData.attendees?.find(a => a.email === organizerEmail)?.name || 'Meeting Organizer'
                },
                conferenceData: {
                    createRequest: {
                        requestId: `MeetSlot-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                        conferenceSolutionKey: {
                            type: 'hangoutsMeet'
                        }
                    }
                },
                reminders: {
                    useDefault: false,
                    overrides: [
                        { method: 'email', minutes: 24 * 60 },
                        { method: 'email', minutes: 60 },
                        { method: 'popup', minutes: 15 },
                    ],
                },
                guestsCanInviteOthers: false,
                guestsCanSeeOtherGuests: true,
                guestsCanModify: false,
                visibility: 'default',
                privateCopy: false
            };

            console.log('📱 Google Meet: Creating calendar event...');

            const response = await this.calendar.events.insert({
                calendarId: 'primary',
                resource: calendarEvent,
                conferenceDataVersion: 1,
                sendUpdates: 'all'
            });

            const createdEvent = response.data;

            const meetUrl = createdEvent.conferenceData?.entryPoints?.[0]?.uri;
            const meetId = createdEvent.conferenceData?.conferenceId;
            const dialInNumber = createdEvent.conferenceData?.entryPoints?.find(ep => ep.entryPointType === 'phone')?.uri;

            if (!meetUrl) {
                console.log('📱 Google Meet: ⚠️  Meeting link not generated - using fallback');
                return this.createFallbackMeeting(eventData);
            }

            const meetingDetails = {
                success: true,
                eventId: createdEvent.id,
                meetingId: meetId,
                meetUrl: meetUrl,
                joinUrl: meetUrl,
                dialInNumber: dialInNumber,
                htmlLink: createdEvent.htmlLink,
                title: createdEvent.summary,
                startTime: createdEvent.start.dateTime,
                endTime: createdEvent.end.dateTime,
                created: createdEvent.created,
                status: 'confirmed',
                attendees: createdEvent.attendees || [],
                location: `Google Meet: ${meetUrl}`,
                calendarEventId: createdEvent.id
            };

            console.log('📱 Google Meet: ✅ Meeting created successfully');
            console.log(`📱 Google Meet: Meeting URL - ${meetUrl}`);
            console.log(`📱 Google Meet: Event ID - ${createdEvent.id}`);

            return meetingDetails;

        } catch (error) {
            console.log(`📱 Google Meet: ❌ Failed to create meeting - ${error.message}`);

            if (error.code === 401 || error.message.includes('OAuth') || error.message.includes('unauthorized')) {
                console.log('📱 Google Meet: OAuth authentication required');
                return this.createFallbackMeeting(eventData, 'OAuth authentication required');
            }

            return this.createFallbackMeeting(eventData, error.message);
        }
    }

    /**
     * Format event description for Google Calendar
     */
    formatEventDescription(eventData) {
        let description = eventData.description || '';

        if (eventData.attendees && eventData.attendees.length > 0) {
            description += '\n\n--- Meeting Details ---\n';
            description += `Duration: ${eventData.duration} minutes\n`;
            description += `Attendees: ${eventData.attendees.map(a => `${a.name} (${a.email})`).join(', ')}\n`;
        }

        description += '\n\nGenerated by MeetSlot.ai';
        return description;
    }

    /**
     * Create fallback meeting when Google API fails
     */
    createFallbackMeeting(eventData, errorReason = 'Google Calendar API not configured') {
        console.log('📱 Google Meet: Creating fallback meeting info...');

        return {
            success: false,
            eventId: null,
            meetingId: null,
            meetUrl: null,
            joinUrl: null,
            dialInNumber: null,
            htmlLink: null,
            title: eventData.summary || 'Meeting',
            startTime: eventData.startDateTime,
            endTime: new Date(new Date(`${eventData.startDateTime}:00`).getTime() + (eventData.duration * 60000)).toISOString(),
            created: new Date().toISOString(),
            status: 'no_meeting_link',
            error: errorReason,
            location: 'Video call details will be provided separately',
            fallbackInstructions: {
                message: 'Google Meet integration is not configured.',
                setup: [
                    '1. Configure Google OAuth credentials',
                    '2. Set GOOGLE_ACCESS_TOKEN and GOOGLE_REFRESH_TOKEN',
                    '3. Enable Google Calendar API'
                ]
            }
        };
    }

    /**
     * Refresh OAuth tokens if needed
     */
    async refreshTokensIfNeeded() {
        try {
            if (!this.auth) {
                throw new Error('OAuth client not initialized');
            }

            const credentials = this.auth.credentials;
            const now = Date.now();
            const expiryTime = credentials.expiry_date;

            if (!expiryTime || now >= (expiryTime - 300000)) {
                console.log('📱 Google Meet: Refreshing OAuth tokens...');

                try {
                    const { credentials: newCredentials } = await this.auth.refreshAccessToken();
                    this.auth.setCredentials(newCredentials);
                    console.log('📱 Google Meet: ✅ OAuth tokens refreshed');
                } catch (refreshError) {
                    console.log(`📱 Google Meet: ❌ Token refresh failed - ${refreshError.message}`);
                    throw refreshError;
                }
            }

            return true;
        } catch (error) {
            console.log(`📱 Google Meet: ❌ Token management failed - ${error.message}`);
            throw new Error(`OAuth token refresh failed: ${error.message}`);
        }
    }

    /**
     * Update an existing Google Calendar event
     */
    async updateMeeting(eventId, updateData) {
        try {
            const initialized = await this.initialize();
            if (!initialized) {
                throw new Error('Google Calendar API not available');
            }

            await this.refreshTokensIfNeeded();

            console.log(`📱 Google Meet: Updating event ${eventId}`);

            const response = await this.calendar.events.patch({
                calendarId: 'primary',
                eventId: eventId,
                resource: updateData,
                conferenceDataVersion: 1,
                sendUpdates: 'all'
            });

            console.log('📱 Google Meet: ✅ Event updated successfully');
            return response.data;
        } catch (error) {
            console.log(`📱 Google Meet: ❌ Failed to update event - ${error.message}`);
            throw error;
        }
    }

    /**
     * Delete a Google Calendar event
     */
    async deleteMeeting(eventId) {
        try {
            const initialized = await this.initialize();
            if (!initialized) {
                throw new Error('Google Calendar API not available');
            }

            await this.refreshTokensIfNeeded();

            console.log(`📱 Google Meet: Deleting event ${eventId}`);

            await this.calendar.events.delete({
                calendarId: 'primary',
                eventId: eventId,
                sendUpdates: 'all'
            });

            console.log('📱 Google Meet: ✅ Event deleted successfully');
            return true;
        } catch (error) {
            console.log(`📱 Google Meet: ❌ Failed to delete event - ${error.message}`);
            throw error;
        }
    }

    /**
     * Get authorization URL for OAuth setup
     */
    getAuthUrl() {
        if (!this.auth) {
            throw new Error('OAuth client not initialized');
        }

        return this.auth.generateAuthUrl({
            access_type: 'offline',
            scope: this.scopes,
            prompt: 'consent'
        });
    }

    /**
     * Set OAuth tokens from authorization code
     */
    async setTokens(code) {
        try {
            const { tokens } = await this.auth.getToken(code);
            this.auth.setCredentials(tokens);

            console.log('📱 Google Meet: ✅ OAuth tokens set successfully');
            return tokens;
        } catch (error) {
            console.log(`📱 Google Meet: ❌ Failed to set OAuth tokens - ${error.message}`);
            throw error;
        }
    }
}

// Export singleton instance
module.exports = new GoogleMeetService();
