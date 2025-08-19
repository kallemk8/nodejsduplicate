/**
 * PKCE (Proof Key for Code Exchange) Middleware for Microsoft OAuth
 * 
 * This middleware handles the PKCE requirements for cross-origin authorization code redemption
 * with Microsoft OAuth. It generates and verifies code_verifiers and code_challenges.
 * 
 * For more info: https://docs.microsoft.com/en-us/azure/active-directory/develop/v2-oauth2-auth-code-flow
 */

const crypto = require('crypto');

// Store code_verifiers temporarily (should be moved to a database or Redis in production)
const codeVerifierStore = new Map();

// Generate a random string for the code_verifier
// RFC 7636 compliant - between 43-128 characters
const generateCodeVerifier = () => {
    // Generate a longer verifier (48 bytes = 64 chars in base64) to ensure we meet the minimum length
    const verifier = crypto.randomBytes(48)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');

    // Ensure length is between 43-128 characters as per RFC 7636
    if (verifier.length < 43) {
        console.warn('Generated verifier too short, using padded version');
        return verifier.padEnd(43, 'x');
    } else if (verifier.length > 128) {
        return verifier.substring(0, 128);
    }

    return verifier;
};

// Generate a code_challenge from the code_verifier using S256 method
const generateCodeChallenge = (codeVerifier) => {
    const hash = crypto.createHash('sha256')
        .update(codeVerifier)
        .digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
    return hash;
};

// Store a code_verifier for a specific session/state
const storeCodeVerifier = (state, codeVerifier) => {
    codeVerifierStore.set(state, {
        codeVerifier,
        timestamp: Date.now()
    });

    // Clean up old verifiers every 10 minutes
    setTimeout(() => {
        if (codeVerifierStore.has(state)) {
            codeVerifierStore.delete(state);
        }
    }, 10 * 60 * 1000); // 10 minutes expiry
};

// Get the stored code_verifier for a specific state
const getCodeVerifier = (state) => {
    const data = codeVerifierStore.get(state);
    if (!data) {
        return null;
    }

    // Check if the code verifier is expired (10 minutes)
    if (Date.now() - data.timestamp > 10 * 60 * 1000) {
        codeVerifierStore.delete(state);
        return null;
    }

    return data.codeVerifier;
};

// Clean up expired verifiers
const cleanupExpiredVerifiers = () => {
    const now = Date.now();
    for (const [state, data] of codeVerifierStore.entries()) {
        if (now - data.timestamp > 10 * 60 * 1000) { // 10 minutes
            codeVerifierStore.delete(state);
        }
    }
};

// Run cleanup every 5 minutes
setInterval(cleanupExpiredVerifiers, 5 * 60 * 1000);

module.exports = {
    generateCodeVerifier,
    generateCodeChallenge,
    storeCodeVerifier,
    getCodeVerifier
};
