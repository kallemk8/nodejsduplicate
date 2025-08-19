const axios = require('axios');
const AdvancedIntegration = require('../models/AdvancedIntegration');

// Get active VitelGlobal credentials for a user
async function getActiveVitelGlobalCredentials(userId) {
  const integration = await AdvancedIntegration.findOne({
    userId,
    service: 'vitelglobal',
    isActive: true
  });
  if (!integration || !integration.credentials) {
    throw new Error('No VitelGlobal integration found. Please set up VitelGlobal integration in Settings → Integrations.');
  }
  return integration.credentials;
}
 
// Create VitelGlobal meeting
async function createVitelGlobalMeeting(userId, topic, startTime, duration) {
  try {
    console.log('🎥 Creating VitelGlobal meeting...');
    
    const creds = await getActiveVitelGlobalCredentials(userId);
    console.log('VitelGlobal credentials found for user:', creds);

   
    // Calculate end time
    const startDateTime = new Date(startTime);
    const endDateTime = new Date(startDateTime.getTime() + duration * 60000);

    // Format startDateTime as "YYYY-MM-DD HH:mm:ss"
    const formattedStartDateTime = startDateTime.toISOString().slice(0, 19).replace('T', ' ');

    // Create VitelGlobal meeting
    const meetingData = {
      api_key:  creds.api_key,
      api_secret:  creds.api_secret,
        "subject": "Team Sync",
        "meeting_date": formattedStartDateTime,
        "meeting_duration_hour": 1,
        "meeting_duration_minute": 30,
        "recurring_status": false,
        "timezone": "Asia/Kolkata",
        "video_host": true,
        "video_participant": true,
        "audio_host": true,
        "audio_participant": true,
        "description": "Weekly team meeting"

    };

    console.log('Creating VitelGlobal meeting...');
    
    const response = await axios.post(
      'https://api.vitelmeet.com/meeting/createmeeting_details/',
      meetingData,
      {
        headers: {  'Content-Type': 'application/json' }
      }
    );
    
    // console.log('✅ VitelGlobal meeting created successfully');
    
    // // Get the complete meeting details from the list API
    // const response2 = await axios.get(`https://api.vitelmeet.com/meeting/listmeetings_details/?api_key=${creds.api_key}&api_secret=${creds.api_secret}`);
    
    // console.log('✅ VitelGlobal meeting details retrieved:', response2.data);
    
    // Return the complete meeting data from the list API
    console.log('✅ VitelGlobal meeting created successfully:', response.data);
    return response.data;
  } catch (error) {
    console.log(error.response);
    console.error('❌ Error creating VitelGlobal meeting:', error.response?.data || error.message);
    
    if (error.message.includes('No VitelGlobal integration found')) {
      throw new Error('VitelGlobal integration not set up. Please configure VitelGlobal in Settings → Integrations.');
    }
    
    if (error.message.includes('authorization expired') || error.message.includes('Failed to refresh')) {
      throw new Error('VitelGlobal authorization expired. Please reconnect VitelGlobal in Settings → Integrations.');
    }
    
    if (error.response?.status === 401) {
      throw new Error('VitelGlobal authorization expired. Please reconnect VitelGlobal in Settings → Integrations.');
    }
    
    if (error.response?.status === 403) {
      throw new Error('Insufficient permissions for VitelGlobal. Please ensure proper permissions are granted during authorization.');
    }
    
    throw new Error(`Failed to create VitelGlobal meeting: ${error.response?.data?.error?.message || error.message}`);
  }
}
    

module.exports = {
  getActiveVitelGlobalCredentials,
  
  createVitelGlobalMeeting,

};
