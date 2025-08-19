/**
 * Authentication Middleware
 * Verifies JWT token from headers, cookies, or request body
 */

const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/config');
const User = require('../models/User');

/**
 * Authentication middleware
 * Extracts and validates token from various sources
 * Sets req.user if authentication is successful
 */
const authMiddleware = async (req, res, next) => {
    try {
        console.log('🔐 Authentication middleware started');

        // Extract token from multiple sources
        let token = null;
        let tokenSource = 'none';

        // 1. Check Authorization header
        const authHeader = req.header('Authorization');
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.replace('Bearer ', '').trim();
            tokenSource = 'header';
            console.log('🔑 Token found in Authorization header');
        }

        // 2. Check cookies if no header token
        if (!token && req.headers.cookie) {
            const cookies = {};
            req.headers.cookie.split(';').forEach(cookie => {
                const parts = cookie.trim().split('=');
                if (parts.length === 2) {
                    cookies[parts[0]] = decodeURIComponent(parts[1]);
                }
            });

            if (cookies.authToken) {
                token = cookies.authToken.trim();
                tokenSource = 'cookie';
                console.log('🍪 Token found in cookies');
            }
        }

        // 3. Check for token in body (fallback)
        if (!token && req.body && req.body.token) {
            token = req.body.token.trim();
            tokenSource = 'body';
            console.log('📦 Token found in request body');
        }

        // If no token found, return unauthorized
        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required. No token provided.'
            });
        }

        // Verify token
        let decoded;
        try {
            decoded = jwt.verify(token, JWT_SECRET);
            console.log('✅ Token verified successfully');
        } catch (jwtError) {
            return res.status(401).json({
                success: false,
                message: 'Invalid or expired token',
                error: jwtError.message
            });
        }

        // Find user
        try {
            const user = await User.findById(decoded.id);
            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: 'User not found or access revoked.'
                });
            }

            // Set user in request
            req.user = user;
        } catch (dbError) {
            return res.status(500).json({
                success: false,
                message: 'Error finding user in database',
                error: dbError.message
            });
        }

        // Set user in request
        req.user = user;
        console.log(`👤 User authenticated: ${user.email}`);
        next();
    } catch (error) {
        console.error('❌ Authentication error:', error.message);
        return res.status(401).json({
            success: false,
            message: 'Authentication failed: ' + (error.message === 'jwt expired' ? 'Token expired' : 'Invalid token')
        });
    }
};

module.exports = authMiddleware;
