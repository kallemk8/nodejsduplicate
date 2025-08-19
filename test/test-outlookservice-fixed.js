// Test our fixed outlookService directly
const outlookService = require('../src/services/outlookService');

async function testOutlookServiceFixed() {
    try {
        console.log('🔍 Testing the fixed OutlookService directly...');

        // We already have an instance since it's exported as a singleton

        // Initialize (though not required for token exchange)
        await outlookService.initialize();

        // Test with mock credentials and code
        const mockCode = 'mock_authorization_code';
        const mockCredentials = {
            clientId: 'afbb22c1-af38-432e-82b2-84420b948042',
            clientSecret: 'VxN8Q~xKEFVEtQb8rpKygOrN1~o8.OlDkBeSmb._',
            tenantId: 'common',
            redirectUri: 'http://localhost:3000/auth/outlook/callback'
        };

        console.log('📤 Calling exchangeCodeForTokens with mock code...');
        const result = await outlookService.exchangeCodeForTokens(mockCode, mockCredentials);

        console.log('📥 Result from token exchange:', JSON.stringify(result, null, 2));

        if (!result.success && result.errorDetails) {
            console.log('📥 Error details available:', JSON.stringify(result.errorDetails, null, 2));
        }

    } catch (error) {
        console.error('❌ Unexpected test error:', error);
    }
}

testOutlookServiceFixed();
