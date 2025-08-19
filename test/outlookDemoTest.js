const outlookService = require('../src/services/outlookService');

(async () => {
    try {
        console.log('Testing Outlook Integration: Creating a demo calendar event...');

        // Replace with the email to test
        const testEmail = 'naveen.k@vitelglobal.com';

        // Verify credentials
        const credentialsVerified = await outlookService.verifyCredentials();
        if (!credentialsVerified) {
            console.error('Outlook credentials are not properly configured.');
            return;
        }

        // Create a demo event
        const result = await outlookService.createDemoEvent(testEmail);
        console.log('Demo event created successfully:', result);
    } catch (error) {
        console.error('Error during Outlook demo test:', error.message);
    }
})();
