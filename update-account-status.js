const mongoose = require('mongoose');

const mongoUri = 'mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0';
const correctUserId = '6889bd5b309eeca7412b8a63';

async function updateUserWithAccountStatus() {
    try {
        console.log('🔗 Connecting to MongoDB Atlas...');
        await mongoose.connect(mongoUri);
        console.log('✅ Connected to database');

        // Use the updated User model
        const User = require('./src/models/User');

        console.log(`\n🔍 Updating user: ${correctUserId}`);

        // Force update the user with accountStatus
        const updatedUser = await User.findByIdAndUpdate(
            correctUserId,
            {
                $set: { accountStatus: 'active' }
            },
            {
                new: true,
                upsert: false
            }
        );

        if (!updatedUser) {
            console.log('❌ User not found');
            return;
        }

        console.log('✅ User updated successfully!');
        console.log(`   - Email: ${updatedUser.email}`);
        console.log(`   - Account Status: ${updatedUser.accountStatus}`);

        // Verify the update
        const verifyUser = await User.findById(correctUserId);
        console.log('\n🔍 Verification:');
        console.log(`   - Account Status: ${verifyUser.accountStatus}`);
        console.log(`   - Type: ${typeof verifyUser.accountStatus}`);
        console.log(`   - Check (accountStatus !== 'active'): ${verifyUser.accountStatus !== 'active'}`);

        if (verifyUser.accountStatus === 'active') {
            console.log('\n✅ SUCCESS! User is now ready for public booking API calls');
            console.log(`🔗 Test URL: http://localhost:5000/api/v1/calendar-settings/available-slots?userId=${correctUserId}&date=2025-07-30&timezone=America%2FNew_York&duration=30`);
        } else {
            console.log('\n❌ Still having issues with account status');
        }

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.disconnect();
        console.log('\n🔌 Disconnected from database');
    }
}

updateUserWithAccountStatus();
