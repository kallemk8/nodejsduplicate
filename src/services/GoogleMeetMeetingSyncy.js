const axios = require('axios');
const AdvancedIntegration = require('../models/AdvancedIntegration');

// Get active Google Meet credentials for a user
async function getActiveGoogleMeetCredentials(userId) {
  const integration = await AdvancedIntegration.findOne({
    userId,
    service: 'google_meet',
    isActive: true
  });
  if (!integration || !integration.credentials) {
    throw new Error('No Google Meet integration found. Please set up Google Meet integration in Settings → Integrations.');
  }
  return integration.credentials;
}

async function getActiveGoogleMeetCredentials2(userId) {
  const integration = await AdvancedIntegration.findOne({
    userId,
    service: 'google_meet',
     
  });
  if (!integration || !integration.credentials) {
    throw new Error('No Google Meet integration found. Please set up Google Meet integration in Settings → Integrations.');
  }
  return integration.credentials;
}

async function refreshGoogleToken(clientId, clientSecret, refreshToken) {
  try {
    console.log('🔄 Refreshing Google access token...');
    
    if (!refreshToken) {
      throw new Error('No refresh token available. Google OAuth authorization needs to be completed first.');
    }
    
    // Use the refresh token to get a new access token
    const res = await axios.post('https://oauth2.googleapis.com/token', null, {
      params: {
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      }
    });
    
    console.log('✅ Google access token refreshed successfully');
    return res.data.access_token;
  } catch (error) {
    console.error('❌ Error refreshing Google token:', error.response ? error.response.data : error.message);
    
    if (error.response?.data?.error === 'invalid_grant') {
      throw new Error('Google authorization expired. Please reconnect Google Meet in Settings → Integrations.');
    }
    
    if (error.message.includes('No refresh token')) {
      throw new Error('Google OAuth not completed. Please authorize Google Meet in Settings → Integrations.');
    }
    
    throw new Error(`Failed to refresh Google token: ${error.response?.data?.error_description || error.message}`);
  }
}

// Exchange authorization code for refresh token and access token
async function exchangeCodeForTokens(code, clientId, clientSecret, redirectUri) {
  try {
    console.log('🔄 Exchanging authorization code for tokens...');
    console.log('Code:', code);
    console.log('Client ID:', clientId);
    console.log('Redirect URI:', redirectUri);

    const response = await axios.post('https://oauth2.googleapis.com/token', null, {
      params: {
        client_id: clientId,
        client_secret: clientSecret,
        code: code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri
      }
    });

    console.log('✅ Token exchange successful');
    console.log('Access token received:', !!response.data.access_token);
    console.log('Refresh token received:', !!response.data.refresh_token);

    return {
      access_token: response.data.access_token,
      refresh_token: response.data.refresh_token,
      expires_in: response.data.expires_in,
      token_type: response.data.token_type
    };
  } catch (error) {
    console.error('❌ Error exchanging code for tokens:', error.response?.data || error.message);
    throw new Error(`Failed to exchange authorization code: ${error.response?.data?.error_description || error.message}`);
  }
}

// Store Google Meet credentials in AdvancedIntegration
async function storeGoogleMeetCredentials(userId, clientId, clientSecret, refreshToken, accessToken) {
  try {
    console.log('💾 Storing Google Meet credentials for user:', userId);

    // Find existing integration or create new one
    let integration = await AdvancedIntegration.findOne({
      userId,
      service: 'google_meet'
    });

    const credentials = {
      GOOGLE_CLIENT_ID: clientId,
      GOOGLE_CLIENT_SECRET: clientSecret,
      GOOGLE_REFRESH_TOKEN: refreshToken,
      GOOGLE_ACCESS_TOKEN: accessToken,
      updatedAt: new Date()
    };

    if (integration) {
      // Update existing integration
      integration.credentials = credentials;
      integration.isActive = true;
      integration.updatedAt = new Date();
      await integration.save();
      console.log('✅ Updated existing Google Meet integration');
    } else {
      // Create new integration
      integration = new AdvancedIntegration({
        userId,
        service: 'google_meet',
        name: 'Google Meet Integration',
        description: 'Google Meet video conferencing integration',
        credentials,
        isActive: true
      });
      await integration.save();
      console.log('✅ Created new Google Meet integration');
    }

    return integration;
  } catch (error) {
    console.error('❌ Error storing Google Meet credentials:', error);
    throw new Error('Failed to store Google Meet credentials');
  }
}

