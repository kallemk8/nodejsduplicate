const nodemailer = require('nodemailer');
require('dotenv').config();

class EmailDiagnostics {
    // Check email configuration
    static async checkEmailConfiguration() {
        const requiredVars = ['EMAIL_HOST', 'EMAIL_PORT', 'EMAIL_USER', 'EMAIL_PASS', 'EMAIL_FROM'];
        const missingVars = requiredVars.filter(varName => !process.env[varName]);
        return missingVars.length === 0;
    }

    // Send test email
    static async sendTestEmail() {
        try {
            const transporter = nodemailer.createTransporter({
                host: process.env.EMAIL_HOST,
                port: parseInt(process.env.EMAIL_PORT),
                secure: parseInt(process.env.EMAIL_PORT) === 465,
                requireTLS: process.env.EMAIL_USE_TLS === 'true',
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS
                },
                tls: {
                    rejectUnauthorized: false
                },
                debug: false,
                logger: false
            });

            await transporter.verify();

            const testResult = await transporter.sendMail({
                from: process.env.EMAIL_FROM,
                to: 'test@example.com',
                subject: 'SMTP Test Email',
                html: '<p>Test email from MeetSlot.ai</p>'
            });

            return !!testResult.messageId;
        } catch (error) {
            return false;
        }
    }

    // Validate email format
    static validateEmailFormat(email) {
        const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
        return emailRegex.test(email);
    }

    // Get Gmail setup guide
    static getGmailSetupGuide() {
        return {
            title: 'Gmail SMTP Setup Guide',
            steps: [
                'Enable 2-factor authentication on your Gmail account',
                'Generate an App Password for your Gmail account',
                'Set EMAIL_HOST=smtp.gmail.com',
                'Set EMAIL_PORT=587',
                'Set EMAIL_USER=your-gmail@gmail.com',
                'Set EMAIL_PASS=your-app-password',
                'Set EMAIL_FROM=your-gmail@gmail.com',
                'Set EMAIL_USE_TLS=true'
            ]
        };
    }

    // Log email event (simplified)
    static async logEmailEvent(type, details) {
        // Simple logging for now
        console.log(`📧 Email Event: ${type}`, details);
        return true;
    }
}

// Email diagnostic tool (Clean version)
const diagnoseEmailIssue = async () => {
    const hasConfig = await EmailDiagnostics.checkEmailConfiguration();
    if (!hasConfig) {
        console.log('❌ Email Configuration: Missing environment variables');
        return;
    }

    try {
        const transporter = nodemailer.createTransporter({
            host: process.env.EMAIL_HOST,
            port: parseInt(process.env.EMAIL_PORT),
            secure: parseInt(process.env.EMAIL_PORT) === 465,
            requireTLS: process.env.EMAIL_USE_TLS === 'true',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            },
            tls: {
                rejectUnauthorized: false
            },
            debug: false,
            logger: false
        });

        await transporter.verify();
        console.log('✅ SMTP Connection: Verified successfully');
    } catch (error) {
        // Silent error handling
    }
};

// Run diagnostics (silently)
diagnoseEmailIssue().catch(() => {
    // Silent error handling
});

module.exports = EmailDiagnostics;
