const axios = require('axios');

class ZoomService {
    constructor() {
        this.baseURL = 'https://api.zoom.us/v2/';
        this.accountId = process.env.ZOOM_ACCOUNT_ID;
        this.clientId = process.env.ZOOM_CLIENT_ID;
        this.clientSecret = process.env.ZOOM_CLIENT_SECRET;
        this.secretToken = process.env.ZOOM_SECRET_TOKEN;
        this.verificationToken = process.env.ZOOM_VERIFICATION_TOKEN;
        this.accessToken = null;
        this.tokenExpiry = null;
        this.isInitialized = false;
    }

    /**
     * Initialize Zoom Service with Server-to-Server OAuth
     */
    async initialize() {
        try {
            if (this.isInitialized && this.accessToken && this.tokenExpiry > Date.now()) {
                console.log('🎥 Zoom: Already initialized');
                return true;
            }

            console.log('🔄 Zoom: Initializing...');

            // Check credentials
            if (!this.accountId || !this.clientId || !this.clientSecret) {
                console.log('🎥 Zoom: ⚠️  Credentials not configured - API will be unavailable');
                return false;
            }

            console.log('🎥 Zoom: Server-to-Server OAuth credentials found');

            // Get Server-to-Server OAuth token
            await this.getAccessToken();

            // Test the connection
            const connectionTest = await this.testConnection();
            if (!connectionTest) {
                console.log('🎥 Zoom: ❌ Connection test failed');
                return false;
            }

            this.isInitialized = true;
            console.log('🎥 Zoom: ✅ Initialized and ready');
            return true;

        } catch (error) {
            console.log(`🎥 Zoom: ❌ Failed to initialize - ${error.message}`);
            this.isInitialized = false;
            return false;
        }
    }

    /**
     * Test Zoom API connection
     */
    async testConnection() {
        try {
            console.log('🎥 Zoom: Testing API connection...');

            const response = await axios.get(`${this.baseURL}users/me`, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                }
            });

