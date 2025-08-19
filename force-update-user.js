const mongoose = require('mongoose');

const mongoUri = 'mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0';
const correctUserId = '6889bd5b309eeca7412b8a63';

async function forceUpdateUser() {
    try {
        console.log('🔗 Connecting to MongoDB Atlas...');
        await mongoose.connect(mongoUri);
        console.log('✅ Connected to database');

        const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));

        // Get the current user before update
        console.log('\n📋 BEFORE update:');
        const userBefore = await User.findById(correctUserId);
        console.log(JSON.stringify(userBefore, null, 2));

        // Force update the user status
        const updateResult = await User.findByIdAndUpdate(
            correctUserId,
            {
                accountStatus: 'active',
                isActive: true,
                status: 'active'
            },
            { new: true }
        );

        console.log('\n📋 AFTER update:');
        console.log(JSON.stringify(updateResult, null, 2));

        // Verify the update worked
        const userAfter = await User.findById(correctUserId);
        console.log('\n✅ Final verification:');
        console.log(`   - Account Status: ${userAfter.accountStatus}`);
        console.log(`   - Is Active: ${userAfter.isActive}`);
        console.log(`   - Status: ${userAfter.status}`);

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.disconnect();
        console.log('\n🔌 Disconnected from database');
    }
}

forceUpdateUser();
