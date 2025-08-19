const axios = require('axios');
const AdvancedIntegration = require('../models/AdvancedIntegration');
const jwt = require("jsonwebtoken");
// Get active Teams credentials for a user
async function getActiveTeamsCredentials(userId) {
  const integration = await AdvancedIntegration.findOne({
    userId,
    service: 'teams',
    isActive: true
  });
  if (!integration || !integration.credentials) {
    throw new Error('No Teams integration found. Please set up Microsoft Teams integration in Settings → Integrations.');
  }
  return integration.credentials;
}

async function getTeamsCredentials(userId) {
  const integration = await AdvancedIntegration.findOne({
    userId,
    service: 'teams',
    
  });
  if (!integration || !integration.credentials) {
    throw new Error('No Teams integration found. Please set up Microsoft Teams integration in Settings → Integrations.');
  }
  return integration.credentials;
}



async  function getUserId(accessToken) {
  const response = await axios.get("https://graph.microsoft.com/v1.0/me", {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  console.log("User ID:", response.data.id); // This is the userId
  console.log("User Principal Name:", response.data.userPrincipalName);
  return response.data.id;
}
function getScopesFromAccessToken(accessToken) {
  const decoded = jwt.decode(accessToken); // Just decodes, doesn't verify signature
  if (!decoded) {
    throw new Error("Invalid access token format");
  }

  // Scopes can appear as 'scp' (string) or 'roles' (array) depending on token type
  const scopes = decoded.scp ? decoded.scp.split(" ") : decoded.roles || [];
  return scopes;
}

// Check if Outlook access token is valid
async function isOutlookTokenValid(accessToken) {
  try {
    const res = await axios.get(
      "https://graph.microsoft.com/v1.0/me",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    return { valid: true, user: res.data };
  } catch (err) {
    if (err.response) {
      return { valid: false, status: err.response.status, error: err.response.data };
    }
    return { valid: false, error: err.message };
  }
}
 

// Refresh Microsoft access token using refresh token (delegated permissions)
async function refreshTeamsToken(clientId, clientSecret, refreshToken, tenantId = 'common') {
  try {
    console.log('🔄 Refreshing Microsoft Teams access token...');
    
    if (!refreshToken) {
      throw new Error('No refresh token available. Teams OAuth authorization needs to be completed first.');
    }
    
    const data = new URLSearchParams();
    data.append('client_id', clientId);
    data.append('client_secret', clientSecret);
    data.append('refresh_token', refreshToken);
    data.append('grant_type', 'refresh_token');
    
    // Use the same scopes as in the initial auth
    const scopes = [
      "openid",
      "profile", 
      "offline_access",
      "https://graph.microsoft.com/OnlineMeetings.ReadWrite",
      "https://graph.microsoft.com/Calendars.ReadWrite",
      "https://graph.microsoft.com/User.Read"
    ].join(" ");
    data.append('scope', scopes);
    
    const response = await axios.post(
      `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
      data,
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      }
    );

    console.log('✅ Teams access token refreshed successfully');
    return response.data.access_token;
  } catch (error) {
    console.error('❌ Error refreshing Teams token:', error.response?.data || error.message);
    
    if (error.response?.data?.error === 'invalid_grant') {
      throw new Error('Teams authorization expired. Please reconnect Microsoft Teams in Settings → Integrations.');
    }
    
    throw new Error(`Failed to refresh Microsoft Teams token: ${error.response?.data?.error_description || error.message}`);
  }
}

async function getAccessToken(TENANT_ID, CLIENT_ID, CLIENT_SECRET) {
  const url = `https://login.microsoftonline.com/${TENANT_ID}/oauth2/v2.0/token`;

  const data = new URLSearchParams();
  data.append('grant_type', 'client_credentials');
  data.append('client_id', CLIENT_ID);
  data.append('client_secret', CLIENT_SECRET);
  data.append('scope', 'https://graph.microsoft.com/.default');

  const headers = {
    'Content-Type': 'application/x-www-form-urlencoded'
  };

  const res = await axios.post(url, data, { headers });
  return res.data.access_token;
}
// Create Teams meeting using Microsoft Graph API
async function createTeamsMeetings(userId, topic, startTime, duration) {
    const creds = await getActiveTeamsCredentials(userId);
    console.log("Active Teams Credentials found for user:", userId);
    
    try {
        // Use refresh token to get a user access token (not app-only)
        let accessToken;
        
        if (creds.TEAMS_REFRESH_TOKEN) {
            // Always refresh the token to ensure it's valid
            console.log('🔄 Refreshing Teams access token...');
            accessToken = await refreshTeamsToken(
                creds.TEAMS_CLIENT_ID,
                creds.TEAMS_CLIENT_SECRET,
                creds.TEAMS_REFRESH_TOKEN,
                creds.TEAMS_TENANT_ID || 'common'
            );
            
            // Update the stored access token
            const AdvancedIntegration = require('../models/AdvancedIntegration');
            await AdvancedIntegration.findOneAndUpdate(
                { userId, service: 'teams' },
                { 
                    'credentials.TEAMS_ACCESS_TOKEN': accessToken,
                    lastUpdated: new Date()
                }
            );
            
        } else {
            // Fallback to existing method but show better error
            throw new Error('Teams OAuth not completed. Please authorize Microsoft Teams in Settings → Integrations.');
        }
        
        console.log("✅ Valid access token obtained");
        const meeting = await createTeamsMeeting(accessToken, topic, startTime, duration, creds.TEAMS_TENANT_ID);
        console.log("✅ Teams Meeting Created:", meeting.id);
        return {
            joinUrl: meeting.joinWebUrl || meeting.joinUrl,
            meetingId: meeting.id,
            subject: meeting.subject
        }
    } catch (error) {
        console.error('❌ Error creating Teams meeting:', error.message);
        
        // Provide more specific error messages
        if (error.message.includes('authorization expired') || error.message.includes('invalid_grant')) {
            throw new Error('Teams authorization expired. Please reconnect Microsoft Teams in Settings → Integrations.');
        }
        
        if (error.message.includes('insufficient permissions') || error.message.includes('403')) {
            throw new Error('Insufficient Teams permissions. Please reconnect Microsoft Teams with all required permissions.');
        }
        
        throw new Error(`Failed to create Microsoft Teams meeting: ${error.message}`);
    }
}


async function createTeamsMeeting(accessToken, topic, startTime, duration, tenantId) {
  try {
    // Validate inputs
    if (!accessToken) {
      throw new Error('Access token is required');
    }
    if (!startTime) {
      throw new Error('Start time is required');
    }
    if (!duration || duration <= 0) {
      throw new Error('Valid duration is required');
    }

    // Validate token before proceeding
    const tokenCheck = await isOutlookTokenValid(accessToken);
    if (!tokenCheck.valid) {
      console.error('❌ Token validation failed:', tokenCheck.error);
      throw new Error('Teams authorization expired. Please reconnect Microsoft Teams in Settings → Integrations.');
    }
    
    console.log('✅ Token is valid for user:', tokenCheck.user.displayName);

    // Check token scopes
    try {
      const scopes = getScopesFromAccessToken(accessToken);
      console.log('📋 Token scopes:', scopes);
    } catch (scopeError) {
      console.warn('⚠️ Could not read token scopes:', scopeError.message);
    }

    // Use /me/onlineMeetings endpoint for Teams meetings (not calendar events)
    const url = `https://graph.microsoft.com/v1.0/me/onlineMeetings`;;

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
       
    };

    // Calculate proper start and end times
    const startDateTime = new Date(startTime);
    const endDateTime = new Date(startDateTime.getTime() + (duration * 60000)); // duration in minutes

    // Validate date objects
    if (isNaN(startDateTime.getTime()) || isNaN(endDateTime.getTime())) {
      throw new Error('Invalid date/time values provided');
    }

    const body = {
      subject: topic || 'Teams Meeting',
      startDateTime: startDateTime.toISOString(),
      endDateTime: endDateTime.toISOString()
    };

    console.log('Creating Teams meeting with body:', body);
    console.log('Using access token (first 20 chars):', accessToken.substring(0, 20) + '...');
    
    const res = await axios.post(url, body, { headers });
    console.log('Teams meeting created successfully');
    return res.data;
  } catch (error) {
    console.error('❌ Error in createTeamsMeeting:', error.response?.data || error.message);
    console.error('❌ Full error details:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      headers: error.response?.headers,
      url: error.config?.url,
      method: error.config?.method
    });
    
    if (error.response?.status === 401) {
      throw new Error('Teams authorization expired. Please reconnect Microsoft Teams in Settings → Integrations.');
    }
    
    if (error.response?.status === 403) {
      // More specific error message for permissions
      const errorDetails = error.response?.data?.error?.message || 'Insufficient permissions';
      throw new Error(`Insufficient permissions for Teams: ${errorDetails}. Please ensure you grant all requested permissions during authorization and try reconnecting Microsoft Teams.`);
    }
    
    if (error.response?.status === 400) {
      const errorDetails = error.response?.data?.error?.message || 'Bad request';
      throw new Error(`Invalid request to Teams API: ${errorDetails}. Please check the meeting details and try again.`);
    }
    
    // Handle the specific TeamsMeetingProcessorException
    if (error.response?.data?.error?.message?.includes('TeamsMeetingProcessorException')) {
      console.log('🔄 Trying alternative meeting creation method...');
      try {
        // Alternative method: Create a simple meeting without start/end times
        const alternativeBody = {
          subject: topic || 'Teams Meeting'
        };
        
        const alternativeRes = await axios.post(url, alternativeBody, { headers });
        console.log('✅ Teams meeting created using alternative method');
        return alternativeRes.data;
      } catch (altError) {
        console.error('❌ Alternative method also failed:', altError.response?.data || altError.message);
        throw new Error('Teams meeting service temporarily unavailable. Please try again in a few moments or contact support if the issue persists.');
      }
    }
    
    throw new Error(`Failed to create Teams meeting: ${error.response?.data?.error?.message || error.message}`);
  }
}

// Generate Microsoft OAuth authorization URL
async function setupTeamsIntegration(userId, clientId, clientSecret, redirectUri, tenantId = 'common') {
  try {
    console.log('🚀 Setting up Microsoft Teams integration...');
    
    // Use the correct redirect URI for Teams callback
    const teamsRedirectUri = redirectUri || `${process.env.BASE_URL || 'http://localhost:5000'}/api/advancedintegrations/teams/callback`;
    
    // Define scopes like in your working example
    const scopes = [
      "openid",
      "profile", 
      "offline_access",
      "https://graph.microsoft.com/OnlineMeetings.ReadWrite",
      "https://graph.microsoft.com/Calendars.ReadWrite",
      "https://graph.microsoft.com/User.Read"
    ].join(" ");
    
    const authUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?` +
      `client_id=${encodeURIComponent(clientId)}&` +
      `response_type=code&` +
      `redirect_uri=${encodeURIComponent(teamsRedirectUri)}&` +
      `response_mode=query&` +
      `scope=${encodeURIComponent(scopes)}&` +
      `state=${encodeURIComponent(userId)}&` +
      `prompt=consent`;
      
    
    console.log('✅ Teams authorization URL generated:', authUrl);
    return { 
      authUrl,
      redirectUri: teamsRedirectUri,
      clientId,
      tenantId
    };
  } catch (error) {
    console.error('❌ Error setting up Teams integration:', error.message);
    throw new Error(`Failed to setup Teams integration: ${error.message}`);
  }
}

// Exchange authorization code for access tokens
async function completeTeamsAuth(code, clientId, clientSecret, redirectUri, tenantId = 'common') {
  try {
    console.log('🔑 Completing Teams OAuth flow...');
    
    // Use the same scopes as in setupTeamsIntegration
    const scopes = [
      "openid",
      "profile", 
      "offline_access",
      "https://graph.microsoft.com/OnlineMeetings.ReadWrite",
      "https://graph.microsoft.com/Calendars.ReadWrite",
      "https://graph.microsoft.com/User.Read"
    ].join(" ");
    
    const data = new URLSearchParams();
    data.append('grant_type', 'authorization_code');
    data.append('client_id', clientId);
    data.append('client_secret', clientSecret);
    data.append('code', code);
    data.append('redirect_uri', redirectUri);
    data.append('scope', scopes);
    
    const response = await axios.post(
      `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
      data,
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      }
    );

    console.log('✅ Teams OAuth completed successfully');
    // console.log('accessToken 2423 23423 24234v:', response.data.access_token);
    console.log('refreshToken 2423 23423 24234v:', response.data.refresh_token);
    return {
      accessToken: response.data.access_token,
      refreshToken: response.data.refresh_token,
      expiresIn: response.data.expires_in,
      scope: response.data.scope,
      tokenType: response.data.token_type
    };
  } catch (error) {
    console.error('❌ Error completing Teams OAuth:', error.response?.data || error.message);
    throw new Error(`Failed to complete Teams authorization: ${error.response?.data?.error_description || error.message}`);
  }
}

// Save Teams integration credentials
async function saveTeamsIntegration(userId, tokens, clientId, clientSecret, tenantId) {
  try {
    console.log('💾 Saving Teams integration...');
    
    const credentials = {
      TEAMS_CLIENT_ID: clientId,
      TEAMS_CLIENT_SECRET: clientSecret,
      TEAMS_TENANT_ID: tenantId,
      TEAMS_ACCESS_TOKEN: tokens.accessToken,
      TEAMS_REFRESH_TOKEN: tokens.refreshToken,
      TEAMS_EXPIRES_IN: tokens.expiresIn,
      TEAMS_SCOPE: tokens.scope
    };

    const integration = await AdvancedIntegration.findOneAndUpdate(
      { userId, service: 'teams' },
      {
        userId,
        service: 'teams',
        credentials,
        isActive: true,
        lastUpdated: new Date()
      },
      { upsert: true, new: true }
    );

    console.log('✅ Teams integration saved successfully');
    return integration;
  } catch (error) {
    console.error('❌ Error saving Teams integration:', error.message);
    throw new Error(`Failed to save Teams integration: ${error.message}`);
  }
}

// Sync meetings to Microsoft Outlook Calendar
async function syncToMicrosoft(userId, meetings, meetingMappings = []) {
  try {
    console.log('🔄 Starting Microsoft Outlook Calendar sync for user:', userId);
    console.log('📅 Total meetings to process:', meetings.length);

    // Get active Teams credentials for the user (which includes Outlook access)
    const credentials = await getTeamsCredentials(userId);
    console.log('✅ Microsoft Teams/Outlook credentials found for user:', userId);
    
    // Get current access token (refresh if needed)
    let accessToken = credentials.TEAMS_ACCESS_TOKEN;
    if (credentials.TEAMS_REFRESH_TOKEN) {
      try {
        console.log('🔄 Refreshing access token for sync...');
        accessToken = await refreshTeamsToken(
          credentials.TEAMS_CLIENT_ID,
          credentials.TEAMS_CLIENT_SECRET,
          credentials.TEAMS_REFRESH_TOKEN,
          credentials.TEAMS_TENANT_ID || 'common'
        );
        console.log('accesstokensree', accessToken)
        // Update the stored access token
        const AdvancedIntegration = require('../models/AdvancedIntegration');
        await AdvancedIntegration.findOneAndUpdate(
          { userId, service: 'teams' },
          { 
            'credentials.TEAMS_ACCESS_TOKEN': accessToken,
            lastUpdated: new Date()
          }
        );
        
      } catch (refreshError) {
        console.error('❌ Token refresh failed:', refreshError.message);
        throw new Error('Microsoft Teams authorization expired. Please reconnect Microsoft Teams in Settings → Integrations.');
      }
    }

    if (!accessToken) {
      throw new Error('No valid Microsoft access token available. Please reconnect Microsoft Teams in Settings → Integrations.');
    }

    let syncedCount = 0;
    let skippedCount = 0;
    let updatedCount = 0;

    // Import Meeting model for updating sync status
    const Meeting = require('../models/Meeting');

    for (const meeting of meetings) {
      try {
        // Check if meeting is already synced to Outlook Calendar
        if (meeting.outlookCalendarEventId && meeting.outlookCalendarSynced) {
          console.log(`⏭️ Skipping already synced meeting: ${meeting.id || meeting._id} (Event ID: ${meeting.outlookCalendarEventId})`);
          skippedCount++;
          continue;
        }

        // Check from mapping array as well
        const existing = meetingMappings.find(m => m.meetingId === (meeting.id || meeting._id) && m.provider === "microsoft");

        if (existing && !meeting.outlookCalendarEventId) {
          // Update meeting record with existing mapping
          await Meeting.findByIdAndUpdate(meeting._id || meeting.id, {
            outlookCalendarEventId: existing.eventId,
            outlookCalendarSynced: true,
            outlookCalendarSyncedAt: new Date()
          });
          console.log(`✅ Updated meeting record with existing Outlook Calendar event: ${existing.eventId}`);
          skippedCount++;
          continue;
        }

        if (existing) {
          // Update existing Outlook event
          console.log('📝 Updating existing Outlook Calendar event:', existing.eventId);
          
          // Determine the correct meeting link based on provider
          let meetingLink = meeting.link || meeting.meetingLink || meeting.joinUrl || '';
          if (meeting.teamsJoinUrl) {
            meetingLink = meeting.teamsJoinUrl;
          } else if (meeting.googleMeetJoinUrl) {
            meetingLink = meeting.googleMeetJoinUrl;
          } else if (meeting.zoomJoinUrl) {
            meetingLink = meeting.zoomJoinUrl;
          } else if (meeting.vitelGlobalJoinUrl) {
            meetingLink = meeting.vitelGlobalJoinUrl;
          }
          
          await axios.patch(
            `https://graph.microsoft.com/v1.0/me/events/${existing.eventId}`,
            {
              subject: meeting.title || meeting.meetingTitle || meeting.subject || 'Meeting',
              body: {
                contentType: 'HTML',
                content: `<p>Meeting Details:</p><p>${meeting.description || ''}</p><p>Meeting link: ${meetingLink}</p><p>Generated by MeetSlot.ai</p>`
              },
              start: {
                dateTime: meeting.start || meeting.startTime || meeting.scheduledAt,
                timeZone: meeting.timezone || "UTC"
              },
              end: {
                dateTime: meeting.end || meeting.endTime || new Date(new Date(meeting.scheduledAt).getTime() + (meeting.duration || 30) * 60000).toISOString(),
                timeZone: meeting.timezone || "UTC"
              }
            },
            {
              headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
              }
            }
          );

          // Update meeting record
          await Meeting.findByIdAndUpdate(meeting._id || meeting.id, {
            outlookCalendarEventId: existing.eventId,
            outlookCalendarSynced: true,
            outlookCalendarSyncedAt: new Date()
          });

          console.log('✅ Updated Outlook Calendar event successfully');
          updatedCount++;
        } else {
          // Create new Outlook event
          console.log('📅 Creating new Outlook Calendar event for meeting:', meeting.id || meeting._id);
          const startTime = meeting.start || meeting.startTime || meeting.scheduledAt;
          const endTime = meeting.end || meeting.endTime || new Date(new Date(startTime).getTime() + (meeting.duration || 30) * 60000).toISOString();
          
          // Determine the correct meeting link based on provider
          let meetingLink = meeting.link || meeting.meetingLink || meeting.joinUrl || '';
          if (meeting.teamsJoinUrl) {
            meetingLink = meeting.teamsJoinUrl;
          } else if (meeting.googleMeetJoinUrl) {
            meetingLink = meeting.googleMeetJoinUrl;
          } else if (meeting.zoomJoinUrl) {
            meetingLink = meeting.zoomJoinUrl;
          } else if (meeting.vitelGlobalJoinUrl) {
            meetingLink = meeting.vitelGlobalJoinUrl;
          }

          const eventData = {
            subject: meeting.title || meeting.meetingTitle || meeting.subject || 'Meeting',
            body: {
              contentType: 'HTML',
              content: `<p>Meeting Details:</p><p>${meeting.description || ''}</p><p>Meeting link: ${meetingLink}</p><p>Generated by MeetSlot.ai</p>`
            },
            start: {
              dateTime: startTime,
              timeZone: meeting.timezone || "UTC"
            },
            end: {
              dateTime: endTime,
              timeZone: meeting.timezone || "UTC"
            },
            isOnlineMeeting: true,
            onlineMeetingProvider: 'teamsForBusiness'
          };

          const res = await axios.post(
            `https://graph.microsoft.com/v1.0/me/events`,
            eventData,
            {
              headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
              }
            }
          );
          
          const newEventId = res.data.id;
          const meetingUrl = res.data.onlineMeeting?.joinUrl || meeting.link || meeting.meetingLink;

          // Update meeting record with Outlook Calendar details
          await Meeting.findByIdAndUpdate(meeting._id || meeting.id, {
            outlookCalendarEventId: newEventId,
            outlookCalendarSynced: true,
            outlookCalendarSyncedAt: new Date(),
            outlookMeetingUrl: meetingUrl
          });

          meetingMappings.push({
            meetingId: meeting.id || meeting._id,
            provider: "microsoft",
            eventId: newEventId,
            calendarEventId: newEventId,
            createdAt: new Date()
          });

          console.log('✅ Created Outlook Calendar event successfully:', newEventId);
          if (meetingUrl) {
            console.log('🔗 Teams Meeting URL:', meetingUrl);
          }
          syncedCount++;
        }
      } catch (meetingError) {
        
        console.error(`❌ Error syncing meeting ${meeting.id || meeting._id} to Outlook:`, meetingError.message);
        // Continue with other meetings instead of failing entire sync
        continue;
      }
    }

    console.log('✅ Microsoft Outlook Calendar sync completed successfully');
    console.log(`📊 Sync Summary: ${syncedCount} created, ${updatedCount} updated, ${skippedCount} skipped`);
    
    return {
      success: true,
      mappings: meetingMappings,
      syncedCount: syncedCount,
      updatedCount: updatedCount,
      skippedCount: skippedCount,
      totalProcessed: meetings.length
    };
    
  } catch (error) {
    console.error('❌ Microsoft Outlook Calendar sync error:', error.response?.data || error.message);
    
    if (error.message.includes('No Teams integration found')) {
      throw new Error('Microsoft Teams integration not configured. Please set up Microsoft Teams in Settings → Integrations.');
    }
    
    if (error.message.includes('authorization expired') || error.response?.status === 401) {
      throw new Error('Microsoft authorization expired. Please reconnect Microsoft Teams in Settings → Integrations.');
    }
    
    if (error.response?.status === 403) {
      throw new Error('Insufficient Microsoft Calendar permissions. Please reconnect with proper permissions.');
    }
    
    throw new Error(`Microsoft Outlook Calendar sync failed: ${error.response?.data?.error?.message || error.message}`);
  }
}

