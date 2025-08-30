const Event = require('../models/Event');
const Prayer = require('../models/Prayer');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/AsyncHandler');
const logger = require('../utils/logger');
const { formatSuccessResponse } = require('../utils/helpers');

/**
 * Get globe lights (event markers for 3D globe)
 * GET /api/globe/lights
 */
const getGlobeLights = asyncHandler(async (req, res) => {
  const {
    limit = 100,
    severity,
    category,
    minPrayerCount = 0,
    includeInactive = false
  } = req.query;

  // Build query for active events with location data
  const query = {
    'visibility.isActive': true,
    'location.coordinates': { $exists: true, $ne: null },
    'location.latitude': { $exists: true, $ne: null },
    'location.longitude': { $exists: true, $ne: null }
  };

  if (severity) query['basic.severity'] = severity;
  if (category) query['basic.category'] = category;
  if (!includeInactive) query['visibility.isDeleted'] = false;

  try {
    const events = await Event.find(query)
      .select('basic location engagement createdAt updatedAt')
      .sort({ 'engagement.prayerCount': -1, 'basic.severity': -1, createdAt: -1 })
      .limit(parseInt(limit))
      .lean();

    // Filter by minimum prayer count if specified
    const filteredEvents = events.filter(event => 
      event.engagement.prayerCount >= parseInt(minPrayerCount)
    );

    // Transform events into globe light format
    const globeLights = filteredEvents.map(event => ({
      id: event._id,
      position: {
        lat: event.location.latitude,
        lng: event.location.longitude
      },
      intensity: calculateLightIntensity(event),
      color: getLightColor(event.basic.severity, event.basic.category),
      title: event.basic.title,
      location: {
        city: event.location.city,
        country: event.location.country,
        region: event.location.region
      },
      stats: {
        prayerCount: event.engagement.prayerCount,
        severity: event.basic.severity,
        category: event.basic.category
      },
      createdAt: event.createdAt,
      lastActivity: event.updatedAt
    }));

    logger.info('Globe lights retrieved', {
      count: globeLights.length,
      totalEvents: events.length,
      filters: { severity, category, minPrayerCount }
    });

    res.json(formatSuccessResponse({
      lights: globeLights,
      meta: {
        total: globeLights.length,
        filtered: events.length,
        timestamp: new Date().toISOString()
      }
    }, 'Globe lights retrieved successfully'));

  } catch (error) {
    logger.error('Failed to retrieve globe lights:', error);
    throw ApiError.internalServer('Failed to retrieve globe lights');
  }
});

/**
 * Get featured prayer for globe header
 * GET /api/globe/featured-prayer
 */
const getFeaturedPrayer = asyncHandler(async (req, res) => {
  const { language = 'en', maxLength = 150 } = req.query;

  try {
    // Get recent high-engagement prayer with event
    const prayer = await Prayer.findOne({
      'visibility.isPublic': true,
      'visibility.isDeleted': false,
      'moderation.status': 'approved',
      'content.language': language,
      'event.eventId': { $exists: true },
      'engagement.likes': { $gte: 1 }
    })
    .populate('event.eventId', 'basic.title location.country location.city')
    .populate('metadata.category', 'name color')
    .sort({ 'engagement.likes': -1, createdAt: -1 })
    .limit(1)
    .lean();

    if (!prayer) {
      // Fallback to any recent prayer with event
      const fallbackPrayer = await Prayer.findOne({
        'visibility.isPublic': true,
        'visibility.isDeleted': false,
        'moderation.status': 'approved',
        'content.language': language,
        'event.eventId': { $exists: true }
      })
      .populate('event.eventId', 'basic.title location.country location.city')
      .populate('metadata.category', 'name color')
      .sort({ createdAt: -1 })
      .limit(1)
      .lean();

      if (!fallbackPrayer) {
        return res.json(formatSuccessResponse(null, 'No featured prayer available'));
      }

      return res.json(formatSuccessResponse({
        prayer: formatFeaturedPrayer(fallbackPrayer, maxLength),
        isFallback: true
      }, 'Featured prayer retrieved'));
    }

    res.json(formatSuccessResponse({
      prayer: formatFeaturedPrayer(prayer, maxLength),
      isFallback: false
    }, 'Featured prayer retrieved'));

  } catch (error) {
    logger.error('Failed to retrieve featured prayer:', error);
    throw ApiError.internalServer('Failed to retrieve featured prayer');
  }
});

