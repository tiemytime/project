const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    maxlength: 100
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true
  },
  description: {
    type: String,
    maxlength: 500
  },
  parent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    default: null
  },
  metadata: {
    color: {
      type: String,
      match: /^#[0-9A-F]{6}$/i, // Hex color validation
      default: '#4ECDC4'
    },
    icon: {
      type: String,
      default: 'default'
    },
    order: {
      type: Number,
      default: 0
    }
  },
  statistics: {
    prayerCount: {
      type: Number,
      default: 0
    },
    eventCount: {
      type: Number,
      default: 0
    }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes
categorySchema.index({ slug: 1 });
categorySchema.index({ parent: 1 });
categorySchema.index({ isActive: 1 });
categorySchema.index({ 'metadata.order': 1 });

// Virtual for subcategories
categorySchema.virtual('subcategories', {
  ref: 'Category',
  localField: '_id',
  foreignField: 'parent'
});

// Pre-save middleware to generate slug if not provided
categorySchema.pre('save', function(next) {
  if (!this.slug && this.name) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
  next();
});

// Static method to find active categories
categorySchema.statics.findActive = function() {
  return this.find({ isActive: true }).sort({ 'metadata.order': 1, name: 1 });
};

// Static method to find root categories (no parent)
categorySchema.statics.findRootCategories = function() {
  return this.find({ parent: null, isActive: true }).sort({ 'metadata.order': 1, name: 1 });
};

// Instance method to increment prayer count
categorySchema.methods.incrementPrayerCount = function() {
  this.statistics.prayerCount += 1;
  return this.save();
};

// Instance method to increment event count
categorySchema.methods.incrementEventCount = function() {
  this.statistics.eventCount += 1;
  return this.save();
};

module.exports = mongoose.model('Category', categorySchema);