// Check Microsoft Outlook Calendar sync status for meetings
async function checkMicrosoftSyncStatus(userId, meetingIds = []) {
  try {
    const Meeting = require('../models/Meeting');
    
    let query = { userId: userId };
    if (meetingIds.length > 0) {
      query._id = { $in: meetingIds };
    }

    const meetings = await Meeting.find(query).select('_id title outlookCalendarEventId outlookCalendarSynced outlookCalendarSyncedAt');
    
    const syncStatus = {
      totalMeetings: meetings.length,
      syncedMeetings: meetings.filter(m => m.outlookCalendarSynced).length,
      unsyncedMeetings: meetings.filter(m => !m.outlookCalendarSynced).length,
      meetings: meetings.map(meeting => ({
        id: meeting._id,
        title: meeting.title,
        synced: meeting.outlookCalendarSynced || false,
        syncedAt: meeting.outlookCalendarSyncedAt,
        outlookEventId: meeting.outlookCalendarEventId
      }))
    };

    console.log('📊 Microsoft Outlook Calendar sync status:', syncStatus);
    return syncStatus;
  } catch (error) {
    console.error('❌ Error checking Microsoft sync status:', error);
    throw new Error('Failed to check Microsoft Outlook Calendar sync status');
  }
}

// Force re-sync specific meetings to Microsoft Outlook (bypasses already synced check)
async function forceSyncMicrosoftMeetings(userId, meetingIds, meetingMappings = []) {
  try {
    const Meeting = require('../models/Meeting');
    
    // Get specific meetings
    const meetings = await Meeting.find({
      _id: { $in: meetingIds },
      userId: userId
    });

    if (meetings.length === 0) {
      throw new Error('No meetings found for Microsoft force sync');
    }

    console.log(`🔄 Force syncing ${meetings.length} meetings to Microsoft Outlook Calendar...`);

    // Temporarily clear sync status to force re-sync
    await Meeting.updateMany(
      { _id: { $in: meetingIds } },
      {
        $unset: {
          outlookCalendarSynced: 1,
          outlookCalendarEventId: 1,
          outlookCalendarSyncedAt: 1
        }
      }
    );

    // Perform sync
    const result = await syncToMicrosoft(userId, meetings, meetingMappings);
    
    console.log('✅ Microsoft force sync completed');
    return result;
  } catch (error) {
    console.error('❌ Error in Microsoft force sync:', error);
    throw new Error(`Microsoft force sync failed: ${error.message}`);
  }
}

