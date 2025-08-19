const { validationResult } = require('express-validator');
const User = require('../models/User');
const VerificationCode = require('../models/VerificationCode');
const tokenService = require('../services/tokenService');
const EmailService = require('../services/emailService');
const robustEmailService = require('../services/robustEmailService');
const notificationService = require('../services/simpleNotificationService');
const backendTimezoneService = require('../services/backendTimezoneService');

// Create email service instance
const emailService = new EmailService();

// Use robust email service with better error handling
// Email service status checked silently

// @desc    Register user
// @route   POST /api/v1/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { firstName, lastName, email, password, geolocationData } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    // Process geolocation data to determine timezone
    let timezoneResult = null;
    if (geolocationData) {
      console.log('🌍 Processing geolocation data during registration:', geolocationData);
      try {
        timezoneResult = await backendTimezoneService.processGeolocationData(geolocationData);
        console.log('✅ Timezone processing result:', timezoneResult);
      } catch (timezoneError) {
        console.error('❌ Error processing timezone data:', timezoneError);
        // Continue with registration even if timezone detection fails
      }
    }

    // Prepare user data with timezone information
    const userData = {
      firstName,
      lastName,
      email,
      password
    };

    // Add timezone data if available
    if (timezoneResult && timezoneResult.success) {
      userData.timezone = timezoneResult.timezone.value;
      userData.timezoneDisplay = timezoneResult.timezone.label;
      userData.location = timezoneResult.location;

      console.log('🌍 User will be created with timezone:', userData.timezone);
      console.log('📍 User location data:', userData.location);
    } else {
      // Use default timezone if detection failed
      userData.timezone = 'America/New_York';
      userData.timezoneDisplay = 'United States – America/New_York';
      userData.location = {
        country: 'United States',
        countryCode: 'US',
        detectionMethod: 'default',
        detectedAt: new Date()
      };
      console.log('⚠️ Using default timezone for user registration');
    }

    // Create user
    const user = await User.create(userData);

    // Generate email verification code
    const verificationCode = await VerificationCode.generateCode(
      user._id,
      'email_verification',
      1440 // 24 hours
    );

    // Send verification email with robust service
    let emailResult = null;
    let verificationInfo = null;

    try {
      console.log('📧 Sending verification email to:', user.email);
      emailResult = await robustEmailService.sendVerificationEmail(
        user.email,
        verificationCode.code,
        `${user.firstName} ${user.lastName}`
      );

      if (emailResult.success) {
        console.log('✅ Verification email sent successfully');
        verificationInfo = {
          emailSent: true,
          message: 'Please check your email for verification instructions.'
        };
      } else {
        console.log('⚠️ Email sending failed, but user registered');
        verificationInfo = {
          emailSent: false,
          message: 'Registration completed, but verification email could not be sent.',
          developmentCode: emailResult.developmentCode,
          verificationUrl: emailResult.verificationUrl,
          error: emailResult.error
        };
      }
    } catch (emailError) {
      console.error('❌ Email service error:', emailError.message);
      verificationInfo = {
        emailSent: false,
        message: 'Registration completed, but verification email could not be sent.',
        error: emailError.message
      };

      // Don't fail registration if email fails
      console.log('⚠️ Continuing with registration despite email failure');
    }

    res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      emailStatus: verificationInfo,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email
      },
      // Include verification info for development/debugging
      ...(process.env.NODE_ENV === 'development' && verificationInfo.developmentCode && {
        development: {
          verificationCode: verificationInfo.developmentCode,
          verificationUrl: verificationInfo.verificationUrl,
          note: 'Use this code/URL to verify in development mode'
        }
      })
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user
// @route   POST /api/v1/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { email, password, rememberMe = false, geolocationData } = req.body;

    // Find user and include password and refresh token
    const user = await User.findOne({ email }).select('+password +refreshToken');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Account locking disabled - removed isLocked check
    // if (user.isLocked) {
    //   return res.status(423).json({
    //     success: false,
    //     message: 'Account temporarily locked due to too many failed login attempts'
    //   });
    // }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      // Login attempt tracking disabled - removed incLoginAttempts()
      // await user.incLoginAttempts();
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check if email is verified
    if (!user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email address before logging in. Check your inbox for a verification email.',
        code: 'EMAIL_NOT_VERIFIED',
        requiresVerification: true,
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName
        }
      });
    }

    // Process geolocation data and update user timezone if provided
    if (geolocationData) {
      console.log('🌍 Processing geolocation data during login:', geolocationData);
      try {
        const timezoneResult = await backendTimezoneService.processGeolocationData(geolocationData);

        if (timezoneResult && timezoneResult.success) {
          // Update user's timezone and location if detection was successful
          user.timezone = timezoneResult.timezone.value;
          user.timezoneDisplay = timezoneResult.timezone.label;
          user.location = timezoneResult.location;

          console.log('🌍 Updated user timezone during login:', user.timezone);
          console.log('📍 Updated user location during login:', user.location.country);
        }
      } catch (timezoneError) {
        console.error('❌ Error processing timezone data during login:', timezoneError);
        // Continue with login even if timezone update fails
      }
    }

    // Login attempt tracking disabled - removed resetLoginAttempts()
    // await user.resetLoginAttempts();

    // Update last login
    user.lastLoginAt = new Date();
    await user.save();    // Generate tokens with remember me option
    const userAgent = req.get('User-Agent');
    const ipAddress = req.ip;
    const { accessToken, refreshToken } = await tokenService.generateTokenPair(
      user._id,
      userAgent,
      ipAddress,
      rememberMe
    );

    // Send login notification email (async, don't wait)
    try {
      const loginInfo = {
        ipAddress,
        userAgent,
        timestamp: new Date().toLocaleString(),
        location: 'Unknown' // You can integrate with IP geolocation service
      };
      await emailService.sendLoginNotification(user, loginInfo);
      console.log('✅ Login notification email sent successfully');
    } catch (emailError) {
      console.error('❌ Failed to send login notification email:', emailError);
      // Don't fail login if email fails
    }

    // Send in-app notification for login
    try {
      await notificationService.sendLoginSuccess(user._id, {
        ipAddress,
        userAgent,
        timestamp: new Date()
      });
      console.log('✅ Login notification sent successfully');
    } catch (notificationError) {
      console.error('❌ Failed to send login notification:', notificationError);
      // Don't fail login if notification fails
    }

    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user._id,
        name: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        avatar: user.avatar,
        isEmailVerified: user.isEmailVerified,
        timezone: user.timezone || 'America/New_York',
        timezoneDisplay: user.timezoneDisplay || 'United States – America/New_York',
        location: user.location || null
      },
      token: accessToken,
      refreshToken,
      rememberMe
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Logout user
// @route   POST /api/v1/auth/logout
// @access  Private
const logout = async (req, res, next) => {
  try {
    const refreshToken = req.body.refreshToken;

    if (refreshToken) {
      await tokenService.revokeRefreshToken(refreshToken);
    }

    res.json({
      success: true,
      message: 'Logout successful'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Refresh token
// @route   POST /api/v1/auth/refresh-token
// @access  Public
const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token required'
      });
    }

    // Verify refresh token
    const tokenData = await tokenService.verifyRefreshToken(refreshToken);

    // Generate new token pair with same remember me preference
    const userAgent = req.get('User-Agent');
    const ipAddress = req.ip;
    const tokens = await tokenService.generateTokenPair(
      tokenData.userId._id,
      userAgent,
      ipAddress,
      tokenData.rememberMe
    );

    res.json({
      success: true,
      token: tokens.accessToken,
      refreshToken: tokens.refreshToken
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid refresh token'
    });
  }
};

