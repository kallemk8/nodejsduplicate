const axios = require('axios');


const AdvancedIntegration = require('../models/AdvancedIntegration');

// Get active Zoom credentials for a user
async function getActiveZoomCredentials(userId) {
  const integration = await AdvancedIntegration.findOne({
    userId,
    service: 'zoom',
    isActive: true
  });
  if (!integration || !integration.credentials) {
    throw new Error('No active Zoom integration found for user');
  }
  return integration.credentials;
}
// 1. Get access token using clientId/clientSecret
async function getAccessToken(clientId, clientSecret, accountId) {
  const tokenUrl = 'https://zoom.us/oauth/token';
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const res = await axios.post(`${tokenUrl}?grant_type=account_credentials&account_id=${accountId}`, null, {
    headers: {
      Authorization: `Basic ${credentials}`
    }
  });

  return res.data.access_token;
}

async function createZoomMeetingForUser(userId, topic, startTime, duration) {
  const creds = await getActiveZoomCredentials(userId);
  const accessToken = await getAccessToken(creds.ZOOM_CLIENT_ID, creds.ZOOM_CLIENT_SECRET, creds.ZOOM_ACCOUNT_ID);

  const url = `https://api.zoom.us/v2/users/me/meetings`;
    try {
  const res = await axios.post(url, {
    topic,
    type: 2, // scheduled
    start_time: startTime,
    duration,
    timezone: "Asia/Kolkata",
    settings: {
      host_video: true,
      participant_video: true
    }
  }, {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });
  console.log("Zoom Meeting Created:", res.data);
  return res.data;
    } catch (error) {
    console.error('Error creating Zoom meeting:', error.response ? error.response.data : error.message);
    throw new Error('Failed to create Zoom meeting');
  }
}

module.exports = {
  getActiveZoomCredentials,
  getAccessToken,
  createZoomMeetingForUser
};