const mongoose = require('mongoose');
const { INTERACTION_TYPES } = require('../utils/constants');

const userInteractionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  target: {
    type: {
      type: String,
      enum: ['prayer', 'event', 'light'],
      required: true
    },
    id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    }
  },
  interaction: {
    type: {
      type: String,
      enum: Object.values(INTERACTION_TYPES),
      required: true
    },
    metadata: mongoose.Schema.Types.Mixed
  },
  context: {
    sessionId: String,
    userAgent: String,
    ipAddress: String, // hashed for privacy
    location: {
      country: String,
      city: String
    },
    globePosition: {
      latitude: Number,
      longitude: Number,
      zoom: Number
    }
  }
}, {
  timestamps: true
});

// Indexes
userInteractionSchema.index({ user: 1 });
userInteractionSchema.index({ 'target.type': 1, 'target.id': 1 });
userInteractionSchema.index({ 'interaction.type': 1 });
userInteractionSchema.index({ createdAt: -1 });

module.exports = mongoose.model('UserInteraction', userInteractionSchema);
