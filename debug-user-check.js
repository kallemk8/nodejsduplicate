const mongoose = require('mongoose');

// Connect to database - Check which database connection is being used
const connectionStrings = [
    'mongodb://localhost:27017/calendly-clone',
    'mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0'
];

async function checkUser() {
    const targetUserId = '6888b0da04794ba9e311d983';
    console.log(`🔍 Checking if user ID ${targetUserId} exists...`);

    for (const connectionString of connectionStrings) {
        try {
            console.log(`\n🔗 Trying connection: ${connectionString.includes('@cluster') ? 'MongoDB Atlas' : 'Local MongoDB'}`);

            await mongoose.connect(connectionString, {
                useNewUrlParser: true,
                useUnifiedTopology: true,
            });

            console.log('✅ Connected successfully');

            // Create User model
            const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));

            // Check if the specific user exists
            const specificUser = await User.findById(targetUserId);
            if (specificUser) {
                console.log(`✅ Found user: ${specificUser.email || 'No email'} (Status: ${specificUser.accountStatus || 'Unknown'})`);
            } else {
                console.log(`❌ User ${targetUserId} not found in this database`);
            }

            // Get all users
            const allUsers = await User.find({}, 'email _id accountStatus name');
            console.log(`📊 Total users found: ${allUsers.length}`);

            if (allUsers.length > 0) {
                console.log('Available users:');
                allUsers.slice(0, 5).forEach(user => {
                    console.log(`   - ID: ${user._id}`);
                    console.log(`     Email: ${user.email || 'N/A'}`);
                    console.log(`     Status: ${user.accountStatus || 'N/A'}`);
                    console.log('   ---');
                });

                if (allUsers.length > 5) {
                    console.log(`   ... and ${allUsers.length - 5} more users`);
                }
            }

            await mongoose.disconnect();
            break; // If successful, break out of loop

        } catch (error) {
            console.log(`❌ Connection failed: ${error.message}`);
            try {
                await mongoose.disconnect();
            } catch (e) { }
        }
    }
}

checkUser().then(() => {
    console.log('\n🏁 Check completed');
    process.exit(0);
}).catch(err => {
    console.error('❌ Error:', err);
    process.exit(1);
});
