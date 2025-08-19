const jwt = require('jsonwebtoken');
const { JWT_SECRET, JWT_REFRESH_SECRET } = require('../config/config');
const User = require('../models/User');

const auth = async (req, res, next) => {
  try {
    console.log('🔍 Enhanced Auth middleware started');

    // Extract token from multiple sources with better error handling
    let token = null;
    let tokenSource = 'none';

    // 1. Check Authorization header
    const authHeader = req.header('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.replace('Bearer ', '').trim();
      tokenSource = 'header';
      console.log('� Token found in Authorization header');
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
      console.log('� Token found in request body');
    }

    console.log('🔍 Token extraction result:', {
      tokenSource,
      tokenLength: token ? token.length : 0,
      tokenPreview: token ? `${token.substring(0, 20)}...${token.substring(token.length - 20)}` : 'No token',
      hasJwtSecret: !!JWT_SECRET
    });

    // Validate token exists
    if (!token) {
      console.log('❌ No authentication token provided');
      return res.status(401).json({
        success: false,
        message: 'Access denied. No authentication token provided.',
        code: 'NO_TOKEN'
      });
    }

    // Validate JWT_SECRET exists
    if (!JWT_SECRET) {
      console.error('❌ JWT_SECRET is not configured in environment');
      return res.status(500).json({
        success: false,
        message: 'Server configuration error',
        code: 'CONFIG_ERROR'
      });
    }

    // Enhanced token validation with better error handling
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
      console.log('✅ Token decoded successfully:', {
        userId: decoded.id,
        email: decoded.email,
        exp: new Date(decoded.exp * 1000).toISOString(),
        iat: new Date(decoded.iat * 1000).toISOString(),
        timeUntilExpiry: Math.round((decoded.exp * 1000 - Date.now()) / 1000 / 60) + ' minutes'
      });
    } catch (jwtError) {
      console.error('🚨 JWT verification failed:', {
        error: jwtError.message,
        name: jwtError.name,
        tokenLength: token.length
      });

      // Provide specific error messages based on JWT error type
      let errorMessage = 'Invalid authentication token';
      let errorCode = 'INVALID_TOKEN';

      if (jwtError.name === 'TokenExpiredError') {
        errorMessage = 'Authentication token has expired. Please log in again.';
        errorCode = 'TOKEN_EXPIRED';
      } else if (jwtError.name === 'JsonWebTokenError') {
        errorMessage = 'Invalid token format. Please log in again.';
        errorCode = 'INVALID_FORMAT';
      } else if (jwtError.name === 'NotBeforeError') {
        errorMessage = 'Token not yet active';
        errorCode = 'TOKEN_NOT_ACTIVE';
      }

      return res.status(401).json({
        success: false,
        message: errorMessage,
        code: errorCode
      });
    }

    // Find user and validate
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      console.log('❌ User not found for token:', decoded.id);
      return res.status(401).json({
        success: false,
        message: 'User not found. Please log in again.',
        code: 'USER_NOT_FOUND'
      });
    }

    console.log('✅ User found:', {
      id: user._id,
      email: user.email,
      isEmailVerified: user.isEmailVerified,
      isActive: user.isActive
    });

    // Check if user account is active
    if (user.isActive === false) {
      console.log('❌ User account is deactivated');
      return res.status(403).json({
        success: false,
        message: 'Account is deactivated. Please contact support.',
        code: 'ACCOUNT_DEACTIVATED'
      });
    }

    // Check if user's email is verified (optional - can be disabled for better UX)
    if (!user.isEmailVerified) {
      console.log('⚠️ User email not verified');
      return res.status(403).json({
        success: false,
        message: 'Email verification required. Please verify your email before accessing this resource.',
        code: 'EMAIL_NOT_VERIFIED',
        requiresVerification: true
      });
    }

    // Success - attach user to request
    req.user = user;
    req.token = token;
    req.tokenSource = tokenSource;

    console.log('✅ Enhanced auth middleware completed successfully');
    next();

  } catch (error) {
    console.error('🚨 Auth middleware unexpected error:', {
      name: error.name,
      message: error.message,
      stack: error.stack.split('\n').slice(0, 5).join('\n')
    });

    // Handle unexpected errors gracefully
    return res.status(500).json({
      success: false,
      message: 'Authentication service temporarily unavailable. Please try again.',
      code: 'AUTH_SERVICE_ERROR'
    });
  }
};

module.exports = auth;
