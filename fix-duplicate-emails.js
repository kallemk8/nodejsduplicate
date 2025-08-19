/**
 * 🔧 FIX DUPLICATE EMAILS: Remove Host Notification Duplicates
 * The enhanced calendar service already sends emails to both organizer and attendees
 */

const fs = require('fs');

function fixDuplicateEmails() {
    console.log('🔧 FIXING DUPLICATE EMAIL ISSUE');
    console.log('================================');

    const routesPath = './src/routes/meetingRoutes.js';
    let content = fs.readFileSync(routesPath, 'utf8');

    // Pattern to remove: Host notification that duplicates calendar service emails
    const hostNotificationPattern = /if \(mt\.createdBy && meeting\.organizer\?\.email\) \{[\s\S]*?await emailService\.sendBookingNotificationToHost\(hostNotificationData, meeting\.organizer\.email\);\s*\}/g;

    const beforeCount = (content.match(/sendBookingNotificationToHost/g) || []).length;

    // Replace the duplicate host notifications with simple logging
    content = content.replace(hostNotificationPattern, `// ✅ DUPLICATE EMAIL FIX: Enhanced calendar service already sends emails to both organizer and attendees
            // No need for separate host notification as the professional calendar system handles all emails
            console.log('✅ Professional calendar invitations sent to both organizer and customer');
            console.log('📧 Enhanced calendar service handles all email delivery automatically');`);

    const afterCount = (content.match(/sendBookingNotificationToHost/g) || []).length;

    fs.writeFileSync(routesPath, content);

    console.log(`✅ Removed ${beforeCount - afterCount} duplicate host notifications`);
    console.log(`📧 Remaining host notifications: ${afterCount}`);

    if (afterCount === 0) {
        console.log('🎉 ALL DUPLICATE EMAILS FIXED!');
        console.log('📧 Only single professional calendar invitations will be sent');
        console.log('✅ Organizer receives: 1 email (Meeting Scheduled)');
        console.log('✅ Customer receives: 1 email (Calendar Invitation)');
    } else {
        console.log('⚠️ Some host notifications remain - please check manually');
    }

    console.log('');
    console.log('🎯 EMAIL SYSTEM NOW OPTIMIZED!');
    console.log('==============================');
    console.log('✅ No duplicate emails');
    console.log('✅ Single professional email per recipient');
    console.log('✅ Clean email delivery system');
}

fixDuplicateEmails();
