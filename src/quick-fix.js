const CalendarSettings = require('./models/CalendarSettings');
const mongoose = require('mongoose');
require('dotenv').config();

async function quickFix() {
    console.log('🔧 Quick Calendar Settings Fix');

    try {
        console.log('Connecting to:', process.env.MONGODB_URI?.substring(0, 20) + '...');
        await mongoose.connect(process.env.MONGODB_URI);

        const settings = await CalendarSettings.findOne({
            userId: '6888b0da04794ba9e311d983'
        });

        if (settings) {
            console.log('Current enabled days:', Object.keys(settings.weeklySchedule).filter(d => settings.weeklySchedule[d].enabled));

            // Enable Monday-Friday
            settings.weeklySchedule.monday.enabled = true;
            settings.weeklySchedule.tuesday.enabled = true;
            settings.weeklySchedule.wednesday.enabled = true;
            settings.weeklySchedule.friday.enabled = true;

            await settings.save();

            console.log('✅ Fixed! Now enabled:', Object.keys(settings.weeklySchedule).filter(d => settings.weeklySchedule[d].enabled));
        } else {
            console.log('❌ Settings not found');
        }

        mongoose.connection.close();
    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

quickFix();
