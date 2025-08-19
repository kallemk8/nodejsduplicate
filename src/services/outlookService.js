const axios = require('axios');

class OutlookService {
    constructor() {
        this.baseURL = 'https://graph.microsoft.com/v1.0/';
        this.authURL = 'https://login.microsoftonline.com/';
        this.clientId = process.env.OUTLOOK_CLIENT_ID;
        this.clientSecret = process.env.OUTLOOK_CLIENT_SECRET;
        this.tenantId = process.env.OUTLOOK_TENANT_ID;
        this.redirectUri = process.env.OUTLOOK_REDIRECT_URI;
        this.accessToken = null;
        this.refreshToken = null;
        this.tokenExpiry = null;
        this.isInitialized = false;

        // Required scopes for Teams/Outlook integration
        this.scopes = [
            'https://graph.microsoft.com/User.Read',
            'https://graph.microsoft.com/Calendars.ReadWrite',
            'https://graph.microsoft.com/OnlineMeetings.ReadWrite',
            'https://graph.microsoft.com/offline_access'
        ];
    }

    /**
     * Initialize Outlook Service
     */
    async initialize() {
        try {
            if (this.isInitialized && this.accessToken && this.tokenExpiry > Date.now()) {
                console.log('📅 Outlook: Already initialized');
                return true;
            }

            console.log('🔄 Outlook: Initializing...');

            // Check credentials
            if (!this.clientId || !this.clientSecret || !this.tenantId) {
                console.log('📅 Outlook: ⚠️  Credentials not configured - API will be unavailable');
                return false;
            }

            console.log('📅 Outlook: OAuth credentials found');

            // Note: For Outlook, we need user authorization, so we can't auto-initialize like Zoom
            // The connection will be established during the OAuth flow

            this.isInitialized = true;
            console.log('📅 Outlook: ✅ Service ready for OAuth flow');
            return true;

        } catch (error) {
            console.error('📅 Outlook: ❌ Initialization failed:', error.message);
            return false;
        }
    }

    /**
     * Generate OAuth authorization URL with fallback tenant handling
     */
    getAuthorizationUrl(userCredentials = null) {
        try {
            // Import PKCE middleware if not already available
            const pkceMiddleware = require('../middleware/pkceMiddleware');

            const clientId = userCredentials?.clientId || this.clientId;
            let tenantId = userCredentials?.tenantId || this.tenantId;
            const redirectUri = userCredentials?.redirectUri || this.redirectUri;

            if (!clientId) {
                throw new Error('Missing required OAuth credentials');
            }

            // Fallback tenant handling - if specific tenant fails, use 'common'
            if (!tenantId || tenantId === 'undefined') {
                tenantId = 'common';
                console.log('📅 Outlook: Using fallback tenant "common"');
            }

            // Generate PKCE code_verifier and code_challenge
            const state = 'outlook_oauth'; // Use consistent state for identifying the flow
            const codeVerifier = pkceMiddleware.generateCodeVerifier();
            const codeChallenge = pkceMiddleware.generateCodeChallenge(codeVerifier);

            // Store the code_verifier for later verification
            pkceMiddleware.storeCodeVerifier(state, codeVerifier);

            console.log('📅 Outlook: Generated PKCE code_verifier and code_challenge');
            console.log(`📅 Outlook: Code verifier length: ${codeVerifier.length}`);
            console.log(`📅 Outlook: Code challenge length: ${codeChallenge.length}`);
            console.log(`📅 Outlook: Using redirect URI: ${redirectUri}`);

            const authUrl = new URL(`${this.authURL}${tenantId}/oauth2/v2.0/authorize`);

            authUrl.searchParams.append('client_id', clientId);
            authUrl.searchParams.append('response_type', 'code');
            authUrl.searchParams.append('redirect_uri', redirectUri);
            authUrl.searchParams.append('response_mode', 'query');
            authUrl.searchParams.append('scope', this.scopes.join(' '));
            authUrl.searchParams.append('state', state);

            // Add PKCE parameters - required for Microsoft OAuth cross-origin flows
            authUrl.searchParams.append('code_challenge', codeChallenge);
            authUrl.searchParams.append('code_challenge_method', 'S256');

            // Add prompt=consent to ensure fresh consent is requested
            authUrl.searchParams.append('prompt', 'consent');

            console.log('📅 Outlook: Generated authorization URL for tenant:', tenantId);
            return authUrl.toString();

        } catch (error) {
            console.error('📅 Outlook: Error generating auth URL:', error.message);
            throw error;
        }
    }

