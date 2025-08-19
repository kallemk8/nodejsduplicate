const express = require('express');
const { body, validationResult } = require('express-validator');
// Removed rate limiting: const rateLimit = require('express-rate-limit');
const EmailService = require('../services/emailService');

// Create email service instance
const emailService = new EmailService();

const router = express.Router();

// Removed rate limiting for contact form
// const contactLimiter = rateLimit({
//     windowMs: 15 * 60 * 1000, // 15 minutes
//     max: 5, // limit each IP to 5 contact form submissions per windowMs
//     message: {
//         success: false,
//         message: 'Too many contact form submissions, please try again later'
//     }
// });

// Validation for contact form with improved user-friendly messages
const contactValidation = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Please enter your name')
        .isLength({ min: 2, max: 100 })
        .withMessage('Your name should be between 2 and 100 characters'),
    body('email')
        .notEmpty()
        .withMessage('Please enter your email address')
        .isEmail()
        .withMessage('Please enter a valid email address (example@domain.com)')
        .normalizeEmail(),
    body('company')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Company name should not exceed 100 characters'),
    body('phone')
        .optional()
        .trim()
        .matches(/^[+]?[1-9][0-9\s-]{5,19}$/)
        .withMessage('Please enter a valid phone number (e.g., +1 555-123-4567)'),
    body('message')
        .notEmpty()
        .withMessage('Please enter your message')
        .trim()
        .isLength({ min: 10, max: 1000 })
        .withMessage('Your message should be between 10 and 1000 characters'),
    body('source')
        .optional()
        .trim()
        .isLength({ max: 50 })
        .withMessage('Source information should not exceed 50 characters')
];

// Additional validation for support inquiries with improved user-friendly messages
const supportValidation = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Please enter your name')
        .isLength({ min: 2, max: 100 })
        .withMessage('Your name should be between 2 and 100 characters'),
    body('email')
        .notEmpty()
        .withMessage('Please enter your email address')
        .isEmail()
        .withMessage('Please enter a valid email address (example@domain.com)')
        .normalizeEmail(),
    body('subject')
        .trim()
        .notEmpty()
        .withMessage('Please enter a subject for your support request')
        .isLength({ min: 5, max: 200 })
        .withMessage('The subject should be between 5 and 200 characters'),
    body('message')
        .trim()
        .notEmpty()
        .withMessage('Please enter details about your support request')
        .isLength({ min: 10, max: 2000 })
        .withMessage('Your message should be between 10 and 2000 characters to help us assist you better'),
    body('priority')
        .optional()
        .isIn(['low', 'medium', 'high', 'urgent'])
        .withMessage('Please select a valid priority level (low, medium, high, or urgent)'),
    body('category')
        .optional()
        .isIn(['technical', 'billing', 'feature', 'bug', 'general'])
        .withMessage('Please select a valid category (technical, billing, feature, bug, or general)')
];

// @route   POST /api/v1/contact/sales
// @desc    Handle contact sales form submission
// @access  Public
router.post('/sales', contactValidation, async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { name, email, company, phone, message, source } = req.body;

        // Prepare contact data
        const contactData = {
            name,
            email,
            company,
            phone,
            message,
            source: source || 'Website Contact Form',
            submittedAt: new Date()
        };

        // Send email notifications
        try {
            console.log('📧 Sending contact sales email for:', name, email);
            await emailService.sendContactSalesInquiry(contactData);
            console.log('✅ Contact sales emails sent successfully');
        } catch (emailError) {
            console.error('❌ Failed to send contact sales emails:', emailError);
            // Continue with response even if email fails
        }

        // Log the contact for analytics (optional)
        console.log('New contact sales inquiry:', {
            name,
            email,
            company,
            source,
            timestamp: new Date().toISOString()
        });

        res.status(200).json({
            success: true,
            message: 'Thank you for your interest! Our sales team will contact you within 24 hours.',
            data: {
                submittedAt: contactData.submittedAt,
                confirmationSent: true
            }
        });

    } catch (error) {
        console.error('Contact sales error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to process contact request. Please try again later.'
        });
    }
});

// @route   POST /api/v1/contact/demo
// @desc    Handle demo request form submission
// @access  Public
router.post('/demo', contactValidation, async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { name, email, company, phone, message } = req.body;

        const contactData = {
            name,
            email,
            company,
            phone,
            message,
            source: 'Demo Request',
            submittedAt: new Date()
        };

        // Send email notifications
        try {
            console.log('📧 Sending demo request emails for:', name, email);
            await emailService.sendContactSalesInquiry(contactData);
            console.log('✅ Demo request emails sent successfully');
        } catch (emailError) {
            console.error('❌ Failed to send demo request emails:', emailError);
            // Continue with response even if email fails
        }

        res.status(200).json({
            success: true,
            message: 'Demo request submitted successfully! We\'ll schedule a demo with you soon.',
            data: {
                submittedAt: contactData.submittedAt,
                confirmationSent: true
            }
        });

    } catch (error) {
        console.error('Demo request error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to process demo request. Please try again later.'
        });
    }
});

