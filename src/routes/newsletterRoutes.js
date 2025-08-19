const express = require('express');
const { body, validationResult } = require('express-validator');
const EmailService = require('../services/emailService');
const Newsletter = require('../models/Newsletter');

// Create email service instance
const emailService = new EmailService();

const router = express.Router();

// Newsletter subscription validation
const newsletterValidation = [
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address'),
    body('name')
        .optional({ checkFalsy: true })  // This will make empty strings pass validation
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Name must be between 2 and 100 characters'),
    body('preferences')
        .optional()
        .isArray()
        .withMessage('Preferences must be an array')
];

// @route   POST /api/v1/newsletter/subscribe
// @desc    Subscribe to newsletter
// @access  Public
router.post('/subscribe', newsletterValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { email, name, preferences = ['weekly_tips', 'feature_updates'] } = req.body;

        // Check if already subscribed
        const existingSubscription = await Newsletter.findOne({ email });
        if (existingSubscription) {
            if (existingSubscription.isActive) {
                return res.status(400).json({
                    success: false,
                    message: 'This email is already subscribed to our newsletter.'
                });
            } else {
                // Reactivate subscription
                existingSubscription.isActive = true;
                existingSubscription.preferences = preferences;
                existingSubscription.resubscribedAt = new Date();
                await existingSubscription.save();

                // Send welcome back email
                try {
                    await emailService.sendNewsletterWelcome(existingSubscription);
                } catch (emailError) {
                    console.error('Failed to send welcome back email:', emailError);
                }

                return res.status(200).json({
                    success: true,
                    message: 'Welcome back! Your newsletter subscription has been reactivated.',
                    data: {
                        email: existingSubscription.email,
                        subscribedAt: existingSubscription.resubscribedAt
                    }
                });
            }
        }

        // Create new subscription
        const newsletter = new Newsletter({
            email,
            name,
            preferences,
            subscribedAt: new Date(),
            isActive: true,
            source: 'Website'
        });

        await newsletter.save();

        // Send welcome email
        try {
            await emailService.sendNewsletterWelcome(newsletter);
        } catch (emailError) {
            console.error('Failed to send newsletter welcome email:', emailError);
        }

        res.status(201).json({
            success: true,
            message: 'Successfully subscribed to newsletter! Check your email for confirmation.',
            data: {
                email: newsletter.email,
                subscribedAt: newsletter.subscribedAt
            }
        });

    } catch (error) {
        console.error('Newsletter subscription error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to subscribe to newsletter. Please try again later.'
        });
    }
});

// @route   POST /api/v1/newsletter/unsubscribe
// @desc    Unsubscribe from newsletter
// @access  Public
router.post('/unsubscribe', [
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { email } = req.body;

        const subscription = await Newsletter.findOne({ email });
        if (!subscription || !subscription.isActive) {
            return res.status(404).json({
                success: false,
                message: 'No active subscription found for this email.'
            });
        }

        subscription.isActive = false;
        subscription.unsubscribedAt = new Date();
        await subscription.save();

        res.status(200).json({
            success: true,
            message: 'Successfully unsubscribed from newsletter.'
        });

    } catch (error) {
        console.error('Newsletter unsubscription error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to unsubscribe. Please try again later.'
        });
    }
});

// @route   GET /api/v1/newsletter/stats
// @desc    Get newsletter statistics (admin only)
// @access  Private/Admin
router.get('/stats', async (req, res) => {
    try {
        const totalSubscribers = await Newsletter.countDocuments({ isActive: true });
        const recentSubscriptions = await Newsletter.countDocuments({
            isActive: true,
            subscribedAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        });

        const preferenceStats = await Newsletter.aggregate([
            { $match: { isActive: true } },
            { $unwind: '$preferences' },
            { $group: { _id: '$preferences', count: { $sum: 1 } } }
        ]);

        res.status(200).json({
            success: true,
            data: {
                totalSubscribers,
                recentSubscriptions,
                preferenceStats
            }
        });

    } catch (error) {
        console.error('Newsletter stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve newsletter statistics.'
        });
    }
});

module.exports = router;
