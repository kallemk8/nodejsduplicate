/**
 * Enhanced CORS middleware for handling problematic endpoints
 * This middleware provides more permissive CORS settings for specific routes
 * that are experiencing CORS issues
 */

const cors = require('cors');

// Get allowed origins from environment or use defaults
const getAllowedOrigins = () => {
    const allowedOrigins = [];

    // Add the frontend URL from environment variables
    if (process.env.FRONTEND_URL) {
        try {
            const url = new URL(process.env.FRONTEND_URL);
            const origin = `${url.protocol}//${url.host}`;
            allowedOrigins.push(origin);
            allowedOrigins.push(process.env.FRONTEND_URL);
        } catch (e) {
            allowedOrigins.push(process.env.FRONTEND_URL);
        }
    }

    // Add development URLs if configured
    if (process.env.DEV_FRONTEND_URL) {
        try {
            const url = new URL(process.env.DEV_FRONTEND_URL);
            const origin = `${url.protocol}//${url.host}`;
            allowedOrigins.push(origin);
            allowedOrigins.push(process.env.DEV_FRONTEND_URL);
        } catch (e) {
            allowedOrigins.push(process.env.DEV_FRONTEND_URL);
        }
    }

    // Add localhost entries for development
    allowedOrigins.push('http://localhost:3000');
    allowedOrigins.push('http://127.0.0.1:3000');
    allowedOrigins.push('http://localhost:5000');
    allowedOrigins.push('http://127.0.0.1:5000');

    return allowedOrigins;
};

// Create enhanced CORS middleware
const enhancedCors = cors({
    origin: function (origin, callback) {
        // Always allow requests with no origin (like mobile apps, Postman, etc.)
        if (!origin) {
            console.log('✅ Enhanced CORS: Allowing request with no origin');
            return callback(null, true);
        }

        const allowedOrigins = getAllowedOrigins();

        // Allow all origins in development mode
        if (process.env.NODE_ENV !== 'production') {
            console.log(`✅ Enhanced CORS: Allowing origin ${origin} (development mode)`);
            return callback(null, true);
        }

        // Check if origin is in allowed list
        if (allowedOrigins.includes(origin) || allowedOrigins.some(allowed => origin.startsWith(allowed))) {
            console.log(`✅ Enhanced CORS: Allowing origin ${origin}`);
            return callback(null, true);
        }

        // If we get here, the origin is not allowed
        console.error(`❌ Enhanced CORS: Blocked origin ${origin}`);
        return callback(new Error(`The CORS policy for this site does not allow access from ${origin}`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Cache-Control',
        'X-Requested-With',
        'Accept',
        'Origin',
        'Pragma',
        'Expires'
    ],
    preflightContinue: false,
    optionsSuccessStatus: 204
});

module.exports = enhancedCors;
