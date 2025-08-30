const mongoose = require('mongoose');
const { AUDIO_FILE_STATUS } = require('../utils/constants');

const audioFileSchema = new mongoose.Schema({
  metadata: {
    filename: {
      type: String,
      required: true
    },
    originalName: String,
    mimeType: {
      type: String,
      required: true,
      enum: ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4']
    },
    size: {
      type: Number,
      required: true
    },
    duration: Number, // seconds
    format: {
      type: String,
      enum: ['mp3', 'wav', 'ogg', 'mp4'],
      default: 'mp3'
    }
  },
  storage: {
    s3Bucket: String,
    s3Key: {
      type: String,
      required: true,
      unique: true
    },
    s3Url: {
      type: String,
      required: true
    },
    region: {
      type: String,
      default: 'us-east-1'
    }
  },
  generation: {
    service: {
      type: String,
      enum: ['elevenlabs', 'aws-polly', 'openai-tts'],
      default: 'elevenlabs'
    },
    voice: String, // voice ID used
    settings: mongoose.Schema.Types.Mixed, // voice settings
    textSource: String, // original text
    language: {
      type: String,
      default: 'en'
    }
  },
  usage: {
    prayerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prayer'
    },
    downloadCount: {
      type: Number,
      default: 0
    },
    lastAccessed: Date
  },
  status: {
    type: String,
    enum: Object.values(AUDIO_FILE_STATUS),
    default: AUDIO_FILE_STATUS.PROCESSING
  }
}, {
  timestamps: true
});

// Indexes
audioFileSchema.index({ 'storage.s3Key': 1 });
audioFileSchema.index({ 'usage.prayerId': 1 });
audioFileSchema.index({ status: 1 });
audioFileSchema.index({ createdAt: -1 });

// Instance method to increment download count
audioFileSchema.methods.incrementDownloadCount = function() {
  this.usage.downloadCount += 1;
  this.usage.lastAccessed = new Date();
  return this.save();
};

// Instance method to mark as ready
audioFileSchema.methods.markAsReady = function() {
  this.status = AUDIO_FILE_STATUS.READY;
  return this.save();
};

// Instance method to mark as failed
audioFileSchema.methods.markAsFailed = function() {
  this.status = AUDIO_FILE_STATUS.FAILED;
  return this.save();
};

// Static method to find ready files
audioFileSchema.statics.findReady = function() {
  return this.find({ status: AUDIO_FILE_STATUS.READY });
};

module.exports = mongoose.model('AudioFile', audioFileSchema);