async function createGoogleMeet(userId, topic, startTime, duration) {
  try {
    console.log('🎥 Creating Google Meet...');
    
    const creds = await getActiveGoogleMeetCredentials(userId);
    console.log('Google Meet credentials found for user:', userId);

    // Refresh access token if needed
    let accessToken = creds.GOOGLE_ACCESS_TOKEN;
    if (creds.GOOGLE_REFRESH_TOKEN) {
      accessToken = await refreshGoogleToken(
        creds.GOOGLE_CLIENT_ID,
        creds.GOOGLE_CLIENT_SECRET,
        creds.GOOGLE_REFRESH_TOKEN
      );
    } else {
      throw new Error('Google OAuth not completed. Please authorize Google Meet in Settings → Integrations.');
    }

    // Calculate end time
    const startDateTime = new Date(startTime);
    const endDateTime = new Date(startDateTime.getTime() + duration * 60000);

    // Create calendar event with Google Meet
    const calendarEvent = {
      summary: topic || 'Google Meet',
      start: {
        dateTime: startDateTime.toISOString(),
        timeZone: 'UTC'
      },
      end: {
        dateTime: endDateTime.toISOString(),
        timeZone: 'UTC'
      },
      conferenceData: {
        createRequest: {
          requestId: `meet-${Date.now()}`,
          conferenceSolutionKey: { type: 'hangoutsMeet' }
        }
      }
    };

    console.log('Creating Google Calendar event with Meet...');
    
    const response = await axios.post(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      calendarEvent,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        params: {
          conferenceDataVersion: 1
        }
      }
    );

    console.log('✅ Google Meet created successfully');
    
    return {
      id: response.data.id,
      meetingId: response.data.conferenceData?.conferenceId,
      joinUrl: response.data.conferenceData?.entryPoints?.find(ep => ep.entryPointType === 'video')?.uri,
      subject: response.data.summary,
      startTime: response.data.start.dateTime,
      endTime: response.data.end.dateTime,
      organizer: response.data.organizer?.email,
      conferenceData: response.data.conferenceData
    };
  } catch (error) {
    console.error('❌ Error creating Google Meet:', error.response?.data || error.message);
    
    if (error.message.includes('No Google Meet integration found')) {
      throw new Error('Google Meet integration not set up. Please configure Google Meet in Settings → Integrations.');
    }
    
    if (error.message.includes('authorization expired') || error.message.includes('Failed to refresh')) {
      throw new Error('Google authorization expired. Please reconnect Google Meet in Settings → Integrations.');
    }
    
    if (error.response?.status === 401) {
      throw new Error('Google authorization expired. Please reconnect Google Meet in Settings → Integrations.');
    }
    
    if (error.response?.status === 403) {
      throw new Error('Insufficient permissions for Google Calendar. Please ensure proper permissions are granted during authorization.');
    }
    
    throw new Error(`Failed to create Google Meet: ${error.response?.data?.error?.message || error.message}`);
  }
}

// Complete OAuth flow: get authorization URL, exchange code, and store credentials
async function setupGoogleMeetIntegration(userId, clientId, clientSecret, redirectUri) {
  try {
    // Generate authorization URL
    const scopes = [
      'https://www.googleapis.com/auth/calendar',
      'https://www.googleapis.com/auth/calendar.events'
    ];
    
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${encodeURIComponent(clientId)}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `response_type=code&` +
      `scope=${encodeURIComponent(scopes.join(' '))}&` +
      `access_type=offline&` +
      `prompt=consent`;

    console.log('🔗 Google OAuth URL generated:', authUrl);
    
    return {
      authUrl,
      message: 'Visit this URL to authorize Google Meet integration',
      scopes
    };
  } catch (error) {
    console.error('❌ Error setting up Google Meet integration:', error);
    throw new Error('Failed to setup Google Meet integration');
  }
}

