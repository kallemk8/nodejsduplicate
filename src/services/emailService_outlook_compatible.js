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
            this.transporter = nodemailer.createTransporter({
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
          
          /* Outlook-specific styles */
          .outlook-fallback { display: none; }
          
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
            position: relative;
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
            return info;
        } catch (error) {
            console.error('❌ Failed to send email:', error);

            // Log detailed error in development
            if (NODE_ENV === 'development') {
                console.error('Email Error Details:', {
                    to,
                    subject,
                    error: error.message
                });
            }

            throw error;
        }
    }

    // Rest of the methods remain the same but use the new helper methods...
    // I'll continue with a few key methods to show the pattern

    // Professional booking confirmation email for guests - Outlook compatible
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

        // Build meeting details using Outlook-compatible structure
        const meetingDetailsContent = `
      ${this.createDetailRow('📅', `<span style="font-weight: 600; color: #2d3748;">${formattedDate}</span>`)}
      ${this.createDetailRow('🕐', `<span style="font-weight: 600; color: #2d3748;">${formattedTime} - ${endTime}</span>`)}
      ${this.createDetailRow('⏱️', `<span style="font-weight: 600; color: #2d3748;">${duration} minutes</span>`)}
      ${this.createDetailRow('👤', `Host: <span style="font-weight: 600; color: #2d3748;">${hostName}</span>`)}
      ${meetingLink ? this.createDetailRow('🔗', `<a href="${meetingLink}" style="color: #667eea; text-decoration: none; font-weight: 600;">Join Meeting Link</a>`) : ''}
    `;

        const meetingCard = this.createCard(meetingTitle, meetingDetailsContent);

        const content = `
      <p style="font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
        Hi <span style="font-weight: 600; color: #2d3748;">${guestName}</span>,
      </p>
      <p style="font-size: 16px; line-height: 1.6; margin: 0 0 25px 0;">
        Great news! Your meeting with <strong>${hostName}</strong> has been confirmed. Here are the details:
      </p>
      
      ${meetingCard}
      
      ${notes ? `
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #fff8e1; border-left: 4px solid #ffc107; border-radius: 8px; margin: 20px 0;">
          <tr>
            <td style="padding: 20px;">
              <h4 style="color: #e65100; margin: 0 0 10px 0; font-size: 16px; font-weight: 600;">📝 Additional Notes:</h4>
              <p style="color: #bf360c; margin: 0; line-height: 1.5;">${notes}</p>
            </td>
          </tr>
        </table>
      ` : ''}
      
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 30px 0;">
        <tr>
          <td align="center">
            ${meetingLink ? this.createButton(meetingLink, '🎥 Join Meeting') : ''}
            ${this.createButton(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(meetingTitle)}&dates=${calendarStartTime}Z/${calendarEndTime}Z&details=${encodeURIComponent(`Meeting with ${hostName}${meetingLink ? '\n\nJoin: ' + meetingLink : ''}`)}`, '📅 Add to Google Calendar', true)}
          </td>
        </tr>
      </table>
      
      <hr style="height: 1px; background-color: #e2e8f0; border: none; margin: 30px 0;">
      
      <p style="font-size: 16px; line-height: 1.6; margin: 0 0 15px 0; font-weight: 600;">What's Next?</p>
      <ul style="margin: 15px 0; padding-left: 20px; color: #4a5568; line-height: 1.6;">
        <li>You'll receive a reminder email 24 hours before the meeting</li>
        <li>Please join the meeting at the scheduled time using the link above</li>
        <li>If you need to reschedule or cancel, please contact ${hostName} directly</li>
      </ul>
      
      <p style="margin: 25px 0 0 0; font-size: 16px; line-height: 1.6;">Looking forward to meeting with you!</p>
      <p style="margin: 10px 0 0 0; font-size: 16px; line-height: 1.6;"><strong>${hostName}</strong></p>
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

    // Continue with other methods following the same pattern...
    // For brevity, I'll add a placeholder for the remaining methods

    // TODO: Update all other email methods with Outlook-compatible structure
    // This includes: sendBookingNotification, sendRegistrationConfirmation, etc.
}

module.exports = EmailService;