// @desc    Get current user
// @route   GET /api/v1/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    res.json({
      user: {
        id: req.user._id,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
        avatar: req.user.avatar,
        isEmailVerified: req.user.isEmailVerified,
        role: req.user.role,
        createdAt: req.user.createdAt,
        lastLoginAt: req.user.lastLoginAt
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update profile
// @route   PUT /api/v1/auth/update-profile
// @access  Private
const updateProfile = async (req, res, next) => {
  try {
    const { firstName, lastName, avatar } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { firstName, lastName, avatar },
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        avatar: user.avatar
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change password
// @route   PUT /api/v1/auth/change-password
// @access  Private
const changePassword = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { currentPassword, newPassword } = req.body;

    // Get user with password
    const user = await User.findById(req.user._id).select('+password');

    // Verify current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    // Revoke all refresh tokens to force re-login
    await tokenService.revokeAllUserTokens(user._id);

    res.json({
      success: true,
      message: 'Password changed successfully. Please login again.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Send verification email
// @route   POST /api/v1/auth/send-verification-email
// @access  Private
const sendVerificationEmail = async (req, res, next) => {
  try {
    if (req.user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: 'Email is already verified'
      });
    }

    // Delete existing verification codes
    await VerificationCode.deleteMany({
      userId: req.user._id,
      purpose: 'email_verification'
    });

    // Generate new verification code
    const verificationCode = await VerificationCode.generateCode(
      req.user._id,
      'email_verification',
      1440 // 24 hours
    );

    // Send email with enhanced service for better reliability
    try {
      console.log('📧 Sending verification email to logged-in user:', req.user.email);
      await enhancedEmailService.sendVerificationEmail(
        req.user.email,
        verificationCode.code,
        `${req.user.firstName} ${req.user.lastName}`
      );
      console.log('✅ Verification email sent successfully');
    } catch (emailError) {
      console.error('❌ Failed to send verification email:', emailError);

      // Try fallback to original email service
      try {
        console.log('🔄 Trying fallback email service...');
        await emailService.sendVerificationEmail(req.user, verificationCode.code);
        console.log('✅ Verification email sent via fallback service');
      } catch (fallbackError) {
        console.error('❌ Fallback email service also failed:', fallbackError);

        return res.status(500).json({
          success: false,
          message: 'Failed to send verification email. Please try again later or contact support.'
        });
      }
    }

    res.json({
      success: true,
      message: 'Verification email sent successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify email
// @route   POST /api/v1/auth/verify-email
// @access  Public
const verifyEmail = async (req, res, next) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        success: false,
        message: 'Verification code is required'
      });
    }

    // Find verification code
    const verificationCode = await VerificationCode.findOne({
      code,
      purpose: 'email_verification',
      isUsed: false
    }).populate('userId');

    if (!verificationCode) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code'
      });
    }

    // Check if code is valid
    if (!verificationCode.isValid()) {
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired or been used'
      });
    }

    // Update user as verified and ensure it persists
    const user = await User.findByIdAndUpdate(
      verificationCode.userId._id,
      {
        isEmailVerified: true,
        emailVerifiedAt: new Date() // Add timestamp for verification
      },
      { new: true }
    );

    // Mark code as used
    await verificationCode.use();

    // Send welcome email
    try {
      await emailService.sendRegistrationConfirmation(user);
    } catch (emailError) {
      console.error('Failed to send welcome email:', emailError);
    }

    console.log(`✅ User ${user.email} email verified permanently`);

    res.json({
      success: true,
      message: 'Email verified successfully',
      user: {
        id: user._id,
        email: user.email,
        isEmailVerified: user.isEmailVerified,
        emailVerifiedAt: user.emailVerifiedAt
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify email via GET (for email links)
// @route   GET /api/v1/auth/verify-email
// @access  Public
const verifyEmailFromLink = async (req, res, next) => {
  try {
    const { code, email } = req.query;
    const { FRONTEND_URL } = require('../config/config');

    if (!code) {
      // Redirect to frontend with error
      const errorUrl = `${FRONTEND_URL}/login?error=missing_code&message=${encodeURIComponent('Verification code is missing')}`;
      return res.redirect(errorUrl);
    }

    // Find verification code
    const verificationCode = await VerificationCode.findOne({
      code,
      purpose: 'email_verification',
      isUsed: false
    }).populate('userId');

    if (!verificationCode) {
      // Redirect to frontend with error
      const errorUrl = `${FRONTEND_URL}/login?error=invalid_code&message=${encodeURIComponent('Invalid or expired verification code')}`;
      return res.redirect(errorUrl);
    }

    // Check if code is valid
    if (!verificationCode.isValid()) {
      // Redirect to frontend with error
      const errorUrl = `${FRONTEND_URL}/login?error=expired_code&message=${encodeURIComponent('Verification code has expired')}`;
      return res.redirect(errorUrl);
    }

    // Update user as verified and ensure it persists
    const user = await User.findByIdAndUpdate(
      verificationCode.userId._id,
      {
        isEmailVerified: true,
        emailVerifiedAt: new Date() // Add timestamp for verification
      },
      { new: true }
    );

    // Mark code as used
    await verificationCode.use();

    // Send welcome email
    try {
      await emailService.sendRegistrationConfirmation(user);
      console.log('✅ Welcome email sent successfully');
    } catch (emailError) {
      console.error('❌ Failed to send welcome email:', emailError);
      // Don't fail verification if welcome email fails
    }

    // Redirect to login page with success message
    const successUrl = `${FRONTEND_URL}/login?verified=true&message=${encodeURIComponent('Email verified successfully! You can now log in.')}`;
    return res.redirect(successUrl);

  } catch (error) {
    console.error('Email verification error:', error);
    const { FRONTEND_URL } = require('../config/config');
    // Redirect to frontend with error
    const errorUrl = `${FRONTEND_URL}/login?error=server_error&message=${encodeURIComponent('An error occurred during verification. Please try again.')}`;
    return res.redirect(errorUrl);
  }
};

// Enhanced forgot password with additional security features
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      // Don't reveal if user exists for security
      return res.json({
        success: true,
        message: 'If an account with that email exists, a password reset link has been sent'
      });
    }

    // Check if user has requested too many resets recently
    const recentResets = await VerificationCode.countDocuments({
      userId: user._id,
      purpose: 'password_reset',
      createdAt: { $gte: new Date(Date.now() - 15 * 60 * 1000) } // Last 15 minutes
    });

    if (recentResets >= 3) {
      return res.status(429).json({
        success: false,
        message: 'Too many password reset requests. Please try again in 15 minutes.'
      });
    }

    // Delete existing password reset codes
    await VerificationCode.deleteMany({
      userId: user._id,
      purpose: 'password_reset'
    });

    // Generate password reset code (6-digit numeric for better UX)
    const resetCode = await VerificationCode.generateCode(
      user._id,
      'password_reset',
      60 // 1 hour
    );

    // Send enhanced password reset email
    try {
      await emailService.sendPasswordResetEmail(user, resetCode.code);
      console.log('✅ Password reset email sent successfully');
    } catch (emailError) {
      console.error('❌ Failed to send password reset email:', emailError);
      return res.status(500).json({
        success: false,
        message: 'Failed to send password reset email. Please try again.'
      });
    }

    res.json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent',
      // For development/testing only - remove in production
      ...(process.env.NODE_ENV === 'development' && {
        dev_info: { resetCode: resetCode.code, userId: user._id }
      })
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify reset code without changing password
// @route   POST /api/v1/auth/verify-reset-code
// @access  Public
const verifyResetCode = async (req, res, next) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        success: false,
        message: 'Email and reset code are required'
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid reset code'
      });
    }

    // Find valid reset code
    const resetCode = await VerificationCode.findOne({
      userId: user._id,
      code,
      purpose: 'password_reset',
      expiresAt: { $gt: new Date() },
      usedAt: null
    });

    if (!resetCode) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset code'
      });
    }

    res.json({
      success: true,
      message: 'Reset code is valid',
      canResetPassword: true
    });
  } catch (error) {
    next(error);
  }
};

