/**
 * QUICK FIX: Update EmailService to use Enhanced Calendar Service
 * This will replace the current bulletproof service with the enhanced one
 */

const fs = require('fs');
const path = require('path');

console.log('🔧 QUICK FIX: Updating EmailService to use Enhanced Calendar Service');
console.log('='.repeat(60));

const emailServicePath = path.join(__dirname, 'src', 'services', 'emailService.js');

try {
    // Read the current EmailService file
    let emailServiceContent = fs.readFileSync(emailServicePath, 'utf8');

    // Find and replace the sendOutlookFirstMeetingInvitation method
    const oldMethodStart = 'async sendOutlookFirstMeetingInvitation(meetingData) {';
    const oldMethodEnd = 'throw new Error(`All calendar invitation methods failed: ${error.message}`);';

    const startIndex = emailServiceContent.indexOf(oldMethodStart);
    const endIndex = emailServiceContent.indexOf(oldMethodEnd) + oldMethodEnd.length;

    if (startIndex !== -1 && endIndex !== -1) {
        const newMethod = `async sendOutlookFirstMeetingInvitation(meetingData) {
    console.log('🔧 Creating ENHANCED calendar invitations with ICS attachments...');
    console.log(\`📧 Meeting: \${meetingData.title}\`);
    console.log(\`👥 Attendees: \${meetingData.attendees?.length || 0}\`);
    console.log('📅 Method: Enhanced ICS Calendar Files (RELIABLE DELIVERY)');

    try {
      // Use ENHANCED calendar service for better reliability
      const EnhancedCalendarService = require('./enhancedCalendarService');
      const enhancedService = new EnhancedCalendarService();

      // Send calendar invitations with enhanced delivery
      const result = await enhancedService.sendCalendarInvitation(meetingData);

      if (result.success && result.successCount > 0) {
        console.log('🎉 SUCCESS: Enhanced calendar invitations sent!');
        console.log(\`📅 Method: \${result.method}\`);
        console.log(\`📧 Recipients: \${result.successCount}/\${result.totalCount}\`);
        console.log(\`📱 ICS Files: \${result.hasICS ? 'YES' : 'NO'}\`);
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

      throw new Error(\`All calendar invitation methods failed: \${error.message}\`);`;

        // Replace the method
        const beforeMethod = emailServiceContent.substring(0, startIndex);
        const afterMethod = emailServiceContent.substring(endIndex + 1);
        const newContent = beforeMethod + newMethod + '\n    }\n  }' + afterMethod;

        // Write the updated content back
        fs.writeFileSync(emailServicePath, newContent, 'utf8');

        console.log('✅ EmailService updated successfully!');
        console.log('📧 Enhanced calendar service is now the primary method');
        console.log('🔄 Bulletproof and Professional Outlook services are fallbacks');
        console.log('');
        console.log('🎯 CALENDAR INVITATION SYSTEM IS NOW ENHANCED!');
        console.log('   ✅ Better email delivery with retry logic');
        console.log('   ✅ Enhanced error handling');
        console.log('   ✅ Multiple fallback strategies');
        console.log('   ✅ Reliable ICS file generation');
        console.log('');
        console.log('📋 NEXT STEPS:');
        console.log('   1. Book a test meeting through the frontend');
        console.log('   2. Check your email for calendar invitations');
        console.log('   3. Look for ICS attachments and accept them');
        console.log('   4. Verify meetings appear in your calendar');

    } else {
        console.error('❌ Could not find the method to replace in EmailService');
        console.log('📧 Method needs to be manually updated');
    }

} catch (error) {
    console.error('❌ Failed to update EmailService:', error.message);
}
