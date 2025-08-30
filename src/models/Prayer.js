const mongoose = require('mongoose');
const { PRAYER_GENERATION_TYPES, PRAYER_MODERATION_STATUS } = require('../utils/constants');

const prayerSchema = new mongoose.Schema({
  content: {
    text: {
      type: String,
      required: true,
      maxlength: 2000
    },
    language: {
      type: String,
      default: 'en'
    },
    audioFileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AudioFile'
    },
    audioUrl: String, // S3 URL
    audioDuration: Number // seconds
  },
  metadata: {
    generatedBy: {
      type: String,
      enum: Object.values(PRAYER_GENERATION_TYPES),
      required: true
    },
    aiModel: String, // if AI-generated
    prompt: String, // AI prompt used
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category'
    },
    tags: [String]
  },
  author: {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: String,
    location: {
      country: String,
      city: String,
      coordinates: {
        type: [Number], // [longitude, latitude]
        validate: {
          validator: function(v) {
            return !v || v.length === 2;
          },
          message: 'Coordinates must be an array of [longitude, latitude]'
        }
      }
    },
    age: {
      type: Number,
      min: 13,
      max: 120
    },
    isRegisteredUser: {
      type: Boolean,
      default: false
    }
  },
  event: {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true
    },
    eventTitle: String,
    eventLocation: String
  },
  engagement: {
    views: {
      type: Number,
      default: 0
    },
    likes: {
      type: Number,
      default: 0
    },
    shares: {
      type: Number,
      default: 0
    },
    reports: {
      type: Number,
      default: 0
    }
  },
  moderation: {
    status: {
      type: String,
      enum: Object.values(PRAYER_MODERATION_STATUS),
      default: PRAYER_MODERATION_STATUS.APPROVED // Auto-approve for now
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    moderationReason: String,
    moderatedAt: Date
  },
  visibility: {
    isPublic: {
      type: Boolean,
      default: true
    },
    isDeleted: {
      type: Boolean,
      default: false
    },
    deletedAt: Date,
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }
}, {
  timestamps: true
});

// Indexes
prayerSchema.index({ 'event.eventId': 1 });
prayerSchema.index({ 'author.userId': 1 });
prayerSchema.index({ 'metadata.category': 1 });
prayerSchema.index({ 'moderation.status': 1 });
prayerSchema.index({ 'visibility.isPublic': 1 });
prayerSchema.index({ 'visibility.isDeleted': 1 });
prayerSchema.index({ createdAt: -1 });
prayerSchema.index({ 'engagement.likes': -1 });
prayerSchema.index({ 'author.location.coordinates': '2dsphere' });

// Text search index
prayerSchema.index({
  'content.text': 'text',
  'metadata.tags': 'text',
  'author.name': 'text'
});

// Compound indexes for common queries
prayerSchema.index({ 
  'visibility.isPublic': 1, 
  'visibility.isDeleted': 1, 
  'moderation.status': 1,
  createdAt: -1 
});

// Virtual for notes/comments
prayerSchema.virtual('notes', {
  ref: 'PrayerNote',
  localField: '_id',
  foreignField: 'prayer'
});

// Pre-save middleware to set author info from event
prayerSchema.pre('save', async function(next) {
  if (this.isNew && this.event.eventId) {
    try {
      const Event = mongoose.model('Event');
      const event = await Event.findById(this.event.eventId);
      if (event) {
        this.event.eventTitle = event.basic.title;
        this.event.eventLocation = `${event.location.city || ''}, ${event.location.country}`.replace(/^, /, '');
      }
    } catch (error) {
      // Continue without event info if there's an error
    }
  }
  next();
});

// Static method to find public prayers
prayerSchema.statics.findPublic = function() {
  return this.find({
    'visibility.isPublic': true,
    'visibility.isDeleted': false,
    'moderation.status': PRAYER_MODERATION_STATUS.APPROVED
  });
};

// Static method to find prayers for wall display (no audio URLs)
prayerSchema.statics.findForWall = function(options = {}) {
  const query = this.findPublic();
  
  if (options.category) {
    query.where('metadata.category', options.category);
  }
  
  if (options.event) {
    query.where('event.eventId', options.event);
  }
  
  return query
    .select('-content.audioUrl -content.audioFileId') // Exclude audio for wall
    .populate('metadata.category', 'name slug color')
    .populate('event.eventId', 'basic.title location.country location.city')
    .sort({ createdAt: -1 });
};

// Static method to find prayers by event
prayerSchema.statics.findByEvent = function(eventId) {
  return this.findPublic()
    .where('event.eventId', eventId)
    .populate('metadata.category', 'name slug color')
    .sort({ createdAt: -1 });
};

// Static method to find trending prayers
prayerSchema.statics.findTrending = function(limit = 10) {
  return this.findPublic()
    .sort({ 
      'engagement.likes': -1, 
      'engagement.views': -1,
      createdAt: -1 
    })
    .limit(limit)
    .populate('metadata.category', 'name slug color')
    .populate('event.eventId', 'basic.title location.country location.city');
};

// Instance method to increment views
prayerSchema.methods.incrementViews = function() {
  this.engagement.views += 1;
  return this.save();
};

// Instance method to increment likes
prayerSchema.methods.incrementLikes = function() {
  this.engagement.likes += 1;
  return this.save();
};

// Instance method to decrement likes
prayerSchema.methods.decrementLikes = function() {
  this.engagement.likes = Math.max(0, this.engagement.likes - 1);
  return this.save();
};

// Instance method to increment shares
prayerSchema.methods.incrementShares = function() {
  this.engagement.shares += 1;
  return this.save();
};

// Instance method to soft delete
prayerSchema.methods.softDelete = function(deletedBy) {
  this.visibility.isDeleted = true;
  this.visibility.deletedAt = new Date();
  this.visibility.deletedBy = deletedBy;
  return this.save();
};

module.exports = mongoose.model('Prayer', prayerSchema);