// Complete the OAuth flow after user authorization
async function completeGoogleMeetIntegration(userId, code, clientId, clientSecret, redirectUri) {
  try {
    console.log('🔄 Completing Google Meet integration for user:', userId);
    
    // Exchange authorization code for tokens
    const tokens = await exchangeCodeForTokens(code, clientId, clientSecret, redirectUri);
    
    // Store credentials in database
    const integration = await storeGoogleMeetCredentials(
      userId,
      clientId,
      clientSecret,
      tokens.refresh_token,
      tokens.access_token
    );

    console.log('✅ Google Meet integration completed successfully');
    
    return {
      success: true,
      message: 'Google Meet integration completed successfully',
      integration: {
        id: integration._id,
        service: integration.service,
        name: integration.name,
        isActive: integration.isActive
      }
    };
  } catch (error) {
    console.error('❌ Error completing Google Meet integration:', error);
    throw new Error(`Failed to complete Google Meet integration: ${error.message}`);
  }
}

// Sync meetings to Google Calendar
async function syncToGoogle(userId, meetings, meetingMappings = []) {
  try {
    console.log('🔄 Starting Google Calendar sync for user:', userId);
    console.log('📅 Total meetings to process:', meetings.length);

    // Get active Google Meet credentials for the user
    const credentials = await getActiveGoogleMeetCredentials2(userId);
    console.log('✅ Google Meet credentials found for user:', userId);
    
    // Get current access token (refresh if needed)
    let accessToken = credentials.GOOGLE_ACCESS_TOKEN;
    if (credentials.GOOGLE_REFRESH_TOKEN) {
      try {
        accessToken = await refreshGoogleToken(
          credentials.GOOGLE_CLIENT_ID,
          credentials.GOOGLE_CLIENT_SECRET,
          credentials.GOOGLE_REFRESH_TOKEN
        );
      } catch (refreshError) {
        console.warn('⚠️ Token refresh failed, using stored token:', refreshError.message);
        accessToken = credentials.GOOGLE_ACCESS_TOKEN;
      }
    }

    if (!accessToken) {
      throw new Error('No valid Google access token available. Please reconnect Google Calendar in Settings → Integrations.');
    }

    let syncedCount = 0;
    let skippedCount = 0;
    let updatedCount = 0;

    // Import Meeting model for updating sync status
    const Meeting = require('../models/Meeting');

    for (const meeting of meetings) {
      try {
        // Check if meeting is already synced to Google Calendar
        if (meeting.googleCalendarEventId && meeting.googleCalendarSynced) {
          console.log(`⏭️ Skipping already synced meeting: ${meeting.id || meeting._id} (Event ID: ${meeting.googleCalendarEventId})`);
          skippedCount++;
          continue;
        }

        // Check from mapping array as well
        const existing = meetingMappings.find(m => m.meetingId === (meeting.id || meeting._id) && m.provider === "google");

        if (existing && !meeting.googleCalendarEventId) {
          // Update meeting record with existing mapping
          await Meeting.findByIdAndUpdate(meeting._id || meeting.id, {
            googleCalendarEventId: existing.eventId,
            googleCalendarSynced: true,
            googleCalendarSyncedAt: new Date()
          });
          console.log(`✅ Updated meeting record with existing Google Calendar event: ${existing.eventId}`);
          skippedCount++;
          continue;
        }

        if (existing) {
          // Update existing Google event
          console.log('📝 Updating existing Google Calendar event:', existing.eventId);
          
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
            `https://www.googleapis.com/calendar/v3/calendars/primary/events/${existing.eventId}`,
            {
              summary: meeting.title || meeting.meetingTitle || meeting.subject || 'Meeting',
              description: `Meeting Details:\n${meeting.description || ''}\n\nMeeting link: ${meetingLink}\n\nGenerated by MeetSlot.ai`,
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
            googleCalendarEventId: existing.eventId,
            googleCalendarSynced: true,
            googleCalendarSyncedAt: new Date()
          });

          console.log('✅ Updated Google Calendar event successfully');
          updatedCount++;
        } else {
          // Create new Google event
          console.log('📅 Creating new Google Calendar event for meeting:', meeting.id || meeting._id);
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
            summary: meeting.title || meeting.meetingTitle || meeting.subject || 'Meeting',
            description: `Meeting Details:\n${meeting.description || ''}\n\nMeeting link: ${meetingLink}\n\nGenerated by MeetSlot.ai`,
            start: { 
              dateTime: startTime, 
              timeZone: meeting.timezone || "UTC" 
            },
            end: { 
              dateTime: endTime, 
              timeZone: meeting.timezone || "UTC" 
            },
            conferenceData: {
              createRequest: {
                requestId: 'meet-' + Date.now() + '-' + (meeting.id || meeting._id),
                conferenceSolutionKey: { type: 'hangoutsMeet' }
              }
            }
          };

          console.log('🔄 Creating Google Calendar event with Meet...');
          const res = await axios.post(
            "https://www.googleapis.com/calendar/v3/calendars/primary/events",
            eventData,
            { 
              headers: { 
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
              },
              params: {
                conferenceDataVersion: 1
              }
            }
          );
          
          const newEventId = res.data.id;
          const meetUrl = res.data.conferenceData?.entryPoints?.find(ep => ep.entryPointType === 'video')?.uri;

          // Update meeting record with Google Calendar details
          await Meeting.findByIdAndUpdate(meeting._id || meeting.id, {
            googleCalendarEventId: newEventId,
            googleCalendarSynced: true,
            googleCalendarSyncedAt: new Date(),
            googleMeetUrl: meetUrl || meeting.link || meeting.meetingLink
          });

          meetingMappings.push({ 
            meetingId: meeting.id || meeting._id, 
            provider: "google", 
            eventId: newEventId,
            calendarEventId: newEventId,
            createdAt: new Date()
          });

          console.log('✅ Created Google Calendar event successfully:', newEventId);
          if (meetUrl) {
            console.log('🔗 Google Meet URL:', meetUrl);
          }
          syncedCount++;
        }
      } catch (meetingError) {
        console.error(`❌ Error syncing meeting ${meeting.id || meeting._id}:`, meetingError.message);
        // Continue with other meetings instead of failing entire sync
        continue;
      }
    }

    console.log('✅ Google Calendar sync completed successfully');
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
    console.error('❌ Google Calendar sync error:', error.response?.data || error.message);
    
    if (error.message.includes('No Google Meet integration found')) {
      throw new Error('Google Meet integration not configured. Please set up Google Meet in Settings → Integrations.');
    }
    
    if (error.message.includes('authorization expired') || error.response?.status === 401) {
      throw new Error('Google authorization expired. Please reconnect Google Meet in Settings → Integrations.');
    }
    
    if (error.response?.status === 403) {
      throw new Error('Insufficient Google Calendar permissions. Please reconnect with proper permissions.');
    }
    
    throw new Error(`Google Calendar sync failed: ${error.response?.data?.error?.message || error.message}`);
  }
}

