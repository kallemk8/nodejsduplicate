const express = require('express');
const { body, param, query } = require('express-validator');
const profileController = require('../controllers/profileController');
const auth = require('../middleware/auth');
const enhancedCors = require('../middleware/corsMiddleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../../public/uploads/avatars');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
    console.log('✅ Created avatar upload directory:', uploadDir);
}

// Configure multer for avatar uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadPath = path.join(__dirname, '../../public/uploads/avatars');
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, req.user._id + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('Only image files are allowed!'), false);
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit
    },
    fileFilter: fileFilter
});

// Apply authentication middleware to all profile routes
router.use(auth);

// Multer error handling middleware
const handleMulterError = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: 'File too large. Maximum size is 5MB',
                code: 'FILE_TOO_LARGE',
                timestamp: new Date().toISOString()
            });
        }
        return res.status(400).json({
            success: false,
            error: err.message,
            code: 'FILE_UPLOAD_ERROR',
            timestamp: new Date().toISOString()
        });
    } else if (err) {
        return res.status(400).json({
            success: false,
            error: err.message,
            code: 'FILE_UPLOAD_ERROR',
            timestamp: new Date().toISOString()
        });
    }
    next();
};

// Validation for profile update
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
        .isLength({ min: 2, max: 50 })
        .withMessage('Last name must be between 2 and 50 characters')
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage('Last name can only contain letters and spaces'),
    body('bio')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Bio cannot exceed 500 characters'),
    body('phone')
        .optional()
        .matches(/^[\+]?[1-9][\d]{0,15}$/)
        .withMessage('Please provide a valid phone number'),
    body('timezone')
        .optional()
        .isString()
        .withMessage('Timezone must be a string')
];

// Validation for preferences update
const updatePreferencesValidation = [
    body('emailNotifications')
        .optional()
        .isBoolean()
        .withMessage('Email notifications must be a boolean'),
    body('smsNotifications')
        .optional()
        .isBoolean()
        .withMessage('SMS notifications must be a boolean'),
    body('theme')
        .optional()
        .isIn(['light', 'dark', 'auto'])
        .withMessage('Theme must be light, dark, or auto')
];

// Validation for password change
const changePasswordValidation = [
    body('currentPassword')
        .notEmpty()
        .withMessage('Current password is required'),
    body('newPassword')
        .isLength({ min: 8 })
        .withMessage('New password must be at least 8 characters long')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('New password must contain at least one uppercase letter, one lowercase letter, one number, and one special character')
];

// Validation for privacy settings
const updatePrivacyValidation = [
    body('profileVisibility')
        .optional()
        .isIn(['public', 'private', 'contacts'])
        .withMessage('Profile visibility must be public, private, or contacts'),
    body('dataRetention')
        .optional()
        .isIn(['3months', '6months', '1year', '2years'])
        .withMessage('Data retention must be 3months, 6months, 1year, or 2years')
];

// Validation for document ID
const validateDocumentId = [
    param('id').isMongoId().withMessage('Invalid document ID')
];

// Validation for activity query
const validateActivityQuery = [
    query('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Page must be a positive integer'),
    query('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limit must be between 1 and 100'),
    query('type')
        .optional()
        .isIn(['meeting_scheduled', 'meeting_completed', 'profile_updated'])
        .withMessage('Invalid activity type')
];

// Core profile routes
router.get('/', profileController.getProfile);
router.put('/', updateProfileValidation, profileController.updateProfile);
router.post('/avatar', upload.single('avatar'), handleMulterError, profileController.uploadAvatar);
router.delete('/avatar', profileController.deleteAvatar);

// User preferences
router.get('/preferences', profileController.getUserPreferences);
router.put('/preferences', updatePreferencesValidation, profileController.updateUserPreferences);

// Security features
router.put('/change-password', changePasswordValidation, profileController.changePassword);
router.get('/security', profileController.getSecurityInfo);

// Activity and privacy
router.get('/activity', validateActivityQuery, profileController.getUserActivity);
router.get('/privacy', profileController.getPrivacySettings);
router.put('/privacy', updatePrivacyValidation, profileController.updatePrivacySettings);

// Data management
router.get('/export', profileController.exportUserData);
router.post('/request-deletion', [
    body('reason').optional().isLength({ max: 500 }).withMessage('Reason cannot exceed 500 characters')
], profileController.requestAccountDeletion);

// Statistics and analytics
router.get('/stats', profileController.getUserStats);
router.get('/dashboard-stats', enhancedCors, profileController.getDashboardStats);

// Document management
router.post('/documents', profileController.uploadDocuments);
router.get('/documents', profileController.getDocuments);
router.delete('/documents/:id', validateDocumentId, profileController.deleteDocument);

// Account deletion
router.delete('/', profileController.deleteAccount);

// Test endpoint to debug user authentication and data
router.get('/debug-user', (req, res) => {
    try {
        console.log('🔍 Debug User Request:');
        console.log('  - User object:', req.user);
        console.log('  - User ID:', req.user?._id);
        console.log('  - User ID type:', typeof req.user?._id);
        console.log('  - User ID toString:', req.user?._id?.toString());

        res.json({
            success: true,
            data: {
                user: {
                    id: req.user?._id,
                    email: req.user?.email,
                    name: req.user?.name,
                    type: typeof req.user?._id,
                    toString: req.user?._id?.toString()
                }
            }
        });
    } catch (error) {
        console.error('Debug user error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
