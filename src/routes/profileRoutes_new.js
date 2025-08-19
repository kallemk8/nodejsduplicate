const express = require('express');
const { body, param } = require('express-validator');
const profileController = require('../controllers/profileController');
const { auth } = require('../middleware/auth');
// Removed rate limiting: const rateLimit = require('express-rate-limit');

const router = express.Router();

// Apply authentication middleware to all profile routes
router.use(auth);

// Removed rate limiting for profile updates
// const profileUpdateLimiter = rateLimit({
//     windowMs: 15 * 60 * 1000, // 15 minutes
//     max: 10, // limit each IP to 10 profile updates per windowMs
//     message: {
//         success: false,
//         message: 'Too many profile update attempts, please try again later'
//     }
// });

// Removed rate limiting for file uploads
// const fileUploadLimiter = rateLimit({
//     windowMs: 60 * 60 * 1000, // 1 hour
//     max: 20, // limit each IP to 20 file uploads per hour
//     message: {
//         success: false,
//         message: 'Too many file upload attempts, please try again later'
//     }
// });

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

// Validation for document ID
const validateDocumentId = [
    param('id').isMongoId().withMessage('Invalid document ID')
];

// Profile routes
router.get('/', profileController.getProfile);
router.put('/', updateProfileValidation, profileController.updateProfile);
router.post('/avatar', profileController.uploadAvatar);
router.delete('/avatar', profileController.deleteAvatar);
router.get('/stats', profileController.getUserStats);
router.post('/documents', profileController.uploadDocuments);
router.get('/documents', profileController.getDocuments);
router.delete('/documents/:id', validateDocumentId, profileController.deleteDocument);
router.delete('/', profileController.deleteAccount);

// Legacy dashboard stats endpoint for backward compatibility
router.get('/dashboard-stats', profileController.getDashboardStats);

module.exports = router;
