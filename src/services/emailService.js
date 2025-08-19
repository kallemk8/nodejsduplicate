const nodemailer = require('nodemailer');
const {
  EMAIL_HOST,
  EMAIL_PORT,
  EMAIL_USER,
  EMAIL_PASS,
  EMAIL_FROM,
  EMAIL_USE_TLS,
  FRONTEND_URL,
  NODE_ENV
} = require('../config/config');
const { safeValue, conditionalHtml, formatTemplate } = require('../utils/templateUtils');
const GoogleCalendarInvitationService = require('./googleCalendarInvitationService');
const OutlookCalendarInvitationService = require('./outlookCalendarInvitationService');
// 🎯 NEW: Import Outlook-First Calendar Service
const OutlookFirstCalendarService = require('./outlookCalendarService-production');
// 🚀 PROFESSIONAL: Import Professional Direct Outlook Service
const ProfessionalOutlookCalendarService = require('./professionalOutlookCalendarService');

class EmailService {
  constructor() {
    // Initialize Calendar invitation services
    this.googleCalendarService = new GoogleCalendarInvitationService();
    this.outlookCalendarService = new OutlookCalendarInvitationService();
    // 🎯 NEW: Initialize Outlook-First Calendar Service
    this.outlookFirstService = new OutlookFirstCalendarService();
    // 🚀 PROFESSIONAL: Initialize Professional Direct Outlook Service
    this.professionalOutlookService = new ProfessionalOutlookCalendarService();

    // Only create transporter if email credentials are provided
    if (EMAIL_USER && EMAIL_PASS) {
      // Exchange Server SMTP configuration with enhanced compatibility
      this.transporter = nodemailer.createTransport({
        host: EMAIL_HOST,
        port: parseInt(EMAIL_PORT) || 587,
        secure: false, // Use STARTTLS for port 587
        requireTLS: false, // Don't require TLS to avoid handshake issues
        auth: {
          user: EMAIL_USER,
          pass: EMAIL_PASS
        },
        tls: {
          rejectUnauthorized: false, // Allow self-signed certificates
          servername: EMAIL_HOST, // Explicitly set server name for TLS
          ciphers: 'HIGH:MEDIUM:!aNULL:!eNULL:@STRENGTH', // Use stronger ciphers
          minVersion: 'TLSv1', // Minimum TLS version
          maxVersion: 'TLSv1.3' // Maximum TLS version
        },
        // Enhanced timeout settings for Exchange compatibility
        connectionTimeout: 60000, // 60 seconds
        greetingTimeout: 30000, // 30 seconds
        socketTimeout: 60000, // 60 seconds
        // Additional Exchange compatibility settings
        ignoreTLS: false, // Use TLS if available
        opportunisticTLS: true, // Try TLS but fallback if needed
        pool: true, // Use connection pooling
        maxConnections: 5, // Limit concurrent connections
        maxMessages: 100, // Limit messages per connection
        debug: process.env.NODE_ENV === 'development' // Enable debug in development
      });

      // Verify the transporter configuration (silently)
      this.transporter.verify((error, success) => {
        if (error) {
          // Silent error handling in production
          if (NODE_ENV === 'development') {
            console.error('❌ SMTP Configuration Error:', error.message);
            console.error('❌ SMTP Details:', {
              host: EMAIL_HOST,
              port: EMAIL_PORT,
              user: EMAIL_USER,
              secure: false
            });
          }
        } else {
          // Silent success - email service is ready
        }
      });
    } else {
      console.warn('⚠️ Email credentials not provided. Email functionality will be disabled.');
      this.transporter = null;
    }
  }

  // Outlook-compatible email header - uses tables instead of flexbox/grid
  getEmailHeader(title, subtitle) {
    return `
      <!DOCTYPE html>
      <html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:v="urn:schemas-microsoft-com:vml">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <meta http-equiv="X-UA-Compatible" content="IE=edge">
        <meta name="x-apple-disable-message-reformatting">
        <title>${title}</title>
        <!--[if mso]>
        <noscript>
          <xml>
            <o:OfficeDocumentSettings>
              <o:PixelsPerInch>96</o:PixelsPerInch>
            </o:OfficeDocumentSettings>
          </xml>
        </noscript>
        <![endif]-->
        <style type="text/css">
          /* Reset styles */
          * { margin: 0; padding: 0; }
          table, td, div, h1, h2, h3, p { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, Arial, sans-serif; }
          
          /* Main container */
          .email-container {
            max-width: 600px;
            margin: 0 auto;
            background-color: #ffffff;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 4px 20px rgba(0,0,0,0.1);
          }
          
          /* Header styles - Outlook compatible */
          .email-header {
            background-color: #667eea;
            background-image: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            padding: 40px 30px;
            text-align: center;
          }
          
          /* Outlook fallback for gradient */
          <!--[if mso]>
          .email-header {
            background-color: #667eea !important;
            background-image: none !important;
          }
          <![endif]-->
          
          .header-brand {
            background-color: rgba(255,255,255,0.2);
            color: #ffffff;
            padding: 8px 16px;
            border-radius: 6px;
            font-size: 14px;
            font-weight: 600;
            display: inline-block;
            margin-bottom: 20px;
          }
          
          .header-title {
            color: #ffffff;
            font-size: 28px;
            font-weight: 600;
            margin: 0 0 10px 0;
            line-height: 1.2;
          }
          
          .header-subtitle {
            color: #ffffff;
            font-size: 16px;
            font-weight: 400;
            margin: 0;
            opacity: 0.9;
            line-height: 1.4;
          }
          
          /* Content styles */
          .email-content {
            padding: 40px 30px;
            background-color: #ffffff;
          }
          
          /* Card styles - table-based for Outlook */
          .card {
            background-color: #f8f9ff;
            border-left: 4px solid #667eea;
            padding: 25px;
            margin: 25px 0;
            border-radius: 8px;
          }
          
          .card-title {
            font-size: 22px;
            font-weight: 600;
            color: #2d3748;
            margin: 0 0 15px 0;
            line-height: 1.3;
          }
          
          /* Detail row styles - table-based */
          .detail-table {
            width: 100%;
            border-collapse: collapse;
            margin: 0;
          }
          
          .detail-row {
            margin-bottom: 12px;
          }
          
          .detail-icon {
            width: 30px;
            padding-right: 12px;
            font-size: 16px;
            color: #667eea;
            vertical-align: top;
          }
          
          .detail-text {
            font-size: 16px;
            color: #4a5568;
            line-height: 1.5;
            vertical-align: top;
          }
          
          .highlight {
            font-weight: 600;
            color: #2d3748;
          }
          
          /* Button styles - Outlook compatible */
          .btn-table {
            margin: 20px 0;
          }
          
          .btn {
            background-color: #667eea;
            color: #ffffff !important;
            text-decoration: none;
            padding: 15px 30px;
            border-radius: 8px;
            font-weight: 600;
            font-size: 16px;
            display: inline-block;
            text-align: center;
            border: none;
            mso-padding-alt: 0;
            mso-text-raise: 4px;
          }
          
          .btn-secondary {
            background-color: #e2e8f0;
            color: #4a5568 !important;
          }
          
          /* Footer styles */
          .email-footer {
            background-color: #f7fafc;
            padding: 30px;
            text-align: center;
            border-top: 1px solid #e2e8f0;
          }
          
          .footer-text {
            color: #718096;
            font-size: 14px;
            margin: 0 0 10px 0;
            line-height: 1.5;
          }
          
          .brand-text {
            font-weight: 600;
            color: #4a5568;
          }
          
          /* Utility styles */
          .divider {
            height: 1px;
            background-color: #e2e8f0;
            margin: 30px 0;
            border: none;
          }
          
          .warning {
            background-color: #fff8e1;
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
            border-left: 4px solid #ffc107;
          }
          
          .warning-title {
            color: #e65100;
            font-weight: 600;
            margin: 0 0 10px 0;
          }
          
          .warning-text {
            color: #bf360c;
            line-height: 1.5;
            margin: 0;
          }
          
          /* Responsive styles */
          @media only screen and (max-width: 600px) {
            .email-container {
              margin: 10px !important;
              width: auto !important;
            }
            .email-content {
              padding: 30px 20px !important;
            }
            .email-header {
              padding: 30px 20px !important;
            }
            .card {
              padding: 20px !important;
            }
            .header-title {
              font-size: 24px !important;
            }
          }
          
          /* Dark mode support */
          @media (prefers-color-scheme: dark) {
            .email-container {
              background-color: #1a1a1a !important;
            }
            .email-content {
              background-color: #1a1a1a !important;
            }
            .detail-text {
              color: #e2e8f0 !important;
            }
          }
        </style>
      </head>
      <body style="margin: 0; padding: 0; background-color: #f5f7fa; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, Arial, sans-serif;">
        <!-- Main container table for Outlook -->
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #f5f7fa;">
          <tr>
            <td align="center" style="padding: 20px 10px;">
              <!-- Email container -->
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" class="email-container" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
                <!-- Header -->
                <tr>
                  <td class="email-header" style="background-color: #667eea; padding: 40px 30px; text-align: center;">
                    <!--[if mso]>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                      <tr>
                        <td align="center">
                    <![endif]-->
                    <div class="header-brand" style="background-color: rgba(255,255,255,0.2); color: #ffffff; padding: 8px 16px; border-radius: 6px; font-size: 14px; font-weight: 600; display: inline-block; margin-bottom: 20px;">
                      Calendit.ai
                    </div>
                    <h1 class="header-title" style="color: #ffffff; font-size: 28px; font-weight: 600; margin: 0 0 10px 0; line-height: 1.2;">
                      ${title}
                    </h1>
                    <p class="header-subtitle" style="color: #ffffff; font-size: 16px; font-weight: 400; margin: 0; opacity: 0.9; line-height: 1.4;">
                      ${subtitle}
                    </p>
                    <!--[if mso]>
                        </td>
                      </tr>
                    </table>
                    <![endif]-->
                  </td>
                </tr>
                <!-- Content start -->
                <tr>
                  <td class="email-content" style="padding: 40px 30px; background-color: #ffffff;">
    `;
  }

  getEmailFooter() {
    return `
                  </td>
                </tr>
                <!-- Footer -->
                <tr>
                  <td class="email-footer" style="background-color: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0;">
                    <p class="footer-text" style="color: #718096; font-size: 14px; margin: 0 0 10px 0; line-height: 1.5;">
                      <span class="brand-text" style="font-weight: 600; color: #4a5568;">Calendit.ai</span> - Smart Meeting Scheduling
                    </p>
                    <p class="footer-text" style="color: #718096; font-size: 14px; margin: 0 0 10px 0; line-height: 1.5;">
                      This is an automated message, please do not reply directly.
                    </p>
                    <p class="footer-text" style="color: #718096; font-size: 14px; margin: 0; line-height: 1.5;">
                      &copy; ${new Date().getFullYear()} Calendit.ai. All rights reserved.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
  }

  // Helper method to create Outlook-compatible detail rows
  createDetailRow(icon, text, isHighlight = false) {
    const textStyle = isHighlight ? 'font-weight: 600; color: #2d3748;' : 'color: #4a5568;';
    return `
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 12px;">
        <tr>
          <td style="width: 30px; padding-right: 12px; font-size: 16px; color: #667eea; vertical-align: top;">
            ${icon}
          </td>
          <td style="font-size: 16px; line-height: 1.5; vertical-align: top; ${textStyle}">
            ${text}
          </td>
        </tr>
      </table>
    `;
  }

  // Helper method to create Outlook-compatible buttons
  createButton(url, text, isSecondary = false) {
    const bgColor = isSecondary ? '#e2e8f0' : '#667eea';
    const textColor = isSecondary ? '#4a5568' : '#ffffff';

    return `
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 20px 0;">
        <tr>
          <td align="center">
            <!--[if mso]>
            <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${url}" style="height:50px;v-text-anchor:middle;width:200px;" arcsize="16%" stroke="f" fillcolor="${bgColor}">
              <w:anchorlock/>
              <center style="color:${textColor};font-family:'Segoe UI',Tahoma,Geneva,Verdana,Arial,sans-serif;font-size:16px;font-weight:600;">
                ${text}
              </center>
            </v:roundrect>
            <![endif]-->
            <!--[if !mso]><!-->
            <a href="${url}" style="background-color: ${bgColor}; color: ${textColor} !important; text-decoration: none; padding: 15px 30px; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block; text-align: center; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, Arial, sans-serif;">
              ${text}
            </a>
            <!--<![endif]-->
          </td>
        </tr>
      </table>
    `;
  }

  // Helper method to create Outlook-compatible cards
  createCard(title, content, bgColor = '#f8f9ff', borderColor = '#667eea') {
    return `
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: ${bgColor}; border-left: 4px solid ${borderColor}; border-radius: 8px; margin: 25px 0;">
        <tr>
          <td style="padding: 25px;">
            ${title ? `<h3 style="font-size: 22px; font-weight: 600; color: #2d3748; margin: 0 0 15px 0; line-height: 1.3;">${title}</h3>` : ''}
            ${content}
          </td>
        </tr>
      </table>
    `;
  }

  async sendEmail(to, subject, html, attachments = null) {
    try {
      // Validate email recipient
      if (!to || to === 'undefined' || to.trim() === '') {
        console.error('❌ Invalid or missing email recipient:', to);
        if (NODE_ENV === 'development') {
          console.log('⚠️ Email error ignored in development mode');
          return { messageId: 'development-mode-invalid-recipient' };
        }
        throw new Error('No valid recipients defined');
      }

      // Skip email sending in development if no transporter
      if (!this.transporter) {
        console.log('⚠️ Email would be sent in production:');
        console.log(`To: ${to}`);
        console.log(`Subject: ${subject}`);
        if (attachments && attachments.length > 0) {
          console.log(`Attachments: ${attachments.length} file(s)`);
        }
        console.log('Email sending skipped (no email configuration)');
        return { messageId: 'development-mode' };
      }

      console.log(`📧 Attempting to send email to: ${to}`);
      console.log(`📧 Subject: ${subject}`);
      console.log(`📧 From: ${EMAIL_FROM}`);
      if (attachments && attachments.length > 0) {
        console.log(`📎 Attachments: ${attachments.length} file(s)`);
      }

      const mailOptions = {
        from: EMAIL_FROM,
        to,
        subject,
        html
      };

      // Add attachments if provided
      if (attachments && attachments.length > 0) {
        mailOptions.attachments = attachments;
      }

      const info = await this.transporter.sendMail(mailOptions);
      console.log('✅ Email sent successfully!');
      console.log('📧 Message ID:', info.messageId);
      console.log('📧 Response:', info.response);
      if (attachments && attachments.length > 0) {
        console.log(`📎 ${attachments.length} attachment(s) included`);
      }
      return info;
    } catch (error) {
      console.error('❌ Email sending failed:');
      console.error('Error message:', error.message);
      console.error('Error code:', error.code);
      console.error('SMTP Response:', error.response);
      console.error('Full error:', error);

      // In development, don't throw error to prevent app crashes
      if (NODE_ENV === 'development') {
        console.log('⚠️ Email error ignored in development mode');
        return { messageId: 'development-mode-error' };
      }

      throw new Error(`Failed to send email: ${error.message}`);
    }
  }

  // Enhanced registration confirmation email
  async sendRegistrationConfirmation(user) {
    const header = this.getEmailHeader(
      '🎉 Welcome to Calendit.ai!',
      'Your account has been successfully created'
    );

    const content = `
            <!-- Greeting -->
            <div style="margin-bottom: 30px;">
              <h2 style="color: #1a1a1a; margin: 0 0 12px 0; font-size: 24px; font-weight: 600;">
                Hello ${user.firstName || 'there'}! 👋
              </h2>
              <p style="color: #5f6368; font-size: 16px; line-height: 1.6; margin: 0;">
                Thank you for joining Calendit.ai! Your account has been successfully created and you're ready to start scheduling meetings.
              </p>
            </div>
            
            <!-- Account Details Card -->
            <div class="card">
              <h3 class="card-title">📋 Account Details</h3>
              <div class="detail-row">
                <div class="detail-icon">👤</div>
                <div class="detail-text">
                  <strong>Name:</strong> ${user.firstName || ''} ${user.lastName || ''}
                </div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">📧</div>
                <div class="detail-text">
                  <strong>Email:</strong> ${user.email}
                </div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">📅</div>
                <div class="detail-text">
                  <strong>Joined:</strong> ${new Date().toLocaleDateString()}
                </div>
              </div>
            </div>
            
            <!-- Next Steps Card -->
            <div class="card" style="background: #e8f5e8; border-left-color: #10b981;">
              <h3 class="card-title" style="color: #10b981;">🚀 Next Steps</h3>
              <ul style="color: #1e8e3e; margin: 0 0 0 20px; padding: 0; line-height: 1.8;">
                <li><strong>Create your first meeting type</strong> to start receiving bookings</li>
                <li><strong>Set your availability preferences</strong> for better scheduling</li>
                <li><strong>Integrate with your calendar</strong> to avoid double-bookings</li>
                <li><strong>Share your booking page</strong> with clients and colleagues</li>
              </ul>
            </div>
            
            <!-- CTA Button -->
            <div style="text-align: center; margin: 40px 0;">
              <a href="${FRONTEND_URL}" class="btn">
                Start Scheduling
              </a>
            </div>
            
            <div style="color: #718096; font-size: 16px; line-height: 1.6; margin: 30px 0; text-align: center;">
              <p style="margin: 0 0 16px 0;">
                Thank you for choosing Calendit.ai for your scheduling needs!
              </p>
              <p style="margin: 0;">
                If you have any questions or need assistance, please don't hesitate to contact our support team.
              </p>
            </div>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    return this.sendEmail(
      user.email,
      `🎉 Welcome to Calendit.ai, ${user.firstName || 'there'}!`,
      html
    );
  }