// Clear Microsoft Outlook sync data from meetings
async function clearMicrosoftSyncData(userId, meetingIds = []) {
  try {
    const Meeting = require('../models/Meeting');
    
    let query = { userId: userId };
    let targetDescription = 'all meetings';
    
    if (meetingIds.length > 0) {
      query._id = { $in: meetingIds };
      targetDescription = `${meetingIds.length} specific meetings`;
    }

    console.log(`🧹 Clearing Microsoft Outlook sync data for ${targetDescription}...`);

    // Clear Microsoft Outlook sync fields
    const result = await Meeting.updateMany(
      query,
      { 
        $unset: { 
          outlookCalendarEventId: 1,
          outlookCalendarSynced: 1,
          outlookCalendarSyncedAt: 1,
          outlookMeetingUrl: 1
        }
      }
    );

    console.log(`✅ Cleared Microsoft Outlook sync data from ${result.modifiedCount} meetings`);
    
    return {
      success: true,
      clearedCount: result.modifiedCount,
      matchedCount: result.matchedCount,
      message: `Microsoft Outlook sync data cleared from ${result.modifiedCount} meetings`
    };
  } catch (error) {
    console.error('❌ Error clearing Microsoft Outlook sync data:', error);
    throw new Error(`Failed to clear Microsoft Outlook sync data: ${error.message}`);
  }
}

module.exports = {
  getActiveTeamsCredentials,
  getTeamsCredentials,
  getUserId,
  getScopesFromAccessToken,
  refreshTeamsToken,
  isOutlookTokenValid,
  createTeamsMeetings,
  getAccessToken,
  createTeamsMeeting,
  setupTeamsIntegration,
  completeTeamsAuth,
  saveTeamsIntegration,
  syncToMicrosoft,
  checkMicrosoftSyncStatus,
  forceSyncMicrosoftMeetings,
  clearMicrosoftSyncData
};