// @route   POST /api/v1/contact/support
// @desc    Handle support request form submission
// @access  Public
router.post('/support', supportValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { name, email, subject, message, priority = 'medium', category = 'general' } = req.body;

        const supportData = {
            name,
            email,
            subject,
            message,
            priority,
            category,
            source: 'Support Center',
            submittedAt: new Date()
        };

        // Send email notifications
        try {
            console.log('📧 Sending support inquiry emails for:', name, email);
            await emailService.sendSupportInquiry(supportData);
            console.log('✅ Support inquiry emails sent successfully');
        } catch (emailError) {
            console.error('❌ Failed to send support inquiry emails:', emailError);
            // Continue with response even if email fails
        }

        res.status(200).json({
            success: true,
            message: 'Support request submitted successfully! Our team will get back to you within 24 hours.',
            data: {
                submittedAt: supportData.submittedAt,
                ticketId: `SUP-${Date.now()}`,
                priority: supportData.priority
            }
        });

    } catch (error) {
        console.error('Support request error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to process support request. Please try again later.'
        });
    }
});

// @route   POST /api/v1/contact/general
// @desc    Handle general contact form submission
// @access  Public
router.post('/general', contactValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { name, email, company, phone, message, source } = req.body;

        const contactData = {
            name,
            email,
            company,
            phone,
            message,
            source: source || 'General Contact',
            submittedAt: new Date()
        };

        // Send email notifications
        try {
            console.log('📧 Sending general inquiry emails for:', name, email);
            await emailService.sendGeneralInquiry(contactData);
            console.log('✅ General inquiry emails sent successfully');
        } catch (emailError) {
            console.error('❌ Failed to send general inquiry emails:', emailError);
            // Continue with response even if email fails
        }

        res.status(200).json({
            success: true,
            message: 'Thank you for contacting us! We\'ll get back to you within 24 hours.',
            data: {
                submittedAt: contactData.submittedAt,
                confirmationSent: true
            }
        });

    } catch (error) {
        console.error('General contact error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to process contact request. Please try again later.'
        });
    }
});

// @route   POST /api/v1/contact/privacy
// @desc    Handle privacy policy related inquiries
// @access  Public
router.post('/privacy', contactValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { name, email, company, phone, message } = req.body;

        const contactData = {
            name,
            email,
            company,
            phone,
            message,
            source: 'Privacy Policy Page',
            submittedAt: new Date()
        };

        // Send email notifications
        try {
            console.log('📧 Sending privacy inquiry emails for:', name, email);
            await emailService.sendPrivacyInquiry(contactData);
            console.log('✅ Privacy inquiry emails sent successfully');
        } catch (emailError) {
            console.error('❌ Failed to send privacy inquiry emails:', emailError);
            // Continue with response even if email fails
        }

        res.status(200).json({
            success: true,
            message: 'Your privacy inquiry has been submitted. Our legal team will respond within 48 hours.',
            data: {
                submittedAt: contactData.submittedAt,
                confirmationSent: true
            }
        });

    } catch (error) {
        console.error('Privacy inquiry error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to process privacy inquiry. Please try again later.'
        });
    }
});

// @route   POST /api/v1/contact/terms
// @desc    Handle terms of service related inquiries
// @access  Public
router.post('/terms', contactValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { name, email, company, phone, message } = req.body;

        const contactData = {
            name,
            email,
            company,
            phone,
            message,
            source: 'Terms of Service Page',
            submittedAt: new Date()
        };

        // Send email notifications
        try {
            console.log('📧 Sending terms inquiry emails for:', name, email);
            await emailService.sendTermsInquiry(contactData);
            console.log('✅ Terms inquiry emails sent successfully');
        } catch (emailError) {
            console.error('❌ Failed to send terms inquiry emails:', emailError);
            // Continue with response even if email fails
        }

        res.status(200).json({
            success: true,
            message: 'Your terms inquiry has been submitted. Our legal team will respond within 48 hours.',
            data: {
                submittedAt: contactData.submittedAt,
                confirmationSent: true
            }
        });

    } catch (error) {
        console.error('Terms inquiry error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to process terms inquiry. Please try again later.'
        });
    }
});

module.exports = router;