            console.log(`🎥 Zoom: ✅ API connection successful (Account: ${response.data.account_id})`);
            return true;

        } catch (error) {
            console.log(`🎥 Zoom: ❌ API connection failed - ${error.message}`);

            // Check for specific error types
            if (error.response?.status === 401) {
                console.log('🎥 Zoom: Attempting to refresh access token...');
                if (this.clientSecret) {
                    try {
                        await this.getAccessToken();
                        console.log('🎥 Zoom: ✅ Access token refreshed successfully');
                        return await this.testConnection();
                    } catch (refreshError) {
                        console.log(`🎥 Zoom: ❌ Token refresh failed - ${refreshError.message}`);
                        return false;
                    }
                }
            }

            return false;
        }
    }
    /**
     * Get OAuth access token for Zoom API
     */
    async getAccessToken(meetingData) {
        try {
            // Check if we have a valid token
            if (this.accessToken && this.tokenExpiry && Date.now() < this.tokenExpiry) {
                return this.accessToken;
            }

            const tokenData = {
                grant_type: 'account_credentials',
                account_id: meetingData.accountId
            };

            const credentials = Buffer.from(`${meetingData.clientId}:${meetingData.clientSecret}`).toString('base64');

            const response = await axios.post(
                'https://zoom.us/oauth/token',
                new URLSearchParams(tokenData),
                {
                    headers: {
                        'Authorization': `Basic ${credentials}`,
                        'Content-Type': 'application/x-www-form-urlencoded'
                    }
                }
            );

            if (response.data.access_token) {
                this.accessToken = response.data.access_token;
                // Set expiry time (token expires in 1 hour, refresh 5 minutes before)
                this.tokenExpiry = Date.now() + ((response.data.expires_in - 300) * 1000);
                return this.accessToken;
            }

            throw new Error('Failed to obtain access token');

        } catch (error) {
            if (error.response?.data?.error === 'invalid_request') {
                throw new Error('Invalid Zoom credentials. Please check your Account ID, Client ID, and Client Secret.');
            }

            if (error.response?.data?.error === 'unsupported_grant_type') {
                throw new Error('Unsupported grant type. Please ensure your Zoom app is configured as a Server-to-Server OAuth app with the correct scopes (meeting:write:meeting, meeting:read:meeting, user:read:user).');
            }

            if (error.response?.status === 401) {
                throw new Error('Zoom authentication failed. Please verify your credentials in the .env file.');
            }

            throw new Error(`Failed to authenticate with Zoom API: ${error.response?.data?.error_description || error.message}`);
        }
    }

    /**
     * Create a Zoom meeting
     */
    async createMeeting(meetingData) {
        try {
            console.log('🎥 Zoom: Creating meeting for:', meetingData.topic || meetingData.summary || 'Meeting');

            // Ensure we have a valid token
            if (!this.accessToken || this.tokenExpiry <= Date.now()) {
                await this.getAccessToken(meetingData);
            }

            const {
                topic = meetingData.summary || 'Meeting',
                startTime = meetingData.startDateTime,
                duration = meetingData.duration || 60,
                timezone = meetingData.timezone || 'UTC',
                guestName = meetingData.attendees?.[0]?.name || 'Guest',
                password = null,
                agenda = meetingData.description || `Meeting with ${guestName}`,
                settings = {}
            } = meetingData;

            // Format the meeting data for Zoom API
            const zoomMeetingData = {
                topic: topic,
                type: 2, // Scheduled meeting
                start_time: new Date(startTime).toISOString(),
                duration: duration,
                timezone: timezone,
                password: password || this.generateMeetingPassword(),
                agenda: agenda,
                settings: {
                    host_video: true,
                    participant_video: true,
                    cn_meeting: false,
                    in_meeting: false,
                    join_before_host: true,
                    mute_upon_entry: false,
                    watermark: false,
                    use_pmi: false,
                    approval_type: 0, // Automatically approve
                    audio: 'both', // Both computer and phone audio
                    auto_recording: 'none',
                    enforce_login: false,
                    enforce_login_domains: '',
                    alternative_hosts: '',
                    close_registration: false,
                    show_share_button: true,
                    allow_multiple_devices: true,
                    registrants_email_notification: true,
                    meeting_authentication: false,
                    waiting_room: false,
                    ...settings
                }
            };

            console.log('🎥 Zoom: Meeting payload:', JSON.stringify(zoomMeetingData, null, 2));

            const response = await axios.post(
                `${this.baseURL}users/me/meetings`,
                zoomMeetingData,
                {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            const meeting = response.data;

            console.log('🎥 Zoom: ✅ Meeting created successfully');
            console.log(`🎥 Zoom: Meeting ID: ${meeting.id}`);
            console.log(`🎥 Zoom: Join URL: ${meeting.join_url}`);

            // CRITICAL FIX: Enhanced return structure to ensure meetingLink is always available
            // Log all available fields for debugging
            console.log('🎥 Zoom Meeting Raw Data:', JSON.stringify({
                id: meeting.id,
                join_url: meeting.join_url,
                password: meeting.password,
                start_url: meeting.start_url
            }, null, 2));

            return {
                success: true,
                id: meeting.id.toString(), // For backward compatibility
                meetingId: meeting.id.toString(),
                meetingNumber: meeting.id,
                topic: meeting.topic,
                startTime: meeting.start_time,
                endTime: new Date(new Date(meeting.start_time).getTime() + (meeting.duration * 60000)).toISOString(),
                duration: meeting.duration,
                timezone: meeting.timezone,
                // CRITICAL FIX: Ensure all possible URL field names are populated
                join_url: meeting.join_url, // For backward compatibility
                joinUrl: meeting.join_url,
                meetUrl: meeting.join_url,
                meetingUrl: meeting.join_url,
                meetingLink: meeting.join_url, // Add this field - used in eventController
                url: meeting.join_url, // Add this field for compatibility
                startUrl: meeting.start_url,
                password: meeting.password,
                hostId: meeting.host_id,
                hostEmail: meeting.host_email,
                status: 'confirmed',
                created: meeting.created_at,
                uuid: meeting.uuid
            };

        } catch (error) {
            console.error('🎥 Zoom: ❌ Meeting creation error:', error.response?.data || error.message);

            if (error.response?.status === 401) {
                // Token might be expired, clear it and retry once
                this.accessToken = null;
                this.tokenExpiry = null;
                console.error('🎥 Zoom: Authentication failed, clearing token cache');
            }

            // Return fallback meeting info
            return this.createFallbackMeeting(meetingData, error.message);
        }
    }

    /**
     * Create fallback meeting when Zoom API fails
     */
    createFallbackMeeting(meetingData, errorReason = 'Zoom API not configured') {
        console.log('🎥 Zoom: Creating fallback meeting info...');

        const startTime = meetingData.startTime || meetingData.startDateTime;
        const duration = meetingData.duration || 60;

        return {
            success: false,
            meetingId: null,
            meetingNumber: null,
            topic: meetingData.topic || meetingData.summary || 'Meeting',
            startTime: startTime,
            endTime: startTime ? new Date(new Date(startTime).getTime() + (duration * 60000)).toISOString() : null,
            duration: duration,
            timezone: meetingData.timezone || 'UTC',
            joinUrl: null,
            meetUrl: null,
            startUrl: null,
            password: null,
            hostId: null,
            hostEmail: null,
            status: 'no_meeting_link',
            created: new Date().toISOString(),
            error: errorReason,
            fallbackInstructions: {
                message: 'Zoom integration is not configured.',
                setup: [
                    '1. Configure Zoom Server-to-Server OAuth credentials',
                    '2. Set ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, and ZOOM_CLIENT_SECRET',
                    '3. Enable Zoom API permissions'
                ]
            }
        };
    }

    /**
     * Update a Zoom meeting
     */
    async updateMeeting(meetingId, updateData) {
        try {
            console.log(`🔄 Updating Zoom meeting: ${meetingId}`);

            // Ensure we have a valid token
            if (!this.accessToken || this.tokenExpiry <= Date.now()) {
                await this.getAccessToken();
            }

            const response = await axios.patch(
                `${this.baseURL}meetings/${meetingId}`,
                updateData,
                {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            console.log('✅ Zoom meeting updated successfully');
            return { success: true, data: response.data };

        } catch (error) {
            console.error('❌ Zoom meeting update error:', error.response?.data || error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * Cancel/Delete a Zoom meeting
     */
    async cancelMeeting(meetingId) {
        try {
            console.log(`🗑️ Canceling Zoom meeting: ${meetingId}`);

            // Ensure we have a valid token
            if (!this.accessToken || this.tokenExpiry <= Date.now()) {
                await this.getAccessToken();
            }

            await axios.delete(
                `${this.baseURL}meetings/${meetingId}`,
                {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`
                    }
                }
            );

            console.log('✅ Zoom meeting canceled successfully');
            return { success: true, message: 'Meeting canceled successfully' };

        } catch (error) {
            console.error('❌ Zoom meeting cancellation error:', error.response?.data || error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete a Zoom meeting (alias for cancelMeeting)
     */
    async deleteMeeting(meetingId) {
        return await this.cancelMeeting(meetingId);
    }

    /**
     * Get meeting details
     */
    async getMeeting(meetingId) {
        try {
            console.log(`📋 Getting Zoom meeting details: ${meetingId}`);

            // Ensure we have a valid token
            if (!this.accessToken || this.tokenExpiry <= Date.now()) {
                await this.getAccessToken();
            }

            const response = await axios.get(
                `${this.baseURL}meetings/${meetingId}`,
                {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`
                    }
                }
            );

            console.log('✅ Zoom meeting details retrieved successfully');
            return { success: true, data: response.data };

        } catch (error) {
            console.error('❌ Zoom get meeting error:', error.response?.data || error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * List user's meetings
     */
    async listMeetings(type = 'scheduled') {
        try {
            console.log('📋 Listing Zoom meetings...');

            // Ensure we have a valid token
            if (!this.accessToken || this.tokenExpiry <= Date.now()) {
                await this.getAccessToken();
            }

            const response = await axios.get(`${this.baseURL}users/me/meetings`, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                },
                params: {
                    type: type,
                    page_size: 300
                }
            });

            console.log('✅ Zoom meetings listed successfully');
            return { success: true, data: response.data };

        } catch (error) {
            console.error('❌ Failed to list Zoom meetings:', error.message);
            if (error.response) {
                console.error('📝 Error response:', error.response.data);
            }
            return { success: false, error: error.message };
        }
    }

    /**
     * Check if Zoom service is properly configured
     */
    async isConfigured() {
        try {
            return await this.initialize();
        } catch (error) {
            return false;
        }
    }

    /**
     * Refresh token if needed (Server-to-Server OAuth doesn't need refresh)
     */
    async refreshTokensIfNeeded() {
        try {
            if (!this.accessToken || this.tokenExpiry <= Date.now() + 300000) { // Refresh 5 minutes before expiry
                console.log('🔄 Access token expired or about to expire, getting new token...');
                await this.getAccessToken();
                return true;
            }
            return true;
        } catch (error) {
            console.error('❌ Failed to refresh Zoom token:', error.message);
            return false;
        }
    }

    /**
     * Generate a secure meeting password
     */
    generateMeetingPassword() {
        const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
        let password = '';
        for (let i = 0; i < 6; i++) {
            password += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return password;
    }

    /**
     * Validate Zoom webhook signature
     */
    validateWebhookSignature(payload, timestamp, signature) {
        const crypto = require('crypto');
        const message = `v0:${timestamp}:${payload}`;
        const hashForVerify = crypto
            .createHmac('sha256', this.secretToken)
            .update(message, 'utf8')
            .digest('hex');
        const computedSignature = `v0=${hashForVerify}`;

        return crypto.timingSafeEqual(
            Buffer.from(signature, 'utf8'),
            Buffer.from(computedSignature, 'utf8')
        );
    }

    /**
     * Format meeting data for email templates
     */
    formatMeetingForEmail(zoomMeeting, bookingData) {
        return {
            meetingId: zoomMeeting.meetingId,
            meetingNumber: zoomMeeting.meetingNumber,
            topic: zoomMeeting.topic,
            joinUrl: zoomMeeting.joinUrl,
            password: zoomMeeting.password,
            startTime: zoomMeeting.startTime,
            duration: zoomMeeting.duration,
            timezone: zoomMeeting.timezone,
            guestName: bookingData.guestInfo?.name,
            guestEmail: bookingData.guestInfo?.email,
            hostEmail: zoomMeeting.hostEmail
        };
    }

    /**
     * Health check for Zoom service
     */
    async healthCheck() {
        try {
            const accessToken = await this.getAccessToken();

            // Test API access by getting user info
            const response = await axios.get(
                `${this.baseURL}users/me`,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`
                    }
                }
            );

            return {
                status: 'healthy',
                accountId: response.data.account_id,
                email: response.data.email,
                type: response.data.type,
                tokenValid: true
            };

        } catch (error) {
            return {
                status: 'unhealthy',
                error: error.message,
                tokenValid: false
            };
        }
    }

    /**
     * Check connection status for provider management
     */
    async checkConnection() {
        try {
            const hasCredentials = !!(this.accountId && this.clientId && this.clientSecret);

            if (!hasCredentials) {
                return {
                    connected: false,
                    hasCredentials: false,
                    message: 'Zoom credentials not configured'
                };
            }

            // Test the connection
            const accessToken = await this.getAccessToken();

            if (accessToken) {
                return {
                    connected: true,
                    hasCredentials: true,
                    message: 'Zoom connection verified'
                };
            } else {
                return {
                    connected: false,
                    hasCredentials: true,
                    message: 'Failed to authenticate with Zoom'
                };
            }
        } catch (error) {
            return {
                connected: false,
                hasCredentials: !!(this.accountId && this.clientId && this.clientSecret),
                message: error.message
            };
        }
    }
}

module.exports = new ZoomService();