/**
 * Get globe statistics
 * GET /api/globe/stats
 */
const getGlobeStats = asyncHandler(async (req, res) => {
  try {
    const [
      totalEvents,
      activeEvents,
      totalPrayers,
      activeLights
    ] = await Promise.all([
      Event.countDocuments({}),
      Event.countDocuments({ 'visibility.isActive': true }),
      Prayer.countDocuments({ 'visibility.isPublic': true, 'visibility.isDeleted': false }),
      Event.countDocuments({
        'visibility.isActive': true,
        'location.coordinates': { $exists: true },
        'engagement.prayerCount': { $gt: 0 }
      })
    ]);

    const stats = {
      events: {
        total: totalEvents,
        active: activeEvents,
        withLights: activeLights
      },
      prayers: {
        total: totalPrayers
      },
      globe: {
        activeLights,
        coverage: activeLights > 0 ? Math.round((activeLights / activeEvents) * 100) : 0
      },
      lastUpdated: new Date().toISOString()
    };

    res.json(formatSuccessResponse(stats, 'Globe statistics retrieved'));

  } catch (error) {
    logger.error('Failed to retrieve globe stats:', error);
    throw ApiError.internalServer('Failed to retrieve globe statistics');
  }
});

/**
 * Calculate light intensity based on event engagement and severity
 */
function calculateLightIntensity(event) {
  const baseSeverity = {
    'low': 0.3,
    'medium': 0.6,
    'high': 0.8,
    'critical': 1.0
  };

  const severityScore = baseSeverity[event.basic.severity] || 0.5;
  const prayerScore = Math.min(event.engagement.prayerCount / 50, 1); // Max at 50 prayers
  
  return Math.max(0.2, (severityScore * 0.7) + (prayerScore * 0.3));
}

/**
 * Get light color based on severity and category
 */
function getLightColor(severity, category) {
  // Severity-based colors
  const severityColors = {
    'low': '#4CAF50',      // Green
    'medium': '#FF9800',   // Orange  
    'high': '#F44336',     // Red
    'critical': '#9C27B0'  // Purple
  };

  // Category-based color modifications
  const categoryColors = {
    'natural-disaster': '#FF5722',  // Deep Orange
    'conflict': '#D32F2F',          // Dark Red
    'humanitarian': '#2196F3',      // Blue
    'health': '#4CAF50',            // Green
    'environment': '#8BC34A',       // Light Green
    'social': '#9C27B0',            // Purple
    'economic': '#FF9800',          // Orange
    'political': '#795548'          // Brown
  };

  return categoryColors[category] || severityColors[severity] || '#2196F3';
}

/**
 * Format prayer for featured display
 */
function formatFeaturedPrayer(prayer, maxLength) {
  let text = prayer.content.text;
  
  // Truncate if too long
  if (text.length > maxLength) {
    text = text.substring(0, maxLength - 3) + '...';
  }

  return {
    id: prayer._id,
    text,
    event: {
      title: prayer.event.eventId?.basic.title,
      location: prayer.event.eventLocation || 
        `${prayer.event.eventId?.location.city || ''}, ${prayer.event.eventId?.location.country || ''}`.replace(/^, |, $/, '')
    },
    category: prayer.metadata.category ? {
      name: prayer.metadata.category.name,
      color: prayer.metadata.category.color
    } : null,
    author: prayer.author.name,
    engagement: prayer.engagement,
    createdAt: prayer.createdAt
  };
}

module.exports = {
  getGlobeLights,
  getFeaturedPrayer,
  getGlobeStats
};
