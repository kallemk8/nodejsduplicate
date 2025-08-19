const mongoose = require('mongoose');

const mongoUri = 'mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0';
const correctUserId = '6889bd5b309eeca7412b8a63';

async function simulateApiCall() {
    try {
        console.log('🔗 Connecting to MongoDB Atlas...');
        await mongoose.connect(mongoUri);
        console.log('✅ Connected to database');

        // Use the same User model as the backend
        const User = require('./src/models/User');

        console.log(`\n🔍 Simulating API call for user: ${correctUserId}`);

        // This is exactly what the API does
        const user = await User.findById(correctUserId);

        if (!user) {
            console.log('❌ User not found - API would return 404');
            return;
        }

        console.log(`✅ User found: ${user.email}`);
        console.log(`📋 Account Status: "${user.accountStatus}"`);
        console.log(`📋 Account Status Type: ${typeof user.accountStatus}`);

        // Check the exact condition from the API
        if (user.accountStatus !== 'active') {
            console.log('❌ API Check Failed: user.accountStatus !== "active"');
            console.log(`   Current value: "${user.accountStatus}"`);
            console.log(`   Expected: "active"`);
            console.log(`   Comparison result: ${user.accountStatus !== 'active'}`);

            // Try to fix it again
            console.log('\n🔧 Attempting to fix the account status...');
            const updatedUser = await User.findByIdAndUpdate(
                correctUserId,
                {
                    accountStatus: 'active'
                },
                { new: true }
            );

            console.log(`✅ Updated account status: "${updatedUser.accountStatus}"`);

        } else {
            console.log('✅ API Check Passed: User account is active for public booking');
        }

        // Also check if there are calendar settings
        const CalendarSettings = require('./src/models/CalendarSettings');
        const settings = await CalendarSettings.findOne({
            userId: correctUserId,
            meetingTypeId: null
        });

        if (!settings) {
            console.log('\n⚠️  No calendar settings found for this user');
            console.log('   This might cause the API to return an error later');
        } else {
            console.log('\n✅ Calendar settings found');
        }

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.disconnect();
        console.log('\n🔌 Disconnected from database');
    }
}

simulateApiCall();
