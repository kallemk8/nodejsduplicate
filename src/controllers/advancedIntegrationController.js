// Load frontend URL from environment
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
// controllers/advancedIntegrationController.js
const AdvancedIntegration = require('../models/AdvancedIntegration');
const zoomMeetingSyncy = require('../services/ZoomMeetingSyncy');
const googleMeetService = require('../services/GoogleMeetMeetingSyncy');
const teamsService = require('../services/TeamsMeetingSyncy');
const vitelGlobalService = require('../services/VitelGlobalMeetingSyncy');
exports.createOrUpdateIntegration = async (req, res) => {
  const { userId, service, credentials, isActive } = req.body;

  if (!userId || !service || !credentials) {
    return res.status(400).json({ success: false, message: "Missing required fields" });
  }

  try {
    // If setting this integration as active, deactivate all others first
    if (isActive === true) {
      await AdvancedIntegration.updateMany(
        { userId, service: { $ne: service } }, // All services except the current one
        { isActive: false }
      );
      console.log(`🔄 Deactivated all other integrations for user ${userId}, activating ${service}`);
    }

    const integration = await AdvancedIntegration.findOneAndUpdate(
      { userId, service },
      { credentials, isActive },
      { upsert: true, new: true }
    );

    res.json({ success: true, integration });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateIntegration = async (req, res) => {
  const { credentials, isActive, name, description } = req.body;

  try {
    const integration = await AdvancedIntegration.findByIdAndUpdate(
      req.params.id,
      {
        ...(credentials && { credentials }),
        ...(isActive !== undefined && { isActive }),
        ...(name && { name }),
        ...(description && { description })
      },
      { new: true }
    );

    if (!integration) {
      return res.status(404).json({ success: false, message: 'Integration not found' });
    }

    res.json({ success: true, integration });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getUserIntegrations = async (req, res) => {
  try {
    let integrations = await AdvancedIntegration.find({ userId: req.params.userId });
    
    // If user has no integrations, create default ones
    if (integrations.length === 0) {
      console.log(`🔧 Creating default integrations for user ${req.params.userId}`);
      integrations = await createDefaultIntegrationsForUser(req.params.userId);
    }
    
    res.json({ success: true, integrations });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Helper function to create default integrations for a user
const createDefaultIntegrationsForUser = async (userId) => {
  const defaultIntegrations = [
    {
      userId,
      service: 'zoom',
      name: 'Zoom',
      description: 'Video conferencing with Zoom',
      isActive: true, // Set Zoom as default active
      credentials: {
        status: 'not_configured',
        setupRequired: true
      },
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      userId,
      service: 'google_meet',
      name: 'Google Meet',
      description: 'Video conferencing with Google Meet',
      isActive: false,
      credentials: {
        status: 'not_configured',
        setupRequired: true
      },
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      userId,
      service: 'teams',
      name: 'Microsoft Teams',
      description: 'Video conferencing with Microsoft Teams',
      isActive: false,
      credentials: {
        status: 'not_configured',
        setupRequired: true
      },
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      userId,
      service: 'vitelglobal',
      name: 'VitelGlobal',
      description: 'Video conferencing with VitelGlobal',
      isActive: false,
      credentials: {
        status: 'not_configured',
        setupRequired: true
      },
      createdAt: new Date(),
      updatedAt: new Date()
    }
  ];

  try {
    const createdIntegrations = await AdvancedIntegration.insertMany(defaultIntegrations);
    console.log(`✅ Created ${createdIntegrations.length} default integrations for user ${userId}`);
    return createdIntegrations;
  } catch (error) {
    console.error(`❌ Failed to create default integrations for user ${userId}:`, error);
    throw error;
  }
};

exports.initializeDefaultIntegrations = async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Check if user already has integrations
    const existingIntegrations = await AdvancedIntegration.find({ userId });
    
    if (existingIntegrations.length > 0) {
      return res.json({ 
        success: true, 
        message: 'User already has integrations configured',
        integrations: existingIntegrations,
        alreadyExists: true
      });
    }
    
    // Create default integrations
    const integrations = await createDefaultIntegrationsForUser(userId);
    
    res.json({ 
      success: true, 
      message: 'Default integrations created successfully',
      integrations,
      created: true
    });
  } catch (err) {
    console.error('❌ Error initializing default integrations:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};
exports.bulkInitializeDefaultIntegrations = async (req, res) => {
  try {
    const User = require('../models/User');
    
    // Get all users
    const allUsers = await User.find({}, '_id email');
    console.log(`🔍 Found ${allUsers.length} total users`);
    
    let usersWithoutIntegrations = 0;
    let usersProcessed = 0;
    let errors = [];
    
    for (const user of allUsers) {
      try {
        const existingIntegrations = await AdvancedIntegration.find({ userId: user._id });
        
        if (existingIntegrations.length === 0) {
          usersWithoutIntegrations++;
          await createDefaultIntegrationsForUser(user._id);
          usersProcessed++;
          console.log(`✅ Created default integrations for user ${user.email} (${user._id})`);
        }
      } catch (error) {
        errors.push({ userId: user._id, email: user.email, error: error.message });
        console.error(`❌ Failed to create integrations for user ${user.email}:`, error.message);
      }
    }
    
    res.json({
      success: true,
      message: 'Bulk initialization completed',
      stats: {
        totalUsers: allUsers.length,
        usersWithoutIntegrations,
        usersProcessed,
        errorCount: errors.length
      },
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (err) {
    console.error('❌ Error in bulk initialization:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.initializeDefaultIntegrations = async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Check if user already has integrations
    const existingIntegrations = await AdvancedIntegration.find({ userId });
    
    if (existingIntegrations.length > 0) {
      return res.json({ 
        success: true, 
        message: 'User already has integrations configured',
        integrations: existingIntegrations,
        alreadyExists: true
      });
    }
    
    // Create default integrations
    const integrations = await createDefaultIntegrationsForUser(userId);
    
    res.json({ 
      success: true, 
      message: 'Default integrations created successfully',
      integrations,
      created: true
    });
  } catch (err) {
    console.error('❌ Error initializing default integrations:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.toggleIntegrationStatus = async (req, res) => {
  try {
    const integration = await AdvancedIntegration.findById(req.params.id);
    
    if (!integration) {
      return res.status(404).json({ success: false, message: 'Integration not found' });
    }

    // If setting this integration as active, deactivate all others first
    if (req.body.isActive === true) {
      await AdvancedIntegration.updateMany(
        { 
          userId: integration.userId, 
          service: { $ne: integration.service },
          _id: { $ne: req.params.id }
        },
        { isActive: false }
      );
      console.log(`🔄 Deactivated all other integrations for user ${integration.userId}, activating ${integration.service}`);
    }

    // Update the current integration
    const updatedIntegration = await AdvancedIntegration.findByIdAndUpdate(
      req.params.id,
      { isActive: req.body.isActive },
      { new: true }
    );

    res.json({ success: true, integration: updatedIntegration });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


exports.getActiveIntegrations = async (req, res) => {
  try {
    const integrations = await AdvancedIntegration.find({
      userId: req.params.userId,
      isActive: true
    });

    res.json({ success: true, integrations });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Set only one integration as active (deactivate all others)
exports.setActiveIntegration = async (req, res) => {
  try {
    const { userId, service } = req.body;

    if (!userId || !service) {
      return res.status(400).json({ 
        success: false, 
        message: "userId and service are required" 
      });
    }

    // First, deactivate all integrations for this user
    await AdvancedIntegration.updateMany(
      { userId },
      { isActive: false }
    );

    // Then activate only the specified service
    const integration = await AdvancedIntegration.findOneAndUpdate(
      { userId, service },
      { isActive: true },
      { new: true }
    );

    if (!integration) {
      return res.status(404).json({ 
        success: false, 
        message: 'Integration not found. Please set up the integration first.' 
      });
    }

    console.log(`✅ Set ${service} as the only active integration for user ${userId}`);

    res.json({ 
      success: true, 
      message: `${service} is now the active integration`,
      integration 
    });
  } catch (err) {
    console.error('❌ Error setting active integration:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteIntegrationHandler = async (req, res) => {
    const userId = req.params.userId; // or req.body.userId, depending on your auth
    const service = req.params.service; // e.g., 'zoom', 'google_meet', etc.

    try {
        const result = await AdvancedIntegration.deleteIntegration(userId, service);
        if (result.deletedCount > 0) {
            res.json({ success: true, message: 'Integration deleted successfully' });
        } else {
            res.status(404).json({ success: false, message: 'Integration not found' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
}


exports.createZoomMeeting = async (req, res) => {
  try {
    const { userId, topic, startTime, duration } = req.body;
    if (!userId || !topic || !startTime || !duration) {
      return res.status(400).json({ message: "userId, topic, startTime, duration are required" });
    }

    const meeting = await zoomMeetingSyncy.createZoomMeetingForUser(userId, topic, startTime, duration);
    res.json({ message: "Zoom meeting created", data: meeting });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};

exports.createGoogleMeet = async (req, res) => {
  try {
    const { userId, topic, startTime, duration } = req.body;
    if (!userId || !topic || !startTime || !duration) {
      return res.status(400).json({ message: "userId, topic, startTime, duration are required" });
    }   
    const meeting = await googleMeetService.createGoogleMeet(userId, topic, startTime, duration);
    res.json({ message: "Google Meet created", data: meeting });
  } catch (err) {
    console.error("ds sd fsdf sdf sdfsdfsd", err);
    res.status(500).json({ message: err.message });
  } 
};

// Google OAuth - Step 1: Generate authorization URL
exports.initiateGoogleMeetOAuth = async (req, res) => {
  try {
    const { clientId, clientSecret, redirectUri } = req.body;
    const userId = req.user?._id || req.body.userId; // Get from auth middleware or body

    if (!clientId || !clientSecret || !redirectUri || !userId) {
      return res.status(400).json({ 
        success: false, 
        message: "clientId, clientSecret, redirectUri, and userId are required" 
      });
    }

    console.log('🚀 Initiating Google Meet OAuth for user:', userId);

    // Generate the OAuth authorization URL
    const result = await googleMeetService.setupGoogleMeetIntegration(
      userId, 
      clientId, 
      clientSecret, 
      redirectUri
    );

    res.json({ 
      success: true, 
      message: "Google OAuth URL generated successfully",
      data: result
    });
  } catch (err) {
    console.error('❌ Error initiating Google OAuth:', err);
    res.status(500).json({ 
      success: false, 
      message: err.message 
    });
  }
};

// Google OAuth - Step 2: Complete authorization and store tokens
exports.completeGoogleMeetOAuth = async (req, res) => {
  try {
    const { code, clientId, clientSecret, redirectUri } = req.body;
    const userId = req.user?._id || req.body.userId; // Get from auth middleware or body

    if (!code || !clientId || !clientSecret || !redirectUri || !userId) {
      return res.status(400).json({ 
        success: false, 
        message: "code, clientId, clientSecret, redirectUri, and userId are required" 
      });
    }

    console.log('🔄 Completing Google Meet OAuth for user:', userId);

    // Complete the OAuth flow and store credentials
    const result = await googleMeetService.completeGoogleMeetIntegration(
      userId, 
      code, 
      clientId, 
      clientSecret, 
      redirectUri
    );

    res.json({ 
      success: true, 
      message: "Google Meet integration completed successfully",
      data: result
    });
  } catch (err) {
    console.error('❌ Error completing Google OAuth:', err);
    res.status(500).json({ 
      success: false, 
      message: err.message 
    });
  }
};

// Google Meet OAuth Callback - Handle GET request from OAuth redirect
exports.handleGoogleMeetCallback = async (req, res) => {
  try {
    const { code, state, error } = req.query;
    
    if (error) {
      console.error('❌ Google Meet OAuth error:', error);
      return res.status(400).json({
        success: false,
        message: `Google Meet OAuth error: ${error}`
      });
    }
    
    if (!code || !state) {
      return res.status(400).json({
        success: false,
        message: "Missing authorization code or state parameter"
      });
    }

    console.log('🔄 Processing Google Meet OAuth callback for user:', state);
    
    // The state parameter should contain the userId from the OAuth initiation
    const userId = state;
    
    res.json({
      success: true,
      message: "Google Meet OAuth callback received",
      data: {
        code,
        state: userId,
        redirectTo: '/dashboard?google_auth=success'
      }
    });
    
  } catch (err) {
    console.error('❌ Error handling Google Meet callback:', err);
    res.status(500).json({ 
      success: false, 
      message: err.message 
    });
  }
};

// Teams OAuth - Step 1: Generate authorization URL
exports.initiateTeamsOAuth = async (req, res) => {
  try {
    const { clientId, clientSecret, tenantId } = req.body;
    const userId = req.user?._id || req.body.userId; // Get from auth middleware or body
    
    if (!clientId || !clientSecret || !userId) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: clientId, clientSecret, userId"
      });
    }

    console.log('🚀 Initiating Teams OAuth for user:', userId);
    
    // Generate the OAuth authorization URL
  const redirectUri = `${FRONTEND_URL}/settings`;
    const result = await teamsService.setupTeamsIntegration(userId, clientId, clientSecret, redirectUri, tenantId);
    
    console.log('✅ Teams OAuth URL generated successfully');
    
    res.json({
      success: true,
      message: "Teams OAuth URL generated successfully",
      data: result
    });
  } catch (err) {
    console.error('❌ Error initiating Teams OAuth:', err);
    res.status(500).json({ 
      success: false, 
      message: err.message 
    });
  }
};

// Teams OAuth - Step 2: Complete authorization and store tokens
exports.completeTeamsOAuth = async (req, res) => {
  try {
    const { code, state, clientId, clientSecret, tenantId } = req.body;
    const userId = state || req.user?._id || req.body.userId; // state contains userId from OAuth flow
    
    if (!code || !clientId || !clientSecret || !userId) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: code, clientId, clientSecret, userId"
      });
    }

    console.log('🔄 Completing Teams OAuth for user:', userId);
    
    // Complete the OAuth flow and store credentials
    const redirectUri = `http://localhost:3000/settings`;
    const tokens = await teamsService.completeTeamsAuth(code, clientId, clientSecret, redirectUri, tenantId);
    const result = await teamsService.saveTeamsIntegration(userId, tokens, clientId, clientSecret, tenantId);
    
    console.log('✅ Teams OAuth completed successfully');
    
    res.json({
      success: true, 
      message: "Teams integration completed successfully",
      data: result
    });
  } catch (err) {
    console.error('❌ Error completing Teams OAuth:', err);
    res.status(500).json({ 
      success: false, 
      message: err.message 
    });
  }
};

// Teams OAuth Callback - Handle GET request from OAuth redirect
exports.handleTeamsCallback = async (req, res) => {
  try {
    const { code, state, error, error_description } = req.query;
    
    if (error) {
      console.error('❌ Teams OAuth error:', error, error_description);
  return res.redirect(`${FRONTEND_URL}/dashboard?teams_auth=error&message=${encodeURIComponent(error_description || error)}`);
    }
    
    if (!code || !state) {
    return res.redirect(`${FRONTEND_URL}/dashboard?teams_auth=error&message=Missing authorization code or state parameter`);
    }

    console.log('🔄 Processing Teams OAuth callback for user:', state);
    
    const userId = state;
    const clientId = process.env.TEAMS_CLIENT_ID;
    const clientSecret = process.env.TEAMS_CLIENT_SECRET;
  const redirectUri = `${FRONTEND_URL}/settings`;
    const tenantId = 'common';
    
    // Complete the OAuth flow and store credentials
    const tokens = await teamsService.completeTeamsAuth(code, clientId, clientSecret, redirectUri, tenantId);
    const result = await teamsService.saveTeamsIntegration(userId, tokens, clientId, clientSecret, tenantId);
    
    console.log('✅ Teams integration completed successfully');
    
    // Redirect user back to dashboard with success
  return res.redirect(`${FRONTEND_URL}/dashboard?teams_auth=success`);
    
  } catch (err) {
    console.error('❌ Error handling Teams callback:', err);
    return res.redirect(`/dashboard?teams_auth=error&message=${encodeURIComponent(err.message)}`);
  }
};

// VitelGlobal OAuth - Step 1: Generate authorization URL
exports.initiateVitelGlobalOAuth = async (req, res) => {
  try {
    const { clientId, clientSecret } = req.body;
    const userId = req.user?._id || req.body.userId; // Get from auth middleware or body
    
    if (!clientId || !clientSecret || !userId) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: clientId, clientSecret, userId"
      });
    }

    console.log('🚀 Initiating VitelGlobal OAuth for user:', userId);
    
    // Generate the OAuth authorization URL
    const redirectUri = `${req.protocol}://${req.get('host')}/api/advancedintegrations/vitelglobal/callback`;
    const result = await vitelGlobalService.setupVitelGlobalIntegration(userId, clientId, clientSecret, redirectUri);
    
    console.log('✅ VitelGlobal OAuth URL generated successfully');
    
    res.json({
      success: true,
      message: "VitelGlobal OAuth URL generated successfully",
      data: result
    });
  } catch (err) {
    console.error('❌ Error initiating VitelGlobal OAuth:', err);
    res.status(500).json({ 
      success: false, 
      message: err.message 
    });
  }
};

// VitelGlobal OAuth - Step 2: Complete authorization and store tokens
exports.completeVitelGlobalOAuth = async (req, res) => {
  try {
    const { code, state, clientId, clientSecret } = req.body;
    const userId = state || req.user?._id || req.body.userId; // state contains userId from OAuth flow
    
    if (!code || !clientId || !clientSecret || !userId) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: code, clientId, clientSecret, userId"
      });
    }

    console.log('🔄 Completing VitelGlobal OAuth for user:', userId);
    
    // Complete the OAuth flow and store credentials
    const redirectUri = `${req.protocol}://${req.get('host')}/api/advancedintegrations/vitelglobal/callback`;
    const tokens = await vitelGlobalService.completeVitelGlobalAuth(code, clientId, clientSecret, redirectUri);
    const result = await vitelGlobalService.saveVitelGlobalIntegration(userId, tokens, clientId, clientSecret);
    
    console.log('✅ VitelGlobal OAuth completed successfully');
    
    res.json({
      success: true, 
      message: "VitelGlobal integration completed successfully",
      data: result
    });
  } catch (err) {
    console.error('❌ Error completing VitelGlobal OAuth:', err);
    res.status(500).json({ 
      success: false, 
      message: err.message 
    });
  }
};