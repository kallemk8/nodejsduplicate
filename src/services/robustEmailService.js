const nodemailer = require('nodemailer');
const {
  EMAIL_HOST,
  EMAIL_PORT,
  EMAIL_USER,
  EMAIL_PASS,
  EMAIL_FROM,
  EMAIL_USE_TLS,
  EMAIL_SECURE,
  EMAIL_REQUIRE_TLS,
  FRONTEND_URL,
  BACKEND_URL,
  NODE_ENV
} = require('../config/config');

class RobustEmailService {
  constructor() {
    this.isConnected = false;
    this.lastError = null;
    this.initializeTransporter();
  }

  initializeTransporter() {
    if (!EMAIL_USER || !EMAIL_PASS) {
      console.warn('⚠️ Email credentials not provided. Email service disabled.');
      return;
    }

    // Primary SMTP configuration
    this.transporter = nodemailer.createTransport({
      host: EMAIL_HOST,
      port: parseInt(EMAIL_PORT) || 587,
      secure: EMAIL_SECURE === 'true',
      requireTLS: EMAIL_REQUIRE_TLS === 'true',
      auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS
      },
      tls: {
        rejectUnauthorized: false,
        servername: EMAIL_HOST
      },
      connectionTimeout: 30000,
      greetingTimeout: 15000,
      socketTimeout: 30000
    });

