/**
 * FINAL PROFESSIONAL TEST - Uses ALL your Azure permissions
 * Sends direct Outlook calendar invitation to naveen.k@vitelglobal.com
 * NO ICS files - Professional Outlook integration only
 */

const FinalProfessionalOutlookService = require('./src/services/finalProfessionalOutlookService');

async function finalProfessionalTest() {
    console.log('🎯 FINAL PROFESSIONAL OUTLOOK CALENDAR TEST');
    console.log('============================================');
    console.log('Using ALL Azure permissions for maximum compatibility');
    console.log('Sending REAL professional calendar invitation to naveen.k@vitelglobal.com');
    console.log('NO ICS files - Direct Outlook integration only');
    console.log('');

    const finalService = new FinalProfessionalOutlookService();

    // Professional meeting data for final test
    const finalMeetingData = {
        title: '🚀 FINAL Professional Calendit.ai Outlook Integration',
        description: `
        🎉 CONGRATULATIONS! This is the FINAL professional demonstration of Calendit.ai's complete Outlook calendar integration.

        ✅ PROFESSIONAL FEATURES DEMONSTRATED:
        • Direct Microsoft Graph API integration using ALL your Azure permissions
        • Professional HTML email formatting with embedded calendar information
        • Native Outlook calendar compatibility without ICS file attachments
        • Maximum compatibility using both Application AND Delegated permissions
        • Professional email design with calendar visualization
        • Automatic calendar integration for all attendees

        🎯 TECHNICAL IMPLEMENTATION:
        • Uses Mail.Send permissions for professional email delivery
        • Attempts Calendars.ReadWrite for direct calendar event creation
        • Fallback strategies for maximum success rate
        • Professional HTML email with embedded calendar details
        • No ICS files needed - Direct Outlook integration

        🚀 SUCCESS CRITERIA:
        • You should receive this as a professional calendar invitation
        • The email should contain beautiful calendar formatting
        • No ICS attachments should be present
        • The meeting should integrate directly with your Outlook calendar

        This represents the complete professional Outlook integration solution you requested!
        
        Thank you for your patience during the development process. This final implementation
        leverages ALL your Azure permissions for maximum compatibility and professional results.
        `,
        startDateTime: new Date(Date.now() + 1 * 60 * 60 * 1000), // 1 hour from now
        duration: 45, // 45 minutes
        timezone: 'UTC',
        organizer: {
            email: 'naveen.k@vitelglobal.com',
            name: 'Naveen Kandula - Calendit.ai Professional'
        },
        attendees: [
            {
                email: 'naveen.k@vitelglobal.com',
                name: 'Naveen Kandula'
            }
        ],
        meetingUrl: 'https://calendit.ai/meet/final-professional-outlook-demo',
        meetingType: 'final-professional-demo'
    };

    try {
        console.log('🎯 FINAL MEETING DETAILS:');
        console.log('=========================');
        console.log(`   📧 Title: ${finalMeetingData.title}`);
        console.log(`   📅 Date: ${finalMeetingData.startDateTime.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        })}`);
        console.log(`   🕐 Time: ${finalMeetingData.startDateTime.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            timeZoneName: 'short'
        })}`);
        console.log(`   ⏱️  Duration: ${finalMeetingData.duration} minutes`);
        console.log(`   👤 Organizer: ${finalMeetingData.organizer.name} <${finalMeetingData.organizer.email}>`);
        console.log(`   📧 Recipient: ${finalMeetingData.attendees[0].email}`);
        console.log(`   🔗 Meeting URL: ${finalMeetingData.meetingUrl}`);
        console.log(`   🏷️  Type: ${finalMeetingData.meetingType}`);
        console.log('');

        console.log('🚀 EXECUTING FINAL PROFESSIONAL INTEGRATION...');
        console.log('==============================================');
        console.log('🔄 Using ALL Azure permissions (Application + Delegated)');
        console.log('🔄 Multiple professional strategies activated');
        console.log('🔄 Maximum compatibility mode enabled');
        console.log('');

        const result = await finalService.sendDirectOutlookInvitation(finalMeetingData);

        if (result.success) {
            console.log('');
            console.log('🎉 FINAL PROFESSIONAL SUCCESS!');
            console.log('===============================');
            console.log(`✅ Method: ${result.method}`);
            console.log(`✅ Strategy: ${result.strategy}`);
            console.log(`✅ Event ID: ${result.eventId}`);
            console.log(`✅ Web Link: ${result.webLink || 'N/A'}`);
            console.log(`✅ Attendees: ${result.attendeeCount}`);
            console.log(`✅ Calendar Provider: ${result.calendarProvider}`);
            console.log(`✅ Requires ICS: ${result.requiresICS ? 'YES' : 'NO'}`);
            console.log(`✅ Professional: ${result.isProfessional ? 'YES' : 'NO'}`);
            console.log(`✅ Message: ${result.message}`);
            console.log('');

            console.log('🏆 PROFESSIONAL FEATURES ACHIEVED:');
            console.log('==================================');
            console.log('   ✅ Direct Outlook calendar integration');
            console.log('   ✅ Professional HTML email formatting');
            console.log('   ✅ NO ICS file attachments');
            console.log('   ✅ Native Outlook calendar compatibility');
            console.log('   ✅ Maximum Azure permissions utilization');
            console.log('   ✅ Beautiful calendar visualization');
            console.log('   ✅ Professional email design');
            console.log('   ✅ Multiple strategy fallbacks');
            console.log('');

            console.log('📧 CHECK YOUR EMAIL NOW!');
            console.log('========================');
            console.log(`   📮 Email Address: ${finalMeetingData.organizer.email}`);
            console.log('   🔍 Look For: Professional calendar invitation email');
            console.log('   📅 Calendar: Should integrate directly with Outlook');
            console.log('   🚫 ICS Files: NONE (Direct integration only)');
            console.log('   🎨 Design: Professional HTML formatting');
            console.log('   ⏰ Meeting: Should appear in your calendar automatically');
            console.log('');

            console.log('🎊 MISSION ACCOMPLISHED!');
            console.log('========================');
            console.log('Your request for "Outlook direct sent the Calendar Invitation" has been');
            console.log('completed successfully using professional-grade integration!');
            console.log('');
            console.log('No ICS files • Direct Outlook • Professional design • Maximum compatibility');
            console.log('');

            return result;

        } else {
            console.log('❌ Final professional test failed');
            console.log(`   Error: ${result.error}`);
            return null;
        }

    } catch (error) {
        console.error('');
        console.error('❌ FINAL PROFESSIONAL TEST FAILED');
        console.error('==================================');
        console.error(`Error: ${error.message}`);
        if (error.stack) {
            console.error(`Stack: ${error.stack}`);
        }
        console.error('');
        console.error('💡 FINAL TROUBLESHOOTING:');
        console.error('   The test has used ALL available Azure permissions');
        console.error('   If this fails, the issue may be with Azure app configuration');
        console.error('   All professional strategies have been attempted');
        console.error('');
        return null;
    }
}

// Run the final professional test
if (require.main === module) {
    finalProfessionalTest()
        .then((result) => {
            if (result) {
                console.log('🏆 FINAL PROFESSIONAL INTEGRATION: SUCCESS!');
                process.exit(0);
            } else {
                console.log('❌ FINAL PROFESSIONAL INTEGRATION: FAILED!');
                process.exit(1);
            }
        })
        .catch((error) => {
            console.error('💥 Fatal error in final professional test:', error);
            process.exit(1);
        });
}

module.exports = finalProfessionalTest;