// Check Google Calendar sync status for meetings
async function checkSyncStatus(userId, meetingIds = []) {
  try {
    const Meeting = require('../models/Meeting');
    
    let query = { userId: userId };
    if (meetingIds.length > 0) {
      query._id = { $in: meetingIds };
    }

    const meetings = await Meeting.find(query).select('_id title googleCalendarEventId googleCalendarSynced googleCalendarSyncedAt');
    
    const syncStatus = {
      totalMeetings: meetings.length,
      syncedMeetings: meetings.filter(m => m.googleCalendarSynced).length,
      unsyncedMeetings: meetings.filter(m => !m.googleCalendarSynced).length,
      meetings: meetings.map(meeting => ({
        id: meeting._id,
        title: meeting.title,
        synced: meeting.googleCalendarSynced || false,
        syncedAt: meeting.googleCalendarSyncedAt,
        googleEventId: meeting.googleCalendarEventId
      }))
    };

    console.log('📊 Google Calendar sync status:', syncStatus);
    return syncStatus;
  } catch (error) {
    console.error('❌ Error checking sync status:', error);
    throw new Error('Failed to check Google Calendar sync status');
  }
}

// Force re-sync specific meetings (bypasses already synced check)
async function forceSyncMeetings(userId, meetingIds, meetingMappings = []) {
  try {
    const Meeting = require('../models/Meeting');
    
    // Get specific meetings
    const meetings = await Meeting.find({ 
      _id: { $in: meetingIds },
      userId: userId 
    });

    if (meetings.length === 0) {
      throw new Error('No meetings found for force sync');
    }

    console.log(`🔄 Force syncing ${meetings.length} meetings to Google Calendar...`);

    // Temporarily clear sync status to force re-sync
    await Meeting.updateMany(
      { _id: { $in: meetingIds } },
      { 
        $unset: { 
          googleCalendarSynced: 1,
          googleCalendarEventId: 1,
          googleCalendarSyncedAt: 1
        }
      }
    );

    // Perform sync
    const result = await syncToGoogle(userId, meetings, meetingMappings);
    
    console.log('✅ Force sync completed');
    return result;
  } catch (error) {
    console.error('❌ Error in force sync:', error);
    throw new Error(`Force sync failed: ${error.message}`);
  }
}

