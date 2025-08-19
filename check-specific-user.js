const mongoose = require('mongoose');

// Use the MongoDB Atlas connection string from the .env file
const mongoUri = 'mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0';

const targetUserId = '6888b0da04794ba9e311d983';

async function checkSpecificUser() {
    try {
        console.log('🔗 Connecting to MongoDB Atlas...');
        await mongoose.connect(mongoUri);
        console.log('✅ Connected to database');

        // Create User model
        const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));

        console.log(`\n🔍 Looking for user ID: ${targetUserId}`);

        // Check if the specific user exists
        const user = await User.findById(targetUserId);

        if (user) {
            console.log('✅ USER FOUND!');
            console.log(`   - Email: ${user.email || 'No email'}`);
            console.log(`   - Name: ${user.name || 'No name'}`);
            console.log(`   - Account Status: ${user.accountStatus || 'Not set'}`);
            console.log(`   - Created: ${user.createdAt || 'Unknown'}`);
        } else {
            console.log('❌ USER NOT FOUND');

            // Get all users to see what's available
            const allUsers = await User.find({}, 'email _id accountStatus name').limit(10);
            console.log(`\n📊 Found ${allUsers.length} users in database:`);

            allUsers.forEach((u, index) => {
                console.log(`   ${index + 1}. ID: ${u._id}`);
                console.log(`      Email: ${u.email || 'N/A'}`);
                console.log(`      Status: ${u.accountStatus || 'N/A'}`);
                console.log('   ---');
            });
        }

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.disconnect();
        console.log('\n🔌 Disconnected from database');
    }
}

checkSpecificUser();
