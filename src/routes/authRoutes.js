const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const auth = require('../middleware/auth');
const authWithoutVerification = require('../middleware/authWithoutVerification');
// Removed rate limiting: const rateLimit = require('express-rate-limit');
const googleMeetService = require('../services/googleMeetService');

const router = express.Router();

// Removed rate limiting for sensitive endpoints
// const authLimiter = rateLimit({
//     windowMs: 15 * 60 * 1000, // 15 minutes
//     max: 5, // limit each IP to 5 requests per windowMs
//     message: {
//         success: false,
//         message: 'Too many authentication attempts, please try again later'
//     },
//     standardHeaders: true,
//     legacyHeaders: false
// });

// const emailLimiter = rateLimit({
//     windowMs: 60 * 60 * 1000, // 1 hour
//     max: 3, // limit each IP to 3 email requests per hour
//     message: {
//         success: false,
//         message: 'Too many email requests, please try again later'
//     }
// });

// Validation rules
const registerValidation = [
    body('firstName')
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('First name must be between 2 and 50 characters')
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage('First name can only contain letters and spaces'),
    body('lastName')
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('Last name must be between 2 and 50 characters')
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage('Last name can only contain letters and spaces'),
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('password')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character')
];

const loginValidation = [
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('password')
        .notEmpty()
        .withMessage('Password is required')
];

const changePasswordValidation = [
    body('currentPassword')
        .notEmpty()
        .withMessage('Current password is required'),
    body('newPassword')
        .isLength({ min: 8 })
        .withMessage('New password must be at least 8 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('New password must contain at least one uppercase letter, one lowercase letter, one number, and one special character')
];

const resetPasswordValidation = [
    body('code')
        .notEmpty()
        .withMessage('Reset code is required'),
    body('newPassword')
        .isLength({ min: 8 })
        .withMessage('New password must be at least 8 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('New password must contain at least one uppercase letter, one lowercase letter, one number, and one special character')
];

const updateProfileValidation = [
    body('firstName')
        .optional()
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('First name must be between 2 and 50 characters')
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage('First name can only contain letters and spaces'),
    body('lastName')
        .optional()
        .trim()
        .isLength({ min: 2, max: 50 }).withMessage('Last name must be between 2 and 50 characters')
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage('Last name can only contain letters and spaces'),
    body('avatar')
        .optional()
        .isURL()
        .withMessage('Avatar must be a valid URL')
];

// Public routes
router.post('/register', registerValidation, authController.register);
router.post('/login', loginValidation, authController.login);
router.post('/refresh-token', authController.refreshToken);
router.post('/verify-email', authController.verifyEmail);
router.get('/verify-email', authController.verifyEmailFromLink); // For email link verification
router.post('/forgot-password', authController.forgotPassword);
router.post('/verify-reset-code', authController.verifyResetCode);
router.post('/reset-password', resetPasswordValidation, authController.resetPassword);

// Google OAuth routes (for setup and testing)
/**
 * @route   GET /api/v1/auth/google
 * @desc    Get Google OAuth authorization URL
 * @access  Public
 */
router.get('/google', async (req, res) => {
    try {
        await googleMeetService.initialize();
        const authUrl = googleMeetService.getAuthUrl();

        res.json({
            success: true,
            message: 'Visit this URL to authorize the application',
            authUrl: authUrl,
            instructions: [
                '1. Click the authorization URL above',
                '2. Sign in with your Google account',
                '3. Grant calendar permissions',
                '4. Copy the authorization code from the callback URL',
                '5. Use the code with POST /api/v1/auth/google/callback'
            ]
        });
    } catch (error) {
        console.error('Error getting auth URL:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get authorization URL',
            error: error.message
        });
    }
});

/**
 * @route   POST /api/v1/auth/google/callback
 * @desc    Handle Google OAuth callback and set tokens
 * @access  Public
 */
router.post('/google/callback', async (req, res) => {
    try {
        const { code } = req.body;

        if (!code) {
            return res.status(400).json({
                success: false,
                message: 'Authorization code is required'
            });
        }

        await googleMeetService.initialize();
        const tokens = await googleMeetService.setTokens(code);

        res.json({
            success: true,
            message: 'Tokens received successfully! Please add these to your .env file:',
            tokens: {
                access_token: tokens.access_token,
                refresh_token: tokens.refresh_token
            },
            envVariables: [
                `GOOGLE_ACCESS_TOKEN=${tokens.access_token}`,
                `GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`
            ],
            nextSteps: [
                '1. Add the above tokens to your .env file',
                '2. Restart the server',
                '3. Test meeting creation with /api/v1/meetings/book'
            ]
        });
    } catch (error) {
        console.error('Error handling OAuth callback:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to handle OAuth callback',
            error: error.message
        });
    }
});

/**
 * @route   GET /api/v1/auth/google/status
 * @desc    Check Google OAuth status
 * @access  Public
 */
router.get('/google/status', async (req, res) => {
    try {
        const hasAccessToken = !!process.env.GOOGLE_ACCESS_TOKEN;
        const hasRefreshToken = !!process.env.GOOGLE_REFRESH_TOKEN;

        res.json({
            success: true,
            status: {
                configured: hasAccessToken && hasRefreshToken,
                hasAccessToken,
                hasRefreshToken,
                clientId: process.env.GOOGLE_CLIENT_ID ? 'Set' : 'Not set',
                clientSecret: process.env.GOOGLE_CLIENT_SECRET ? 'Set' : 'Not set'
            },
            message: hasAccessToken && hasRefreshToken
                ? 'Google OAuth is fully configured'
                : 'Google OAuth setup required'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to check OAuth status',
            error: error.message
        });
    }
});

// Resend verification email validation
const resendVerificationValidation = [
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email')
];

/**
 * @route   POST /api/v1/auth/resend-verification-email
 * @desc    Resend verification email
 * @access  Public
 */
router.post('/resend-verification-email', resendVerificationValidation, authController.resendVerificationEmail);

// Protected routes
router.use(auth); // Apply auth middleware to all routes below

router.post('/logout', authController.logout);
router.get('/me', authController.getMe);
router.put('/update-profile', updateProfileValidation, authController.updateProfile);
router.put('/change-password', changePasswordValidation, authController.changePassword);
router.post('/send-verification-email', authWithoutVerification, authController.sendVerificationEmail);

// Timezone management routes
router.post('/update-timezone', authController.updateTimezone);
router.get('/timezones', authController.getAvailableTimezones);
router.post('/detect-timezone', authController.detectTimezone);

module.exports = router;
