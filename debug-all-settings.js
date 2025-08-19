const mongoose = require('mongoose');

// Connect to database
mongoose.connect('mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0');

mongoose.connection.once('open', async () => {
    console.log('🔗 Connected to MongoDB');
    
    try {
        // Define CalendarSettings model
        const CalendarSettings = mongoose.model('CalendarSettings', new mongoose.Schema({}, { strict: false }));
        
        const userId = '6888b0da04794ba9e311d983';
        console.log(`🔍 Checking ALL calendar settings for user: ${userId}`);
        
        // Find ALL calendar settings for this user
        const allSettings = await CalendarSettings.find({ userId: userId });
        
        console.log(`📊 Found ${allSettings.length} calendar settings records:`);
        
        allSettings.forEach((setting, index) => {
            console.log(`\n📋 Record ${index + 1}:`);
            console.log(`   - ID: ${setting._id}`);
            console.log(`   - meetingTypeId: ${setting.meetingTypeId || 'null (global)'}`);
            console.log(`   - isGlobal: ${setting.isGlobal}`);
            console.log(`   - lastUpdated: ${setting.lastUpdated}`);
            console.log(`   - Thursday enabled: ${setting.weeklySchedule?.thursday?.enabled}`);
            console.log(`   - Thursday slots: ${setting.weeklySchedule?.thursday?.timeSlots?.length || 0}`);
            
            if (setting.weeklySchedule?.thursday?.timeSlots?.length > 0) {
                console.log(`   - Thursday time range: ${setting.weeklySchedule.thursday.timeSlots[0].startTime} - ${setting.weeklySchedule.thursday.timeSlots[0].endTime}`);
            }
        });
        
        // Also check if there are any with specific meetingTypeId
        const specificSettings = await CalendarSettings.find({ 
            userId: userId, 
            meetingTypeId: { $ne: null } 
        });
        
        if (specificSettings.length > 0) {
            console.log(`\n🎯 Found ${specificSettings.length} meeting-type-specific settings:`);
            specificSettings.forEach((setting, index) => {
                console.log(`   ${index + 1}. meetingTypeId: ${setting.meetingTypeId} - Thursday: ${setting.weeklySchedule?.thursday?.enabled}`);
            });
        }
        
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        mongoose.connection.close();
        console.log('\n🔒 Database connection closed');
    }
});

mongoose.connection.on('error', (error) => {
    console.error('❌ MongoDB connection error:', error);
});
