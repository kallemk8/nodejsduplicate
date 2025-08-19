// models/AdvancedIntegration.js
const mongoose = require('mongoose');

const AdvancedIntegrationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  service: {
    type: String,
    enum: ['zoom', 'google_meet', 'teams', 'outlook', 'gmail', 'vitelglobal'],
    required: true
  },
  credentials: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  name: { type: String, required: true },
  description: { type: String, default: '' },
  isActive: { type: Boolean, default: false }
}, { timestamps: true });


// List of default services that cannot be deleted
const DEFAULT_SERVICES = ['zoom', 'google_meet', 'teams', "vitelglobal"];

// Static method to initialize default integrations for a user
AdvancedIntegrationSchema.statics.initDefaultIntegrations = async function(userId) {
  const defaults = [
    { service: 'zoom', name: 'Zoom', credentials: {}, description: 'Zoom video meetings' },
    { service: 'google_meet', name: 'Google Meet', credentials: {}, description: 'Google Meet video meetings' },
    { service: 'teams', name: 'Microsoft Teams', credentials: {}, description: 'Microsoft Teams meetings' },
    { service: 'vitelglobal', name: 'Vitel Global', credentials: {}, description: 'Vitel Global meetings' }
  ];
  for (const def of defaults) {
    await this.updateOne(
      { userId, service: def.service },
      { $setOnInsert: { userId, ...def } },
      { upsert: true }
    );
  }
};

// Static method to update credentials for a service
AdvancedIntegrationSchema.statics.updateCredentials = async function(userId, service, credentials) {
  return this.findOneAndUpdate(
    { userId, service },
    { $set: { credentials } },
    { new: true }
  );
};

// Static method to delete integration for a user and service (prevent for defaults)
AdvancedIntegrationSchema.statics.deleteIntegration = async function(userId, service) {
  if (DEFAULT_SERVICES.includes(service)) {
    throw new Error('Default integrations cannot be deleted');
  }
  return this.deleteOne({ userId, service });
};

module.exports = mongoose.model('AdvancedIntegration', AdvancedIntegrationSchema);