    /**
     * Exchange authorization code for access token with fallback tenant handling
     * @param {string} code - The authorization code from Microsoft OAuth
     * @param {Object} userCredentials - Optional user-specific credentials
     * @param {string} providedCodeVerifier - Optional code_verifier provided directly (for direct callbacks)
     */
    async exchangeCodeForTokens(code, userCredentials = null, providedCodeVerifier = null) {
        try {
            // ENHANCED DEBUGGING: Log inputs for troubleshooting
            console.log('📅 Outlook: Token Exchange START with params:', {
                codeLength: code ? code.length : 0,
                hasUserCredentials: !!userCredentials,
                userClientId: userCredentials?.clientId ? userCredentials.clientId.substring(0, 8) + '...' : 'NULL',
                userClientSecretLength: userCredentials?.clientSecret ? userCredentials.clientSecret.length : 0,
                userTenantId: userCredentials?.tenantId || 'NULL',
                userRedirectUri: userCredentials?.redirectUri || 'NULL',
                hasProvidedCodeVerifier: !!providedCodeVerifier
            });

            const clientId = userCredentials?.clientId || this.clientId;
            const clientSecret = userCredentials?.clientSecret || this.clientSecret;
            let tenantId = userCredentials?.tenantId || this.tenantId;
            const redirectUri = userCredentials?.redirectUri || this.redirectUri;

            // ENHANCED DEBUGGING: Log resolved values
            console.log('📅 Outlook: Using values:', {
                clientIdLength: clientId ? clientId.length : 0,
                clientSecretLength: clientSecret ? clientSecret.length : 0,
                tenantId: tenantId,
                redirectUri: redirectUri
            });

            // Fallback tenant handling
            if (!tenantId || tenantId === 'undefined') {
                tenantId = 'common';
                console.log('📅 Outlook: Using fallback tenant "common" for token exchange');
            }

            const tokenUrl = `${this.authURL}${tenantId}/oauth2/v2.0/token`;

            // Get code_verifier - either provided directly or from storage
            let codeVerifier = providedCodeVerifier;

            // If not provided directly, try to get from storage
            if (!codeVerifier) {
                // Import PKCE middleware
                const pkceMiddleware = require('../middleware/pkceMiddleware');

                // Get the stored code_verifier for this session state
                const state = 'outlook_oauth'; // Must match the state used in the authorization URL
                codeVerifier = pkceMiddleware.getCodeVerifier(state);
            }

            if (!codeVerifier) {
                console.error('📅 Outlook: No code_verifier found for state:', state);
                console.log('📅 Outlook: This may happen if the authorization took too long or the server restarted');
            }

            // Check and print code verifier length (should be around 43-128 chars)
            if (codeVerifier) {
                console.log(`📅 Outlook: Code verifier length: ${codeVerifier.length}`);
                if (codeVerifier.length < 43 || codeVerifier.length > 128) {
                    console.warn(`📅 Outlook: ⚠️ Code verifier length (${codeVerifier.length}) is outside recommended range (43-128)`);
                }
            } else {
                console.warn('📅 Outlook: ⚠️ Missing code_verifier - may cause PKCE verification to fail');
            }

            const tokenData = {
                client_id: clientId,
                client_secret: clientSecret,
                code: code,
                redirect_uri: redirectUri,
                grant_type: 'authorization_code'
            };

            // Only add code_verifier if we have one (Microsoft requires this for PKCE)
            if (codeVerifier) {
                tokenData.code_verifier = codeVerifier;
            }

            // ENHANCED DEBUGGING: Log token request details
            console.log('📅 Outlook: Making token request to:', tokenUrl);
            console.log('📅 Outlook: Token request payload:', {
                client_id: clientId ? clientId.substring(0, 8) + '...' : 'NULL',
                client_secret: clientSecret ? clientSecret.substring(0, 5) + '...' : 'NULL',
                code: code ? code.substring(0, 5) + '...' : 'NULL',
                redirect_uri: redirectUri,
                grant_type: 'authorization_code',
                scopeCount: this.scopes.length,
                hasCodeVerifier: !!codeVerifier,
                codeVerifierLength: codeVerifier ? codeVerifier.length : 0
            });

            // Convert token data to form URL encoded format
            const params = new URLSearchParams();
            for (const key in tokenData) {
                params.append(key, tokenData[key]);
            }

            const response = await axios.post(tokenUrl, params, {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Accept': 'application/json'
                },
                validateStatus: null // Don't throw on any status code for better debugging
            });

            // Log the full response for debugging
            console.log('📅 Outlook: Token response status:', response.status);
            console.log('📅 Outlook: Token response headers:', response.headers);

            // Check if we got a successful response
            if (response.status >= 200 && response.status < 300 && response.data.access_token) {
                this.accessToken = response.data.access_token;
                this.refreshToken = response.data.refresh_token;
                this.tokenExpiry = Date.now() + (response.data.expires_in * 1000);

                console.log('📅 Outlook: ✅ Tokens obtained successfully');
                console.log(`📅 Outlook: Access token length: ${this.accessToken.length}`);
                console.log(`📅 Outlook: Refresh token present: ${!!this.refreshToken}`);

                return {
                    success: true,
                    accessToken: this.accessToken,
                    refreshToken: this.refreshToken,
                    expiresIn: response.data.expires_in,
                    tokenType: response.data.token_type
                };
            } else {
                // Log the error response
                console.error('📅 Outlook: ❌ Token response error:', {
                    status: response.status,
                    statusText: response.statusText,
                    data: response.data
                });

                // Throw a more descriptive error
                throw new Error(
                    response.data.error_description ||
                    response.data.error ||
                    `No access token received (HTTP ${response.status})`
                );
            }

        } catch (error) {
            console.error('📅 Outlook: ❌ Token exchange failed:', {
                status: error.response?.status,
                statusText: error.response?.statusText,
                errorData: JSON.stringify(error.response?.data || {}),
                errorDescription: error.response?.data?.error_description || 'No error description',
                errorType: error.response?.data?.error || 'No error type',
                message: error.message,
                tenantId: userCredentials?.tenantId || this.tenantId,
                stack: error.stack
            });

            // ENHANCED DEBUGGING: More detailed error analysis
            const safeTenantId = userCredentials?.tenantId || this.tenantId || 'common';
            const safeRedirectUri = userCredentials?.redirectUri || this.redirectUri;
            console.error('📅 Outlook: ❌ Request details that failed:', {
                tokenUrl: `${this.authURL}${safeTenantId}/oauth2/v2.0/token`,
                redirectUri: safeRedirectUri,
                userProvidedCode: !!code,
                codeLength: code?.length || 0,
                codePrefix: code ? code.substring(0, 5) + '...' : 'NULL',
                userProvidedCredentials: !!userCredentials
            });

            // Provide more helpful error messages
            let errorMessage = 'Token exchange failed';

            // Extract more detailed error information
            const errorType = error.response?.data?.error;
            const errorDescription = error.response?.data?.error_description;

            if (errorType === 'invalid_grant') {
                errorMessage = 'Invalid authorization code (code expired or already used)';
            } else if (errorType === 'invalid_client') {
                errorMessage = 'Invalid client credentials (client ID or secret)';
            } else if (error.response?.status === 400) {
                if (errorDescription) {
                    errorMessage = `Authorization error: ${errorDescription.split('Trace ID:')[0].trim()}`;
                } else {
                    errorMessage = 'Invalid authorization code or credentials';
                }
            } else if (error.response?.status === 401) {
                errorMessage = 'Invalid client credentials';
            } else if (error.response?.status === 404) {
                errorMessage = 'Invalid tenant ID or endpoint not found';
            } else if (errorDescription) {
                // Remove the trace ID and timestamp information for cleaner error
                errorMessage = errorDescription.split('Trace ID:')[0].trim();
            }

            // Return a structured error response instead of throwing
            return {
                success: false,
                error: errorMessage,
                errorDetails: error.response?.data ? {
                    type: errorType,
                    code: error.response?.status,
                    description: errorDescription,
                    rawError: error.response?.data || {}
                } : undefined
            };
        }
    }

    /**
     * Refresh access token using refresh token
     */
    async refreshAccessToken(refreshToken, userCredentials = null) {
        try {
            const clientId = userCredentials?.clientId || this.clientId;
            const clientSecret = userCredentials?.clientSecret || this.clientSecret;
            const tenantId = userCredentials?.tenantId || this.tenantId;

            const tokenUrl = `${this.authURL}${tenantId}/oauth2/v2.0/token`;

            const tokenData = {
                client_id: clientId,
                client_secret: clientSecret,
                refresh_token: refreshToken,
                grant_type: 'refresh_token',
                scope: this.scopes.join(' ')
            };

            const response = await axios.post(tokenUrl, new URLSearchParams(tokenData), {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });

            if (response.data.access_token) {
                this.accessToken = response.data.access_token;
                this.refreshToken = response.data.refresh_token || refreshToken;
                this.tokenExpiry = Date.now() + (response.data.expires_in * 1000);

                console.log('📅 Outlook: ✅ Token refreshed successfully');

                return {
                    success: true,
                    accessToken: this.accessToken,
                    refreshToken: this.refreshToken,
                    expiresIn: response.data.expires_in
                };
            } else {
                throw new Error('No access token received during refresh');
            }

        } catch (error) {
            console.error('📅 Outlook: ❌ Token refresh failed:', error.response?.data || error.message);
            throw new Error(`Token refresh failed: ${error.response?.data?.error_description || error.message}`);
        }
    }

    /**
     * Test connection with current credentials
     */
    async testConnection(accessToken = null) {
        try {
            const token = accessToken || this.accessToken;

            if (!token) {
                return {
                    success: false,
                    message: 'No access token available'
                };
            }

            const response = await axios.get(`${this.baseURL}me`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.data && response.data.id) {
                console.log('📅 Outlook: ✅ Connection test successful');
                return {
                    success: true,
                    message: 'Outlook connection verified',
                    user: {
                        id: response.data.id,
                        email: response.data.mail || response.data.userPrincipalName,
                        displayName: response.data.displayName
                    }
                };
            } else {
                throw new Error('Invalid response from Microsoft Graph API');
            }

        } catch (error) {
            console.error('📅 Outlook: ❌ Connection test failed:', error.response?.data || error.message);
            return {
                success: false,
                message: error.response?.data?.error?.message || error.message || 'Outlook connection failed'
            };
        }
    }

    /**
     * Check if service has valid credentials
     */
    async checkConnection() {
        try {
            // Check for client secret placeholder
            if (this.clientSecret === 'your_client_secret_here' || !this.clientSecret) {
                return {
                    connected: false,
                    message: 'Client Secret not configured. Please add your Azure app client secret to the .env file.',
                    hasCredentials: Boolean(this.clientId && this.tenantId)
                };
            }

            if (!this.clientId || !this.tenantId) {
                return {
                    connected: false,
                    message: 'Outlook credentials not fully configured (missing Client ID or Tenant ID)',
                    hasCredentials: false
                };
            }

            if (!this.accessToken) {
                return {
                    connected: false,
                    message: 'OAuth authorization required - no access token available',
                    hasCredentials: true
                };
            }

            // Check if token is expired
            if (this.tokenExpiry && this.tokenExpiry < Date.now()) {
                return {
                    connected: false,
                    message: 'Access token expired - re-authorization required',
                    hasCredentials: true
                };
            }

            // Test the connection
            const testResult = await this.testConnection();

            return {
                connected: testResult.success,
                message: testResult.message,
                hasCredentials: true,
                user: testResult.user
            };

        } catch (error) {
            console.error('Outlook connection check failed:', error);
            return {
                connected: false,
                message: `Connection check failed: ${error.message}`,
                hasCredentials: Boolean(this.clientId && this.clientSecret && this.tenantId && this.clientSecret !== 'your_client_secret_here')
            };
        }
    }

    /**
     * Create a Teams meeting
     */
    async createTeamsMeeting(meetingData, accessToken = null) {
        try {
            const token = accessToken || this.accessToken;

            if (!token) {
                throw new Error('No access token available');
            }

            // Create online meeting
            const meetingPayload = {
                startDateTime: meetingData.startTime,
                endDateTime: meetingData.endTime,
                subject: meetingData.title || 'Meeting',
                participants: {
                    organizer: {
                        upn: meetingData.organizerEmail
                    },
                    attendees: meetingData.attendees ? meetingData.attendees.map(email => ({
                        upn: email
                    })) : []
                }
            };

            const response = await axios.post(`${this.baseURL}me/onlineMeetings`, meetingPayload, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.data && response.data.joinWebUrl) {
                console.log('📅 Outlook: ✅ Teams meeting created successfully');

                return {
                    success: true,
                    meetingId: response.data.id,
                    joinUrl: response.data.joinWebUrl,
                    meetingData: response.data
                };
            } else {
                throw new Error('Failed to create Teams meeting');
            }

        } catch (error) {
            console.error('📅 Outlook: ❌ Failed to create Teams meeting:', error.response?.data || error.message);
            throw new Error(`Failed to create Teams meeting: ${error.response?.data?.error?.message || error.message}`);
        }
    }

    /**
     * Create calendar event with Teams meeting
     * Enhanced with professional email formatting and improved calendar details
     */
    async createCalendarEvent(eventData, accessToken = null) {
        try {
            const token = accessToken || this.accessToken;

            if (!token) {
                throw new Error('No access token available');
            }

            // Format date and time for display
            const startDate = new Date(eventData.startTime);
            const endDate = new Date(eventData.endTime);

            // Format duration
            const durationMs = endDate - startDate;
            const durationMinutes = Math.floor(durationMs / 60000);
            const hours = Math.floor(durationMinutes / 60);
            const minutes = durationMinutes % 60;
            const durationText = `${hours > 0 ? `${hours} hour${hours > 1 ? 's' : ''}` : ''}${hours > 0 && minutes > 0 ? ' and ' : ''}${minutes > 0 ? `${minutes} minute${minutes > 1 ? 's' : ''}` : ''}`;

            // Create rich HTML content for the meeting
            const htmlContent = `
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px;">
                    <div style="padding: 20px; background-color: #0078d4; color: white;">
                        <h2 style="margin: 0;">${eventData.title}</h2>
                    </div>
                    <div style="padding: 20px; background-color: #f9f9f9; border: 1px solid #ddd;">
                        <p style="font-size: 16px;">${eventData.description || 'Join us for a meeting.'}</p>
                        
                        <div style="margin: 20px 0; padding: 15px; background-color: #f0f7ff; border-left: 4px solid #0078d4;">
                            <p style="margin: 0 0 10px; font-weight: bold;">Meeting Details:</p>
                            <ul style="padding-left: 20px; margin: 0;">
                                <li><strong>Duration:</strong> ${durationText}</li>
                                <li><strong>Time Zone:</strong> ${eventData.timeZone || 'UTC'}</li>
                                ${eventData.location ? `<li><strong>Location:</strong> ${eventData.location}</li>` : ''}
                            </ul>
                        </div>
                        
                        <p style="margin-top: 20px;">You can join this meeting directly from your calendar at the scheduled time.</p>
                        
                        <div style="margin-top: 30px; font-size: 12px; color: #666;">
                            <p>This meeting invitation was sent via Calendit.ai.</p>
                            <p>If you have any questions, please contact the meeting organizer.</p>
                        </div>
                    </div>
                </div>
            `;

            const eventPayload = {
                subject: eventData.title,
                body: {
                    contentType: 'HTML',
                    content: htmlContent
                },
                start: {
                    dateTime: eventData.startTime,
                    timeZone: eventData.timeZone || 'UTC'
                },
                end: {
                    dateTime: eventData.endTime,
                    timeZone: eventData.timeZone || 'UTC'
                },
                attendees: eventData.attendees ? eventData.attendees.map(email => ({
                    emailAddress: {
                        address: email,
                        name: email
                    },
                    type: "required"
                })) : [],
                isOnlineMeeting: true,
                onlineMeetingProvider: 'teamsForBusiness',
                showAs: "busy",
                importance: "normal",
                reminderMinutesBeforeStart: 15,
                isReminderOn: true
            };

            const response = await axios.post(`${this.baseURL}me/events`, eventPayload, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.data && response.data.id) {
                console.log('📅 Outlook: ✅ Calendar event with Teams meeting created');

                return {
                    success: true,
                    eventId: response.data.id,
                    joinUrl: response.data.onlineMeeting?.joinUrl,
                    eventData: response.data
                };
            } else {
                throw new Error('Failed to create calendar event');
            }

        } catch (error) {
            console.error('📅 Outlook: ❌ Failed to create calendar event:', error.response?.data || error.message);
            throw new Error(`Failed to create calendar event: ${error.response?.data?.error?.message || error.message}`);
        }
    }

    /**
     * Get user profile information
     */
    async getUserProfile(accessToken = null) {
        try {
            const token = accessToken || this.accessToken;

            if (!token) {
                throw new Error('No access token available');
            }

            const response = await axios.get(`${this.baseURL}me`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            return {
                success: true,
                user: {
                    id: response.data.id,
                    email: response.data.mail || response.data.userPrincipalName,
                    displayName: response.data.displayName,
                    givenName: response.data.givenName,
                    surname: response.data.surname
                }
            };

        } catch (error) {
            console.error('📅 Outlook: ❌ Failed to get user profile:', error.response?.data || error.message);
            throw new Error(`Failed to get user profile: ${error.response?.data?.error?.message || error.message}`);
        }
    }

    /**
     * Disconnect and clear tokens
     */
    async disconnect() {
        try {
            this.accessToken = null;
            this.refreshToken = null;
            this.tokenExpiry = null;

            console.log('📅 Outlook: ✅ Successfully disconnected');

            return {
                success: true,
                message: 'Successfully disconnected from Outlook'
            };

        } catch (error) {
            console.error('📅 Outlook: ❌ Error during disconnect:', error.message);
            throw new Error(`Disconnect failed: ${error.message}`);
        }
    }

    /**
     * Verify Outlook credentials
     */
    async verifyCredentials() {
        try {
            if (!this.clientId || !this.clientSecret || !this.tenantId) {
                throw new Error('Outlook credentials are not properly configured');
            }

            console.log('📅 Outlook: Credentials verified successfully');
            return true;
        } catch (error) {
            console.error('📅 Outlook: Credential verification failed:', error.message);
            return false;
        }
    }

    /**
     * Create a demo calendar event
     * @param {string} email - The email address to send the event to
     */
    async createDemoEvent(email) {
        try {
            if (!this.accessToken) {
                throw new Error('Access token is not available. Please authenticate first.');
            }

            const event = {
                subject: 'Demo Meeting',
                start: {
                    dateTime: new Date().toISOString(),
                    timeZone: 'UTC'
                },
                end: {
                    dateTime: new Date(Date.now() + 3600000).toISOString(), // 1 hour later
                    timeZone: 'UTC'
                },
                attendees: [
                    {
                        emailAddress: {
                            address: email,
                            name: 'Demo User'
                        },
                        type: 'required'
                    }
                ],
                body: {
                    contentType: 'HTML',
                    content: 'This is a demo calendar event created via Microsoft Graph API.'
                }
            };

            const response = await axios.post(`${this.baseURL}me/events`, event, {
                headers: {
                    Authorization: `Bearer ${this.accessToken}`
                }
            });

            console.log('📅 Outlook: Demo event created successfully:', response.data);
            return response.data;
        } catch (error) {
            console.error('📅 Outlook: Failed to create demo event:', error.message);
            throw error;
        }
    }
}

module.exports = new OutlookService();
