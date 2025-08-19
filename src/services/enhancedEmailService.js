/**
 * Enhanced Email Service with Professional Debugging and Reliability
 * Fixes email verification and general email functionality issues
 */

const nodemailer = require('nodemailer');
const {
    EMAIL_HOST,
    EMAIL_PORT,
    EMAIL_USER,
    EMAIL_PASS,
    EMAIL_FROM,
    EMAIL_USE_TLS,
    FRONTEND_URL,
    BACKEND_URL,
    NODE_ENV
} = require('../config/config');

class EnhancedEmailService {
    constructor() {
        this.transporter = null;
        this.isConfigured = false;
        this.lastError = null;
        this.initializeTransporter();
    }

    async initializeTransporter() {
        try {
            // Validate configuration
            if (!EMAIL_USER || !EMAIL_PASS || !EMAIL_HOST) {
                console.error('❌ Email Configuration Missing:');
                console.error('  EMAIL_HOST:', !!EMAIL_HOST);
                console.error('  EMAIL_USER:', !!EMAIL_USER);
                console.error('  EMAIL_PASS:', !!EMAIL_PASS);
                return;
            }

            // Create transporter with enhanced configuration
            this.transporter = nodemailer.createTransport({
                host: EMAIL_HOST,
                port: parseInt(EMAIL_PORT) || 587,
                secure: process.env.EMAIL_SECURE === 'true', // Only use SSL if explicitly set
                requireTLS: process.env.EMAIL_REQUIRE_TLS === 'true', // Only require TLS if set
                auth: {
                    user: EMAIL_USER,
                    pass: EMAIL_PASS
                },
                tls: {
                    rejectUnauthorized: false,
                    servername: EMAIL_HOST
                },
                // Enhanced timeout settings
                connectionTimeout: 60000, // 60 seconds
                greetingTimeout: 30000,   // 30 seconds
                socketTimeout: 60000,     // 60 seconds

                // Additional debugging options
                debug: NODE_ENV === 'development',
                logger: NODE_ENV === 'development'
            });

            // Test the connection
            await this.testConnection();

        } catch (error) {
            console.error('❌ Email Service Initialization Failed:', error.message);
            this.lastError = error;
        }
    }

    async testConnection() {
        try {
            console.log('🔍 Testing email connection...');
            await this.transporter.verify();

            console.log('✅ Email Service: Connection successful');
            console.log(`📧 SMTP Host: ${EMAIL_HOST}:${EMAIL_PORT}`);
            console.log(`📧 From Address: ${EMAIL_FROM}`);
            console.log(`📧 User: ${EMAIL_USER}`);

            this.isConfigured = true;
            this.lastError = null;

        } catch (error) {
            console.error('❌ Email Connection Test Failed:', error.message);
            console.error('❌ SMTP Details:', {
                host: EMAIL_HOST,
                port: EMAIL_PORT,
                user: EMAIL_USER,
                secure: false,
                auth: !!EMAIL_PASS
            });

            this.isConfigured = false;
            this.lastError = error;
            throw error;
        }
    }

    async sendVerificationEmail(userEmail, verificationToken, userName = '') {
        try {
            if (!this.isConfigured) {
                throw new Error('Email service not properly configured');
            }

            const verificationUrl = `${FRONTEND_URL}auth/verify-email?code=${verificationToken}&email=${encodeURIComponent(userEmail)}`;

            const mailOptions = {
                from: EMAIL_FROM,
                to: userEmail,
                subject: 'Verify Your Calendit.ai Account',
                html: this.getVerificationEmailTemplate(userName, verificationUrl),
                text: `Welcome to Calendit.ai! Please verify your account by clicking: ${verificationUrl}`
            };

            console.log('📧 Sending verification email to:', userEmail);
            console.log('🔗 Verification URL:', verificationUrl);

            const result = await this.transporter.sendMail(mailOptions);

            console.log('✅ Verification email sent successfully');
            console.log('📧 Message ID:', result.messageId);

            return {
                success: true,
                messageId: result.messageId,
                verificationUrl: verificationUrl
            };

        } catch (error) {
            console.error('❌ Failed to send verification email:', error.message);
            console.error('❌ Full error:', error);

            return {
                success: false,
                error: error.message,
                details: error
            };
        }
    }

    getVerificationEmailTemplate(userName, verificationUrl) {
        return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify Your Calendit.ai Account</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Welcome to Calendit.ai!</h1>
        </div>
        
        <div style="background: #f9f9f9; padding: 30px; border-radius: 10px; border-left: 5px solid #667eea;">
          <h2 style="color: #333; margin-top: 0;">Verify Your Account</h2>
          <p>Hello ${userName || 'there'}!</p>
          <p>Thank you for signing up for Calendit.ai. To complete your registration and start scheduling meetings, please verify your email address.</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verificationUrl}" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              Verify My Account
            </a>
          </div>
          
          <p style="margin-top: 30px; color: #666;">If the button doesn't work, copy and paste this link into your browser:</p>
          <p style="word-break: break-all; background: #eee; padding: 10px; border-radius: 5px; font-family: monospace;">
            ${verificationUrl}
          </p>
          
          <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
          
          <p style="color: #888; font-size: 14px;">
            This verification link will expire in 24 hours for security reasons.<br>
            If you didn't create this account, please ignore this email.
          </p>
        </div>
        
        <div style="text-align: center; margin-top: 30px; color: #888; font-size: 14px;">
          <p>© ${new Date().getFullYear()} Calendit.ai - Making scheduling simple and efficient</p>
        </div>
      </body>
      </html>
    `;
    }

    async getServiceStatus() {
        const status = {
            configured: this.isConfigured,
            lastError: this.lastError?.message || null,
            config: {
                host: EMAIL_HOST,
                port: EMAIL_PORT,
                user: EMAIL_USER,
                from: EMAIL_FROM,
                hasPassword: !!EMAIL_PASS
            }
        };

        if (this.isConfigured) {
            try {
                await this.testConnection();
                status.connectionTest = 'passed';
            } catch (error) {
                status.connectionTest = 'failed';
                status.connectionError = error.message;
            }
        }

        return status;
    }

    // Test email functionality
    async sendTestEmail(toEmail) {
        try {
            if (!this.isConfigured) {
                throw new Error('Email service not configured');
            }

            const mailOptions = {
                from: EMAIL_FROM,
                to: toEmail,
                subject: 'Calendit.ai Email Service Test',
                html: `
          <h2>Email Service Test</h2>
          <p>This is a test email from Calendit.ai</p>
          <p>Time: ${new Date().toISOString()}</p>
          <p>If you received this, the email service is working correctly!</p>
        `
            };

            const result = await this.transporter.sendMail(mailOptions);
            return { success: true, messageId: result.messageId };

        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

module.exports = EnhancedEmailService;
