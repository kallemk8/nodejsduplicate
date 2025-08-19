const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/config');
const User = require('../models/User');

/**
 * Manual cookie parsing function
 * This allows token authentication to work without cookie-parser dependency
 */
function parseCookies(cookieHeader) {
  const cookies = {};
  if (cookieHeader) {
    cookieHeader.split(';').forEach(cookie => {
      const parts = cookie.trim().split('=');
      if (parts.length === 2) {
        cookies[parts[0]] = decodeURIComponent(parts[1]);
      }
    });
  }
  return cookies;
}

const auth = async (req, res, next) => {
  try {
    console.log('🔍 Auth middleware started');
    console.log('🔍 Request headers:', {
      authorization: req.headers.authorization,
      cookie: req.headers.cookie,
      contentType: req.headers['content-type'],
      userAgent: req.headers['user-agent']
    });

    // Extract token from Authorization header or cookies
    let token = req.header('Authorization')?.replace('Bearer ', '');
    let tokenSource = 'none';

    // If no token in header, check cookies manually
    if (!token && req.headers.cookie) {
      const cookies = parseCookies(req.headers.cookie);
      console.log('🔍 Parsed cookies:', Object.keys(cookies));

      // Check for authToken in cookies
      if (cookies.authToken) {
        token = cookies.authToken;
        tokenSource = 'cookie';
        console.log('🍪 Using token from cookies (manual parsing)');
      }
    } else if (token) {
      tokenSource = 'header';
      console.log('📋 Using token from Authorization header');
    }

    console.log('🔍 Token extraction result:', {
      hasAuthHeader: !!req.header('Authorization'),
      hasCookieHeader: !!req.headers.cookie,
      tokenSource,
      tokenLength: token ? token.length : 0,
      tokenPreview: token ? `${token.substring(0, 20)}...` : 'No token',
      jwtSecretExists: !!JWT_SECRET,
      jwtSecretLength: JWT_SECRET ? JWT_SECRET.length : 0
    });

    if (!token) {
      console.log('❌ No token found in Authorization header or cookies');
      return res.status(401).json({
        success: false,
        message: 'No token, authorization denied'
      });
    }

    // Verify JWT_SECRET exists
    if (!JWT_SECRET) {
      console.error('❌ JWT_SECRET is not configured');
      return res.status(500).json({
        success: false,
        message: 'Server configuration error'
      });
    }

    console.log('🔐 Verifying token with JWT_SECRET');
    const decoded = jwt.verify(token, JWT_SECRET);
    console.log('✅ Token decoded successfully:', {
      userId: decoded.id,
      exp: decoded.exp,
      iat: decoded.iat,
      isExpired: decoded.exp * 1000 < Date.now()
    });

    // Check if token is expired
    if (decoded.exp * 1000 < Date.now()) {
      console.log('❌ Token is expired');
      return res.status(401).json({
        success: false,
        message: 'Token has expired'
      });
    }

    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      console.log('❌ User not found for token:', decoded.id);
      return res.status(401).json({
        success: false,
        message: 'Token is not valid - user not found'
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
        message: 'Account is deactivated'
      });
    }

    // Check if user's email is verified
    if (!user.isEmailVerified) {
      console.log('⚠️ User email not verified');
      return res.status(403).json({
        success: false,
        message: 'Email verification required. Please verify your email before accessing this resource.',
        code: 'EMAIL_NOT_VERIFIED',
        requiresVerification: true
      });
    }

    req.user = user;
    console.log('✅ Auth middleware completed successfully');
    next();
  } catch (error) {
    console.error('🚨 Auth middleware error:', {
      name: error.name,
      message: error.message,
      stack: error.stack.split('\n').slice(0, 3).join('\n')
    });

    // Provide more specific error messages
    let errorMessage = 'Token is not valid';
    let statusCode = 401;

    if (error.name === 'TokenExpiredError') {
      errorMessage = 'Token has expired';
      statusCode = 401;
    } else if (error.name === 'JsonWebTokenError') {
      errorMessage = 'Invalid token format';
      statusCode = 401;
    } else if (error.name === 'NotBeforeError') {
      errorMessage = 'Token not active';
      statusCode = 401;
    } else if (error.message.includes('jwt malformed')) {
      errorMessage = 'Malformed token';
      statusCode = 401;
    }

    res.status(statusCode).json({
      success: false,
      message: errorMessage
    });
  }
};

module.exports = auth;