// Clear Google Calendar sync data from meetings
async function clearGoogleSyncData(userId, meetingIds = []) {
  try {
    const Meeting = require('../models/Meeting');
    
    let query = { userId: userId };
    let targetDescription = 'all meetings';
    
    if (meetingIds.length > 0) {
      query._id = { $in: meetingIds };
      targetDescription = `${meetingIds.length} specific meetings`;
    }

    console.log(`🧹 Clearing Google Calendar sync data for ${targetDescription}...`);

    // Get meetings with Google Calendar event IDs before clearing
    const meetingsToProcess = await Meeting.find(query).select('_id title googleCalendarEventId googleCalendarSynced');
    const meetingsWithGoogleEvents = meetingsToProcess.filter(m => m.googleCalendarEventId && m.googleCalendarSynced);

    console.log(`📅 Found ${meetingsWithGoogleEvents.length} meetings with Google Calendar events to delete`);

    // Delete Google Calendar events if they exist
    if (meetingsWithGoogleEvents.length > 0) {
      try {
        const deletedEvents = await deleteGoogleCalendarEvents(userId, meetingsWithGoogleEvents);
        console.log(`🗑️ Deleted ${deletedEvents.deletedCount} Google Calendar events`);
      } catch (deleteError) {
        console.warn('⚠️ Some Google Calendar events could not be deleted:', deleteError.message);
        // Continue with clearing sync data even if deletion fails
      }
    }

    // Clear Google Calendar sync fields from database
    const result = await Meeting.updateMany(
      query,
      { 
        $unset: { 
          googleCalendarEventId: 1,
          googleCalendarSynced: 1,
          googleCalendarSyncedAt: 1,
          googleMeetUrl: 1
        }
      }
    );

    console.log(`✅ Cleared Google Calendar sync data from ${result.modifiedCount} meetings`);
    
    return {
      success: true,
      clearedCount: result.modifiedCount,
      matchedCount: result.matchedCount,
      deletedEventsCount: meetingsWithGoogleEvents.length,
      message: `Google Calendar sync data cleared from ${result.modifiedCount} meetings`
    };
  } catch (error) {
    console.error('❌ Error clearing Google Calendar sync data:', error);
    throw new Error(`Failed to clear Google Calendar sync data: ${error.message}`);
  }
}