  // Enhanced login notification email
  async sendLoginNotification(user, loginInfo = {}) {
    const { ipAddress, userAgent, location, timestamp } = loginInfo;

    const header = this.getEmailHeader(
      '🔐 Login Detected',
      'Successful login to your account'
    );

    const content = `
            <!-- Greeting -->
            <div style="margin-bottom: 30px;">
              <h2 style="color: #1a1a1a; margin: 0 0 12px 0; font-size: 24px; font-weight: 600;">
                Hello ${user.firstName || 'there'}! 👋
              </h2>
              <p style="color: #5f6368; font-size: 16px; line-height: 1.6; margin: 0;">
                We're letting you know that someone successfully logged into your Calendit.ai account.
              </p>
            </div>
            
            <!-- Login Details Card -->
            <div class="card">
              <h3 class="card-title">📋 Login Details</h3>
              <div class="detail-row">
                <div class="detail-icon">📧</div>
                <div class="detail-text">
                  <strong>Email:</strong> ${user.email}
                </div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">🕐</div>
                <div class="detail-text">
                  <strong>Time:</strong> ${timestamp || new Date().toLocaleString()}
                </div>
              </div>
              ${ipAddress ? `
              <div class="detail-row">
                <div class="detail-icon">🌐</div>
                <div class="detail-text">
                  <strong>IP Address:</strong> ${ipAddress}
                </div>
              </div>
              ` : ''}
              ${location ? `
              <div class="detail-row">
                <div class="detail-icon">📍</div>
                <div class="detail-text">
                  <strong>Location:</strong> ${location}
                </div>
              </div>
              ` : ''}
              ${userAgent ? `
              <div class="detail-row">
                <div class="detail-icon">💻</div>
                <div class="detail-text">
                  <strong>Device:</strong> ${this.parseUserAgent(userAgent)}
                </div>
              </div>
              ` : ''}
            </div>
            
            <!-- Security Notice -->
            <div class="security">
              <h3 class="security-title">🔒 Security Notice</h3>
              <p style="color: #d97706; margin: 0 0 16px 0; line-height: 1.6;">
                If this was you, no action is needed. If you didn't log in, please take action immediately:
              </p>
              <ul class="security-list">
                <li>Change your password immediately</li>
                <li>Check your account for any unauthorized activity</li>
                <li>Enable two-factor authentication if available</li>
                <li>Contact our support team if you need help</li>
              </ul>
            </div>
            
            <!-- CTA Buttons -->
            <div style="text-align: center; margin: 30px 0;">
              <a href="${FRONTEND_URL}/dashboard" class="btn">
                🏠 Go to Dashboard
              </a>
              <a href="${FRONTEND_URL}/profile/security" class="btn btn-secondary">
                🔒 Security Settings
              </a>
            </div>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    return this.sendEmail(
      user.email,
      `🔐 Login Detected - ${user.firstName || 'there'}`,
      html
    );
  }

  // Enhanced password reset email with better security
  async sendPasswordResetEmail(user, resetCode) {
    const resetUrl = `${FRONTEND_URL}/reset-password?code=${resetCode}&email=${encodeURIComponent(user.email)}`;

    const header = this.getEmailHeader(
      '🔐 Password Reset',
      'Secure password reset request'
    );

    const content = `
            <!-- Greeting -->
            <div style="margin-bottom: 30px;">
              <h2 style="color: #1a1a1a; margin: 0 0 12px 0; font-size: 24px; font-weight: 600;">
                Hello ${user.firstName || 'there'}! 👋
              </h2>
              <p style="color: #5f6368; font-size: 16px; line-height: 1.6; margin: 0;">
                We received a request to reset the password for your Calendit.ai account. If you made this request, click the button below to reset your password.
              </p>
            </div>
            
            <!-- Reset Button -->
            <div style="text-align: center; margin: 40px 0;">
              <a href="${resetUrl}" class="btn" style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);">
                🔐 Reset Password
              </a>
            </div>
            
            <!-- Manual Link -->
            <div style="background: #f8f9fa; border-radius: 8px; padding: 20px; margin: 20px 0; border-left: 4px solid #ef4444;">
              <p style="margin: 0 0 8px 0; font-weight: 600; color: #1a1a1a;">
                📎 Or copy and paste this link:
              </p>
              <p style="margin: 0; word-break: break-all; font-size: 14px; color: #ef4444;">
                ${resetUrl}
              </p>
            </div>
            
            <!-- Security Info -->
            <div class="card">
              <h3 class="card-title">🔒 Security Information</h3>
              <div class="detail-row">
                <div class="detail-icon">📧</div>
                <div class="detail-text">
                  <strong>Email:</strong> ${user.email}
                </div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">🕐</div>
                <div class="detail-text">
                  <strong>Requested:</strong> ${new Date().toLocaleString()}
                </div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">⏰</div>
                <div class="detail-text">
                  <strong>Expires:</strong> 1 hour from now
                </div>
              </div>
            </div>
            
