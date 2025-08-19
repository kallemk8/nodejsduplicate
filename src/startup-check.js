/**
 * Backend startup verification script
 * This tests if the server starts correctly with all routes
 */

console.log('🔧 Backend Startup Verification...\n');

// Test 1: Check if all required modules exist
console.log('📦 Checking required modules...');

const modules = [
    './config/config',
    './middleware/errorHandler',
    './routes',
    './routes/demoRoutes',
    './routes/publicScheduleRoutes',
    './routes/emailRoutes',
    './routes/notificationRoutes',
    './routes/chatbotRoutes'
];

let allModulesExist = true;

modules.forEach(module => {
    try {
        require(module);
        console.log(`✅ ${module}`);
    } catch (error) {
        console.log(`❌ ${module} - ${error.message}`);
        allModulesExist = false;
    }
});

// Test 2: Check environment variables
console.log('\n🔧 Checking environment variables...');
const requiredEnvVars = ['MONGODB_URI', 'JWT_SECRET', 'GEMINI_API_KEY'];

requiredEnvVars.forEach(envVar => {
    if (process.env[envVar]) {
        console.log(`✅ ${envVar}: configured`);
    } else {
        console.log(`❌ ${envVar}: missing`);
        allModulesExist = false;
    }
});

// Test 3: Try to start the server
if (allModulesExist) {
    console.log('\n🚀 All checks passed! Starting server...');
    require('./server');
} else {
    console.log('\n❌ Some modules or environment variables are missing.');
    console.log('Please check the errors above and fix them before starting the server.');
    process.exit(1);
}
