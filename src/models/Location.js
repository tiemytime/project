const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema({
  address: {
    formatted: {
      type: String,
      required: true
    },
    country: {
      type: String,
      required: true
    },
    region: String,
    city: String,
    postcode: String
  },
  coordinates: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      validate: {
        validator: function(v) {
          return v.length === 2 && 
                 v[0] >= -180 && v[0] <= 180 && // longitude
                 v[1] >= -90 && v[1] <= 90;     // latitude
        },
        message: 'Coordinates must be [longitude, latitude] within valid ranges'
      }
    }
  },
  metadata: {
    source: {
      type: String,
      enum: ['mapbox', 'nominatim', 'manual'],
      required: true
    },
    confidence: {
      type: Number,
      min: 0,
      max: 100,
      default: 50
    },
    timezone: String,
    locale: String
  },
  usage: {
    eventsCount: {
      type: Number,
      default: 0
    },
    prayersCount: {
      type: Number,
      default: 0
    },
    lastUsed: Date
  }
}, {
  timestamps: true
});

// Indexes
locationSchema.index({ coordinates: '2dsphere' });
locationSchema.index({ 'address.country': 1 });
locationSchema.index({ 'address.city': 1 });
locationSchema.index({ 'metadata.source': 1 });

// Instance methods
locationSchema.methods.incrementEventCount = function() {
  this.usage.eventsCount += 1;
  this.usage.lastUsed = new Date();
  return this.save();
};

locationSchema.methods.incrementPrayerCount = function() {
  this.usage.prayersCount += 1;
  this.usage.lastUsed = new Date();
  return this.save();
};

module.exports = mongoose.model('Location', locationSchema);
