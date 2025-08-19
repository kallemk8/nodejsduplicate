const EnhancedCalendarService = require('./src/services/enhancedCalendarService');

async function testDistinctEmails() {
    console.log('🧪 Testing Distinct Email Templates...\n');

    const enhancedService = new EnhancedCalendarService();

    // Test meeting data
    const meetingData = {
        title: 'Project Strategy Discussion',
        start: new Date('2024-01-20T10:00:00Z'),
        end: new Date('2024-01-20T11:00:00Z'),
        organizer: {
            name: 'Sarah Johnson',
            email: 'sarah.johnson@company.com',
            company: 'Strategic Consulting Inc.'
        },
        attendees: [
            {
                name: 'John Doe',
                email: 'john.doe@client.com'
            }
        ],
        description: 'Strategic planning meeting to discuss Q1 objectives and implementation roadmap.',
        location: 'Conference Room A / Zoom',
        timezone: 'America/New_York'
    };

    try {
        console.log('📧 Testing Organizer Email Template...');
        const organizerTemplate = enhancedService.createOrganizerEmailTemplate(meetingData);
        console.log('✅ Organizer template generated successfully');
        console.log(`📏 Organizer template length: ${organizerTemplate.length} characters`);

        console.log('\n📧 Testing Customer Email Template...');
        const customerTemplate = enhancedService.createCustomerEmailTemplate(meetingData);
        console.log('✅ Customer template generated successfully');
        console.log(`📏 Customer template length: ${customerTemplate.length} characters`);

        // Verify templates are different
        const templatesAreDifferent = organizerTemplate !== customerTemplate;
        console.log(`\n🔍 Templates are distinct: ${templatesAreDifferent ? '✅ YES' : '❌ NO'}`);

        // Check for key differences
        const organizerHasBusinessFocus = organizerTemplate.includes('Meeting Information') || organizerTemplate.includes('Customer Details') || organizerTemplate.includes('business');
        const customerHasInvitationFocus = customerTemplate.includes('Meeting Invitation') || customerTemplate.includes('Join Instructions') || organizerTemplate.includes('You\'re Invited');

        console.log(`🎯 Organizer has business focus: ${organizerHasBusinessFocus ? '✅' : '❌'}`);
        console.log(`🎯 Customer has invitation focus: ${customerHasInvitationFocus ? '✅' : '❌'}`);

        // Check for Outlook VML compatibility
        const organizerHasVML = organizerTemplate.includes('mso-') || organizerTemplate.includes('<!--[if mso]>');
        const customerHasVML = customerTemplate.includes('mso-') || customerTemplate.includes('<!--[if mso]>');

        console.log(`📧 Organizer has Outlook VML: ${organizerHasVML ? '✅' : '❌'}`);
        console.log(`📧 Customer has Outlook VML: ${customerHasVML ? '✅' : '❌'}`);

        // Check actual color schemes being used
        const organizerHasBlueScheme = organizerTemplate.includes('#2c5aa0') || organizerTemplate.includes('#1e3d72');
        const customerHasPurpleScheme = customerTemplate.includes('#667eea') || customerTemplate.includes('#764ba2');

        console.log(`🎨 Organizer has blue color scheme: ${organizerHasBlueScheme ? '✅' : '❌'}`);
        console.log(`🎨 Customer has purple color scheme: ${customerHasPurpleScheme ? '✅' : '❌'}`);

        console.log('\n🎉 Distinct Email Template Test Completed!');

        if (templatesAreDifferent && organizerHasVML && customerHasVML &&
            organizerHasBlueScheme && customerHasPurpleScheme) {
            console.log('✅ ALL TESTS PASSED - Email system is ready for Outlook with distinct templates!');
        } else {
            console.log('⚠️  Some tests failed - please check the template implementation');
            if (!templatesAreDifferent) console.log('  ❌ Templates are identical');
            if (!organizerHasVML) console.log('  ❌ Organizer template missing Outlook VML');
            if (!customerHasVML) console.log('  ❌ Customer template missing Outlook VML');
            if (!organizerHasBlueScheme) console.log('  ❌ Organizer template missing blue color scheme');
            if (!customerHasPurpleScheme) console.log('  ❌ Customer template missing purple color scheme');
        }

    } catch (error) {
        console.error('❌ Test failed:', error.message);
        console.error(error.stack);
    }
}

// Run the test
if (require.main === module) {
    testDistinctEmails();
}

module.exports = { testDistinctEmails };