// Delete Google Calendar events for specific meetings
async function deleteGoogleCalendarEvents(userId, meetings) {
  try {
    console.log(`🗑️ Deleting ${meetings.length} Google Calendar events...`);

    // Get active Google Meet credentials for the user
    const credentials = await getActiveGoogleMeetCredentials(userId);
    
    // Get current access token (refresh if needed)
    let accessToken = credentials.GOOGLE_ACCESS_TOKEN;
    if (credentials.GOOGLE_REFRESH_TOKEN) {
      try {
        accessToken = await refreshGoogleToken(
          credentials.GOOGLE_CLIENT_ID,
          credentials.GOOGLE_CLIENT_SECRET,
          credentials.GOOGLE_REFRESH_TOKEN
        );
      } catch (refreshError) {
        console.warn('⚠️ Token refresh failed, using stored token:', refreshError.message);
        accessToken = credentials.GOOGLE_ACCESS_TOKEN;
      }
    }

    if (!accessToken) {
      throw new Error('No valid Google access token available. Cannot delete calendar events.');
    }

    let deletedCount = 0;
    let failedCount = 0;

    for (const meeting of meetings) {
      try {
        if (meeting.googleCalendarEventId) {
          console.log(`🗑️ Deleting Google Calendar event: ${meeting.googleCalendarEventId} for meeting: ${meeting.title}`);
          
          await axios.delete(
            `https://www.googleapis.com/calendar/v3/calendars/primary/events/${meeting.googleCalendarEventId}`,
            {
              headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
              }
            }
          );
          
          console.log(`✅ Deleted Google Calendar event: ${meeting.googleCalendarEventId}`);
          deletedCount++;
        }
      } catch (eventError) {
        console.error(`❌ Failed to delete Google Calendar event ${meeting.googleCalendarEventId}:`, eventError.response?.data || eventError.message);
        failedCount++;
        // Continue with other events instead of failing entire operation
      }
    }

    console.log(`📊 Google Calendar deletion summary: ${deletedCount} deleted, ${failedCount} failed`);
    
    return {
      success: true,
      deletedCount: deletedCount,
      failedCount: failedCount,
      totalProcessed: meetings.length
    };
  } catch (error) {
    console.error('❌ Error deleting Google Calendar events:', error);
    throw new Error(`Failed to delete Google Calendar events: ${error.message}`);
  }
}

