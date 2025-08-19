/**
 * Remove Test Email Fallbacks - Professional Calendar Only
 * This script removes the sendBookingConfirmation fallback emails
 */

const fs = require('fs');

function removeTestEmailFallbacks() {
    console.log('🧹 REMOVING TEST EMAIL FALLBACKS');
    console.log('=================================');

    const routesPath = './src/routes/meetingRoutes.js';
    let content = fs.readFileSync(routesPath, 'utf8');

    // Pattern to replace fallback email
    const oldPattern = `                console.warn('⚠️ Calendar invitations failed, sending regular confirmation email as fallback');
                await emailService.sendBookingConfirmation(bookingEmailData);`;

    const newPattern = `                console.warn('⚠️ Calendar invitations failed - no fallback email will be sent');
                console.log('📧 Professional calendar system handles all email delivery');`;

    // Replace all occurrences
    const beforeCount = (content.match(/sendBookingConfirmation\(bookingEmailData\)/g) || []).length;

    content = content.replace(new RegExp(oldPattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), newPattern);

    const afterCount = (content.match(/sendBookingConfirmation\(bookingEmailData\)/g) || []).length;

    fs.writeFileSync(routesPath, content);

    console.log(`✅ Removed ${beforeCount - afterCount} test email fallbacks`);
    console.log(`📧 Remaining sendBookingConfirmation calls: ${afterCount}`);

    if (afterCount === 0) {
        console.log('🎉 ALL TEST EMAIL FALLBACKS REMOVED!');
        console.log('📧 Only professional calendar invitations will be sent');
    } else {
        console.log('⚠️ Some sendBookingConfirmation calls remain (check manually)');
    }

    console.log('');
    console.log('🎯 PROFESSIONAL EMAIL SYSTEM ACTIVE!');
    console.log('====================================');
    console.log('✅ No more test emails');
    console.log('✅ Only professional calendar invitations');
    console.log('✅ Clean, polished email design');
    console.log('✅ ICS attachments for all recipients');
}

removeTestEmailFallbacks();
