/**
 * Middleware to handle Microsoft Outlook/Teams OAuth callbacks 
 * with PKCE (Proof Key for Code Exchange) support
 */

const express = require('express');
const router = express.Router();
const axios = require('axios');
const pkceMiddleware = require('../middleware/pkceMiddleware');
const config = require('../config/config');

// Route to handle the direct OAuth callback from Microsoft
router.get('/outlook/callback', async (req, res) => {
    try {
        console.log('📥 Direct Outlook OAuth Callback: Received request');
        const { code, state, error, error_description, session_state } = req.query;

        // Log what we received
        console.log('📥 Direct Outlook Callback: Request query:', {
            hasCode: !!code,
            codeLength: code?.length || 0,
            state: state || 'NULL',
            error: error || 'NULL',
            session_state: session_state || 'NULL'
        });

        // Handle error case
        if (error) {
            console.error('❌ Direct Outlook Callback: OAuth error:', error, error_description);
            return res.status(400).send(`
                <html>
                <head><title>Microsoft OAuth Error</title></head>
                <body>
                    <h2>Microsoft OAuth Error</h2>
                    <p>${error_description || error}</p>
                    <p>Please close this window and try again.</p>
                    <script>
                        // Notify the opener window about the error
                        if (window.opener) {
                            window.opener.postMessage({
                                type: 'OUTLOOK_OAUTH_ERROR',
                                error: '${error}',
                                errorDescription: '${error_description || ''}'
                            }, '*');
                        }
                    </script>
                </body>
                </html>
            `);
        }

        if (!code) {
            return res.status(400).send(`
                <html>
                <head><title>Microsoft OAuth Error</title></head>
                <body>
                    <h2>Microsoft OAuth Error</h2>
                    <p>No authorization code received</p>
                    <p>Please close this window and try again.</p>
                </body>
                </html>
            `);
        }

        // Get the stored code_verifier
        const codeVerifier = pkceMiddleware.getCodeVerifier(state);

        if (!codeVerifier) {
            console.error('❌ Direct Outlook Callback: No code_verifier found for state:', state);
            return res.status(400).send(`
                <html>
                <head><title>Microsoft OAuth Error</title></head>
                <body>
                    <h2>Microsoft OAuth Error</h2>
                    <p>Authentication session expired. Please try again.</p>
                    <p>This can happen if you took too long to complete the authorization or the server restarted.</p>
                </body>
                </html>
            `);
        }

        // Prepare to forward the request to the API route
        const apiUrl = `${config.BACKEND_URL || 'http://localhost:5000'}/api/v1/provider-connections/outlook/callback`;

        // Get stored user credentials
        // In a real implementation, you would get this from the session or a token
        // For now, we'll assume these are passed in the state or available in environment
        const userCredentials = {
            clientId: config.OUTLOOK_CLIENT_ID,
            clientSecret: config.OUTLOOK_CLIENT_SECRET,
            tenantId: config.OUTLOOK_TENANT_ID,
            redirectUri: config.OUTLOOK_REDIRECT_URI
        };

        console.log('📤 Forwarding to API with code_verifier');

        try {
            // Forward the request to the API
            const apiResponse = await axios.post(apiUrl, {
                code,
                userCredentials,
                codeVerifier,
                state
            });

            if (apiResponse.data.success) {
                return res.send(`
                    <html>
                    <head>
                        <title>Microsoft Teams Connected</title>
                        <style>
                            body { font-family: Arial, sans-serif; text-align: center; padding: 40px; line-height: 1.6; }
                            .success-container { max-width: 500px; margin: 0 auto; padding: 20px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
                            .success-icon { font-size: 48px; margin-bottom: 20px; color: #28a745; }
                        </style>
                    </head>
                    <body>
                        <div class="success-container">
                            <div class="success-icon">✅</div>
                            <h2>Microsoft Teams Connected Successfully!</h2>
                            <p>You have successfully connected to Microsoft Teams.</p>
                            <p>You can now close this window and return to the application.</p>
                            <script>
                                // Notify the opener window about success
                                if (window.opener) {
                                    window.opener.postMessage({
                                        type: 'OUTLOOK_OAUTH_SUCCESS',
                                        data: ${JSON.stringify(apiResponse.data)}
                                    }, '*');
                                    setTimeout(() => {
                                        window.close();
                                    }, 2000);
                                }
                            </script>
                        </div>
                    </body>
                    </html>
                `);
            } else {
                throw new Error(apiResponse.data.message || 'API request failed');
            }
        } catch (apiError) {
            console.error('❌ API request failed:', apiError.message);
            return res.status(500).send(`
                <html>
                <head><title>Connection Error</title></head>
                <body>
                    <h2>Connection Error</h2>
                    <p>Failed to complete the connection to Microsoft Teams.</p>
                    <p>Error: ${apiError.message || 'Unknown error'}</p>
                    <p>Please close this window and try again.</p>
                </body>
                </html>
            `);
        }

    } catch (error) {
        console.error('Error handling direct OAuth callback:', error);
        res.status(500).send(`
            <html>
            <head><title>Server Error</title></head>
            <body>
                <h2>Server Error</h2>
                <p>An unexpected error occurred. Please try again later.</p>
            </body>
            </html>
        `);
    }
});

module.exports = router;
