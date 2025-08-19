require('dotenv').config();

module.exports = {
  // Server
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',

  // Database
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/calendly_clone',

  // JWT Configuration - Enhanced for better token persistence
  JWT_SECRET: process.env.JWT_SECRET || 'fallback_secret_key_change_in_production',
  JWT_EXPIRE: process.env.JWT_EXPIRE || '24h', // Extended to 24 hours for better UX
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'fallback_refresh_secret_change_in_production',
  JWT_REFRESH_EXPIRE: process.env.JWT_REFRESH_EXPIRE || '30d', // 30 days for refresh tokens
  EMAIL_FROM: process.env.EMAIL_FROM || 'noreply@calendly-clone.com',
  EMAIL_SERVICE: process.env.EMAIL_SERVICE || 'smtp',
  EMAIL_HOST: process.env.EMAIL_HOST || 'smtp.gmail.com',
  EMAIL_PORT: parseInt(process.env.EMAIL_PORT) || 587,
  EMAIL_USER: process.env.EMAIL_USER,
  EMAIL_PASS: process.env.EMAIL_PASS,
  EMAIL_USE_TLS: process.env.EMAIL_USE_TLS === 'true' || false,
  // Zoom Integration (Legacy - replaced by Google Meet)
  ZOOM_BASE_URL: process.env.ZOOM_BASE_URL || 'https://api.zoom.us/v2/',
  ZOOM_ACCOUNT_ID: process.env.ZOOM_ACCOUNT_ID,
  ZOOM_CLIENT_ID: process.env.ZOOM_CLIENT_ID,
  ZOOM_CLIENT_SECRET: process.env.ZOOM_CLIENT_SECRET,
  ZOOM_SECRET_TOKEN: process.env.ZOOM_SECRET_TOKEN,
  ZOOM_VERIFICATION_TOKEN: process.env.ZOOM_VERIFICATION_TOKEN,

  // Google Meet Integration
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_PROJECT_ID: process.env.GOOGLE_PROJECT_ID,
  GOOGLE_ACCESS_TOKEN: process.env.GOOGLE_ACCESS_TOKEN,
  GOOGLE_REFRESH_TOKEN: process.env.GOOGLE_REFRESH_TOKEN,
  GOOGLE_CREDENTIALS_PATH: process.env.GOOGLE_CREDENTIALS_PATH,

  // Microsoft Outlook/Teams Integration
  OUTLOOK_CLIENT_ID: process.env.OUTLOOK_CLIENT_ID || 'afbb22c1-af38-432e-82b2-84420b948042',
  OUTLOOK_CLIENT_SECRET: process.env.OUTLOOK_CLIENT_SECRET || 'VxN8Q~xKEFVEtQb8rpKygOrN1~o8.OlDkBeSmb._',
  OUTLOOK_TENANT_ID: process.env.OUTLOOK_TENANT_ID || 'ffaf9efa-644a-4c2c-83d9-91b7e0c9c829',
  OUTLOOK_OBJECT_ID: process.env.OUTLOOK_OBJECT_ID || '7d43f98f-9bf2-4b7f-acb4-881d442077c1',
  // Support both frontend and backend redirect URIs
  OUTLOOK_REDIRECT_URI: process.env.OUTLOOK_REDIRECT_URI || 'https://calendit.ai/api/v1/provider-connections/outlook/callback',
  OUTLOOK_FRONTEND_REDIRECT_URI: process.env.OUTLOOK_FRONTEND_REDIRECT_URI || 'https://calendit.ai/auth/outlook/callback',

  // Frontend
  FRONTEND_URL: process.env.FRONTEND_URL,

  BACKEND_URL: process.env.BACKEND_URL,

  // Security
  BCRYPT_ROUNDS: parseInt(process.env.BCRYPT_ROUNDS) || 12,
  MAX_LOGIN_ATTEMPTS: parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5,
  LOCKOUT_TIME: parseInt(process.env.LOCKOUT_TIME) || 15,

  // API
  API_VERSION: process.env.API_VERSION || 'v1'
};
