const express = require('express');
const EmailDiagnostics = require('../utils/emailDiagnostics');
const EmailService = require('../services/emailService');
const auth = require('../middleware/auth');

// Create email service instance
const emailService = new EmailService();

const router = express.Router();

// Test email configuration (no auth required for setup)
router.get('/test', async (req, res) => {
    try {
        console.log('🔍 Starting email diagnostic test...');

        const configCheck = await EmailDiagnostics.checkEmailConfiguration();
        if (!configCheck) {
            return res.status(500).json({
                success: false,
                message: 'Email configuration is incomplete',
                guide: EmailDiagnostics.getGmailSetupGuide()
            });
        }

        const testResult = await EmailDiagnostics.sendTestEmail();
        if (!testResult) {
            return res.status(500).json({
                success: false,
                message: 'Email test failed',
                guide: EmailDiagnostics.getGmailSetupGuide()
            });
        }

        res.json({
            success: true,
            message: '✅ Email service is working perfectly!',
            details: {
                configuration: 'Valid',
                connection: 'Successful',
                testEmail: 'Sent successfully',
                timestamp: new Date().toISOString()
            }
        });

    } catch (error) {
        console.error('Email test error:', error);
        res.status(500).json({
            success: false,
            message: 'Email test failed',
            error: error.message,
            guide: EmailDiagnostics.getGmailSetupGuide()
        });
    }
});

// Send a test booking confirmation email
router.post('/test-booking', async (req, res) => {
    try {
        const { testEmail } = req.body;

        if (!testEmail) {
            return res.status(400).json({
                success: false,
                message: 'Test email address is required'
            });
        }

        // Validate email format
        if (!await EmailDiagnostics.validateEmailFormat(testEmail)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid email format'
            });
        }

        // Send test booking confirmation
        const testBookingData = {
            guestEmail: testEmail,
            guestName: 'John Doe (Test)',
            hostName: 'meetslot.ai Team',
            meetingTitle: 'Demo Meeting - Test Booking',
            scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
            date: '2024-01-25',
            time: '14:30',
            duration: 30,
            meetingLink: 'https://meet.google.com/test-link',
            notes: 'This is a test booking to verify the email system is working correctly.',
            timezone: 'UTC'
        };

        await emailService.sendBookingConfirmation(testBookingData);

        await EmailDiagnostics.logEmailEvent(
            'TEST_BOOKING_CONFIRMATION',
            testEmail,
            'SUCCESS',
            'Test booking confirmation sent'
        );

        res.json({
            success: true,
            message: '✅ Test booking confirmation email sent successfully!',
            sentTo: testEmail,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        await EmailDiagnostics.logEmailEvent(
            'TEST_BOOKING_CONFIRMATION',
            req.body.testEmail || 'unknown',
            'FAILED',
            error.message
        );

        console.error('Test booking email error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send test booking email',
            error: error.message
        });
    }
});

// Get email setup guide
router.get('/setup-guide', (req, res) => {
    res.json({
        success: true,
        guide: EmailDiagnostics.getGmailSetupGuide(),
        steps: [
            '1. Set up Gmail App Password',
            '2. Configure environment variables',
            '3. Test email connection',
            '4. Verify booking emails work'
        ]
    });
});

// Email validation endpoint
router.post('/validate', (req, res) => {
    const { email } = req.body;

    if (!email) {
        return res.status(400).json({
            success: false,
            message: 'Email is required'
        });
    }

    const isValid = EmailDiagnostics.validateEmailFormat(email);

    res.json({
        success: true,
        email: email,
        isValid: isValid,
        message: isValid ? 'Email format is valid' : 'Email format is invalid'
    });
});

module.exports = router;
