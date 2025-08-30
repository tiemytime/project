const mongoose = require('mongoose');
const { EVENT_TYPES, EVENT_SEVERITY, NEWS_SOURCE_TYPES } = require('../utils/constants');

const eventSchema = new mongoose.Schema({
  basic: {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    description: {
      type: String,
      required: true,
      maxlength: 2000
    },
    type: {
      type: String,
      enum: Object.values(EVENT_TYPES),
      required: true
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true
    },
    severity: {
      type: String,
      enum: Object.values(EVENT_SEVERITY),
      default: EVENT_SEVERITY.MEDIUM
    }
  },
  location: {
    country: {
      type: String,
      required: true
    },
    region: String,
    city: String,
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
    address: String,
    geocoded: {
      type: Boolean,
      default: false
    }
  },
  temporal: {
    startDate: Date,
    endDate: Date,
    publishedAt: {
      type: Date,
      default: Date.now
    },
    lastUpdated: {
      type: Date,
      default: Date.now
    },
    isOngoing: {
      type: Boolean,
      default: true
    }
  },
  source: {
    type: {
      type: String,
      enum: Object.values(NEWS_SOURCE_TYPES),
      required: true
    },
    sourceUrl: String,
    sourceName: String,
    apiProvider: String,
    credibilityScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 50
    }
  },
  content: {
    imageUrl: String,
    videoUrl: String,
    tags: [String],
    keywords: [String],
    entities: [{
      type: String,
      text: String,
      confidence: {
        type: Number,
        min: 0,
        max: 1
      }
    }]
  },
  engagement: {
    prayerCount: {
      type: Number,
      default: 0
    },
    viewCount: {
      type: Number,
      default: 0
    },
    shareCount: {
      type: Number,
      default: 0
    }
  },
  visibility: {
    isActive: {
      type: Boolean,
      default: true
    },
    isDeleted: {
      type: Boolean,
      default: false
    },
    priority: {
      type: Number,
      default: 0
    }
  }
}, {
  timestamps: true
});

// Indexes
eventSchema.index({ 'location.coordinates': '2dsphere' });
eventSchema.index({ 'basic.category': 1 });
eventSchema.index({ 'basic.type': 1 });
eventSchema.index({ 'basic.severity': 1 });
eventSchema.index({ 'temporal.publishedAt': -1 });
eventSchema.index({ 'visibility.isActive': 1 });
eventSchema.index({ 'visibility.isDeleted': 1 });
eventSchema.index({ 'visibility.priority': -1 });
eventSchema.index({ 'location.country': 1 });

// Text search index
eventSchema.index({
  'basic.title': 'text',
  'basic.description': 'text',
  'content.tags': 'text',
  'content.keywords': 'text'
});

// Compound indexes for common queries
eventSchema.index({ 'visibility.isActive': 1, 'temporal.publishedAt': -1 });
eventSchema.index({ 'basic.category': 1, 'visibility.isActive': 1 });

// Virtual for prayer count from prayers collection
eventSchema.virtual('prayers', {
  ref: 'Prayer',
  localField: '_id',
  foreignField: 'event.eventId'
});

// Virtual for lights from lights collection
eventSchema.virtual('lights', {
  ref: 'Light',
  localField: '_id',
  foreignField: 'event'
});

// Pre-save middleware to update lastUpdated
eventSchema.pre('save', function(next) {
  this.temporal.lastUpdated = new Date();
  next();
});

// Static method to find active events
eventSchema.statics.findActive = function() {
  return this.find({ 
    'visibility.isActive': true, 
    'visibility.isDeleted': false 
  });
};

// Static method to find events by location
eventSchema.statics.findByLocation = function(longitude, latitude, maxDistance = 10000) {
  return this.find({
    'location.coordinates': {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [longitude, latitude]
        },
        $maxDistance: maxDistance
      }
    },
    'visibility.isActive': true,
    'visibility.isDeleted': false
  });
};

// Static method to find trending events
eventSchema.statics.findTrending = function(limit = 10) {
  return this.find({ 
    'visibility.isActive': true, 
    'visibility.isDeleted': false 
  })
  .sort({ 
    'engagement.prayerCount': -1, 
    'engagement.viewCount': -1,
    'temporal.publishedAt': -1 
  })
  .limit(limit);
};

// Instance method to increment prayer count
eventSchema.methods.incrementPrayerCount = function() {
  this.engagement.prayerCount += 1;
  return this.save();
};

// Instance method to increment view count
eventSchema.methods.incrementViewCount = function() {
  this.engagement.viewCount += 1;
  return this.save();
};

// Instance method to increment share count
eventSchema.methods.incrementShareCount = function() {
  this.engagement.shareCount += 1;
  return this.save();
};

module.exports = mongoose.model('Event', eventSchema);
