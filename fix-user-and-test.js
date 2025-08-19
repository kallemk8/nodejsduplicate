const mongoose = require('mongoose');

const mongoUri = 'mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0';
const correctUserId = '6889bd5b309eeca7412b8a63';

async function fixUserAndTest() {
    try {
        console.log('🔗 Connecting to MongoDB Atlas...');
        await mongoose.connect(mongoUri);
        console.log('✅ Connected to database');

        const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));

        // Get the current user
        const user = await User.findById(correctUserId);
        console.log('\n📋 Current user details:');
        console.log(`   - ID: ${user._id}`);
        console.log(`   - Email: ${user.email}`);
        console.log(`   - Account Status: ${user.accountStatus || 'NOT SET'}`);

        // Update user to have active status if not set
        if (!user.accountStatus || user.accountStatus !== 'active') {
            console.log('\n🔧 Setting account status to active...');
            await User.findByIdAndUpdate(correctUserId, {
                accountStatus: 'active'
            });
            console.log('✅ User account status updated to active');
        } else {
            console.log('✅ User account status is already active');
        }

        // Test the API endpoint URL with correct user ID
        console.log('\n🚀 Test these URLs in your browser or frontend:');
        console.log(`✅ Correct API URL: http://localhost:5000/api/v1/calendar-settings/available-slots?userId=${correctUserId}&date=2025-07-30&timezone=America%2FNew_York&duration=30`);
        console.log(`❌ Wrong API URL (what you were using): http://localhost:5000/api/v1/calendar-settings/available-slots?userId=6888b0da04794ba9e311d983&date=2025-07-30&timezone=America%2FNew_York&duration=30`);

        console.log('\n📝 Frontend Update Required:');
        console.log(`Update your frontend code to use the correct user ID: ${correctUserId}`);

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.disconnect();
        console.log('\n🔌 Disconnected from database');
    }
}

fixUserAndTest();
