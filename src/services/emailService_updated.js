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

class EmailService {
  constructor() {
    // Only create transporter if email credentials are provided
    if (EMAIL_USER && EMAIL_PASS) {
      // Gmail-optimized configuration
      this.transporter = nodemailer.createTransport({
        service: 'gmail', // Use Gmail service for better reliability
        host: EMAIL_HOST,
        port: EMAIL_PORT,
        secure: false, // Use STARTTLS
        auth: {
          user: EMAIL_USER,
          pass: EMAIL_PASS
        },
        tls: {
          rejectUnauthorized: false
        }
      });

      // Verify the transporter configuration (silently)
      this.transporter.verify((error, success) => {
        if (error) {
          // Silent error handling in production
          if (NODE_ENV === 'development') {
            console.error('❌ SMTP Configuration Error:', error.message);
          }
        } else {
          console.log('✅ Gmail SMTP: Ready to send emails');
        }
      });
    } else {
      console.warn('⚠️ Email credentials not provided. Email functionality will be disabled.');
      this.transporter = null;
    }
  }

  // Standard branding components for all emails
  getEmailHeader(title, subtitle) {
    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; background-color: #f5f7fa; }
          .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-align: center; padding: 40px 20px; position: relative; }
          .header h1 { font-size: 28px; margin-bottom: 10px; font-weight: 600; }
          .header p { font-size: 16px; opacity: 0.9; }
          .brand-logo { position: absolute; top: 15px; left: 15px; background: rgba(255,255,255,0.2); padding: 5px 10px; border-radius: 5px; }
          .content { padding: 40px 30px; }
          .card { background: #f8f9ff; border-left: 4px solid #667eea; padding: 25px; margin: 25px 0; border-radius: 8px; }
          .card-title { font-size: 22px; font-weight: 600; color: #2d3748; margin-bottom: 15px; }
          .detail-row { display: flex; align-items: center; margin-bottom: 10px; }
          .detail-icon { min-width: 24px; margin-right: 12px; color: #667eea; }
          .detail-text { font-size: 16px; color: #4a5568; }
          .highlight { font-weight: 600; color: #2d3748; }
          .btn { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white !important; text-decoration: none; padding: 15px 30px; border-radius: 8px; font-weight: 600; margin: 20px 10px 20px 0; transition: all 0.2s; }
          .btn:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3); }
          .btn-secondary { background: #e2e8f0; color: #4a5568 !important; }
          .footer { background: #f7fafc; padding: 30px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #718096; font-size: 14px; margin-bottom: 10px; }
          .brand { font-weight: 600; color: #4a5568; }
          .divider { height: 1px; background: #e2e8f0; margin: 30px 0; }
          .warning { background: #fff8e1; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #ffc107; }
          .security { background: #fef3c7; border: 1px solid #f59e0b; border-radius: 12px; padding: 25px; margin: 30px 0; }
          .security-title { color: #d97706; margin: 0 0 16px 0; font-size: 18px; font-weight: 600; }
          .security-list { color: #d97706; margin: 0; padding-left: 20px; line-height: 1.6; }
          @media (max-width: 600px) {
            .container { margin: 10px; }
            .content { padding: 30px 20px; }
            .header { padding: 30px 20px; }
            .card { padding: 20px; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="brand-logo">Calendit.ai</div>
            <h1>${title}</h1>
            <p>${subtitle}</p>
          </div>
          <div class="content">
    `;
  }

  getEmailFooter() {
    return `
          </div>
          <div class="footer">
            <p><strong>Calendit.ai</strong> - Smart Meeting Scheduling</p>
            <p>This is an automated message, please do not reply directly.</p>
            <p>&copy; ${new Date().getFullYear()} Calendit.ai. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  async sendEmail(to, subject, html) {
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
        console.log('Email sending skipped (no email configuration)');
        return { messageId: 'development-mode' };
      }

      console.log(`📧 Attempting to send email to: ${to}`);
      console.log(`📧 Subject: ${subject}`);
      console.log(`📧 From: ${EMAIL_FROM}`);

      const mailOptions = {
        from: EMAIL_FROM,
        to,
        subject,
        html
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log('✅ Email sent successfully!');
      console.log('📧 Message ID:', info.messageId);
      console.log('📧 Response:', info.response);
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
      notes,
      timezone = 'UTC'
    } = bookingData;

    const moment = require('moment-timezone');

    // Use individual date/time fields if provided, otherwise use scheduledAt
    let formattedDate, formattedTime, endTime, calendarStartTime, calendarEndTime;

    if (date && time) {
      // Use the original user-selected date and time
      const userDateTime = moment.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', timezone);
      formattedDate = userDateTime.format('dddd, MMMM Do, YYYY');
      formattedTime = userDateTime.format('h:mm A z');
      endTime = userDateTime.add(duration, 'minutes').format('h:mm A z');
      calendarStartTime = userDateTime.utc().format('YYYYMMDDTHHmmss');
      calendarEndTime = userDateTime.utc().add(duration, 'minutes').format('YYYYMMDDTHHmmss');
    } else {
      // Fallback to scheduledAt
      formattedDate = moment(scheduledAt).tz(timezone).format('dddd, MMMM Do, YYYY');
      formattedTime = moment(scheduledAt).tz(timezone).format('h:mm A z');
      endTime = moment(scheduledAt).tz(timezone).add(duration, 'minutes').format('h:mm A z');
      calendarStartTime = moment(scheduledAt).utc().format('YYYYMMDDTHHmmss');
      calendarEndTime = moment(scheduledAt).utc().add(duration, 'minutes').format('YYYYMMDDTHHmmss');
    }

    const header = this.getEmailHeader(
      '📅 Meeting Confirmed!',
      'Your meeting has been successfully scheduled'
    );

    const content = `
            <p>Hi <span class="highlight">${guestName}</span>,</p>
            <p>Great news! Your meeting with <strong>${hostName}</strong> has been confirmed. Here are the details:</p>
            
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
                <div class="detail-icon">👤</div>
                <div class="detail-text">Host: <span class="highlight">${hostName}</span></div>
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
            
            ${notes ? `
            <div class="warning">
              <h4 style="color: #e65100; margin-bottom: 10px;">📝 Additional Notes:</h4>
              <p style="color: #bf360c;">${notes}</p>
            </div>
            ` : ''}
            
            <div style="text-align: center; margin: 30px 0;">
              ${meetingLink ? `<a href="${meetingLink}" class="btn">🎥 Join Meeting</a>` : ''}
              <a href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(meetingTitle)}&dates=${calendarStartTime}Z/${calendarEndTime}Z&details=${encodeURIComponent(`Meeting with ${hostName}${meetingLink ? '\n\nJoin: ' + meetingLink : ''}`)}" class="btn btn-secondary">📅 Add to Google Calendar</a>
            </div>
            
            <div class="divider"></div>
            
            <p><strong>What's Next?</strong></p>
            <ul style="margin: 15px 0; padding-left: 20px; color: #4a5568;">
              <li>You'll receive a reminder email 24 hours before the meeting</li>
              <li>Please join the meeting at the scheduled time using the link above</li>
              <li>If you need to reschedule or cancel, please contact ${hostName} directly</li>
            </ul>
            
            <p style="margin-top: 25px;">Looking forward to meeting with you!</p>
            <p><strong>${hostName}</strong></p>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      await this.sendEmail(
        guestEmail,
        `Meeting Confirmation: ${meetingTitle} with ${hostName}`,
        html
      );
      console.log(`✅ Booking confirmation email sent to ${guestEmail}`);
    } catch (error) {
      console.error(`❌ Failed to send booking confirmation email:`, error);
      throw error;
    }
  }

  // Professional booking notification email for hosts
  async sendBookingNotification(bookingData) {
    const {
      hostEmail,
      hostName,
      guestName,
      guestEmail,
      meetingTitle,
      scheduledAt,
      duration,
      meetingLink,
      notes,
      timezone = 'UTC'
    } = bookingData;

    const moment = require('moment-timezone');
    const formattedDate = moment(scheduledAt).tz(timezone).format('dddd, MMMM Do, YYYY');
    const formattedTime = moment(scheduledAt).tz(timezone).format('h:mm A z');
    const endTime = moment(scheduledAt).tz(timezone).add(duration, 'minutes').format('h:mm A z');

    const header = this.getEmailHeader(
      '🗓️ New Booking Received!',
      `${guestName} has booked a meeting with you`
    );

    const content = `
            <p>Hello ${hostName},</p>
            <p>You have a new meeting booked through Calendit.ai. Here are the details:</p>
            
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
            </div>
            
            <div class="card" style="background: #e8f5e8; border-left-color: #10b981;">
              <h3 class="card-title" style="color: #1e8e3e;">👤 Guest Information</h3>
              <div class="detail-row">
                <div class="detail-icon">👤</div>
                <div class="detail-text"><strong>Name:</strong> ${guestName}</div>
              </div>
              <div class="detail-row">
                <div class="detail-icon">📧</div>
                <div class="detail-text"><strong>Email:</strong> ${guestEmail}</div>
              </div>
              ${notes ? `
              <div class="detail-row">
                <div class="detail-icon">📝</div>
                <div class="detail-text"><strong>Note:</strong> ${notes}</div>
              </div>
              ` : ''}
            </div>
            
            ${meetingLink ? `
            <div class="card">
              <h3 class="card-title">🔗 Meeting Link</h3>
              <p>Your guests will join using this link:</p>
              <p><a href="${meetingLink}" style="color: #667eea; word-break: break-all;">${meetingLink}</a></p>
            </div>
            ` : ''}
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${FRONTEND_URL}/dashboard" class="btn">View in Dashboard</a>
              <a href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(meetingTitle + ' with ' + guestName)}&dates=${moment(scheduledAt).utc().format('YYYYMMDDTHHmmss')}Z/${moment(scheduledAt).utc().add(duration, 'minutes').format('YYYYMMDDTHHmmss')}Z&details=${encodeURIComponent(`Meeting with ${guestName} (${guestEmail})${meetingLink ? '\n\nJoin: ' + meetingLink : ''}`)}" class="btn btn-secondary">Add to Calendar</a>
            </div>
    `;

    const footer = this.getEmailFooter();
    const html = header + content + footer;

    try {
      await this.sendEmail(hostEmail, `New Meeting Booked: ${meetingTitle} with ${guestName}`, html);
      console.log(`✅ Booking notification email sent to ${hostEmail}`);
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
              ${meetingLink ? `<a href="${meetingLink}" class="btn">🎥 Join Meeting</a>` : ''}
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
}

module.exports = new EmailService();