            <!-- Security Notice -->
            <div class="security">
              <h3 class="security-title">⚠️ Important Security Notice</h3>
              <ul class="security-list">
                <li><strong>This link expires in 1 hour</strong> for your security</li>
                <li><strong>Use only once</strong> - the link becomes invalid after use</li>
                <li><strong>Didn't request this?</strong> Someone may have entered your email by mistake - you can safely ignore this email</li>
                <li><strong>Suspicious activity?</strong> Contact our support team immediately</li>
              </ul>
            </div>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    return this.sendEmail(
      user.email,
      `🔐 Password Reset Request - Calendit.ai`,
      html
    );
  }

  // Enhanced verification email
  async sendVerificationEmail(user, verificationCode) {
    // Create backend verification URL that will redirect to frontend
    const { BACKEND_URL } = require('../config/config');
    const verificationUrl = `${BACKEND_URL}/auth/verify-email?code=${verificationCode}&email=${encodeURIComponent(user.email)}`;

    const header = this.getEmailHeader(
      '📧 Verify Your Email',
      'Just one more step to get started'
    );

    const content = `
            <!-- Greeting -->
            <div style="margin-bottom: 30px;">
              <h2 style="color: #1a1a1a; margin: 0 0 12px 0; font-size: 24px; font-weight: 600;">
                Hello ${user.firstName || 'there'}! 👋
              </h2>
              <p style="color: #5f6368; font-size: 16px; line-height: 1.6; margin: 0;">
                Welcome to Calendit.ai! To complete your registration and start using all features, please verify your email address by clicking the button below.
              </p>
            </div>
            
            <!-- Verification Button -->
            <div style="text-align: center; margin: 40px 0;">
              <a href="${verificationUrl}" class="btn" style="background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);">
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
            
            <!-- What's Next -->
            <div class="card" style="background: #e8f5e8; border-left-color: #10b981;">
              <h3 class="card-title" style="color: #1e8e3e;">🚀 After Verification, You Can:</h3>
              <ul style="color: #1e8e3e; margin: 0 0 0 20px; padding: 0; line-height: 1.8;">
                <li>Create your first meeting type</li>
                <li>Set up your availability schedule</li>
                <li>Customize your booking page</li>
                <li>Start receiving meeting bookings</li>
                <li>Access advanced features and integrations</li>
              </ul>
            </div>
            
            <!-- Security Notice -->
            <div class="security">
              <h3 class="security-title">🔒 Security Information</h3>
              <ul class="security-list">
                <li><strong>This link expires in 24 hours</strong></li>
                <li><strong>Email:</strong> ${user.email}</li>
                <li><strong>Didn't create an account?</strong> You can safely ignore this email</li>
                <li><strong>Need help?</strong> Contact our support team</li>
              </ul>
            </div>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    return this.sendEmail(
      user.email,
      `📧 Verify Your Email - Calendit.ai`,
      html
    );
  }

  // Password changed confirmation email
  async sendPasswordChangedConfirmation(user) {
    const header = this.getEmailHeader(
      '✅ Password Changed',
      'Your password has been successfully updated'
    );

    const content = `
            <!-- Greeting -->
            <div style="margin-bottom: 30px;">
              <h2 style="color: #1a1a1a; margin: 0 0 12px 0; font-size: 24px; font-weight: 600;">
                Hello ${user.firstName || 'there'}! 👋
              </h2>
              <p style="color: #5f6368; font-size: 16px; line-height: 1.6; margin: 0;">
                This email confirms that your Calendit.ai account password has been successfully changed.
              </p>
            </div>
            
            <!-- Change Details Card -->
            <div class="card">
              <h3 class="card-title">🔐 Change Details</h3>
              <div class="detail-row">
                <div class="detail-icon">📧</div>
                <div class="detail-text">
                  <strong>Account:</strong> ${user.email}
                </div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">🕐</div>
                <div class="detail-text">
                  <strong>Changed:</strong> ${new Date().toLocaleString()}
                </div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">🔒</div>
                <div class="detail-text">
                  <strong>Status:</strong> Password successfully updated
                </div>
              </div>
            </div>
            
            <!-- Security Notice -->
            <div class="card" style="background: #e8f5e8; border-left-color: #10b981;">
              <h3 class="card-title" style="color: #1e8e3e;">🔒 Security Information</h3>
              <ul style="color: #1e8e3e; margin: 0 0 0 20px; padding: 0; line-height: 1.8;">
                <li>Your password has been successfully changed</li>
                <li>All active sessions have been logged out for security</li>
                <li>You'll need to log in again with your new password</li>
                <li>Your account is now secure with the new password</li>
              </ul>
            </div>
            
            <!-- Action Required -->
            <div class="security">
              <h3 class="security-title">⚠️ Didn't Change Your Password?</h3>
              <p style="color: #d97706; margin: 0 0 16px 0; line-height: 1.6;">
                If you didn't change your password, your account may be compromised. Take immediate action:
              </p>
              <ul class="security-list">
                <li>Contact our support team immediately</li>
                <li>Check your account for any unauthorized activity</li>
                <li>Review your recent login history</li>
                <li>Consider enabling two-factor authentication</li>
              </ul>
            </div>
            
            <!-- CTA Button -->
            <div style="text-align: center; margin: 30px 0;">
              <a href="${FRONTEND_URL}/login" class="btn" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%);">
                🔐 Log In Now
              </a>
            </div>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    return this.sendEmail(
      user.email,
      `✅ Password Changed Successfully - Calendit.ai`,
      html
    );
  }

  // Helper method to parse user agent
  parseUserAgent(userAgent) {
    if (!userAgent) return 'Unknown device';

    // Simple user agent parsing
    if (userAgent.includes('Chrome')) return 'Chrome Browser';
    if (userAgent.includes('Firefox')) return 'Firefox Browser';
    if (userAgent.includes('Safari')) return 'Safari Browser';
    if (userAgent.includes('Edge')) return 'Edge Browser';
    if (userAgent.includes('Mobile')) return 'Mobile Device';

    return 'Unknown Browser';
  }

  // Professional booking confirmation email for guests
  async sendBookingConfirmation(bookingData) {
    const {
      guestEmail,
      guestName,
      hostName,
      meetingTitle,
      scheduledAt,
      date,
      time,
      duration,
      meetingLink,
      additionalLinks = [],
      notes,
      timezone = 'UTC'
    } = bookingData;

    const moment = require('moment-timezone');

    // Use individual date/time fields if provided, otherwise use scheduledAt
    let formattedDate, formattedTime, endTime, calendarStartTime, calendarEndTime, utcTime, timezoneName;

    if (date && time) {
      // Use the original user-selected date and time
      const userDateTime = moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone);
      formattedDate = userDateTime.format('dddd, MMMM Do, YYYY');
      formattedTime = userDateTime.format('h:mm A z');
      endTime = moment(userDateTime).add(duration, 'minutes').format('h:mm A z'); // Clone to avoid mutation
      calendarStartTime = userDateTime.utc().format('YYYYMMDDTHHmmss');
      calendarEndTime = moment(userDateTime).add(duration, 'minutes').utc().format('YYYYMMDDTHHmmss'); // Clone

      // Enhanced timezone information for better clarity
      utcTime = userDateTime.utc().format('h:mm A') + ' UTC';
      timezoneName = timezone === 'UTC' ? 'UTC' : userDateTime.format('z');

      // If timezone is not UTC, include UTC reference for international clarity
      if (timezone !== 'UTC') {
        formattedTime = `${userDateTime.format('h:mm A z')} (${utcTime})`;
        endTime = `${moment(userDateTime).add(duration, 'minutes').format('h:mm A z')} (${moment(userDateTime).add(duration, 'minutes').utc().format('h:mm A')} UTC)`;
      }
    } else {
      // Fallback to scheduledAt
      const scheduleDateTime = moment(scheduledAt).tz(timezone);
      formattedDate = scheduleDateTime.format('dddd, MMMM Do, YYYY');
      formattedTime = scheduleDateTime.format('h:mm A z');
      endTime = moment(scheduleDateTime).add(duration, 'minutes').format('h:mm A z'); // Clone to avoid mutation
      calendarStartTime = scheduleDateTime.utc().format('YYYYMMDDTHHmmss');
      calendarEndTime = moment(scheduleDateTime).add(duration, 'minutes').utc().format('YYYYMMDDTHHmmss'); // Clone

      // Enhanced timezone information for better clarity
      utcTime = scheduleDateTime.utc().format('h:mm A') + ' UTC';
      timezoneName = timezone === 'UTC' ? 'UTC' : scheduleDateTime.format('z');

      // If timezone is not UTC, include UTC reference for international clarity
      if (timezone !== 'UTC') {
        formattedTime = `${scheduleDateTime.format('h:mm A z')} (${utcTime})`;
        endTime = `${moment(scheduleDateTime).add(duration, 'minutes').format('h:mm A z')} (${moment(scheduleDateTime).add(duration, 'minutes').utc().format('h:mm A')} UTC)`;
      }
    }

    // 📅 ENHANCED GOOGLE CALENDAR INVITATION INTEGRATION - SUPPORTS BOTH ZOOM & GOOGLE MEET
    let calendarInvitation = null;
    let icsAttachment = null;

    try {
      console.log('📅 Creating Calendar invitation...');

      // 🔍 ENHANCED MEETING TYPE DETECTION
      let meetingType = 'Virtual Meeting';
      let isZoomMeeting = false;
      let isGoogleMeeting = false;
      let zoomMeeting = null;
      let googleMeeting = null;

      if (meetingLink) {
        if (meetingLink.includes('zoom.us') || meetingLink.includes('zoom.com')) {
          meetingType = 'Zoom Meeting';
          isZoomMeeting = true;

          // Extract Zoom meeting details from URL if possible
          const zoomIdMatch = meetingLink.match(/\/j\/(\d+)/);
          const zoomPasswordMatch = meetingLink.match(/pwd=([^&]+)/);

          zoomMeeting = {
            join_url: meetingLink,
            id: zoomIdMatch ? zoomIdMatch[1] : null,
            password: zoomPasswordMatch ? decodeURIComponent(zoomPasswordMatch[1]) : null
          };

          console.log('📹 Detected Zoom meeting for calendar integration');
        } else if (meetingLink.includes('meet.google.com')) {
          meetingType = 'Google Meet';
          isGoogleMeeting = true;

          googleMeeting = {
            hangoutLink: meetingLink
          };

          console.log('📹 Detected Google Meet for calendar integration');
        }
      }

      // Prepare event data for Calendar with enhanced meeting detection
      const eventData = {
        summary: meetingTitle,
        description: `Meeting with ${hostName}${meetingLink ? `\n\nJoin ${meetingType}: ${meetingLink}` : ''}${notes ? '\n\nNotes: ' + notes : ''}`,
        startDateTime: date && time ?
          moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone).toISOString() :
          moment(scheduledAt).toISOString(),
        duration: duration,
        timezone: timezone,
        organizer: {
          name: hostName,
          email: process.env.ORGANIZER_EMAIL || process.env.EMAIL_FROM
        },
        attendees: [
          {
            name: guestName,
            email: guestEmail
          }
        ],
        meetingUrl: meetingLink,
        meetingType: meetingType,
        // 🎯 CRITICAL: Pass the correct meeting objects based on type
        ...(isZoomMeeting && zoomMeeting && { zoomMeeting: zoomMeeting }),
        ...(isGoogleMeeting && googleMeeting && { googleMeeting: googleMeeting })
      };

      console.log(`📅 Creating calendar event for ${meetingType}...`);

      // First try Outlook Calendar integration for proper calendar invitations
      try {
        console.log('� Trying Outlook Calendar invitation service first...');
        calendarInvitation = await this.outlookCalendarService.createCalendarEventWithZoomAndNotifications(eventData);

        if (calendarInvitation.success) {
          console.log('📅 ✅ Outlook Calendar invitation created successfully');
          console.log(`📅 Event ID: ${calendarInvitation.eventId}`);
          console.log(`📅 Invitations sent to ${calendarInvitation.attendeeCount} attendees`);

          if (calendarInvitation.outlookCalendarNotifications) {
            console.log('🔔 ✅ Outlook Calendar notifications guaranteed for all attendees');
          }
        } else {
          // If Outlook fails, fall back to Google Calendar
          console.log('📅 ⚠️ Outlook Calendar invitation failed, trying Google Calendar as fallback...');
          calendarInvitation = await this.googleCalendarService.createEventWithGuaranteedNotifications(eventData);

          if (calendarInvitation.success) {
            console.log('📅 ✅ Google Calendar invitation created successfully');
            console.log(`📅 Event ID: ${calendarInvitation.eventId}`);
            console.log(`📅 Invitations sent to ${calendarInvitation.attendeeCount} attendees`);

            // 🔔 ENHANCED: Verify Google Calendar notifications
            if (calendarInvitation.notificationsVerified) {
              console.log('🔔 ✅ Google Calendar notifications verified and sent');
            }
            if (calendarInvitation.googleCalendarNotifications) {
              console.log('🔔 ✅ Google Calendar notifications guaranteed for all attendees');
            }
          }
        }
      } catch (outlookError) {
        console.warn('📅 ⚠️ Outlook Calendar invitation failed:', outlookError.message);

        // Fall back to Google Calendar if Outlook fails
        try {
          calendarInvitation = await this.googleCalendarService.createEventWithGuaranteedNotifications(eventData);

          if (calendarInvitation.success) {
            console.log('📅 ✅ Google Calendar invitation created successfully as fallback');
            console.log(`📅 Event ID: ${calendarInvitation.eventId}`);
            console.log(`📅 Invitations sent to ${calendarInvitation.attendeeCount} attendees`);
          }
        } catch (googleError) {
          console.warn('📅 ⚠️ Google Calendar invitation failed as fallback:', googleError.message);
        }
      }

      // If we still don't have a calendar invitation but have an ICS attachment, use that
      if (!calendarInvitation?.success && calendarInvitation?.icsAttachment) {
        icsAttachment = calendarInvitation.icsAttachment;
        console.log('📅 ⚠️ Using ICS attachment fallback for calendar invitation');
      }
    } catch (calendarError) {
      console.warn('📅 ⚠️ Calendar invitation failed:', calendarError.message);
      // Continue with email without calendar invitation
    }

    const header = this.getEmailHeader(
      '📅 Meeting Confirmed!',
      'Your meeting has been successfully scheduled'
    );

    // Build meeting details using Outlook-compatible helper methods
    let meetingDetails = this.createDetailRow('📅', `<span style="font-weight: 600; color: #2d3748;">${formattedDate}</span>`, true);
    meetingDetails += this.createDetailRow('🕐', `<span style="font-weight: 600; color: #2d3748;">${formattedTime} - ${endTime}</span>`, true);
    meetingDetails += this.createDetailRow('⏱️', `<span style="font-weight: 600; color: #2d3748;">${duration} minutes</span>`, true);

    // Add timezone information if not UTC for better clarity
    if (timezone !== 'UTC') {
      meetingDetails += this.createDetailRow('🌍', `<span style="font-weight: 600; color: #2d3748;">Timezone: ${timezone}</span>`, true);
    }

    meetingDetails += this.createDetailRow('👤', `Host: <span style="font-weight: 600; color: #2d3748;">${hostName}</span>`, true);

    if (meetingLink) {
      meetingDetails += this.createDetailRow('🔗', `<a href="${meetingLink}" style="color: #667eea; text-decoration: none; font-weight: 600;">Join Meeting Link</a>`, true);
    }

    const content = `
            <p style="color: #4a5568; font-size: 16px; line-height: 1.5; margin: 0 0 15px 0;">Hi <span style="font-weight: 600; color: #2d3748;">${guestName}</span>,</p>
            <p style="color: #4a5568; font-size: 16px; line-height: 1.5; margin: 0 0 25px 0;">Great news! Your meeting with <strong>${hostName}</strong> has been confirmed. Here are the details:</p>
            
            ${this.createCard(meetingTitle, meetingDetails)}
            
            <div style="text-align: center; margin: 30px 0;">
              ${meetingLink ? this.createButton(meetingLink, '🎥 Join Meeting') : ''}
              ${this.createButton(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(meetingTitle)}&dates=${calendarStartTime}Z/${calendarEndTime}Z&details=${encodeURIComponent(`Calendar Event with ${hostName}${meetingLink ? '\n\nJoin: ' + meetingLink : ''}`)}`, '📅 Add to Google Calendar', true)}
            </div>
            
            <hr style="height: 1px; background-color: #e2e8f0; margin: 30px 0; border: none;">
            
            <h4 style="color: #2d3748; font-size: 18px; font-weight: 600; margin: 0 0 15px 0;">What's Next?</h4>
            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
              <tr>
                <td style="color: #4a5568; font-size: 16px; line-height: 1.6; padding: 0;">
                  • You'll receive a reminder email 24 hours before the event<br>
                  • Please join the event at the scheduled time using the link above<br>
                  • If you need to reschedule or cancel, please contact ${hostName} directly<br>
                  • Check your calendar for the event details and reminders
                </td>
              </tr>
            </table>
            
            <p style="margin: 25px 0 10px 0; color: #4a5568; font-size: 16px; line-height: 1.5;">Looking forward to the event with you!</p>
            <p style="margin: 0; color: #2d3748; font-size: 16px; font-weight: 600;"><strong>${hostName}</strong></p>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      // Prepare email options
      const emailOptions = {
        to: guestEmail,
        subject: `Meeting Confirmation: ${meetingTitle} with ${hostName}`,
        html: html
      };

      // Add ICS attachment if available
      if (icsAttachment) {
        emailOptions.attachments = [
          {
            filename: icsAttachment.filename,
            content: icsAttachment.content,
            contentType: icsAttachment.contentType
          }
        ];
        console.log('📎 ICS calendar attachment added to email');
      }

      await this.sendEmail(
        guestEmail,
        emailOptions.subject,
        html,
        emailOptions.attachments
      );

      console.log(`✅ Enhanced booking confirmation email sent to ${guestEmail}`);
      if (calendarInvitation && calendarInvitation.success) {
        console.log(`📅 Google Calendar invitation automatically sent`);
      } else if (icsAttachment) {
        console.log(`📎 ICS calendar attachment included`);
      }

    } catch (error) {
      console.error(`❌ Failed to send booking confirmation email:`, error);
      throw error;
    }
  }

  // Professional booking notification email for hosts
  async sendBookingNotification(bookingData) {
    const {
      organizerEmail,
      organizerName,
      hostEmail = organizerEmail,
      hostName = organizerName,
      guestName,
      guestEmail,
      meetingTitle,
      scheduledAt,
      duration,
      meetingLink,
      additionalLinks = [],
      notes,
      timezone = 'UTC'
    } = bookingData;

    const moment = require('moment-timezone');
    const scheduleDateTime = moment(scheduledAt).tz(timezone);
    const formattedDate = scheduleDateTime.format('dddd, MMMM Do, YYYY');

    // Enhanced timezone formatting for host notifications
    let formattedTime = scheduleDateTime.format('h:mm A z');
    let endTime = moment(scheduleDateTime).add(duration, 'minutes').format('h:mm A z');

    // If timezone is not UTC, include UTC reference for host's convenience
    if (timezone !== 'UTC') {
      const utcTime = scheduleDateTime.utc().format('h:mm A') + ' UTC';
      const utcEndTime = moment(scheduleDateTime).add(duration, 'minutes').utc().format('h:mm A') + ' UTC';
      formattedTime = `${formattedTime} (${utcTime})`;
      endTime = `${endTime} (${utcEndTime})`;
    }

    // 📅 ENHANCED GOOGLE CALENDAR INVITATION FOR ORGANIZER - SUPPORTS BOTH ZOOM & GOOGLE MEET
    let organizerCalendarInvitation = null;
    let organizerIcsAttachment = null;

    try {
      console.log('📅 Creating Calendar invitation for organizer...');

      // 🔍 ENHANCED MEETING TYPE DETECTION FOR ORGANIZER
      let meetingType = 'Virtual Meeting';
      let isZoomMeeting = false;
      let isGoogleMeeting = false;
      let zoomMeeting = null;
      let googleMeeting = null;

      if (meetingLink) {
        if (meetingLink.includes('zoom.us') || meetingLink.includes('zoom.com')) {
          meetingType = 'Zoom Meeting';
          isZoomMeeting = true;

          // Extract Zoom meeting details from URL if possible
          const zoomIdMatch = meetingLink.match(/\/j\/(\d+)/);
          const zoomPasswordMatch = meetingLink.match(/pwd=([^&]+)/);

          zoomMeeting = {
            join_url: meetingLink,
            id: zoomIdMatch ? zoomIdMatch[1] : null,
            password: zoomPasswordMatch ? decodeURIComponent(zoomPasswordMatch[1]) : null
          };

          console.log('📹 Detected Zoom meeting for organizer calendar integration');
        } else if (meetingLink.includes('meet.google.com')) {
          meetingType = 'Google Meet';
          isGoogleMeeting = true;

          googleMeeting = {
            hangoutLink: meetingLink
          };

          console.log('📹 Detected Google Meet for organizer calendar integration');
        }
      }

      // Prepare event data for organizer's Google Calendar with enhanced meeting detection
      const eventData = {
        summary: meetingTitle,
        description: `Meeting with ${guestName} (${guestEmail})${meetingLink ? `\n\nJoin ${meetingType}: ${meetingLink}` : ''}${notes ? '\n\nGuest Notes: ' + notes : ''}`,
        startDateTime: scheduleDateTime.toISOString(),
        duration: duration,
        timezone: timezone,
        organizer: {
          name: hostName,
          email: hostEmail || process.env.GOOGLE_ORGANIZER_EMAIL || process.env.EMAIL_FROM
        },
        attendees: [
          {
            name: guestName,
            email: guestEmail
          }
        ],
        meetingUrl: meetingLink,
        meetingType: meetingType,
        // 🎯 CRITICAL: Pass the correct meeting objects based on type for organizer
        ...(isZoomMeeting && zoomMeeting && { zoomMeeting: zoomMeeting }),
        ...(isGoogleMeeting && googleMeeting && { googleMeeting: googleMeeting })
      };

      console.log(`📅 Creating organizer calendar event for ${meetingType}...`);

      // First try Outlook Calendar for organizer with proper meeting type data
      try {
        console.log('📅 Trying Outlook Calendar invitation for organizer...');
        organizerCalendarInvitation = await this.outlookCalendarService.createCalendarEventWithZoomAndNotifications(eventData);

        if (organizerCalendarInvitation.success) {
          console.log('📅 ✅ Organizer Outlook Calendar invitation created successfully');
          console.log(`📅 Event ID: ${organizerCalendarInvitation.eventId}`);

          if (organizerCalendarInvitation.outlookCalendarNotifications) {
            console.log('🔔 ✅ Outlook Calendar notifications sent to organizer');
          }
        } else {
          // If Outlook fails, fall back to Google Calendar
          console.log('📅 ⚠️ Outlook Calendar invitation for organizer failed, trying Google Calendar...');
          organizerCalendarInvitation = await this.googleCalendarService.createCalendarEventWithInvitations(eventData);

          if (organizerCalendarInvitation.success) {
            console.log('📅 ✅ Organizer Google Calendar invitation created successfully');
          } else if (organizerCalendarInvitation.icsAttachment) {
            // Use ICS attachment as fallback for organizer
            organizerIcsAttachment = organizerCalendarInvitation.icsAttachment;
            console.log('📅 ⚠️ Using organizer ICS attachment fallback');
          }
        }
      } catch (outlookError) {
        console.warn('📅 ⚠️ Organizer Outlook Calendar invitation failed:', outlookError.message);

        // Fall back to Google Calendar
        try {
          organizerCalendarInvitation = await this.googleCalendarService.createCalendarEventWithInvitations(eventData);

          if (organizerCalendarInvitation.success) {
            console.log('📅 ✅ Organizer Google Calendar invitation created as fallback');
          } else if (organizerCalendarInvitation.icsAttachment) {
            organizerIcsAttachment = organizerCalendarInvitation.icsAttachment;
            console.log('📅 ⚠️ Using organizer ICS attachment fallback');
          }
        } catch (googleError) {
          console.warn('📅 ⚠️ Organizer Google Calendar invitation failed as fallback:', googleError.message);
        }
      }
    } catch (calendarError) {
      console.warn('📅 ⚠️ Organizer calendar invitation failed:', calendarError.message);
      // Continue with email without calendar invitation
    }

    const header = this.getEmailHeader(
      '🗓️ New Booking Received!',
      `${guestName} has booked a meeting with you`
    );

    // Build meeting details using Outlook-compatible helper methods
    let meetingDetails = this.createDetailRow('📅', `<span style="font-weight: 600; color: #2d3748;">${formattedDate}</span>`, true);
    meetingDetails += this.createDetailRow('🕐', `<span style="font-weight: 600; color: #2d3748;">${formattedTime} - ${endTime}</span>`, true);
    meetingDetails += this.createDetailRow('⏱️', `<span style="font-weight: 600; color: #2d3748;">${duration} minutes</span>`, true);

    // Add timezone information for host notifications if not UTC
    if (timezone !== 'UTC') {
      meetingDetails += this.createDetailRow('🌍', `<span style="font-weight: 600; color: #2d3748;">Guest Timezone: ${timezone}</span>`, true);
    }

    // Build guest information using Outlook-compatible helper methods
    let guestDetails = this.createDetailRow('👤', `<strong>Name:</strong> ${guestName}`);
    guestDetails += this.createDetailRow('📧', `<strong>Email:</strong> ${guestEmail}`);
    if (notes) {
      guestDetails += this.createDetailRow('📝', `<strong>Note:</strong> ${notes}`);
    }

    const content = `
            <p style="color: #4a5568; font-size: 16px; line-height: 1.5; margin: 0 0 15px 0;">Hello <span style="font-weight: 600; color: #2d3748;">${hostName}</span>,</p>
            <p style="color: #4a5568; font-size: 16px; line-height: 1.5; margin: 0 0 25px 0;">You have a new meeting booked through MeetSlot.ai. Here are the details:</p>
            
            ${this.createCard(meetingTitle, meetingDetails)}
            
            ${this.createCard('👤 Guest Information', guestDetails, '#e8f5e8', '#10b981')}
            
            ${meetingLink || (additionalLinks && additionalLinks.length > 0) ?
        this.createCard('🔗 Meeting Details', `
                ${meetingLink ?
            this.createDetailRow('🎥', `<strong>Primary Meeting Link:</strong> <a href="${meetingLink}" target="_blank" style="color: #667eea; text-decoration: none; font-weight: 600;">${meetingLink}</a>`, true)
            : ''
          }
                ${additionalLinks && additionalLinks.length > 0 ?
            additionalLinks.map(link =>
              this.createDetailRow(
                link.provider === 'zoom' ? '🎥' : link.provider === 'google' ? '📹' : '📅',
                `<strong>${link.providerName}:</strong> <a href="${link.joinUrl}" target="_blank" style="color: #667eea; text-decoration: none; font-weight: 600;">${link.joinUrl}</a>`,
                true
              )
            ).join('')
            : ''
          }
              `)
        : ''
      }
            
            
            <p style="color: #4a5568; font-size: 16px; line-height: 1.5; margin: 25px 0 15px 0;">What's Next?</p>
            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
              <tr>
                <td style="color: #4a5568; font-size: 16px; line-height: 1.6; padding: 0;">
                  • Review the guest information above<br>
                  • Join the meeting at the scheduled time using the link provided<br>
                  • The guest will also receive a confirmation email with the same meeting details<br>
                  • Check your calendar for the meeting details and reminders
                </td>
              </tr>
            </table>
            
            <p style="margin: 25px 0 10px 0; color: #4a5568; font-size: 16px; line-height: 1.5;">Get ready for a great meeting!</p>
            <p style="margin: 0; color: #2d3748; font-size: 16px; font-weight: 600;"><strong>MeetSlot.ai Team</strong></p>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      // Prepare email options
      const emailOptions = {
        to: hostEmail,
        subject: `New Meeting Booked: ${meetingTitle} with ${guestName}`,
        html: html
      };

      // Add ICS attachment for organizer if available
      if (organizerIcsAttachment) {
        emailOptions.attachments = [
          {
            filename: organizerIcsAttachment.filename,
            content: organizerIcsAttachment.content,
            contentType: organizerIcsAttachment.contentType
          }
        ];
        console.log('📎 Organizer ICS calendar attachment added to email');
      }

      await this.sendEmail(
        hostEmail,
        emailOptions.subject,
        html,
        emailOptions.attachments
      );

      console.log(`✅ Enhanced booking notification email sent to ${hostEmail}`);
      if (organizerCalendarInvitation && organizerCalendarInvitation.success) {
        console.log(`📅 Organizer Google Calendar invitation automatically sent`);
      } else if (organizerIcsAttachment) {
        console.log(`📎 Organizer ICS calendar attachment included`);
      }

    } catch (error) {
      console.error(`❌ Failed to send booking notification email:`, error);
      throw error;
    }
  }

  // Send booking notification to host
  async sendBookingNotificationToHost(bookingData, hostEmail) {
    const {
      guestInfo,
      title,
      date,
      time,
      timezone,
      duration,
      meetingName,
      organizer,
      googleMeeting
    } = bookingData;

    const header = this.getEmailHeader(
      '🗓️ New Booking Received!',
      'You have a new meeting booking'
    );

    const content = `
            <div class="card">
              <h2>${meetingName || title}</h2>
              <div class="detail-row">
                <div class="detail-icon">📅</div>
                <div class="detail-text"><strong>Date:</strong> ${date}</div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">🕐</div>
                <div class="detail-text"><strong>Time:</strong> ${time} (${timezone})</div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">⏱️</div>
                <div class="detail-text"><strong>Duration:</strong> ${duration} minutes</div>
              </div>
            </div>
            
            <div class="card" style="background: #e8f5e8; border-left-color: #10b981;">
              <h3 class="card-title" style="color: #1e8e3e;">👤 Guest Information</h3>
              <div class="detail-row">
                <div class="detail-icon">👤</div>
                <div class="detail-text"><strong>Name:</strong> ${guestInfo.name}</div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">📧</div>
                <div class="detail-text"><strong>Email:</strong> ${guestInfo.email}</div>
              </div>
              ${guestInfo.phone ? `
              <div class="detail-row">
                <div class="detail-icon">📱</div>
                <div class="detail-text"><strong>Phone:</strong> ${guestInfo.phone}</div>
              </div>
              ` : ''}
              ${guestInfo.message ? `
              <div class="detail-row">
                <div class="detail-icon">💬</div>
                <div class="detail-text"><strong>Message:</strong> ${guestInfo.message}</div>
              </div>
              ` : ''}
            </div>
            
            ${googleMeeting ? `
            <div class="card">
              <h3 class="card-title">🔗 Meeting Details</h3>
              <div class="detail-row">
                <div class="detail-icon">🎥</div>
                <div class="detail-text">
                  <strong>Google Meet Link:</strong> 
                  <a href="${googleMeeting.joinUrl}" target="_blank" style="color: #667eea;">${googleMeeting.joinUrl}</a>
                </div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">🆔</div>
                <div class="detail-text"><strong>Meeting ID:</strong> ${googleMeeting.meetingId}</div>
              </div>
            </div>
            ` : ''}
            
            <p style="margin: 20px 0;">The meeting has been automatically added to your calendar.</p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${FRONTEND_URL}/dashboard" class="btn">View Your Calendar</a>
            </div>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      await this.sendEmail(hostEmail, `New Meeting Booked: ${meetingName || title}`, html);
      console.log(`✅ Host notification email sent to ${hostEmail}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send host notification email:`, error);
      throw error;
    }
  }

  // Meeting reminder email
  async sendReminderEmail(reminderData) {
    const {
      recipientEmail,
      recipientName,
      otherPartyName,
      meetingTitle,
      scheduledAt,
      duration,
      meetingLink,
      isHost,
      timezone = 'UTC'
    } = reminderData;

    const moment = require('moment-timezone');
    const formattedDate = moment(scheduledAt).tz(timezone).format('dddd, MMMM Do, YYYY');
    const formattedTime = moment(scheduledAt).tz(timezone).format('h:mm A z');
    const endTime = moment(scheduledAt).tz(timezone).add(duration, 'minutes').format('h:mm A z');

    // Determine the role and messaging based on whether the recipient is the host
    const role = isHost ? 'host' : 'attendee';
    const roleSpecificMessage = isHost
      ? `You have a meeting scheduled with ${otherPartyName} tomorrow.`
      : `Your meeting with ${otherPartyName} is scheduled for tomorrow.`;

    const header = this.getEmailHeader(
      '⏰ Meeting Reminder',
      'Your scheduled meeting is coming up soon'
    );

    const content = `
            <p>Hello ${recipientName || 'there'},</p>
            <p>${roleSpecificMessage} Here are the details:</p>
            
            <div class="card">
              <div class="card-title">${meetingTitle}</div>
              <div class="detail-row">
                <div class="detail-icon">📅</div>
                <div class="detail-text"><span class="highlight">${formattedDate}</span></div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">🕐</div>
                <div class="detail-text"><span class="highlight">${formattedTime} - ${endTime}</span></div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">⏱️</div>
                <div class="detail-text"><span class="highlight">${duration} minutes</span></div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">${isHost ? '👥' : '👤'}</div>
                <div class="detail-text">${isHost ? 'Attendee' : 'Host'}: <span class="highlight">${otherPartyName}</span></div>
              </div>
              ${meetingLink ? `
              <div class="detail-row">
                <div class="detail-icon">🔗</div>
                <div class="detail-text">
                  <a href="${meetingLink}" class="highlight" style="color: #667eea; text-decoration: none;">Join Meeting Link</a>
                </div>
              </div>
              ` : ''}
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              ${meetingLink ? `<a href="${meetingLink}" class="btn">🎥 Join Primary Meeting</a>` :
        (additionalLinks && additionalLinks.length > 0 ?
          `<a href="${additionalLinks[0].joinUrl}" class="btn">🎥 Join Meeting</a>`
          : '')
      }
              <a href="${FRONTEND_URL}/dashboard" class="btn btn-secondary">View in Dashboard</a>
            </div>
            
            <div class="divider"></div>
            
            <p><strong>Reminder:</strong></p>
            <ul style="margin: 15px 0; padding-left: 20px; color: #4a5568;">
              <li>Please join the meeting on time</li>
              <li>Test your audio and video before the meeting</li>
              <li>Have any necessary documents or information ready</li>
              ${isHost ? '<li>The meeting will start when you join as the host</li>' : ''}
            </ul>
            
            <p style="margin-top: 25px;">Looking forward to a productive meeting!</p>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      await this.sendEmail(
        recipientEmail,
        `Reminder: ${meetingTitle} - Tomorrow at ${formattedTime}`,
        html
      );
      console.log(`✅ Reminder email sent to ${recipientEmail}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send reminder email:`, error);
      return false;
    }
  }

  // Event invitation email
  async sendEventInvitation(eventData) {
    const {
      recipientEmail,
      recipientName,
      hostName,
      eventTitle,
      eventDate,
      eventTime,
      duration,
      location,
      description,
      timezone = 'UTC'
    } = eventData;

    const moment = require('moment-timezone');

    // Parse event date and time
    const eventDateTime = moment.tz(`${eventDate} ${eventTime}`, 'YYYY-MM-DD HH:mm', timezone);
    const formattedDate = eventDateTime.format('dddd, MMMM Do, YYYY');
    const formattedTime = eventDateTime.format('h:mm A z');
    const endTime = moment(eventDateTime).add(duration, 'minutes').format('h:mm A z');
    const calendarStartTime = eventDateTime.utc().format('YYYYMMDDTHHmmss');
    const calendarEndTime = moment(eventDateTime).add(duration, 'minutes').utc().format('YYYYMMDDTHHmmss');

    const header = this.getEmailHeader(
      '📅 Event Invitation',
      eventTitle
    );

    const content = `
            <p>Hello ${recipientName || 'there'},</p>
            <p>You have been invited to the following event:</p>
            
            <div class="card">
              <div class="card-title">${eventTitle}</div>
              <div class="detail-row">
                <div class="detail-icon">📅</div>
                <div class="detail-text"><span class="highlight">${formattedDate}</span></div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">🕐</div>
                <div class="detail-text"><span class="highlight">${formattedTime} - ${endTime}</span></div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">⏱️</div>
                <div class="detail-text"><span class="highlight">${duration} minutes</span></div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">👤</div>
                <div class="detail-text">Host: <span class="highlight">${hostName}</span></div>
              </div>
              ${location ? `
              <div class="detail-row">
                <div class="detail-icon">📍</div>
                <div class="detail-text">Location: <span class="highlight">${location}</span></div>
              </div>
              ` : ''}
            </div>
            
            ${description ? `
            <div class="card" style="background: #f8f9fa; border-left-color: #64748b;">
              <h3 class="card-title">📝 Description</h3>
              <p style="white-space: pre-wrap;">${description}</p>
            </div>
            ` : ''}
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(eventTitle)}&dates=${calendarStartTime}Z/${calendarEndTime}Z&details=${encodeURIComponent(description || '')}${location ? '&location=' + encodeURIComponent(location) : ''}" class="btn">
                📅 Add to Calendar
              </a>
            </div>
            
            <div class="divider"></div>
            
            <p style="margin-top: 25px;">We hope you can join us!</p>
            <p><strong>${hostName}</strong></p>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      await this.sendEmail(
        recipientEmail,
        `Event Invitation: ${eventTitle}`,
        html
      );
      console.log(`✅ Event invitation email sent to ${recipientEmail}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send event invitation email:`, error);
      return false;
    }
  }

  // Event creation confirmation email
  async sendEventCreationConfirmation(eventData) {
    const {
      hostEmail,
      hostName,
      eventTitle,
      eventDate,
      eventTime,
      duration,
      location,
      description,
      attendees = [],
      timezone = 'UTC'
    } = eventData;

    const moment = require('moment-timezone');

    // Parse event date and time
    const eventDateTime = moment.tz(`${eventDate} ${eventTime}`, 'YYYY-MM-DD HH:mm', timezone);
    const formattedDate = eventDateTime.format('dddd, MMMM Do, YYYY');
    const formattedTime = eventDateTime.format('h:mm A z');
    const endTime = moment(eventDateTime).add(duration, 'minutes').format('h:mm A z');

    const header = this.getEmailHeader(
      '✅ Event Created',
      'Your event has been successfully created'
    );

    const content = `
            <p>Hello ${hostName || 'there'},</p>
            <p>Your event has been successfully created and invitations have been sent to ${attendees.length} attendee${attendees.length !== 1 ? 's' : ''}. Here are the details:</p>
            
            <div class="card">
              <div class="card-title">${eventTitle}</div>
              <div class="detail-row">
                <div class="detail-icon">📅</div>
                <div class="detail-text"><span class="highlight">${formattedDate}</span></div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">🕐</div>
                <div class="detail-text"><span class="highlight">${formattedTime} - ${endTime}</span></div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">⏱️</div>
                <div class="detail-text"><span class="highlight">${duration} minutes</span></div>
              </div>
              ${location ? `
              <div class="detail-row">
                <div class="detail-icon">📍</div>
                <div class="detail-text">Location: <span class="highlight">${location}</span></div>
              </div>
              ` : ''}
            </div>
            
            ${description ? `
            <div class="card" style="background: #f8f9fa; border-left-color: #64748b;">
              <h3 class="card-title">📝 Description</h3>
              <p style="white-space: pre-wrap;">${description}</p>
            </div>
            ` : ''}
            
            ${attendees.length > 0 ? `
            <div class="card" style="background: #e8f5e8; border-left-color: #10b981;">
              <h3 class="card-title" style="color: #1e8e3e;">👥 Attendees</h3>
              <ul style="margin: 0; padding-left: 20px;">
                ${attendees.map(attendee => `<li>${attendee.name || attendee.email} (${attendee.email})</li>`).join('')}
              </ul>
            </div>
            ` : ''}
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${FRONTEND_URL}/dashboard" class="btn">View in Dashboard</a>
            </div>
            
            <div class="divider"></div>
            
            <p><strong>Need to make changes?</strong></p>
            <p>You can edit this event or cancel it from your Calendit.ai dashboard.</p>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      await this.sendEmail(
        hostEmail,
        `Event Created: ${eventTitle}`,
        html
      );
      console.log(`✅ Event creation confirmation email sent to ${hostEmail}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send event creation confirmation email:`, error);
      return false;
    }
  }

  // Newsletter welcome email
  async sendNewsletterWelcome(subscriber) {
    const { email, name } = subscriber;
    const displayName = name || email.split('@')[0];

    const header = this.getEmailHeader();
    const footer = this.getEmailFooter();

    const content = `
      <div style="text-align: center; padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Welcome to Calendit Newsletter! 🎉</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px; margin-bottom: 20px;">
          <p style="font-size: 18px; color: #333; margin-bottom: 20px;">
            Hi ${displayName}!
          </p>
          <p style="font-size: 16px; color: #666; line-height: 1.6; margin-bottom: 20px;">
            Thank you for subscribing to our newsletter! You'll now receive:
          </p>
          
          <div style="text-align: left; max-width: 400px; margin: 20px auto;">
            <div style="display: flex; align-items: center; margin-bottom: 10px;">
              <span style="color: #48bb78; margin-right: 10px;">✅</span>
              <span>Weekly productivity tips</span>
            </div>
            <div style="display: flex; align-items: center; margin-bottom: 10px;">
              <span style="color: #48bb78; margin-right: 10px;">✅</span>
              <span>Latest feature updates</span>
            </div>
            <div style="display: flex; align-items: center; margin-bottom: 10px;">
              <span style="color: #48bb78; margin-right: 10px;">✅</span>
              <span>Exclusive scheduling insights</span>
            </div>
            <div style="display: flex; align-items: center;">
              <span style="color: #48bb78; margin-right: 10px;">✅</span>
              <span>Early access to new features</span>
            </div>
          </div>
        </div>
        
        <p style="color: #888; font-size: 14px;">
          You can update your preferences or unsubscribe at any time.
        </p>
      </div>
    `;

    const html = header + content + footer;

    try {
      await this.sendEmail(
        email,
        'Welcome to Calendit Newsletter!',
        html
      );
      console.log(`✅ Newsletter welcome email sent to ${email}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send newsletter welcome email:`, error);
      return false;
    }
  }

  // Support inquiry email
  async sendSupportInquiry(supportData) {
    const { name, email, subject, message, priority = 'medium', category = 'general' } = supportData;

    // Use safe values to prevent undefined in templates
    const safeData = {
      name: safeValue(name, 'Customer'),
      email: safeValue(email, 'No email provided'),
      subject: safeValue(subject, 'Support Request'),
      message: safeValue(message, 'No message provided'),
      priority: safeValue(priority, 'medium'),
      category: safeValue(category, 'general')
    };

    // Email to support team
    const supportHeader = this.getEmailHeader('Calendit.ai Support Request', 'New support ticket');
    const supportFooter = this.getEmailFooter();

    const supportContent = formatTemplate(`
      <div style="padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); padding: 20px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 24px;">New Support Request</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px;">
          <div style="margin-bottom: 20px;">
            <strong style="color: #333;">From:</strong> \${name} (\${email})
          </div>
          <div style="margin-bottom: 20px;">
            <strong style="color: #333;">Subject:</strong> \${subject}
          </div>
          <div style="margin-bottom: 20px;">
            <strong style="color: #333;">Priority:</strong> 
            <span style="background: \${priority === 'urgent' ? '#e53e3e' : priority === 'high' ? '#f56565' : priority === 'medium' ? '#ed8936' : '#48bb78'}; color: white; padding: 4px 8px; border-radius: 6px; text-transform: uppercase; font-size: 12px;">
              \${priority}
            </span>
          </div>
          <div style="margin-bottom: 20px;">
            <strong style="color: #333;">Category:</strong> \${category}
          </div>
          <div style="margin-bottom: 20px;">
            <strong style="color: #333;">Message:</strong>
            <div style="background: white; padding: 15px; border-radius: 8px; margin-top: 10px; border-left: 4px solid #667eea;">
              \${message.replace(/\\n/g, '<br>')}
            </div>
          </div>
        </div>
      </div>
    `, safeData);

    const supportHtml = supportHeader + supportContent + supportFooter;

    // Confirmation email to user
    const ticketId = `SUP-${Date.now()}`;
    const userHeader = this.getEmailHeader('Calendit.ai', 'Support Request Received');
    const userContent = formatTemplate(`
      <div style="text-align: center; padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #48bb78 0%, #38a169 100%); padding: 30px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Support Request Received! ✅</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px; margin-bottom: 20px;">
          <p style="font-size: 18px; color: #333; margin-bottom: 20px;">
            Hi \${name}!
          </p>
          <p style="font-size: 16px; color: #666; line-height: 1.6; margin-bottom: 20px;">
            We've received your support request and our team will get back to you within 2 hours.
          </p>
          
          <div style="background: white; padding: 20px; border-radius: 10px; margin: 20px 0;">
            <div style="text-align: left;">
              <strong>Subject:</strong> \${subject}<br>
              <strong>Priority:</strong> \${priority}<br>
              <strong>Reference ID:</strong> ${ticketId}
            </div>
          </div>
        </div>
      </div>
    `, safeData);

    const userHtml = userHeader + userContent + supportFooter;

    try {
      // Send to support team
      await this.sendEmail(
        'support@calendit.ai',
        `[${safeData.priority.toUpperCase()}] Support Request: ${safeData.subject}`,
        supportHtml
      );

      // Send confirmation to user
      await this.sendEmail(
        safeData.email,
        'Support Request Received - Calendit',
        userHtml
      );

      console.log(`✅ Support inquiry emails sent for ${safeData.email}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send support inquiry emails:`, error);
      return false;
    }
  }

  // General inquiry email
  async sendGeneralInquiry(contactData) {
    const { name, email, company, phone, message, source = 'General Inquiry' } = contactData;

    // Use safe values to prevent undefined in templates
    const safeData = {
      name: safeValue(name, 'Visitor'),
      email: safeValue(email, 'No email provided'),
      company: safeValue(company, ''),
      phone: safeValue(phone, ''),
      message: safeValue(message, 'No message provided'),
      source: safeValue(source, 'General Inquiry')
    };

    // Email to team
    const teamHeader = this.getEmailHeader('Calendit.ai Contact Form', 'New inquiry received');
    const teamFooter = this.getEmailFooter();

    const teamContent = formatTemplate(`
      <div style="padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 24px;">New General Inquiry</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px;">
          <div style="margin-bottom: 15px;"><strong>Name:</strong> \${name}</div>
          <div style="margin-bottom: 15px;"><strong>Email:</strong> \${email}</div>
          \${company ? \`<div style="margin-bottom: 15px;"><strong>Company:</strong> \${company}</div>\` : ''}
          \${phone ? \`<div style="margin-bottom: 15px;"><strong>Phone:</strong> \${phone}</div>\` : ''}
          <div style="margin-bottom: 15px;"><strong>Source:</strong> \${source}</div>
          <div style="margin-bottom: 15px;">
            <strong>Message:</strong>
            <div style="background: white; padding: 15px; border-radius: 8px; margin-top: 10px;">
              \${message.replace(/\\n/g, '<br>')}
            </div>
          </div>
        </div>
      </div>
    `, safeData);

    const teamHtml = teamHeader + teamContent + teamFooter;

    // Confirmation email to user
    const userHeader = this.getEmailHeader('Calendit.ai', 'Thank you for contacting us');
    const userContent = formatTemplate(`
      <div style="text-align: center; padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #48bb78 0%, #38a169 100%); padding: 30px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Thank You for Contacting Us! 🙏</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px; margin-bottom: 20px;">
          <p style="font-size: 18px; color: #333; margin-bottom: 20px;">
            Hi \${name}!
          </p>
          <p style="font-size: 16px; color: #666; line-height: 1.6;">
            We've received your message and will get back to you within 24 hours.
          </p>
        </div>
      </div>
    `, safeData);

    const userHtml = userHeader + userContent + teamFooter;

    try {
      // Send to team
      await this.sendEmail(
        'hello@calendit.ai',
        `New Contact: ${safeData.name} - ${safeData.source}`,
        teamHtml
      );

      // Send confirmation to user
      await this.sendEmail(
        safeData.email,
        'Thank you for contacting Calendit',
        userHtml
      );

      console.log(`✅ General inquiry emails sent for ${email}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send general inquiry emails:`, error);
      return false;
    }
  }

  // Privacy inquiry email
  async sendPrivacyInquiry(contactData) {
    const { name, email, company, phone, message } = contactData;

    // Use safe values to prevent undefined in templates
    const safeData = {
      name: safeValue(name, 'Visitor'),
      email: safeValue(email, 'No email provided'),
      company: safeValue(company, ''),
      phone: safeValue(phone, ''),
      message: safeValue(message, 'No message provided')
    };

    // Email to legal team
    const legalHeader = this.getEmailHeader('Calendit.ai Privacy Inquiry', 'New privacy question received');
    const legalFooter = this.getEmailFooter();

    const legalContent = formatTemplate(`
      <div style="padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #805ad5 0%, #6b46c1 100%); padding: 20px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 24px;">Privacy Policy Inquiry</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px;">
          <div style="margin-bottom: 15px;"><strong>Name:</strong> \${name}</div>
          <div style="margin-bottom: 15px;"><strong>Email:</strong> \${email}</div>
          \${company ? \`<div style="margin-bottom: 15px;"><strong>Company:</strong> \${company}</div>\` : ''}
          \${phone ? \`<div style="margin-bottom: 15px;"><strong>Phone:</strong> \${phone}</div>\` : ''}
          <div style="margin-bottom: 15px;">
            <strong>Privacy Inquiry:</strong>
            <div style="background: white; padding: 15px; border-radius: 8px; margin-top: 10px; border-left: 4px solid #805ad5;">
              \${message.replace(/\\n/g, '<br>')}
            </div>
          </div>
        </div>
      </div>
    `, safeData);

    const legalHtml = legalHeader + legalContent + legalFooter;

    // Confirmation email to user
    const userHeader = this.getEmailHeader('Calendit.ai', 'Privacy Inquiry Received');
    const userContent = formatTemplate(`
      <div style="text-align: center; padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #805ad5 0%, #6b46c1 100%); padding: 30px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Privacy Inquiry Received</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px;">
          <p style="font-size: 18px; color: #333; margin-bottom: 20px;">
            Hi \${name}!
          </p>
          <p style="font-size: 16px; color: #666; line-height: 1.6;">
            Your privacy inquiry has been received and forwarded to our legal team. 
            We will respond within 48 hours with a detailed answer to your questions.
          </p>
        </div>
      </div>
    `, safeData);

    const userHtml = userHeader + userContent + legalFooter;

    try {
      // Send to legal team
      await this.sendEmail(
        'legal@calendit.ai',
        `Privacy Inquiry from ${safeData.name}`,
        legalHtml
      );

      // Send confirmation to user
      await this.sendEmail(
        safeData.email,
        'Privacy Inquiry Received - Calendit Legal Team',
        userHtml
      );

      console.log(`✅ Privacy inquiry emails sent for ${email}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send privacy inquiry emails:`, error);
      return false;
    }
  }

  // Terms inquiry email
  async sendTermsInquiry(contactData) {
    const { name, email, company, phone, message } = contactData;

    // Use safe values to prevent undefined in templates
    const safeData = {
      name: safeValue(name, 'Visitor'),
      email: safeValue(email, 'No email provided'),
      company: safeValue(company, ''),
      phone: safeValue(phone, ''),
      message: safeValue(message, 'No message provided')
    };

    // Email to legal team
    const legalHeader = this.getEmailHeader('Calendit.ai Terms Inquiry', 'New terms of service question received');
    const legalFooter = this.getEmailFooter();

    const legalContent = formatTemplate(`
      <div style="padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #2d3748 0%, #1a202c 100%); padding: 20px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 24px;">Terms of Service Inquiry</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px;">
          <div style="margin-bottom: 15px;"><strong>Name:</strong> \${name}</div>
          <div style="margin-bottom: 15px;"><strong>Email:</strong> \${email}</div>
          \${company ? \`<div style="margin-bottom: 15px;"><strong>Company:</strong> \${company}</div>\` : ''}
          \${phone ? \`<div style="margin-bottom: 15px;"><strong>Phone:</strong> \${phone}</div>\` : ''}
          <div style="margin-bottom: 15px;">
            <strong>Terms Inquiry:</strong>
            <div style="background: white; padding: 15px; border-radius: 8px; margin-top: 10px; border-left: 4px solid #2d3748;">
              \${message.replace(/\\n/g, '<br>')}
            </div>
          </div>
        </div>
      </div>
    `, safeData);

    const legalHtml = legalHeader + legalContent + legalFooter;

    // Confirmation email to user
    const userHeader = this.getEmailHeader('Calendit.ai', 'Terms Inquiry Received');
    const userContent = formatTemplate(`
      <div style="text-align: center; padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #2d3748 0%, #1a202c 100%); padding: 30px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Terms Inquiry Received</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px;">
          <p style="font-size: 18px; color: #333; margin-bottom: 20px;">
            Hi \${name}!
          </p>
          <p style="font-size: 16px; color: #666; line-height: 1.6;">
            Your terms of service inquiry has been received and forwarded to our legal team. 
            We will respond within 48 hours with clarification on your questions.
          </p>
        </div>
      </div>
    `, safeData);

    const userHtml = userHeader + userContent + legalFooter;

    try {
      // Send to legal team
      await this.sendEmail(
        'legal@calendit.ai',
        `Terms of Service Inquiry from ${safeData.name}`,
        legalHtml
      );

      // Send confirmation to user
      await this.sendEmail(
        safeData.email,
        'Terms Inquiry Received - Calendit Legal Team',
        userHtml
      );

      console.log(`✅ Terms inquiry emails sent for ${email}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send terms inquiry emails:`, error);
      return false;
    }
  }

  // Sales inquiry email (used by both sales and demo routes)
  async sendContactSalesInquiry(contactData) {
    const { name, email, company, phone, message, source = 'Website Contact Form' } = contactData;

    // Use safe values to prevent undefined in templates
    const safeData = {
      name: safeValue(name, 'Potential Customer'),
      email: safeValue(email, 'No email provided'),
      company: safeValue(company, ''),
      phone: safeValue(phone, ''),
      message: safeValue(message, 'No message provided'),
      source: safeValue(source, 'Website Contact Form')
    };

    // Email to sales team
    const salesHeader = this.getEmailHeader('Calendit.ai Sales Inquiry', 'New sales lead received');
    const salesFooter = this.getEmailFooter();

    const salesContent = formatTemplate(`
      <div style="padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #3498db 0%, #2980b9 100%); padding: 20px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 24px;">New Sales Inquiry</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px;">
          <div style="margin-bottom: 15px;"><strong>Name:</strong> \${name}</div>
          <div style="margin-bottom: 15px;"><strong>Email:</strong> \${email}</div>
          \${company ? \`<div style="margin-bottom: 15px;"><strong>Company:</strong> \${company}</div>\` : ''}
          \${phone ? \`<div style="margin-bottom: 15px;"><strong>Phone:</strong> \${phone}</div>\` : ''}
          <div style="margin-bottom: 15px;"><strong>Source:</strong> \${source}</div>
          <div style="margin-bottom: 15px;">
            <strong>Message:</strong>
            <div style="background: white; padding: 15px; border-radius: 8px; margin-top: 10px;">
              \${message.replace(/\\n/g, '<br>')}
            </div>
          </div>
        </div>
      </div>
    `, safeData);

    const salesHtml = salesHeader + salesContent + salesFooter;

    // Confirmation email to user
    const userHeader = this.getEmailHeader('Calendit.ai', 'Thank you for your interest');
    const userContent = formatTemplate(`
      <div style="text-align: center; padding: 40px 20px;">
        <div style="background: linear-gradient(135deg, #48bb78 0%, #38a169 100%); padding: 30px; border-radius: 15px; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Thank You for Your Interest! 🙏</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 15px; margin-bottom: 20px;">
          <p style="font-size: 18px; color: #333; margin-bottom: 20px;">
            Hi \${name}!
          </p>
          <p style="font-size: 16px; color: #666; line-height: 1.6;">
            Thank you for your interest in Calendit.ai. Our sales team has received your inquiry and will contact you within 24 hours to discuss how we can help meet your scheduling needs.
          </p>
        </div>
      </div>
    `, safeData);

    const userHtml = userHeader + userContent + salesFooter;

    try {
      // Send to sales team
      await this.sendEmail(
        'sales@calendit.ai',
        `New Sales Lead: ${safeData.name} - ${safeData.company || 'Individual'}`,
        salesHtml
      );

      // Send confirmation to user
      await this.sendEmail(
        safeData.email,
        'Thank you for contacting Calendit.ai Sales',
        userHtml
      );

      console.log(`✅ Sales inquiry emails sent for ${safeData.email}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send sales inquiry emails:`, error);
      return false;
    }
  }

  // 🎯 BULLETPROOF: Send ACTUAL Calendar Invitations with ICS Files
  // Sends real calendar invitations that recipients can accept in their calendar apps
  async sendOutlookFirstMeetingInvitation(meetingData) {
    console.log('🔧 Creating ENHANCED calendar invitations with ICS attachments...');
    console.log(`📧 Meeting: ${meetingData.title}`);
    console.log(`👥 Attendees: ${meetingData.attendees?.length || 0}`);
    console.log('📅 Method: Enhanced ICS Calendar Files (RELIABLE DELIVERY)');

    try {
      // Use ENHANCED calendar service for better reliability
      const EnhancedCalendarService = require('./enhancedCalendarService');
      const enhancedService = new EnhancedCalendarService();

      // Send calendar invitations with enhanced delivery
      const result = await enhancedService.sendCalendarInvitation(meetingData);

      if (result.success && result.successCount > 0) {
        console.log('🎉 SUCCESS: Enhanced calendar invitations sent!');
        console.log(`📅 Method: ${result.method}`);
        console.log(`📧 Recipients: ${result.successCount}/${result.totalCount}`);
        console.log(`📱 ICS Files: ${result.hasICS ? 'YES' : 'NO'}`);
        console.log('✅ Recipients can now ACCEPT the meeting in their calendar apps!');

        return {
          success: true,
          provider: 'enhanced-calendar',
          method: result.method,
          successCount: result.successCount,
          totalCount: result.totalCount,
          hasICS: result.hasICS,
          results: result.results,
          message: result.message
        };
      }

      throw new Error('Enhanced calendar invitation failed');

    } catch (error) {
      console.error('❌ Enhanced calendar invitation failed:', error.message);

      // Fallback to bulletproof service
      console.log('🔄 Falling back to bulletproof calendar service...');

      try {
        const BulletproofCalendarService = require('./bulletproofCalendarService');
        const bulletproofService = new BulletproofCalendarService();

        const bulletproofResult = await bulletproofService.sendCalendarInvitation(meetingData);

        if (bulletproofResult.success) {
          console.log('✅ Bulletproof fallback successful');
          return {
            success: true,
            provider: 'bulletproof-calendar-fallback',
            method: bulletproofResult.method,
            successCount: bulletproofResult.successCount,
            totalCount: bulletproofResult.totalCount,
            hasICS: bulletproofResult.hasICS,
            fallbackUsed: true,
            originalError: error.message,
            message: bulletproofResult.message
          };
        }
      } catch (bulletproofError) {
        console.error('❌ Bulletproof fallback also failed:', bulletproofError.message);
      }

      // Final fallback to professional Outlook service
      console.log('🔄 Final fallback to professional Outlook service...');

      try {
        const professionalResult = await this.professionalOutlookService.createDirectOutlookInvitation(meetingData);

        if (professionalResult.success) {
          console.log('✅ Professional Outlook fallback successful');
          return {
            success: true,
            provider: 'professional-outlook-fallback',
            eventId: professionalResult.eventId,
            webLink: professionalResult.webLink,
            method: professionalResult.method,
            strategy: professionalResult.strategy,
            requiresICS: false,
            isProfessional: true,
            fallbackUsed: true,
            originalError: error.message,
            message: 'Professional Outlook calendar invitation sent (final fallback)'
          };
        }
      } catch (professionalError) {
        console.error('❌ All calendar methods failed:', professionalError.message);
      }

      throw new Error(`All calendar invitation methods failed: ${error.message}`);
    }
  }

  // Professional meeting confirmation email
  async sendProfessionalMeetingConfirmation(confirmationData) {
    console.log('📧 Sending professional meeting confirmation...');

    try {
      const professionalHtml = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff;">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #0078d4 0%, #106ebe 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
          <h1 style="margin: 0; font-size: 28px; font-weight: 600;">🎉 Meeting Created Successfully!</h1>
          <p style="margin: 10px 0 0 0; opacity: 0.9; font-size: 16px;">Your professional Outlook calendar invitation has been sent</p>
        </div>
        
        <!-- Success Status -->
        <div style="background: #e6f7e6; border: 2px solid #4caf50; margin: 0; padding: 20px; text-align: center;">
          <h2 style="margin: 0 0 10px 0; color: #2e7d32; font-size: 22px;">✅ Calendar Integration Successful</h2>
          <p style="margin: 0; color: #2e7d32; font-size: 16px; font-weight: 600;">
            Method: ${confirmationData.strategy || 'Professional Outlook API'}
          </p>
          <p style="margin: 5px 0 0 0; color: #2e7d32; font-size: 14px;">
            🚫 NO ICS files used - Direct Outlook calendar events created
          </p>
        </div>
        
        <!-- Meeting Details -->
        <div style="background: #f8f9fa; padding: 25px; border-left: 4px solid #0078d4;">
          <h3 style="margin: 0 0 20px 0; color: #323130; font-size: 20px;">📅 Meeting Details</h3>
          
          <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #e1e1e1; font-weight: 600; color: #605e5c; width: 30%;">Title:</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #e1e1e1; color: #323130;">${confirmationData.meetingTitle}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #e1e1e1; font-weight: 600; color: #605e5c;">Date & Time:</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #e1e1e1; color: #323130;">
                  ${new Date(confirmationData.meetingDateTime).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })}<br>
                  ${new Date(confirmationData.meetingDateTime).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        timeZoneName: 'short'
      })}
                </td>
              </tr>
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #e1e1e1; font-weight: 600; color: #605e5c;">Duration:</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #e1e1e1; color: #323130;">${confirmationData.duration} minutes</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #e1e1e1; font-weight: 600; color: #605e5c;">Attendees:</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #e1e1e1; color: #323130;">${confirmationData.attendeesCount} invited</td>
              </tr>
              ${confirmationData.eventId ? `
              <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #e1e1e1; font-weight: 600; color: #605e5c;">Event ID:</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #e1e1e1; color: #323130; font-family: monospace; font-size: 12px;">${confirmationData.eventId}</td>
              </tr>
              ` : ''}
              ${confirmationData.webLink ? `
              <tr>
                <td style="padding: 10px 0; font-weight: 600; color: #605e5c;">Calendar Link:</td>
                <td style="padding: 10px 0; color: #323130;">
                  <a href="${confirmationData.webLink}" style="color: #0078d4; text-decoration: none; font-weight: 600;">Open in Outlook</a>
                </td>
              </tr>
              ` : ''}
            </table>
          </div>
        </div>
        
        ${confirmationData.meetingUrl ? `
        <!-- Meeting Link -->
        <div style="background: #e1f5fe; padding: 25px; border-left: 4px solid #0288d1;">
          <h3 style="margin: 0 0 15px 0; color: #0277bd; font-size: 18px;">🔗 Join Meeting</h3>
          <div style="background: white; padding: 15px; border-radius: 8px;">
            <a href="${confirmationData.meetingUrl}" 
               style="color: #0078d4; text-decoration: none; font-weight: 600; font-size: 16px; word-break: break-all;">
              ${confirmationData.meetingUrl}
            </a>
          </div>
          <p style="margin: 10px 0 0 0; font-size: 14px; color: #666;">
            This link has been included in the calendar invitation sent to all attendees.
          </p>
        </div>
        ` : ''}
        
        <!-- Professional Features -->
        <div style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 20px; margin: 0;">
          <h3 style="margin: 0 0 15px 0; color: #856404; font-size: 18px;">🚀 Professional Features Used</h3>
          <ul style="margin: 0; padding-left: 20px; color: #856404;">
            <li style="margin: 5px 0;">✅ Direct Outlook calendar event creation</li>
            <li style="margin: 5px 0;">✅ Native Outlook invitations (no ICS attachments)</li>
            <li style="margin: 5px 0;">✅ Automatic attendee notifications</li>
            <li style="margin: 5px 0;">✅ Calendar reminders configured</li>
            <li style="margin: 5px 0;">✅ Microsoft Graph API integration</li>
            <li style="margin: 5px 0;">✅ Professional email formatting</li>
          </ul>
        </div>
        
        <!-- Footer -->
        <div style="background: #f3f2f1; padding: 25px; text-align: center; border-radius: 0 0 8px 8px;">
          <p style="margin: 0 0 10px 0; font-size: 16px; color: #323130; font-weight: 600;">
            Professional Calendar Integration by Calendit.ai
          </p>
          <p style="margin: 0; font-size: 14px; color: #605e5c;">
            Powered by Microsoft Outlook • No ICS files needed • Direct calendar integration
          </p>
        </div>
      </div>`;

      const mailOptions = {
        from: `"Calendit.ai Professional" <${EMAIL_FROM}>`,
        to: confirmationData.organizerEmail,
        subject: `✅ Professional Meeting Created: ${confirmationData.meetingTitle}`,
        html: professionalHtml
      };

      if (this.transporter) {
        await this.transporter.sendMail(mailOptions);
        console.log('✅ Professional confirmation email sent successfully');
      }

    } catch (error) {
      console.error('❌ Failed to send professional confirmation:', error.message);
      // Don't throw - confirmation email failure shouldn't break meeting creation
    }
  }

  // 🎯 NEW: Meeting Creation Confirmation Email
  async sendMeetingCreationConfirmation(confirmationData) {
    const {
      organizerEmail,
      organizerName,
      meetingTitle,
      meetingDateTime,
      duration,
      attendeesCount,
      meetingUrl,
      calendarProvider,
      eventId,
      webLink
    } = confirmationData;

    const moment = require('moment');
    const formattedDateTime = moment(meetingDateTime).format('dddd, MMMM Do, YYYY [at] h:mm A');

    const header = this.getEmailHeader(
      '✅ Meeting Created Successfully',
      'Your Outlook meeting invitation has been sent'
    );

    const content = `
      <p style="color: #4a5568; font-size: 16px; line-height: 1.5;">Hello <strong>${organizerName}</strong>,</p>
      
      <p style="color: #4a5568; font-size: 16px; line-height: 1.5;">Your meeting has been successfully created and invitations have been sent through <strong>${calendarProvider}</strong>.</p>
      
      <div style="background: #f7fafc; border-left: 4px solid #38a169; padding: 20px; margin: 20px 0; border-radius: 5px;">
        <h3 style="color: #2d3748; margin: 0 0 15px 0;">📅 Meeting Details</h3>
        <p style="margin: 5px 0;"><strong>Title:</strong> ${meetingTitle}</p>
        <p style="margin: 5px 0;"><strong>Date & Time:</strong> ${formattedDateTime}</p>
        <p style="margin: 5px 0;"><strong>Duration:</strong> ${duration} minutes</p>
        <p style="margin: 5px 0;"><strong>Attendees:</strong> ${attendeesCount} people</p>
        ${meetingUrl ? `<p style="margin: 5px 0;"><strong>Meeting Link:</strong> <a href="${meetingUrl}" style="color: #3182ce;">${meetingUrl}</a></p>` : ''}
        <p style="margin: 5px 0;"><strong>Event ID:</strong> ${eventId}</p>
      </div>
      
      <div style="background: #e6fffa; border-left: 4px solid #319795; padding: 20px; margin: 20px 0; border-radius: 5px;">
        <h3 style="color: #2d3748; margin: 0 0 15px 0;">✅ Integration Status</h3>
        <p style="margin: 5px 0;">✅ Calendar Provider: <strong>${calendarProvider}</strong></p>
        <p style="margin: 5px 0;">✅ Meeting invitations sent directly through Outlook</p>
        <p style="margin: 5px 0;">✅ No ICS attachments needed</p>
        <p style="margin: 5px 0;">✅ Attendees will receive native Outlook calendar invitations</p>
      </div>
      
      ${webLink ? `
      <div style="text-align: center; margin: 30px 0;">
        <a href="${webLink}" style="background: #3182ce; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
          View in Outlook
        </a>
      </div>
      ` : ''}
      
      <p style="color: #718096; font-size: 14px; margin-top: 30px;">
        Your meeting has been created using Outlook-first integration, ensuring native calendar compatibility and professional meeting invitations.
      </p>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      await this.sendEmail(
        organizerEmail,
        `Meeting Created: ${meetingTitle}`,
        html
      );
      console.log(`✅ Meeting creation confirmation sent to ${organizerEmail}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send meeting creation confirmation:`, error);
      return false;
    }
  }

  // Calendar event invitation notification - same as booking confirmation but for calendar events
  async sendCalendarEventInvitation(eventData) {
    console.log('🔍 DEBUG: sendCalendarEventInvitation called with full eventData:', JSON.stringify(eventData, null, 2));

    // 🚨 CRITICAL FIX: Handle both object and individual parameter calling patterns
    let processedEventData;

    if (arguments.length > 1) {
      // If called with individual parameters (old style)
      console.log('🔍 DEBUG: Function called with individual parameters, converting to object...');
      processedEventData = {
        guestEmail: arguments[0],
        guestName: arguments[1],
        hostName: arguments[2],
        eventTitle: arguments[3],
        scheduledAt: arguments[4],
        duration: arguments[5],
        timezone: arguments[6],
        meetingLink: arguments[7], // This might be the issue - meetingLink parameter position
        notes: arguments[8]
      };
      console.log('🔍 DEBUG: Converted individual parameters to eventData:', JSON.stringify(processedEventData, null, 2));
    } else {
      // If called with eventData object (new style)
      processedEventData = eventData;
    }

    const {
      guestEmail,
      guestName,
      hostName,
      eventTitle,
      scheduledAt,
      date,
      time,
      duration,
      meetingLink,
      additionalLinks = [],
      notes,
      timezone = 'UTC'
    } = processedEventData;

    console.log('🔍 DEBUG: Final extracted meetingLink:', meetingLink, 'Type:', typeof meetingLink);
    console.log('🔍 DEBUG: meetingLink is null/undefined?', meetingLink == null);
    console.log('🔍 DEBUG: All extracted parameters:', {
      guestEmail,
      guestName,
      hostName,
      eventTitle,
      meetingLink,
      duration,
      timezone
    });

    const moment = require('moment-timezone');

    // Use individual date/time fields if provided, otherwise use scheduledAt
    let formattedDate, formattedTime, endTime, calendarStartTime, calendarEndTime, utcTime, timezoneName;

    if (date && time) {
      // Use the original user-selected date and time
      const userDateTime = moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone);
      formattedDate = userDateTime.format('dddd, MMMM Do, YYYY');
      formattedTime = userDateTime.format('h:mm A z');
      endTime = moment(userDateTime).add(duration, 'minutes').format('h:mm A z'); // Clone to avoid mutation
      calendarStartTime = userDateTime.utc().format('YYYYMMDDTHHmmss');
      calendarEndTime = moment(userDateTime).add(duration, 'minutes').utc().format('YYYYMMDDTHHmmss'); // Clone

      // Enhanced timezone information for better clarity
      utcTime = userDateTime.utc().format('h:mm A') + ' UTC';
      timezoneName = timezone === 'UTC' ? 'UTC' : userDateTime.format('z');

      // If timezone is not UTC, include UTC reference for international clarity
      if (timezone !== 'UTC') {
        formattedTime = `${userDateTime.format('h:mm A z')} (${utcTime})`;
        endTime = `${moment(userDateTime).add(duration, 'minutes').format('h:mm A z')} (${moment(userDateTime).add(duration, 'minutes').utc().format('h:mm A')} UTC)`;
      }
    } else {
      // Fallback to scheduledAt
      const scheduleDateTime = moment(scheduledAt).tz(timezone);
      formattedDate = scheduleDateTime.format('dddd, MMMM Do, YYYY');
      formattedTime = scheduleDateTime.format('h:mm A z');
      endTime = moment(scheduleDateTime).add(duration, 'minutes').format('h:mm A z'); // Clone to avoid mutation
      calendarStartTime = scheduleDateTime.utc().format('YYYYMMDDTHHmmss');
      calendarEndTime = moment(scheduleDateTime).add(duration, 'minutes').utc().format('YYYYMMDDTHHmmss'); // Clone

      // Enhanced timezone information for better clarity
      utcTime = scheduleDateTime.utc().format('h:mm A') + ' UTC';
      timezoneName = timezone === 'UTC' ? 'UTC' : scheduleDateTime.format('z');

      // If timezone is not UTC, include UTC reference for international clarity
      if (timezone !== 'UTC') {
        formattedTime = `${scheduleDateTime.format('h:mm A z')} (${utcTime})`;
        endTime = `${moment(scheduleDateTime).add(duration, 'minutes').format('h:mm A z')} (${moment(scheduleDateTime).add(duration, 'minutes').utc().format('h:mm A')} UTC)`;
      }
    }

    // � CRITICAL FIX: Check for meeting link in multiple possible fields
    let finalMeetingLink = meetingLink;
    if (!finalMeetingLink) {
      // Check other possible field names where meeting link might be stored
      finalMeetingLink = processedEventData.meetUrl ||
        processedEventData.joinUrl ||
        processedEventData.zoomLink ||
        processedEventData.meeting_url ||
        processedEventData.zoom_meeting_url;

      if (finalMeetingLink) {
        console.log('🔍 DEBUG: Found meeting link in alternative field:', finalMeetingLink);
      } else {
        console.log('❌ DEBUG: NO meeting link found in any field');
        console.log('🔍 DEBUG: Available fields in eventData:', Object.keys(processedEventData));
      }
    }

    // �📅 ENHANCED OUTLOOK CALENDAR INVITATION INTEGRATION - SUPPORTS BOTH ZOOM & GOOGLE MEET
    let calendarInvitation = null;
    let icsAttachment = null;

    try {
      console.log('📅 Creating Calendar Event invitation...');

      // 🔍 ENHANCED MEETING TYPE DETECTION
      let meetingType = 'Virtual Meeting';
      let isZoomMeeting = false;
      let isGoogleMeeting = false;
      let zoomMeeting = null;
      let googleMeeting = null;

      if (finalMeetingLink) {
        if (finalMeetingLink.includes('zoom.us') || finalMeetingLink.includes('zoom.com')) {
          meetingType = 'Zoom Meeting';
          isZoomMeeting = true;

          // Extract Zoom meeting details from URL if possible
          const zoomIdMatch = finalMeetingLink.match(/\/j\/(\d+)/);
          const zoomPasswordMatch = finalMeetingLink.match(/pwd=([^&]+)/);

          zoomMeeting = {
            join_url: finalMeetingLink,
            id: zoomIdMatch ? zoomIdMatch[1] : null,
            password: zoomPasswordMatch ? decodeURIComponent(zoomPasswordMatch[1]) : null
          };

          console.log('📹 Detected Zoom meeting for calendar event integration');
        } else if (finalMeetingLink.includes('meet.google.com')) {
          meetingType = 'Google Meet';
          isGoogleMeeting = true;

          googleMeeting = {
            hangoutLink: finalMeetingLink
          };

          console.log('📹 Detected Google Meet for calendar event integration');
        }
      }

      // Prepare event data for Calendar with enhanced meeting detection
      const calendarEventData = {
        summary: eventTitle,
        description: `Calendar Event with ${hostName}${finalMeetingLink ? `\n\nJoin ${meetingType}: ${finalMeetingLink}` : ''}${notes ? '\n\nNotes: ' + notes : ''}`,
        startDateTime: date && time ?
          moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone).toISOString() :
          moment(scheduledAt).toISOString(),
        duration: duration,
        timezone: timezone,
        organizer: {
          name: hostName,
          email: process.env.ORGANIZER_EMAIL || process.env.EMAIL_FROM
        },
        attendees: [
          {
            name: guestName,
            email: guestEmail
          }
        ],
        meetingUrl: finalMeetingLink,
        meetingType: meetingType,
        // 🎯 CRITICAL: Pass the correct meeting objects based on type
        ...(isZoomMeeting && zoomMeeting && { zoomMeeting: zoomMeeting }),
        ...(isGoogleMeeting && googleMeeting && { googleMeeting: googleMeeting })
      };

      console.log(`📅 Creating calendar event invitation for ${meetingType}...`);

      // First try Outlook Calendar integration for proper calendar invitations
      try {
        console.log('📅 Trying Outlook Calendar invitation service first...');
        calendarInvitation = await this.outlookCalendarService.createCalendarEventWithZoomAndNotifications(calendarEventData);

        if (calendarInvitation.success) {
          console.log('📅 ✅ Outlook Calendar event invitation created successfully');
          console.log(`📅 Event ID: ${calendarInvitation.eventId}`);
          console.log(`📅 Integration Method: ${calendarInvitation.method || 'standard'}`);
          console.log(`📅 Invitations sent to ${calendarInvitation.attendeeCount} attendees`);

          if (calendarInvitation.outlookCalendarNotifications) {
            console.log('🔔 ✅ Outlook Calendar notifications guaranteed for all attendees');
          }

          // SUCCESS: Don't use ICS attachment when Outlook succeeds
          icsAttachment = null;

          // Log success message for troubleshooting
          console.log('🎉 SUCCESS: Direct Outlook integration working - No ICS attachment needed!');
        } else {
          // Handle different failure scenarios
          if (calendarInvitation.requiresICS) {
            console.log(`📅 ⚠️ Outlook Calendar requires fallback: ${calendarInvitation.message}`);

            // Show detailed solutions if available
            if (calendarInvitation.suggested_solutions) {
              console.log('💡 Suggested solutions:');
              calendarInvitation.suggested_solutions.forEach((solution, index) => {
                console.log(`   ${index + 1}. ${solution}`);
              });
            }

            // Try Google Calendar as fallback before using ICS
            console.log('🔄 Attempting Google Calendar integration as fallback...');
            try {
              calendarInvitation = await this.googleCalendarService.createEventWithGuaranteedNotifications(calendarEventData);

              if (calendarInvitation.success) {
                console.log('📅 ✅ Google Calendar event invitation created as fallback');
                console.log(`📅 Event ID: ${calendarInvitation.eventId}`);
                console.log(`📅 Invitations sent to ${calendarInvitation.attendeeCount} attendees`);
                icsAttachment = null; // No ICS needed if Google Calendar works
              } else {
                // Both Outlook and Google failed - use ICS
                if (calendarInvitation.icsAttachment) {
                  console.log('📅 ⚠️ Both Outlook and Google Calendar failed, using ICS attachment fallback...');
                  icsAttachment = calendarInvitation.icsAttachment;
                }
              }
            } catch (googleFallbackError) {
              console.warn('📅 ⚠️ Google Calendar fallback also failed:', googleFallbackError.message);
              // Use ICS as final fallback
              if (calendarInvitation.icsAttachment) {
                icsAttachment = calendarInvitation.icsAttachment;
                console.log('📅 ⚠️ Using ICS attachment as final fallback');
              }
            }
          } else {
            // Other type of failure - try Google Calendar
            console.log('📅 ⚠️ Outlook Calendar invitation failed, trying Google Calendar as fallback...');
            calendarInvitation = await this.googleCalendarService.createEventWithGuaranteedNotifications(calendarEventData);

            if (calendarInvitation.success) {
              console.log('📅 ✅ Google Calendar event invitation created successfully');
              console.log(`📅 Event ID: ${calendarInvitation.eventId}`);
              console.log(`📅 Invitations sent to ${calendarInvitation.attendeeCount} attendees`);

              // 🔔 ENHANCED: Verify Google Calendar notifications
              if (calendarInvitation.notificationsVerified) {
                console.log('🔔 ✅ Google Calendar notifications verified and sent');
              }
              if (calendarInvitation.googleCalendarNotifications) {
                console.log('🔔 ✅ Google Calendar notifications guaranteed for all attendees');
              }
            }
          }
        }
      } catch (outlookError) {
        console.warn('📅 ⚠️ Outlook Calendar invitation failed:', outlookError.message);

        // Fall back to Google Calendar if Outlook fails
        try {
          calendarInvitation = await this.googleCalendarService.createEventWithGuaranteedNotifications(calendarEventData);

          if (calendarInvitation.success) {
            console.log('📅 ✅ Google Calendar event invitation created successfully as fallback');
            console.log(`📅 Event ID: ${calendarInvitation.eventId}`);
            console.log(`📅 Invitations sent to ${calendarInvitation.attendeeCount} attendees`);
          }
        } catch (googleError) {
          console.warn('📅 ⚠️ Google Calendar event invitation failed as fallback:', googleError.message);
        }
      }      // Only use ICS attachment if both Outlook and Google Calendar fail
      if (!calendarInvitation?.success && calendarInvitation?.icsAttachment) {
        icsAttachment = calendarInvitation.icsAttachment;
        console.log('📅 ⚠️ Using ICS attachment fallback for calendar event invitation');
      }
    } catch (calendarError) {
      console.warn('📅 ⚠️ Calendar event invitation failed:', calendarError.message);
      // Continue with email without calendar invitation
    }

    const header = this.getEmailHeader(
      '📅 Calendar Event Created!',
      'Your calendar event has been successfully scheduled'
    );

    // Build event details using Outlook-compatible helper methods
    let eventDetails = this.createDetailRow('📅', `<span style="font-weight: 600; color: #2d3748;">${formattedDate}</span>`, true);
    eventDetails += this.createDetailRow('🕐', `<span style="font-weight: 600; color: #2d3748;">${formattedTime} - ${endTime}</span>`, true);
    eventDetails += this.createDetailRow('⏱️', `<span style="font-weight: 600; color: #2d3748;">${duration} minutes</span>`, true);

    // Add timezone information if not UTC for better clarity
    if (timezone !== 'UTC') {
      eventDetails += this.createDetailRow('🌍', `<span style="font-weight: 600; color: #2d3748;">Timezone: ${timezone}</span>`, true);
    }

    eventDetails += this.createDetailRow('👤', `Organizer: <span style="font-weight: 600; color: #2d3748;">${hostName}</span>`, true);

    // Enhanced Zoom meeting link display
    console.log('🔍 DEBUG: Processing meetingLink:', meetingLink, 'Type:', typeof meetingLink);

    if (finalMeetingLink) {
      console.log('✅ DEBUG: finalMeetingLink exists, processing...', finalMeetingLink);
      if (finalMeetingLink.includes('zoom.us') || finalMeetingLink.includes('zoom.com')) {
        console.log('✅ DEBUG: Detected Zoom meeting, adding to eventDetails');
        // Special formatting for Zoom meetings
        eventDetails += this.createDetailRow('🎥', `<strong>Zoom Meeting:</strong> <a href="${finalMeetingLink}" style="color: #667eea; text-decoration: none; font-weight: 600;" target="_blank">${finalMeetingLink}</a>`, true);

        // Extract and display Zoom meeting ID if available
        const zoomIdMatch = finalMeetingLink.match(/\/j\/(\d+)/);
        if (zoomIdMatch) {
          eventDetails += this.createDetailRow('🆔', `<strong>Meeting ID:</strong> <span style="font-weight: 600; color: #2d3748;">${zoomIdMatch[1]}</span>`, true);
        }

        // Extract and display Zoom password if available
        const zoomPasswordMatch = finalMeetingLink.match(/pwd=([^&]+)/);
        if (zoomPasswordMatch) {
          const password = decodeURIComponent(zoomPasswordMatch[1]);
          eventDetails += this.createDetailRow('🔑', `<strong>Meeting Password:</strong> <span style="font-weight: 600; color: #2d3748;">${password}</span>`, true);
        }
      } else if (finalMeetingLink.includes('meet.google.com')) {
        // Special formatting for Google Meet
        eventDetails += this.createDetailRow('📹', `<strong>Google Meet:</strong> <a href="${finalMeetingLink}" style="color: #667eea; text-decoration: none; font-weight: 600;" target="_blank">${finalMeetingLink}</a>`, true);
      } else {
        // Generic meeting link
        eventDetails += this.createDetailRow('🔗', `<strong>Join Event:</strong> <a href="${finalMeetingLink}" style="color: #667eea; text-decoration: none; font-weight: 600;" target="_blank">Join Meeting Link</a>`, true);
      }
    } else {
      console.log('❌ DEBUG: No meeting link found - this explains why Zoom link is missing from email');
    }

    // Create enhanced meeting link section if Zoom meeting exists
    let meetingLinkSection = '';
    if (finalMeetingLink && (finalMeetingLink.includes('zoom.us') || finalMeetingLink.includes('zoom.com'))) {
      meetingLinkSection = `
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 12px; padding: 25px; margin: 25px 0; text-align: center; box-shadow: 0 8px 25px rgba(102, 126, 234, 0.3);">
          <h3 style="color: white; margin: 0 0 15px 0; font-size: 20px; font-weight: 700;">🎥 Zoom Meeting Details</h3>
          <div style="background: rgba(255, 255, 255, 0.95); border-radius: 8px; padding: 20px; margin: 15px 0;">
            <p style="color: #2d3748; font-size: 16px; margin: 0 0 10px 0; font-weight: 600;">Meeting Link:</p>
            <a href="${finalMeetingLink}" style="color: #2b6cb0; text-decoration: none; font-weight: 600; font-size: 16px; word-break: break-all;" target="_blank">${finalMeetingLink}</a>
          </div>
          <p style="color: rgba(255, 255, 255, 0.9); font-size: 14px; margin: 15px 0 0 0;">Click the link above or use the button below to join your meeting</p>
        </div>
      `;
    }

    const content = `
            <p style="color: #4a5568; font-size: 16px; line-height: 1.5; margin: 0 0 15px 0;">Hi <span style="font-weight: 600; color: #2d3748;">${guestName}</span>,</p>
            <p style="color: #4a5568; font-size: 16px; line-height: 1.5; margin: 0 0 25px 0;">Great news! Your calendar event with <strong>${hostName}</strong> has been created. Here are the details:</p>
            
            ${this.createCard(eventTitle, eventDetails)}
            
            ${meetingLinkSection}
            
            <div style="text-align: center; margin: 30px 0;">
              ${finalMeetingLink ?
        (finalMeetingLink.includes('zoom.us') || finalMeetingLink.includes('zoom.com')) ?
          this.createButton(finalMeetingLink, '🎥 Join Zoom Meeting') :
          finalMeetingLink.includes('meet.google.com') ?
            this.createButton(finalMeetingLink, '📹 Join Google Meet') :
            this.createButton(finalMeetingLink, '🎥 Join Event')
        : ''
      }
              ${this.createButton(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(eventTitle)}&dates=${calendarStartTime}Z/${calendarEndTime}Z&details=${encodeURIComponent(`Calendar Event with ${hostName}${finalMeetingLink ? '\n\nJoin: ' + finalMeetingLink : ''}`)}`, '📅 Add to Google Calendar', true)}
            </div>`;

    // DEBUG: Log the final content HTML to verify meeting link is included
    console.log('🔍 DEBUG: Final email content includes meetingLink?', content.includes('Zoom Meeting') || content.includes('Join Zoom Meeting'));
    console.log('🔍 DEBUG: Meeting link button HTML:', finalMeetingLink ? (finalMeetingLink.includes('zoom.us') ? 'Zoom button created' : 'Other meeting button created') : 'No meeting button');

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      // Prepare email options
      const emailOptions = {
        to: guestEmail,
        subject: `Calendar Event Invitation: ${eventTitle} with ${hostName}`,
        html: html
      };

      // Add ICS attachment if available
      if (icsAttachment) {
        emailOptions.attachments = [
          {
            filename: icsAttachment.filename,
            content: icsAttachment.content,
            contentType: icsAttachment.contentType
          }
        ];
        console.log('📎 ICS calendar attachment added to event invitation email');
      }

      await this.sendEmail(
        guestEmail,
        emailOptions.subject,
        html,
        emailOptions.attachments
      );

      console.log(`✅ Calendar event invitation email sent to ${guestEmail}`);
      if (calendarInvitation && calendarInvitation.success) {
        console.log(`📅 Calendar invitation automatically sent`);
      } else if (icsAttachment) {
        console.log(`📎 ICS calendar attachment included`);
      }
      return true;
    } catch (error) {
      console.error(`❌ Failed to send calendar event invitation email:`, error);
      throw error;
    }
  }

  // Calendar event notification email for organizers
  async sendCalendarEventNotification(eventData) {
    const {
      organizerEmail,
      organizerName,
      hostEmail = organizerEmail,
      hostName = organizerName,
      guestName,
      guestEmail,
      eventTitle,
      scheduledAt,
      duration,
      meetingLink,
      additionalLinks = [],
      notes,
      timezone = 'UTC'
    } = eventData;

    const moment = require('moment-timezone');
    const scheduleDateTime = moment(scheduledAt).tz(timezone);
    const formattedDate = scheduleDateTime.format('dddd, MMMM Do, YYYY');

    // Enhanced timezone formatting for host notifications
    let formattedTime = scheduleDateTime.format('h:mm A z');
    let endTime = moment(scheduleDateTime).add(duration, 'minutes').format('h:mm A z');

    // If timezone is not UTC, include UTC reference for host's convenience
    if (timezone !== 'UTC') {
      const utcTime = scheduleDateTime.utc().format('h:mm A') + ' UTC';
      const utcEndTime = moment(scheduleDateTime).add(duration, 'minutes').utc().format('h:mm A') + ' UTC';
      formattedTime = `${formattedTime} (${utcTime})`;
      endTime = `${endTime} (${utcEndTime})`;
    }

    // 📅 ENHANCED OUTLOOK CALENDAR INVITATION FOR ORGANIZER - SUPPORTS BOTH ZOOM & GOOGLE MEET
    let organizerCalendarInvitation = null;
    let organizerIcsAttachment = null;

    try {
      console.log('📅 Creating Calendar invitation for organizer...');

      // 🔍 ENHANCED MEETING TYPE DETECTION FOR ORGANIZER
      let meetingType = 'Virtual Meeting';
      let isZoomMeeting = false;
      let isGoogleMeeting = false;
      let zoomMeeting = null;
      let googleMeeting = null;

      if (meetingLink) {
        if (meetingLink.includes('zoom.us') || meetingLink.includes('zoom.com')) {
          meetingType = 'Zoom Meeting';
          isZoomMeeting = true;

          // Extract Zoom meeting details from URL if possible
          const zoomIdMatch = meetingLink.match(/\/j\/(\d+)/);
          const zoomPasswordMatch = meetingLink.match(/pwd=([^&]+)/);

          zoomMeeting = {
            join_url: meetingLink,
            id: zoomIdMatch ? zoomIdMatch[1] : null,
            password: zoomPasswordMatch ? decodeURIComponent(zoomPasswordMatch[1]) : null
          };

          console.log('📹 Detected Zoom meeting for organizer calendar integration');
        } else if (meetingLink.includes('meet.google.com')) {
          meetingType = 'Google Meet';
          isGoogleMeeting = true;

          googleMeeting = {
            hangoutLink: meetingLink
          };

          console.log('📹 Detected Google Meet for organizer calendar integration');
        }
      }

      // Prepare event data for organizer's Calendar with enhanced meeting detection
      const organizerEventData = {
        summary: eventTitle,
        description: `Calendar Event with ${guestName} (${guestEmail})${meetingLink ? `\n\nJoin ${meetingType}: ${meetingLink}` : ''}${notes ? '\n\nGuest Notes: ' + notes : ''}`,
        startDateTime: scheduleDateTime.toISOString(),
        duration: duration,
        timezone: timezone,
        organizer: {
          name: hostName,
          email: hostEmail || process.env.ORGANIZER_EMAIL || process.env.EMAIL_FROM
        },
        attendees: [
          {
            name: guestName,
            email: guestEmail
          }
        ],
        meetingUrl: meetingLink,
        meetingType: meetingType,
        ...(isZoomMeeting && zoomMeeting && { zoomMeeting: zoomMeeting }),
        ...(isGoogleMeeting && googleMeeting && { googleMeeting: googleMeeting })
      };

      console.log(`📅 Creating organizer calendar event for ${meetingType}...`);

      // First try Outlook Calendar for organizer with proper meeting type data
      try {
        organizerCalendarInvitation = await this.outlookCalendarService.createCalendarEventWithZoomAndNotifications(organizerEventData);

        if (organizerCalendarInvitation.success) {
          console.log('📅 ✅ Outlook Calendar event created for organizer');
          console.log(`📅 Event ID: ${organizerCalendarInvitation.eventId}`);

          if (organizerCalendarInvitation.outlookCalendarNotifications) {
            console.log('🔔 ✅ Outlook Calendar notifications sent to organizer');
          }

          // SUCCESS: Don't use ICS attachment when Outlook succeeds
          organizerIcsAttachment = null;
        } else {
          // Only use ICS attachment if Outlook completely fails
          if (organizerCalendarInvitation.icsAttachment) {
            console.log('📅 ⚠️ Outlook Calendar for organizer failed, using ICS attachment fallback...');
            organizerIcsAttachment = organizerCalendarInvitation.icsAttachment;
          } else {
            // Fall back to Google Calendar if Outlook fails
            organizerCalendarInvitation = await this.googleCalendarService.createEventWithGuaranteedNotifications(organizerEventData);
            if (organizerCalendarInvitation.success) {
              console.log('📅 ✅ Google Calendar event created for organizer as fallback');
            }
          }
        }
      } catch (organizerCalendarError) {
        console.warn('📅 ⚠️ Organizer Outlook Calendar failed:', organizerCalendarError.message);

        // Fall back to Google Calendar if Outlook fails
        try {
          organizerCalendarInvitation = await this.googleCalendarService.createEventWithGuaranteedNotifications(organizerEventData);
          if (organizerCalendarInvitation.success) {
            console.log('📅 ✅ Google Calendar event created for organizer as fallback');
          }
        } catch (googleFallbackError) {
          console.warn('📅 ⚠️ Google Calendar fallback also failed:', googleFallbackError.message);
        }
      }

      // Only use ICS attachment if both Outlook and Google Calendar fail
      if (!organizerCalendarInvitation?.success && organizerCalendarInvitation?.icsAttachment) {
        organizerIcsAttachment = organizerCalendarInvitation.icsAttachment;
        console.log('📅 ⚠️ Using ICS attachment fallback for organizer calendar event');
      }
    } catch (calendarError) {
      console.warn('📅 ⚠️ Organizer calendar event creation failed:', calendarError.message);
    }

    const header = this.getEmailHeader(
      '🗓️ New Calendar Event Created!',
      `${guestName} has joined your calendar event`
    );

    // Build event details using Outlook-compatible helper methods
    let eventDetails = this.createDetailRow('📅', `<span style="font-weight: 600; color: #2d3748;">${formattedDate}</span>`, true);
    eventDetails += this.createDetailRow('🕐', `<span style="font-weight: 600; color: #2d3748;">${formattedTime} - ${endTime}</span>`, true);
    eventDetails += this.createDetailRow('⏱️', `<span style="font-weight: 600; color: #2d3748;">${duration} minutes</span>`, true);

    // Add timezone information for host notifications if not UTC
    if (timezone !== 'UTC') {
      eventDetails += this.createDetailRow('🌍', `<span style="font-weight: 600; color: #2d3748;">Timezone: ${timezone}</span>`, true);
    }

    // Enhanced Zoom meeting link display for organizer
    if (meetingLink) {
      if (meetingLink.includes('zoom.us') || meetingLink.includes('zoom.com')) {
        // Special formatting for Zoom meetings
        eventDetails += this.createDetailRow('🎥', `<strong>Zoom Meeting:</strong> <a href="${meetingLink}" style="color: #667eea; text-decoration: none; font-weight: 600;" target="_blank">${meetingLink}</a>`, true);

        // Extract and display Zoom meeting ID if available
        const zoomIdMatch = meetingLink.match(/\/j\/(\d+)/);
        if (zoomIdMatch) {
          eventDetails += this.createDetailRow('🆔', `<strong>Meeting ID:</strong> <span style="font-weight: 600; color: #2d3748;">${zoomIdMatch[1]}</span>`, true);
        }

        // Extract and display Zoom password if available
        const zoomPasswordMatch = meetingLink.match(/pwd=([^&]+)/);
        if (zoomPasswordMatch) {
          const password = decodeURIComponent(zoomPasswordMatch[1]);
          eventDetails += this.createDetailRow('🔐', `<strong>Meeting Password:</strong> <span style="font-weight: 600; color: #2d3748;">${password}</span>`, true);
        }
      } else if (meetingLink.includes('meet.google.com')) {
        // Special formatting for Google Meet
        eventDetails += this.createDetailRow('�', `<strong>Google Meet:</strong> <a href="${meetingLink}" style="color: #667eea; text-decoration: none; font-weight: 600;" target="_blank">${meetingLink}</a>`, true);
      } else {
        // Generic meeting link
        eventDetails += this.createDetailRow('🔗', `<strong>Join Event:</strong> <a href="${meetingLink}" style="color: #667eea; text-decoration: none; font-weight: 600;" target="_blank">Join Meeting Link</a>`, true);
      }
    }

    // Build guest information using Outlook-compatible helper methods
    let guestDetails = this.createDetailRow('👤', `<strong>Name:</strong> ${guestName}`);
    guestDetails += this.createDetailRow('📧', `<strong>Email:</strong> ${guestEmail}`);
    if (notes) {
      guestDetails += this.createDetailRow('📝', `<strong>Notes:</strong> ${notes}`);
    }

    const content = `
            <p style="color: #4a5568; font-size: 16px; line-height: 1.5; margin: 0 0 15px 0;">Hi <span style="font-weight: 600; color: #2d3748;">${hostName}</span>,</p>
            <p style="color: #4a5568; font-size: 16px; line-height: 1.5; margin: 0 0 25px 0;">A new calendar event has been created with <strong>${guestName}</strong>. Here are the details:</p>
            
            ${this.createCard(eventTitle, eventDetails)}
            
            ${this.createCard('👤 Participant Information', guestDetails)}
            
            <div style="text-align: center; margin: 30px 0;">
              ${meetingLink ?
        (meetingLink.includes('zoom.us') || meetingLink.includes('zoom.com')) ?
          this.createButton(meetingLink, '🎥 Join Zoom Meeting') :
          meetingLink.includes('meet.google.com') ?
            this.createButton(meetingLink, '📹 Join Google Meet') :
            this.createButton(meetingLink, '🎥 Join Event')
        : ''
      }
              ${this.createButton(`mailto:${guestEmail}?subject=Re: ${eventTitle}`, '📧 Contact Participant', true)}
            </div>
            
            <hr style="height: 1px; background-color: #e2e8f0; margin: 30px 0; border: none;">
            
            <h4 style="color: #2d3748; font-size: 18px; font-weight: 600; margin: 0 0 15px 0;">Event Summary:</h4>
            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
              <tr>
                <td style="color: #4a5568; font-size: 16px; line-height: 1.6; padding: 0;">
                  • <strong>Event:</strong> ${eventTitle}<br>
                  • <strong>Participant:</strong> ${guestName} (${guestEmail})<br>
                  • <strong>Duration:</strong> ${duration} minutes<br>
                  • <strong>Date & Time:</strong> ${formattedTime} on ${formattedDate}<br>
                  • <strong>Calendar:</strong> Event details included in this notification
                </td>
              </tr>
            </table>
            
            <p style="margin: 25px 0 10px 0; color: #4a5568; font-size: 16px; line-height: 1.5;">Looking forward to your calendar event!</p>
            <p style="margin: 0; color: #718096; font-size: 14px; line-height: 1.5;"><em>This is an automated notification from Calendit.ai</em></p>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      // Prepare email options
      const emailOptions = {
        to: hostEmail || organizerEmail,
        subject: `New Calendar Event Created: ${eventTitle} with ${guestName}`,
        html: html
      };

      // Add ICS attachment if available
      if (organizerIcsAttachment) {
        emailOptions.attachments = [
          {
            filename: organizerIcsAttachment.filename,
            content: organizerIcsAttachment.content,
            contentType: organizerIcsAttachment.contentType
          }
        ];
        console.log('📎 ICS calendar attachment added to organizer notification email');
      }

      await this.sendEmail(
        hostEmail || organizerEmail,
        emailOptions.subject,
        html,
        emailOptions.attachments
      );

      console.log(`✅ Calendar event notification email sent to ${hostEmail || organizerEmail}`);
      if (organizerCalendarInvitation && organizerCalendarInvitation.success) {
        console.log(`📅 Organizer calendar event automatically created`);
      } else if (organizerIcsAttachment) {
        console.log(`📎 ICS calendar attachment included for organizer`);
      }
      return true;
    } catch (error) {
      console.error(`❌ Failed to send calendar event notification email:`, error);
      throw error;
    }
  }

  // Combined method to send both calendar event invitation and notification
  async sendCalendarEventInvitationWithNotification(eventData) {
    try {
      console.log('📧📅 Sending calendar event invitation with notification...');

      // Send invitation to the guest/attendee
      await this.sendCalendarEventInvitation(eventData);

      // Send notification to the organizer/host
      await this.sendCalendarEventNotification(eventData);

      console.log('✅ Calendar event invitation and notification sent successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to send calendar event invitation with notification:', error);
      throw error;
    }
  }

  // Send email notification for event updates with professional design
  async sendEventUpdateNotification({ recipientEmail, recipientName, eventData, changes, organizerName, isOrganizer = false }) {
    if (!this.transporter) {
      console.warn('⚠️ Email service not configured. Skipping event update notification.');
      return { success: false, message: 'Email service not configured' };
    }

    try {
      const changesHtml = this.formatChangesForEmail(changes);
      const eventDateTime = `${eventData.date} at ${eventData.time}`;
      const locationInfo = eventData.location?.details || eventData.location?.type || 'TBD';

      // Professional email template optimized for all email clients including Outlook
      const html = `
        <!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
        <html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
        <head>
          <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
          <meta name="x-apple-disable-message-reformatting">
          <title>Event Updated - Calendit.ai</title>
          <!--[if mso]>
          <noscript>
            <xml>
              <o:OfficeDocumentSettings>
                <o:PixelsPerInch>96</o:PixelsPerInch>
              </o:OfficeDocumentSettings>
            </xml>
          </noscript>
          <![endif]-->
          <!--[if gte mso 9]>
          <style type="text/css">
            table {border-collapse: collapse;}
          </style>
          <![endif]-->
          <style type="text/css">
            /* Outlook-specific styles */
            .ExternalClass {width:100%;}
            .ExternalClass, .ExternalClass p, .ExternalClass span, .ExternalClass font, .ExternalClass td, .ExternalClass div {line-height: 100%;}
            body {-webkit-text-size-adjust:100%; -ms-text-size-adjust:100%;}
            table, td {border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt;}
            img {-ms-interpolation-mode:bicubic;}
            
            /* Reset styles */
            body {margin:0; padding:0; width:100% !important; min-width: 100%; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; font-family: Arial, sans-serif;}
            table {border-collapse:collapse;}
            img {outline:none; text-decoration:none; -ms-interpolation-mode: bicubic;}
            a img {border:none;}
            
            /* Responsive styles */
            @media only screen and (max-width: 480px) {
              .mobile-center {text-align: center !important;}
              .mobile-full-width {width: 100% !important;}
              .mobile-padding {padding: 15px !important;}
              .mobile-font-size {font-size: 24px !important;}
            }
          </style>
        </head>
        <body style="margin:0; padding:0; background-color:#f8fafc; font-family: Arial, sans-serif;">
          
          <!-- Outer Table for Outlook compatibility -->
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color:#f8fafc;">
            <tr>
              <td align="center" valign="top" style="padding: 20px;">
                
                <!-- Main Email Container -->
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="600" style="width:600px; max-width:600px; background-color:#ffffff; border: 1px solid #e2e8f0;">
                  
                  <!-- Header Section -->
                  <tr>
                    <td align="center" style="background-color:#667eea; padding: 30px 20px;">
                      <!--[if gte mso 9]>
                      <table align="center" border="0" cellspacing="0" cellpadding="0" width="560">
                      <tr>
                      <td align="center" valign="top" width="560">
                      <![endif]-->
                      
                      <!-- Header Icon using table for Outlook compatibility -->
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                        <tr>
                          <td style="width:60px; height:60px; background-color:#ffffff; border-radius:12px; text-align:center; vertical-align:middle; opacity:0.9;">
                            <span style="color:#667eea; font-size:24px; font-weight:bold;">📅</span>
                          </td>
                        </tr>
                      </table>
                      
                      <!-- Header Title -->
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 20px auto 0;">
                        <tr>
                          <td style="text-align:center;">
                            <h1 style="color:#ffffff; font-size:28px; font-weight:bold; margin:0; font-family: Arial, sans-serif; line-height:1.2;">
                              ${isOrganizer ? 'Event Updated' : 'Meeting Updated'}
                            </h1>
                            <p style="color:#ffffff; font-size:16px; margin:8px 0 0 0; font-family: Arial, sans-serif; opacity:0.9;">
                              ${isOrganizer ? 'Your event has been successfully updated' : 'The meeting details have been changed'}
                            </p>
                          </td>
                        </tr>
                      </table>
                      
                      <!--[if gte mso 9]>
                      </td>
                      </tr>
                      </table>
                      <![endif]-->
                    </td>
                  </tr>
                  
                  
                  <!-- Main Content Section -->
                  <tr>
                    <td style="padding: 30px 25px; background-color:#ffffff;">
                      <!--[if gte mso 9]>
                      <table align="center" border="0" cellspacing="0" cellpadding="0" width="550">
                      <tr>
                      <td align="left" valign="top" width="550">
                      <![endif]-->
                      
                      <!-- Greeting Section -->
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                        <tr>
                          <td style="padding-bottom: 25px;">
                            <h2 style="color:#2d3748; font-size:20px; font-weight:bold; margin:0 0 12px 0; font-family: Arial, sans-serif;">
                              Hello ${safeValue(recipientName)}! 👋
                            </h2>
                            <p style="color:#4a5568; font-size:16px; line-height:1.5; margin:0; font-family: Arial, sans-serif;">
                              ${isOrganizer
          ? `Your event "<strong style="color:#667eea;">${safeValue(eventData.title)}</strong>" has been successfully updated with the changes you made.`
          : `<strong style="color:#667eea;">${safeValue(organizerName)}</strong> has updated the details for your upcoming meeting: "<strong style="color:#667eea;">${safeValue(eventData.title)}</strong>"`
        }
                            </p>
                          </td>
                        </tr>
                      </table>

                      <!-- Event Details Card -->
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 25px;">
                        <tr>
                          <td style="background-color:#f7fafc; border: 1px solid #e2e8f0; padding: 25px;">
                            
                            <!-- Card Header -->
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                              <tr>
                                <td style="padding-bottom: 20px;">
                                  <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                    <tr>
                                      <td style="width:32px; height:32px; background-color:#667eea; text-align:center; vertical-align:middle; margin-right:12px;">
                                        <span style="color:#ffffff; font-size:16px;">📅</span>
                                      </td>
                                      <td style="vertical-align:middle; padding-left:12px;">
                                        <h3 style="color:#2d3748; font-size:18px; font-weight:bold; margin:0; font-family: Arial, sans-serif;">Meeting Information</h3>
                                      </td>
                                    </tr>
                                  </table>
                                </td>
                              </tr>
                            </table>
                            
                            <!-- Meeting Details Table -->
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-collapse:collapse;">
                              <tr>
                                <td style="padding:10px 0; border-bottom:1px solid #e2e8f0; vertical-align:top; width:30%;">
                                  <strong style="color:#667eea; font-size:13px; font-family: Arial, sans-serif;">📝 TITLE</strong>
                                </td>
                                <td style="padding:10px 0 10px 15px; border-bottom:1px solid #e2e8f0; color:#2d3748; font-size:15px; font-family: Arial, sans-serif;">
                                  ${safeValue(eventData.title)}
                                </td>
                              </tr>
                              <tr>
                                <td style="padding:10px 0; border-bottom:1px solid #e2e8f0; vertical-align:top;">
                                  <strong style="color:#667eea; font-size:13px; font-family: Arial, sans-serif;">🗓️ DATE & TIME</strong>
                                </td>
                                <td style="padding:10px 0 10px 15px; border-bottom:1px solid #e2e8f0; color:#2d3748; font-size:15px; font-family: Arial, sans-serif;">
                                  ${safeValue(eventDateTime)}
                                </td>
                              </tr>
                              <tr>
                                <td style="padding:10px 0; border-bottom:1px solid #e2e8f0; vertical-align:top;">
                                  <strong style="color:#667eea; font-size:13px; font-family: Arial, sans-serif;">⏱️ DURATION</strong>
                                </td>
                                <td style="padding:10px 0 10px 15px; border-bottom:1px solid #e2e8f0; color:#2d3748; font-size:15px; font-family: Arial, sans-serif;">
                                  ${safeValue(eventData.duration)} minutes
                                </td>
                              </tr>
                              <tr>
                                <td style="padding:10px 0; border-bottom:1px solid #e2e8f0; vertical-align:top;">
                                  <strong style="color:#667eea; font-size:13px; font-family: Arial, sans-serif;">📍 LOCATION</strong>
                                </td>
                                <td style="padding:10px 0 10px 15px; border-bottom:1px solid #e2e8f0; color:#2d3748; font-size:15px; font-family: Arial, sans-serif;">
                                  ${safeValue(locationInfo)}
                                </td>
                              </tr>
                              ${eventData.description ? `
                              <tr>
                                <td style="padding:10px 0; vertical-align:top;">
                                  <strong style="color:#667eea; font-size:13px; font-family: Arial, sans-serif;">📄 DESCRIPTION</strong>
                                </td>
                                <td style="padding:10px 0 10px 15px; color:#2d3748; font-size:15px; line-height:1.4; font-family: Arial, sans-serif;">
                                  ${safeValue(eventData.description)}
                                </td>
                              </tr>
                              ` : ''}
                            </table>
                          </td>
                        </tr>
                      </table>

                      ${changesHtml ? `
                      <!-- Changes Section -->
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 25px;">
                        <tr>
                          <td style="background-color:#fffbeb; border: 1px solid #fbbf24; border-left: 4px solid #f59e0b; padding: 25px;">
                            
                            <!-- Changes Header -->
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                              <tr>
                                <td style="padding-bottom: 15px;">
                                  <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                    <tr>
                                      <td style="width:32px; height:32px; background-color:#f59e0b; text-align:center; vertical-align:middle;">
                                        <span style="color:#ffffff; font-size:16px;">✏️</span>
                                      </td>
                                      <td style="vertical-align:middle; padding-left:12px;">
                                        <h3 style="color:#92400e; font-size:18px; font-weight:bold; margin:0; font-family: Arial, sans-serif;">What Changed</h3>
                                      </td>
                                    </tr>
                                  </table>
                                </td>
                              </tr>
                            </table>
                            
                            <!-- Changes Content -->
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                              <tr>
                                <td style="background-color:#ffffff; border: 1px solid #fbbf24; padding: 15px;">
                                  ${changesHtml}
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                      ` : ''}

                      <!-- Call to Action Section -->
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 25px;">
                        <tr>
                          <td style="background-color:#ecfdf5; border: 1px solid #a7f3d0; padding: 25px; text-align:center;">
                            
                            <!-- Success Icon -->
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto 15px;">
                              <tr>
                                <td style="width:50px; height:50px; background-color:#10b981; text-align:center; vertical-align:middle; border-radius:8px;">
                                  <span style="color:#ffffff; font-size:20px;">✅</span>
                                </td>
                              </tr>
                            </table>
                            
                            <!-- CTA Content -->
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                              <tr>
                                <td style="text-align:center;">
                                  <h3 style="color:#065f46; font-size:18px; font-weight:bold; margin:0 0 10px 0; font-family: Arial, sans-serif;">
                                    ${isOrganizer ? 'Update Confirmed' : 'Please Update Your Calendar'}
                                  </h3>
                                  <p style="color:#047857; font-size:15px; line-height:1.5; margin:0 0 15px 0; font-family: Arial, sans-serif;">
                                    ${isOrganizer
          ? 'Your event has been successfully updated. All attendees have been notified of the changes.'
          : 'Please make sure to update your calendar with these new details. An .ics calendar file is attached to this email for easy importing into your calendar application.'
        }
                                  </p>
                                  ${!isOrganizer ? `
                                  <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 15px auto 0;">
                                    <tr>
                                      <td style="background-color:#667eea; padding: 12px 24px; border-radius:4px;">
                                        <a href="mailto:${safeValue(organizerName)}" style="color:#ffffff; text-decoration:none; font-weight:bold; font-size:14px; font-family: Arial, sans-serif;">
                                          Contact Organizer
                                        </a>
                                      </td>
                                    </tr>
                                  </table>
                                  ` : ''}
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>

                      <!--[if gte mso 9]>
                      </td>
                      </tr>
                      </table>
                      <![endif]-->
                    </td>
                  </tr>
                  
                  <!-- Footer Section -->
                  <tr>
                    <td style="background-color:#ffffff; padding: 20px 25px; text-align:center; border-top: 1px solid #e2e8f0;">
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                        <tr>
                          <td style="text-align:center;">
                            <p style="color:#718096; font-size:14px; margin:0 0 8px 0; font-family: Arial, sans-serif;">
                              This is an automated notification from
                            </p>
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                              <tr>
                                <td style="width:20px; height:20px; background-color:#667eea; text-align:center; vertical-align:middle; margin-right:6px;">
                                  <span style="color:#ffffff; font-weight:bold; font-size:11px; font-family: Arial, sans-serif;">C</span>
                                </td>
                                <td style="vertical-align:middle; padding-left:6px;">
                                  <span style="color:#4a5568; font-weight:bold; font-size:16px; font-family: Arial, sans-serif;">Calendit.ai</span>
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `;

      // Generate ICS calendar file for the updated event
      let icsAttachment = null;
      try {
        const moment = require('moment-timezone');

        // Parse the event date and time
        const eventDate = eventData.date;
        const eventTime = eventData.time;
        const eventDuration = parseInt(eventData.duration) || 60;

        if (eventDate && eventTime) {
          // Create start and end times for the ICS file
          const startDateTime = moment(`${eventDate} ${eventTime}`, 'YYYY-MM-DD HH:mm').utc();
          const endDateTime = moment(startDateTime).add(eventDuration, 'minutes');

          // Format for ICS file (YYYYMMDDTHHMMSSZ)
          const startTimeICS = startDateTime.format('YYYYMMDDTHHmmss') + 'Z';
          const endTimeICS = endDateTime.format('YYYYMMDDTHHmmss') + 'Z';
          const createdTimeICS = moment().utc().format('YYYYMMDDTHHmmss') + 'Z';

          // Generate unique ID for the event
          const eventId = `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}@calendit.ai`;

          // Create ICS content
          const icsContent = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Calendit.ai//Event Update//EN',
            'CALSCALE:GREGORIAN',
            'METHOD:REQUEST',
            'BEGIN:VEVENT',
            `UID:${eventId}`,
            `DTSTART:${startTimeICS}`,
            `DTEND:${endTimeICS}`,
            `DTSTAMP:${createdTimeICS}`,
            `CREATED:${createdTimeICS}`,
            `LAST-MODIFIED:${createdTimeICS}`,
            `SUMMARY:${safeValue(eventData.title)}`,
            `DESCRIPTION:${safeValue(eventData.description || 'Event updated via Calendit.ai')}`,
            `LOCATION:${safeValue(locationInfo)}`,
            `ORGANIZER:CN=${safeValue(organizerName)}:MAILTO:${safeValue(organizerName)}`,
            `ATTENDEE:CN=${safeValue(recipientName)}:MAILTO:${recipientEmail}`,
            'STATUS:CONFIRMED',
            'SEQUENCE:1',
            'PRIORITY:5',
            'CLASS:PUBLIC',
            'TRANSP:OPAQUE',
            'BEGIN:VALARM',
            'TRIGGER:-PT15M',
            'ACTION:DISPLAY',
            'DESCRIPTION:Event reminder',
            'END:VALARM',
            'END:VEVENT',
            'END:VCALENDAR'
          ].join('\r\n');

          icsAttachment = {
            filename: `${eventData.title.replace(/[^a-zA-Z0-9]/g, '_')}_updated.ics`,
            content: Buffer.from(icsContent, 'utf-8'),
            contentType: 'text/calendar; charset=utf-8; method=REQUEST'
          };

          console.log(`📅 Generated ICS file for updated event: ${eventData.title}`);
        }
      } catch (icsError) {
        console.warn('⚠️ Failed to generate ICS file:', icsError.message);
        // Continue without ICS file
      }

      // Add ICS attachment section to email template if available
      let icsSection = '';
      if (icsAttachment) {
        icsSection = `
                      <!-- ICS Calendar File Section -->
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 25px;">
                        <tr>
                          <td style="background-color:#f0f8ff; border: 1px solid #3b82f6; border-left: 4px solid #2563eb; padding: 25px;">
                            
                            <!-- Calendar Header -->
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                              <tr>
                                <td style="padding-bottom: 15px;">
                                  <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                    <tr>
                                      <td style="width:32px; height:32px; background-color:#2563eb; text-align:center; vertical-align:middle;">
                                        <span style="color:#ffffff; font-size:16px;">📅</span>
                                      </td>
                                      <td style="vertical-align:middle; padding-left:12px;">
                                        <h3 style="color:#1e40af; font-size:18px; font-weight:bold; margin:0; font-family: Arial, sans-serif;">Calendar File Attached</h3>
                                      </td>
                                    </tr>
                                  </table>
                                </td>
                              </tr>
                            </table>
                            
                            <!-- Calendar Content -->
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                              <tr>
                                <td>
                                  <p style="color:#1e40af; font-size:15px; line-height:1.5; margin:0 0 10px 0; font-family: Arial, sans-serif;">
                                    📎 <strong>Calendar file attached:</strong> ${icsAttachment.filename}
                                  </p>
                                  <p style="color:#3730a3; font-size:14px; line-height:1.4; margin:0; font-family: Arial, sans-serif;">
                                    This .ics file contains the updated event details. You can import it directly into your calendar application (Outlook, Google Calendar, Apple Calendar, etc.) to automatically update the event.
                                  </p>
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
        `;
      }

      // Insert ICS section into the HTML before the call to action section
      const finalHtml = html.replace(
        '<!-- Call to Action Section -->',
        icsSection + '\n                      <!-- Call to Action Section -->'
      );

      const mailOptions = {
        from: EMAIL_FROM,
        to: recipientEmail,
        subject: `${isOrganizer ? '✅ Event Updated' : '📅 Meeting Updated'}: ${eventData.title}`,
        html: finalHtml
      };

      // Add ICS attachment if available
      if (icsAttachment) {
        mailOptions.attachments = [
          {
            filename: icsAttachment.filename,
            content: icsAttachment.content,
            contentType: icsAttachment.contentType
          }
        ];
        console.log(`📎 ICS calendar file attached to email: ${icsAttachment.filename}`);
      }

      await this.transporter.sendMail(mailOptions);
      console.log(`✅ Event update notification sent to ${recipientEmail} (${isOrganizer ? 'organizer' : 'attendee'})`);
      if (icsAttachment) {
        console.log(`📅 ICS calendar file included for automatic calendar update`);
      }
      return { success: true, message: 'Event update notification sent successfully' };

    } catch (error) {
      console.error('❌ Failed to send event update notification:', error);
      throw error;
    }
  }  // Send email notification for meeting type updates
  async sendMeetingTypeUpdateNotification({ recipientEmail, recipientName, meetingTypeData, changes }) {
    if (!this.transporter) {
      console.warn('⚠️ Email service not configured. Skipping meeting type update notification.');
      return { success: false, message: 'Email service not configured' };
    }

    try {
      const changesHtml = this.formatChangesForEmail(changes);

      const html = this.getEmailHeader('Meeting Type Updated', 'Your meeting type has been modified') + `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="padding: 40px 20px; text-align: center; background: linear-gradient(135deg, #28a745 0%, #20c997 100%);">
              <h1 style="color: white; font-size: 28px; font-weight: bold; margin: 0;">Meeting Type Updated</h1>
              <p style="color: rgba(255,255,255,0.9); font-size: 16px; margin: 10px 0 0 0;">Your meeting type has been successfully modified</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 40px 30px;">
              <div style="max-width: 600px; margin: 0 auto;">
                <p style="font-size: 16px; color: #333; margin-bottom: 20px;">Hello ${safeValue(recipientName)},</p>
                
                <p style="font-size: 16px; color: #333; margin-bottom: 25px;">
                  Your meeting type "<strong>${safeValue(meetingTypeData.name)}</strong>" has been successfully updated.
                </p>

                <div style="background: #f8f9fa; padding: 25px; border-radius: 8px; margin-bottom: 25px;">
                  <h3 style="color: #495057; font-size: 18px; margin-bottom: 15px;">Meeting Type Details</h3>
                  <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td style="padding: 8px 0; font-weight: bold; color: #495057;">Name:</td>
                      <td style="padding: 8px 0; color: #333;">${safeValue(meetingTypeData.name)}</td>
                    </tr>
                    <tr>
                      <td style="padding: 8px 0; font-weight: bold; color: #495057;">Duration:</td>
                      <td style="padding: 8px 0; color: #333;">${safeValue(meetingTypeData.duration)} minutes</td>
                    </tr>
                    ${meetingTypeData.description ? `
                    <tr>
                      <td style="padding: 8px 0; font-weight: bold; color: #495057;">Description:</td>
                      <td style="padding: 8px 0; color: #333;">${safeValue(meetingTypeData.description)}</td>
                    </tr>
                    ` : ''}
                    ${meetingTypeData.timezone ? `
                    <tr>
                      <td style="padding: 8px 0; font-weight: bold; color: #495057;">Timezone:</td>
                      <td style="padding: 8px 0; color: #333;">${safeValue(meetingTypeData.timezone)}</td>
                    </tr>
                    ` : ''}
                  </table>
                </div>

                ${changesHtml ? `
                <div style="background: #d1ecf1; border: 1px solid #bee5eb; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
                  <h3 style="color: #0c5460; font-size: 16px; margin-bottom: 15px;">Changes Made:</h3>
                  ${changesHtml}
                </div>
                ` : ''}

                <p style="font-size: 16px; color: #333; margin-bottom: 25px;">
                  These changes are now active and will apply to all new bookings for this meeting type.
                </p>

                <div style="text-align: center;">
                  <p style="font-size: 14px; color: #6c757d; margin: 0;">
                    This is an automated notification from MeetSlot.ai
                  </p>
                </div>
              </div>
            </td>
          </tr>
        </table>
      ` + this.getEmailFooter();

      const mailOptions = {
        from: EMAIL_FROM,
        to: recipientEmail,
        subject: `Meeting Type Updated: ${meetingTypeData.name}`,
        html: html
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`✅ Meeting type update notification sent to ${recipientEmail}`);
      return { success: true, message: 'Meeting type update notification sent successfully' };

    } catch (error) {
      console.error('❌ Failed to send meeting type update notification:', error);
      throw error;
    }
  }

  // Send email notification for meeting type status changes
  async sendMeetingTypeStatusNotification({ recipientEmail, recipientName, meetingTypeData, statusChange }) {
    if (!this.transporter) {
      console.warn('⚠️ Email service not configured. Skipping meeting type status notification.');
      return { success: false, message: 'Email service not configured' };
    }

    try {
      const isActivated = statusChange.to === true;
      const statusText = isActivated ? 'Activated' : 'Deactivated';
      const statusColor = isActivated ? '#28a745' : '#dc3545';
      const publicUrl = meetingTypeData.publicUrl;

      const html = this.getEmailHeader(`Meeting Type ${statusText}`, `Your meeting type has been ${statusChange.action}`) + `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="padding: 40px 20px; text-align: center; background: linear-gradient(135deg, ${statusColor} 0%, ${isActivated ? '#20c997' : '#e74c3c'} 100%);">
              <h1 style="color: white; font-size: 28px; font-weight: bold; margin: 0;">Meeting Type ${statusText}</h1>
              <p style="color: rgba(255,255,255,0.9); font-size: 16px; margin: 10px 0 0 0;">Your meeting type has been ${statusChange.action}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 40px 30px;">
              <div style="max-width: 600px; margin: 0 auto;">
                <p style="font-size: 16px; color: #333; margin-bottom: 20px;">Hello ${safeValue(recipientName)},</p>
                
                <p style="font-size: 16px; color: #333; margin-bottom: 25px;">
                  Your meeting type "<strong>${safeValue(meetingTypeData.name)}</strong>" has been <strong style="color: ${statusColor};">${statusChange.action}</strong>.
                </p>

                <div style="background: #f8f9fa; padding: 25px; border-radius: 8px; margin-bottom: 25px;">
                  <h3 style="color: #495057; font-size: 18px; margin-bottom: 15px;">Meeting Type Information</h3>
                  <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td style="padding: 8px 0; font-weight: bold; color: #495057;">Name:</td>
                      <td style="padding: 8px 0; color: #333;">${safeValue(meetingTypeData.name)}</td>
                    </tr>
                    <tr>
                      <td style="padding: 8px 0; font-weight: bold; color: #495057;">Duration:</td>
                      <td style="padding: 8px 0; color: #333;">${safeValue(meetingTypeData.duration)} minutes</td>
                    </tr>
                    <tr>
                      <td style="padding: 8px 0; font-weight: bold; color: #495057;">Status:</td>
                      <td style="padding: 8px 0; color: ${statusColor}; font-weight: bold;">${statusText}</td>
                    </tr>
                  </table>
                </div>

                ${isActivated ? `
                <div style="background: #d4edda; border: 1px solid #c3e6cb; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
                  <h3 style="color: #155724; font-size: 16px; margin-bottom: 15px;">✅ Meeting Type Activated</h3>
                  <p style="color: #155724; margin-bottom: 15px;">Your meeting type is now active and available for public bookings.</p>
                  ${publicUrl ? `
                  <p style="color: #155724; margin-bottom: 10px;"><strong>Public Booking URL:</strong></p>
                  <p style="background: white; padding: 10px; border-radius: 4px; border: 1px solid #c3e6cb; word-break: break-all; margin: 0;">
                    <a href="${publicUrl}" style="color: #007bff; text-decoration: none;">${publicUrl}</a>
                  </p>
                  ` : ''}
                </div>
                ` : `
                <div style="background: #f8d7da; border: 1px solid #f5c6cb; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
                  <h3 style="color: #721c24; font-size: 16px; margin-bottom: 15px;">🚫 Meeting Type Deactivated</h3>
                  <p style="color: #721c24; margin-bottom: 10px;">Your meeting type is no longer available for public bookings.</p>
                  <p style="color: #721c24; margin: 0;"><strong>Security Note:</strong> The public booking URL has been disabled and will return an error if accessed.</p>
                </div>
                `}

                <p style="font-size: 16px; color: #333; margin-bottom: 25px;">
                  ${isActivated
          ? 'You can now share your public booking URL with clients and colleagues.'
          : 'To reactivate this meeting type, please visit your dashboard and enable it again.'}
                </p>

                <div style="text-align: center;">
                  <p style="font-size: 14px; color: #6c757d; margin: 0;">
                    This is an automated notification from MeetSlot.ai
                  </p>
                </div>
              </div>
            </td>
          </tr>
        </table>
      ` + this.getEmailFooter();

      const mailOptions = {
        from: EMAIL_FROM,
        to: recipientEmail,
        subject: `Meeting Type ${statusText}: ${meetingTypeData.name}`,
        html: html
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`✅ Meeting type status notification sent to ${recipientEmail}`);
      return { success: true, message: 'Meeting type status notification sent successfully' };

    } catch (error) {
      console.error('❌ Failed to send meeting type status notification:', error);
      throw error;
    }
  }

  // Helper method to format changes for email display
  formatChangesForEmail(changes) {
    if (!changes || Object.keys(changes).length === 0) {
      return '';
    }

    let changesHtml = '<table style="width: 100%; border-collapse: collapse;">';

    Object.entries(changes).forEach(([field, change]) => {
      let fieldName = field.charAt(0).toUpperCase() + field.slice(1);
      let oldValue = change.from;
      let newValue = change.to;

      // Special formatting for specific fields
      if (field === 'attendees') {
        oldValue = Array.isArray(oldValue) ? oldValue.map(a => a.email || a).join(', ') : '';
        newValue = Array.isArray(newValue) ? newValue.map(a => a.email || a).join(', ') : '';
      } else if (field === 'location') {
        oldValue = oldValue?.details || oldValue?.type || 'Not specified';
        newValue = newValue?.details || newValue?.type || 'Not specified';
      } else if (field === 'duration') {
        oldValue = `${oldValue} minutes`;
        newValue = `${newValue} minutes`;
      }

      changesHtml += `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e9ecef; font-weight: bold; color: #495057; width: 30%;">${fieldName}:</td>
          <td style="padding: 8px; border-bottom: 1px solid #e9ecef;">
            <span style="color: #dc3545; text-decoration: line-through;">${safeValue(oldValue)}</span>
            <span style="margin: 0 10px;">→</span>
            <span style="color: #28a745; font-weight: bold;">${safeValue(newValue)}</span>
          </td>
        </tr>
      `;
    });

    changesHtml += '</table>';
    return changesHtml;
  }
}

module.exports = EmailService;