    // Test connection
    this.testConnection();
  }

  async testConnection() {
    if (!this.transporter) return false;

    try {
      await this.transporter.verify();
      this.isConnected = true;
      console.log('✅ Email service connected successfully');
      return true;
    } catch (error) {
      this.isConnected = false;
      this.lastError = error.message;
      console.error('❌ Email service connection failed:', error.message);
      return false;
    }
  }

  async sendVerificationEmail(userEmail, verificationCode, userName = '') {
    console.log(`📧 Attempting to send verification email to: ${userEmail}`);

    // Check if service is available
    if (!this.transporter) {
      const message = 'Email service not configured. Please check environment variables.';
      console.error('❌', message);

      if (NODE_ENV === 'development') {
        console.log('🔧 Development mode: Email would be sent with code:', verificationCode);
        return { success: false, error: message, developmentCode: verificationCode };
      }
      throw new Error(message);
    }

    const verificationUrl = `${BACKEND_URL}/auth/verify-email?code=${verificationCode}&email=${encodeURIComponent(userEmail)}`;

    const emailHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify Your Email - Calendit.ai</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          
          <!-- Header -->
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center;">
            <div style="background-color: rgba(255,255,255,0.2); color: #ffffff; padding: 8px 16px; border-radius: 6px; font-size: 14px; font-weight: 600; display: inline-block; margin-bottom: 20px;">
              Calendit.ai
            </div>
            <h1 style="color: #ffffff; font-size: 28px; font-weight: 600; margin: 0 0 10px 0; line-height: 1.2;">
              📧 Verify Your Email
            </h1>
            <p style="color: #ffffff; font-size: 16px; font-weight: 400; margin: 0; opacity: 0.9; line-height: 1.4;">
              Just one more step to get started
            </p>
          </div>

          <!-- Content -->
          <div style="padding: 40px 30px; background-color: #ffffff;">
            
            <!-- Greeting -->
            <div style="margin-bottom: 30px;">
              <h2 style="color: #1a1a1a; margin: 0 0 12px 0; font-size: 24px; font-weight: 600;">
                Hello ${userName}! 👋
              </h2>
              <p style="color: #5f6368; font-size: 16px; line-height: 1.6; margin: 0;">
                Welcome to Calendit.ai! To complete your registration and start using all features, please verify your email address by clicking the button below.
              </p>
            </div>
            
            <!-- Verification Button -->
            <div style="text-align: center; margin: 40px 0;">
              <a href="${verificationUrl}" style="display: inline-block; background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); color: #ffffff; text-decoration: none; padding: 16px 32px; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 6px rgba(59, 130, 246, 0.25); transition: all 0.2s;">
                ✅ Verify Email Address
              </a>
            </div>
            
            <!-- Manual Link -->
            <div style="background: #f8f9fa; border-radius: 8px; padding: 20px; margin: 20px 0; border-left: 4px solid #3b82f6;">
              <p style="margin: 0 0 8px 0; font-weight: 600; color: #1a1a1a;">
                📎 Or copy and paste this link:
              </p>
              <p style="margin: 0; word-break: break-all; font-size: 14px; color: #3b82f6;">
                ${verificationUrl}
              </p>
            </div>
            
            <!-- Security Notice -->
            <div style="background: #fff3cd; border-radius: 8px; padding: 20px; margin: 20px 0; border-left: 4px solid #ffc107;">
              <h3 style="color: #856404; margin: 0 0 12px 0; font-size: 16px; font-weight: 600;">
                🔒 Security Information
              </h3>
              <ul style="color: #856404; margin: 0 0 0 20px; padding: 0; line-height: 1.8;">
                <li><strong>This link expires in 24 hours</strong></li>
                <li><strong>Email:</strong> ${userEmail}</li>
                <li><strong>Didn't create an account?</strong> You can safely ignore this email</li>
              </ul>
            </div>
          </div>

          <!-- Footer -->
          <div style="background: #f8f9fa; padding: 30px; text-align: center; border-top: 1px solid #e9ecef;">
            <p style="color: #6c757d; font-size: 14px; margin: 0 0 10px 0;">
              This email was sent from <strong>Calendit.ai</strong>
            </p>
            <p style="color: #6c757d; font-size: 12px; margin: 0;">
              If you have any questions, please contact our support team.
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      const mailOptions = {
        from: EMAIL_FROM,
        to: userEmail,
        subject: '📧 Verify Your Email - Calendit.ai',
        html: emailHTML
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log('✅ Verification email sent successfully!');
      console.log('📧 Message ID:', info.messageId);

      return {
        success: true,
        messageId: info.messageId,
        verificationCode: NODE_ENV === 'development' ? verificationCode : undefined
      };
    } catch (error) {
      console.error('❌ Failed to send verification email:', error.message);

      if (NODE_ENV === 'development') {
        console.log('🔧 Development mode: Email sending failed, but here\'s the verification code:', verificationCode);
        return {
          success: false,
          error: error.message,
          developmentCode: verificationCode,
          verificationUrl: verificationUrl
        };
      }

      throw new Error(`Failed to send verification email: ${error.message}`);
    }
  }

  async sendPasswordResetEmail(userEmail, resetToken, userName = '') {
    console.log(`📧 Attempting to send password reset email to: ${userEmail}`);

    if (!this.transporter) {
      const message = 'Email service not configured';
      console.error('❌', message);
      throw new Error(message);
    }

    const resetUrl = `${FRONTEND_URL}/reset-password?token=${resetToken}&email=${encodeURIComponent(userEmail)}`;

    const emailHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Password Reset - Calendit.ai</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          
          <!-- Header -->
          <div style="background: linear-gradient(135deg, #dc3545 0%, #bd2130 100%); padding: 40px 30px; text-align: center;">
            <div style="background-color: rgba(255,255,255,0.2); color: #ffffff; padding: 8px 16px; border-radius: 6px; font-size: 14px; font-weight: 600; display: inline-block; margin-bottom: 20px;">
              Calendit.ai
            </div>
            <h1 style="color: #ffffff; font-size: 28px; font-weight: 600; margin: 0 0 10px 0; line-height: 1.2;">
              🔐 Password Reset Request
            </h1>
            <p style="color: #ffffff; font-size: 16px; font-weight: 400; margin: 0; opacity: 0.9; line-height: 1.4;">
              Reset your account password
            </p>
          </div>

          <!-- Content -->
          <div style="padding: 40px 30px; background-color: #ffffff;">
            <div style="margin-bottom: 30px;">
              <h2 style="color: #1a1a1a; margin: 0 0 12px 0; font-size: 24px; font-weight: 600;">
                Hello ${userName}! 👋
              </h2>
              <p style="color: #5f6368; font-size: 16px; line-height: 1.6; margin: 0;">
                We received a request to reset your password for your Calendit.ai account. Click the button below to reset it.
              </p>
            </div>
            
            <!-- Reset Button -->
            <div style="text-align: center; margin: 40px 0;">
              <a href="${resetUrl}" style="display: inline-block; background: linear-gradient(135deg, #dc3545 0%, #bd2130 100%); color: #ffffff; text-decoration: none; padding: 16px 32px; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 6px rgba(220, 53, 69, 0.25); transition: all 0.2s;">
                🔐 Reset Password
              </a>
            </div>
            
            <!-- Manual Link -->
            <div style="background: #f8f9fa; border-radius: 8px; padding: 20px; margin: 20px 0; border-left: 4px solid #dc3545;">
              <p style="margin: 0 0 8px 0; font-weight: 600; color: #1a1a1a;">
                📎 Or copy and paste this link:
              </p>
              <p style="margin: 0; word-break: break-all; font-size: 14px; color: #dc3545;">
                ${resetUrl}
              </p>
            </div>
            
            <!-- Security Notice -->
            <div style="background: #fff3cd; border-radius: 8px; padding: 20px; margin: 20px 0; border-left: 4px solid #ffc107;">
              <h3 style="color: #856404; margin: 0 0 12px 0; font-size: 16px; font-weight: 600;">
                🔒 Security Information
              </h3>
              <ul style="color: #856404; margin: 0 0 0 20px; padding: 0; line-height: 1.8;">
                <li><strong>This link expires in 1 hour</strong></li>
                <li><strong>If you didn't request this,</strong> please ignore this email</li>
                <li><strong>Your password won't change</strong> until you access the link above</li>
              </ul>
            </div>
          </div>

          <!-- Footer -->
          <div style="background: #f8f9fa; padding: 30px; text-align: center; border-top: 1px solid #e9ecef;">
            <p style="color: #6c757d; font-size: 14px; margin: 0 0 10px 0;">
              This email was sent from <strong>Calendit.ai</strong>
            </p>
            <p style="color: #6c757d; font-size: 12px; margin: 0;">
              If you have any questions, please contact our support team.
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    try {
      const mailOptions = {
        from: EMAIL_FROM,
        to: userEmail,
        subject: '🔐 Password Reset Request - Calendit.ai',
        html: emailHTML
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log('✅ Password reset email sent successfully!');
      console.log('📧 Message ID:', info.messageId);

      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('❌ Failed to send password reset email:', error.message);
      throw new Error(`Failed to send password reset email: ${error.message}`);
    }
  }

  // Get service status
  getStatus() {
    return {
      isConfigured: !!this.transporter,
      isConnected: this.isConnected,
      lastError: this.lastError,
      host: EMAIL_HOST,
      port: EMAIL_PORT,
      user: EMAIL_USER ? EMAIL_USER.substring(0, 5) + '...' : null
    };
  }
}

module.exports = new RobustEmailService();
