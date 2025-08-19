const mongoose = require('mongoose');

// Connect to database
mongoose.connect('mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0');

mongoose.connection.once('open', async () => {
    console.log('🔗 Connected to MongoDB');
    
    try {
        // Get users
        const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
        const users = await User.find({}, { _id: 1, email: 1, name: 1 }).limit(10);
        
        console.log('📊 Available Users:');
        users.forEach(user => {
            console.log(`   - ID: ${user._id.toString()}`);
            console.log(`     Email: ${user.email || 'N/A'}`);
            console.log(`     Name: ${user.name || 'N/A'}`);
            console.log('   ---');
        });
        
        if (users.length > 0) {
            const testUserId = users[0]._id.toString();
            console.log(`✅ Using test user ID: ${testUserId}`);
            
            // Test if this is a valid MongoDB ObjectId
            console.log('🧪 Testing MongoDB ObjectId validity:');
            console.log(`   - Is valid ObjectId: ${mongoose.Types.ObjectId.isValid(testUserId)}`);
            console.log(`   - Length: ${testUserId.length}`);
        }
        
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        mongoose.connection.close();
        console.log('🔒 Database connection closed');
    }
});

mongoose.connection.on('error', (error) => {
    console.error('❌ MongoDB connection error:', error);
});
