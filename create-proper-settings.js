const mongoose = require('mongoose');

// Connect to database
mongoose.connect('mongodb+srv://kandulanaveennaidu017:ybsFqBX3Z7NVAmZu@cluster0.fslwe91.mongodb.net/calendly_clone?retryWrites=true&w=majority&appName=Cluster0');

mongoose.connection.once('open', async () => {
    console.log('🔗 Connected to MongoDB');
    
    try {
        // Define CalendarSettings model
        const CalendarSettings = mongoose.model('CalendarSettings', new mongoose.Schema({}, { strict: false }));
        
        const userId = '6888b0da04794ba9e311d983';
        console.log(`🔍 Creating proper calendar settings for user: ${userId}`);
        
        // First, delete any existing settings
        await CalendarSettings.deleteMany({ userId: userId });
        console.log('🗑️ Deleted existing settings');
        
        // Create new settings with Thursday ENABLED
        const defaultSlot = {
            startTime: '09:00',
            endTime: '17:00',
            timezone: 'America/New_York'
        };
        
        const newSettings = new CalendarSettings({
            userId: userId,
            meetingTypeId: null, // Global settings
            weeklySchedule: {
                monday: { enabled: false, timeSlots: [defaultSlot] },
                tuesday: { enabled: false, timeSlots: [defaultSlot] },
                wednesday: { enabled: false, timeSlots: [defaultSlot] },
                thursday: { enabled: true, timeSlots: [defaultSlot] }, // ← ENABLED!
                friday: { enabled: false, timeSlots: [defaultSlot] },
                saturday: { enabled: false, timeSlots: [] },
                sunday: { enabled: false, timeSlots: [] }
            },
            bufferSettings: {
                bufferTimeBefore: 0,
                bufferTimeAfter: 0,
                dailyMeetingLimit: 10
            },
            bookingRestrictions: {
                maxAdvanceBookingDays: 30,
                minimumNoticeHours: 1, // Allow bookings with short notice
                requireApproval: false,
                allowRescheduling: true,
                allowCancellation: true
            },
            blockedDates: [],
            organizerTimezone: 'America/New_York',
            isGlobal: true,
            lastUpdated: new Date()
        });
        
        await newSettings.save();
        
        console.log('✅ Created new calendar settings with Thursday ENABLED!');
        console.log('📋 Thursday settings:');
        console.log(JSON.stringify(newSettings.weeklySchedule.thursday, null, 2));
        
        // Verify by reading it back
        const verifySettings = await CalendarSettings.findOne({ userId: userId });
        console.log('🔍 Verification - Thursday enabled:', verifySettings.weeklySchedule.thursday.enabled);
        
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
