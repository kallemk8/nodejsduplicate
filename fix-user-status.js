const mongoose = require('mongoose');

// Connect to database
mongoose.connect('mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0');

mongoose.connection.once('open', async () => {
    console.log('🔗 Connected to MongoDB');
    
    try {
        // Define User model
        const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
        
        const userId = '6888b0da04794ba9e311d983';
        console.log(`🔍 Checking user account status: ${userId}`);
        
        // Find the user
        const user = await User.findById(userId);
        
        if (user) {
            console.log('👤 User found:');
            console.log(`   - Email: ${user.email}`);
            console.log(`   - Name: ${user.name || 'N/A'}`);
            console.log(`   - Account Status: ${user.accountStatus || 'N/A'}`);
            console.log(`   - Is Verified: ${user.isVerified || false}`);
            console.log(`   - Created: ${user.createdAt}`);
            
            // **FIX**: Set account status to active
            if (user.accountStatus !== 'active') {
                console.log('🔧 Setting account status to active...');
                user.accountStatus = 'active';
                user.isVerified = true; // Also ensure verified
                await user.save();
                console.log('✅ User account activated for public booking!');
            } else {
                console.log('✅ User account is already active');
            }
            
        } else {
            console.log('❌ User not found');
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