// Delete Google Calendar events by search criteria
async function deleteGoogleCalendarEventsByQuery(userId, searchQuery, timeMin, timeMax) {
  try {
    console.log(`🔍 Searching for Google Calendar events to delete with query: "${searchQuery}"`);

    // Get active Google Meet credentials for the user
    const credentials = await getActiveGoogleMeetCredentials(userId);
    
    // Get current access token (refresh if needed)
    let accessToken = credentials.GOOGLE_ACCESS_TOKEN;
    if (credentials.GOOGLE_REFRESH_TOKEN) {
      try {
        accessToken = await refreshGoogleToken(
          credentials.GOOGLE_CLIENT_ID,
          credentials.GOOGLE_CLIENT_SECRET,
          credentials.GOOGLE_REFRESH_TOKEN
        );
      } catch (refreshError) {
        console.warn('⚠️ Token refresh failed, using stored token:', refreshError.message);
        accessToken = credentials.GOOGLE_ACCESS_TOKEN;
      }
    }

    if (!accessToken) {
      throw new Error('No valid Google access token available. Cannot delete calendar events.');
    }

    // Search for events matching the criteria
    const searchParams = {
      calendarId: 'primary',
      q: searchQuery,
      timeMin: timeMin || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // Default: last 30 days
      timeMax: timeMax || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // Default: next 30 days
      maxResults: 100
    };

    console.log('🔍 Searching Google Calendar with params:', searchParams);

    const eventsResponse = await axios.get(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        params: searchParams
      }
    );

    const events = eventsResponse.data.items || [];
    console.log(`📅 Found ${events.length} Google Calendar events matching query`);

    let deletedCount = 0;
    let failedCount = 0;

    for (const event of events) {
      try {
        console.log(`🗑️ Deleting Google Calendar event: ${event.id} - "${event.summary}"`);
        
        await axios.delete(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events/${event.id}`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json'
            }
          }
        );
        
        console.log(`✅ Deleted Google Calendar event: ${event.summary}`);
        deletedCount++;
      } catch (deleteError) {
        console.error(`❌ Failed to delete event ${event.id}:`, deleteError.response?.data || deleteError.message);
        failedCount++;
      }
    }

    console.log(`📊 Google Calendar query deletion summary: ${deletedCount} deleted, ${failedCount} failed`);
    
    return {
      success: true,
      deletedCount: deletedCount,
      failedCount: failedCount,
      totalFound: events.length,
      searchQuery: searchQuery
    };
  } catch (error) {
    console.error('❌ Error deleting Google Calendar events by query:', error);
    throw new Error(`Failed to delete Google Calendar events by query: ${error.message}`);
  }
}

// Clear all sync data (Google, Microsoft, etc.) from meetings
async function clearAllSyncData(userId, meetingIds = []) {
  try {
    const Meeting = require('../models/Meeting');
    
    let query = { userId: userId };
    let targetDescription = 'all meetings';
    
    if (meetingIds.length > 0) {
      query._id = { $in: meetingIds };
      targetDescription = `${meetingIds.length} specific meetings`;
    }

    console.log(`🧹 Clearing all calendar sync data for ${targetDescription}...`);

    // Get meetings with calendar event IDs before clearing
    const meetingsToProcess = await Meeting.find(query).select('_id title googleCalendarEventId googleCalendarSynced outlookCalendarEventId outlookCalendarSynced');
    const meetingsWithGoogleEvents = meetingsToProcess.filter(m => m.googleCalendarEventId && m.googleCalendarSynced);

    console.log(`📅 Found ${meetingsWithGoogleEvents.length} meetings with Google Calendar events to delete`);

    // Delete Google Calendar events if they exist
    let deletedGoogleEvents = 0;
    if (meetingsWithGoogleEvents.length > 0) {
      try {
        const deletedEvents = await deleteGoogleCalendarEvents(userId, meetingsWithGoogleEvents);
        deletedGoogleEvents = deletedEvents.deletedCount;
        console.log(`🗑️ Deleted ${deletedGoogleEvents} Google Calendar events`);
      } catch (deleteError) {
        console.warn('⚠️ Some Google Calendar events could not be deleted:', deleteError.message);
        // Continue with clearing sync data even if deletion fails
      }
    }

    // Clear all calendar sync fields from database
    const result = await Meeting.updateMany(
      query,
      { 
        $unset: { 
          // Google Calendar sync fields
          googleCalendarEventId: 1,
          googleCalendarSynced: 1,
          googleCalendarSyncedAt: 1,
          googleMeetUrl: 1,
          // Microsoft Outlook sync fields
          outlookCalendarEventId: 1,
          outlookCalendarSynced: 1,
          outlookCalendarSyncedAt: 1,
          outlookMeetingUrl: 1
        }
      }
    );

    console.log(`✅ Cleared all calendar sync data from ${result.modifiedCount} meetings`);
    
    return {
      success: true,
      clearedCount: result.modifiedCount,
      matchedCount: result.matchedCount,
      deletedGoogleEventsCount: deletedGoogleEvents,
      message: `All calendar sync data cleared from ${result.modifiedCount} meetings`
    };
  } catch (error) {
    console.error('❌ Error clearing all calendar sync data:', error);
    throw new Error(`Failed to clear all calendar sync data: ${error.message}`);
  }
}

module.exports = {
  getActiveGoogleMeetCredentials,
  refreshGoogleToken,
  exchangeCodeForTokens,
  storeGoogleMeetCredentials,
  createGoogleMeet,
  setupGoogleMeetIntegration,
  completeGoogleMeetIntegration,
  syncToGoogle,
  checkSyncStatus,
  forceSyncMeetings,
  clearGoogleSyncData,
  clearAllSyncData,
  deleteGoogleCalendarEvents,
  deleteGoogleCalendarEventsByQuery
};  