// Enhanced reset password with better validation
const resetPassword = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { email, code, newPassword } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid reset code'
      });
    }

    // Find and verify reset code
    const resetCode = await VerificationCode.findOne({
      userId: user._id,
      code,
      purpose: 'password_reset',
      expiresAt: { $gt: new Date() },
      usedAt: null
    });

    if (!resetCode) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset code'
      });
    }

    // Check if new password is the same as current password
    const isSamePassword = await user.comparePassword(newPassword);
    if (isSamePassword) {
      return res.status(400).json({
        success: false,
        message: 'New password must be different from your current password'
      });
    }    // Update password
    user.password = newPassword;
    user.passwordChangedAt = new Date();

    // Login attempt tracking disabled - removed account unlock logic
    // if (user.isLocked) {
    //   user.loginAttempts = 0;
    //   user.lockUntil = undefined;
    // }

    await user.save();

    // Mark reset code as used
    resetCode.usedAt = new Date();
    await resetCode.save();

    // Invalidate all existing refresh tokens for security
    await tokenService.revokeAllUserTokens(user._id);

    // Send password changed confirmation email
    try {
      await emailService.sendPasswordChangedConfirmation(user);
      console.log('✅ Password changed confirmation email sent');
    } catch (emailError) {
      console.error('❌ Failed to send password changed confirmation:', emailError);
    }

    res.json({
      success: true,
      message: 'Password has been reset successfully. Please log in with your new password.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resend verification email (public)
// @route   POST /api/v1/auth/resend-verification-email
// @access  Public
const resendVerificationEmail = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      // Don't reveal if user exists for security
      return res.json({
        success: true,
        message: 'If an account with that email exists and is unverified, a verification email has been sent'
      });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: 'This email address is already verified'
      });
    }

    // Check rate limiting - prevent spam
    const recentCodes = await VerificationCode.countDocuments({
      userId: user._id,
      purpose: 'email_verification',
      createdAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) } // Last 5 minutes
    });

    if (recentCodes >= 2) {
      return res.status(429).json({
        success: false,
        message: 'Too many verification email requests. Please wait 5 minutes before requesting another.'
      });
    }

    // Delete existing verification codes
    await VerificationCode.deleteMany({
      userId: user._id,
      purpose: 'email_verification'
    });

    // Generate new verification code
    const verificationCode = await VerificationCode.generateCode(
      user._id,
      'email_verification',
      1440 // 24 hours
    );

    // Send email with robust service
    let emailResult = null;

    try {
      console.log('📧 Resending verification email to:', user.email);
      emailResult = await robustEmailService.sendVerificationEmail(
        user.email,
        verificationCode.code,
        `${user.firstName} ${user.lastName}`
      );

      if (emailResult.success) {
        console.log('✅ Verification email resent successfully');
        return res.status(200).json({
          success: true,
          message: 'Verification email sent successfully. Please check your inbox.'
        });
      } else {
        console.log('⚠️ Email sending failed during resend');
        return res.status(500).json({
          success: false,
          message: 'Failed to send verification email. Please try again later.',
          error: emailResult.error,
          ...(process.env.NODE_ENV === 'development' && emailResult.developmentCode && {
            development: {
              verificationCode: emailResult.developmentCode,
              verificationUrl: emailResult.verificationUrl,
              note: 'Use this code/URL to verify in development mode'
            }
          })
        });
      }
    } catch (emailError) {
      console.error('❌ Email service error during resend:', emailError.message);
      return res.status(500).json({
        success: false,
        message: 'Failed to send verification email. Please try again later.',
        error: emailError.message
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Update user timezone
// @route   PUT /api/v1/auth/update-timezone
// @access  Private
const updateTimezone = async (req, res, next) => {
  try {
    const { geolocationData, timezoneValue, manualUpdate = false } = req.body;
    const userId = req.user.id;

    console.log('🌍 Updating user timezone:', { userId, manualUpdate, timezoneValue });

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    let timezoneResult = null;

    if (manualUpdate && timezoneValue) {
      // Manual timezone update
      console.log('🔧 Manual timezone update:', timezoneValue);

      // Validate timezone
      if (!backendTimezoneService.isValidTimezone(timezoneValue)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid timezone provided'
        });
      }

      // Find timezone display info
      const allTimezones = backendTimezoneService.getAllTimezones();
      const timezoneInfo = allTimezones.find(tz => tz.value === timezoneValue);

      if (timezoneInfo) {
        user.timezone = timezoneInfo.value;
        user.timezoneDisplay = timezoneInfo.label;
        user.location = {
          ...user.location,
          country: timezoneInfo.country,
          countryCode: timezoneInfo.countryCode,
          detectionMethod: 'manual',
          detectedAt: new Date()
        };
      } else {
        user.timezone = timezoneValue;
        user.timezoneDisplay = timezoneValue;
      }

      timezoneResult = {
        success: true,
        method: 'manual',
        timezone: {
          value: user.timezone,
          label: user.timezoneDisplay
        }
      };

    } else if (geolocationData) {
      // Automatic timezone detection from geolocation
      console.log('🌍 Automatic timezone detection from geolocation');

      try {
        timezoneResult = await backendTimezoneService.processGeolocationData(geolocationData);

        if (timezoneResult && timezoneResult.success) {
          user.timezone = timezoneResult.timezone.value;
          user.timezoneDisplay = timezoneResult.timezone.label;
          user.location = timezoneResult.location;
        }
      } catch (error) {
        console.error('❌ Error processing geolocation data:', error);
        return res.status(400).json({
          success: false,
          message: 'Failed to process geolocation data',
          error: error.message
        });
      }
    } else {
      return res.status(400).json({
        success: false,
        message: 'Either geolocationData or timezoneValue is required'
      });
    }

    await user.save();

    console.log('✅ User timezone updated successfully:', {
      userId,
      timezone: user.timezone,
      timezoneDisplay: user.timezoneDisplay,
      location: user.location.country
    });

    res.json({
      success: true,
      message: 'Timezone updated successfully',
      data: {
        timezone: user.timezone,
        timezoneDisplay: user.timezoneDisplay,
        location: {
          country: user.location?.country,
          countryCode: user.location?.countryCode,
          city: user.location?.city,
          region: user.location?.region,
          detectionMethod: user.location?.detectionMethod,
          detectedAt: user.location?.detectedAt
        },
        method: timezoneResult?.method
      }
    });

  } catch (error) {
    console.error('❌ Error updating timezone:', error);
    next(error);
  }
};

// @desc    Get available timezones
// @route   GET /api/v1/auth/timezones
// @access  Private
const getAvailableTimezones = async (req, res, next) => {
  try {
    console.log('🌍 Fetching available timezones');

    const timezones = backendTimezoneService.getAllTimezones();

    res.json({
      success: true,
      message: 'Available timezones fetched successfully',
      data: {
        timezones,
        count: timezones.length
      }
    });

  } catch (error) {
    console.error('❌ Error fetching timezones:', error);
    next(error);
  }
};

// @desc    Detect timezone from geolocation
// @route   POST /api/v1/auth/detect-timezone
// @access  Private
const detectTimezone = async (req, res, next) => {
  try {
    const { geolocationData } = req.body;

    if (!geolocationData) {
      return res.status(400).json({
        success: false,
        message: 'Geolocation data is required'
      });
    }

    console.log('🌍 Detecting timezone from geolocation:', geolocationData);

    const timezoneResult = await backendTimezoneService.processGeolocationData(geolocationData);

    if (timezoneResult && timezoneResult.success) {
      res.json({
        success: true,
        message: 'Timezone detected successfully',
        data: {
          timezone: timezoneResult.timezone,
          location: timezoneResult.location,
          method: timezoneResult.method
        }
      });
    } else {
      res.json({
        success: false,
        message: 'Failed to detect timezone',
        data: {
          timezone: timezoneResult?.timezone || null,
          location: timezoneResult?.location || null,
          method: timezoneResult?.method || 'failed',
          error: timezoneResult?.error
        }
      });
    }

  } catch (error) {
    console.error('❌ Error detecting timezone:', error);
    next(error);
  }
};

module.exports = {
  register,
  login,
  logout,
  refreshToken,
  getMe,
  updateProfile,
  changePassword,
  sendVerificationEmail,
  verifyEmail,
  forgotPassword,
  verifyResetCode,
  resetPassword,
  resendVerificationEmail,
  verifyEmailFromLink,
  updateTimezone,
  getAvailableTimezones,
  detectTimezone
};
