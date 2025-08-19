const mongoose = require('mongoose');

// Connect to database
mongoose.connect('mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0');

mongoose.connection.once('open', async () => {
    console.log('🔗 Connected to MongoDB');
    
    try {
        // Define CalendarSettings model
        const CalendarSettings = mongoose.model('CalendarSettings', new mongoose.Schema({}, { strict: false }));
        
        const userId = '6888b0da04794ba9e311d983';
        console.log(`🔍 Finding calendar settings for user: ${userId}`);
        
        // Find the calendar settings for this user
        const settings = await CalendarSettings.findOne({ userId: userId });
        
        if (settings) {
            console.log('📋 Current Thursday settings:');
            console.log(JSON.stringify(settings.weeklySchedule?.thursday, null, 2));
            
            // Enable Thursday
            if (!settings.weeklySchedule) {
                settings.weeklySchedule = {};
            }
            
            settings.weeklySchedule.thursday = {
                enabled: true,  // ← **FIX: Enable Thursday**
                timeSlots: [
                    {
                        startTime: "09:00",
                        endTime: "17:00",
                        timezone: "America/New_York"
                    }
                ]
            };
            
            // Save the updated settings
            await settings.save();
            
            console.log('✅ Thursday enabled successfully!');
            console.log('📋 Updated Thursday settings:');
            console.log(JSON.stringify(settings.weeklySchedule.thursday, null, 2));
            
        } else {
            console.log('❌ No calendar settings found for this user');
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
