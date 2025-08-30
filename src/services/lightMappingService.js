const Event = require('../models/Event');
const Light = require('../models/Light');
const mlClassificationService = require('./mlClassificationService');
const logger = require('../utils/logger');
const { LIGHT_ANIMATION_TYPES, EVENT_SEVERITY } = require('../utils/constants');

/**
 * Light Mapping Service for automatic event-to-light mapping
 * Creates and manages globe lights based on events
 */
class LightMappingService {
  constructor() {
    this.isRunning = false;
    this.mappingInterval = 5 * 60 * 1000; // 5 minutes
    this.maxLightsPerEvent = 1;
    this.lightDuration = 24 * 60 * 60 * 1000; // 24 hours
  }

  /**
   * Start the light mapping service
   */
  async start() {
    if (this.isRunning) {
      logger.warn('Light mapping service is already running');
      return;
    }

    this.isRunning = true;
    logger.info('Starting light mapping service');

    // Run initial mapping
    await this.runMappingCycle();

    // Set up periodic mapping
    this.intervalId = setInterval(async () => {
      try {
        await this.runMappingCycle();
      } catch (error) {
        logger.error('Error in periodic light mapping:', error);
      }
    }, this.mappingInterval);
  }

  /**
   * Stop the light mapping service
   */
  stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    logger.info('Light mapping service stopped');
  }

  /**
   * Run a single mapping cycle
   */
  async runMappingCycle() {
    const startTime = Date.now();
    logger.info('Starting light mapping cycle');

    try {
      // Find events that need light mapping
      const eventsToMap = await this.findEventsForMapping();
      
      if (eventsToMap.length === 0) {
        logger.info('No events found for light mapping');
        return;
      }

      logger.info(`Processing ${eventsToMap.length} events for light mapping`);

      // Process each event
      const results = [];
      for (const event of eventsToMap) {
        try {
          const result = await this.mapEventToLight(event);
          results.push({ success: true, eventId: event._id, lightId: result?._id });
        } catch (error) {
          logger.warn('Failed to map event to light:', {
            eventId: event._id,
            title: event.basic.title,
            error: error.message
          });
          results.push({ success: false, eventId: event._id, error: error.message });
        }
      }

      // Clean up expired lights
      await this.cleanupExpiredLights();

      const successCount = results.filter(r => r.success).length;
      const duration = Date.now() - startTime;

      logger.info('Light mapping cycle completed', {
        totalEvents: eventsToMap.length,
        successfulMappings: successCount,
        duration: `${duration}ms`
      });

    } catch (error) {
      logger.error('Light mapping cycle failed:', error);
      throw error;
    }
  }

  /**
   * Find events that need light mapping
   */
  async findEventsForMapping() {
    try {
      // Find active, prayer-worthy events without lights
      const events = await Event.aggregate([
        {
          $match: {
            'visibility.isActive': true,
            'visibility.isDeleted': false,
            'visibility.isPrayerWorthy': true,
            'location.coordinates': { $exists: true, $ne: null },
            createdAt: { $gte: new Date(Date.now() - this.lightDuration) }
          }
        },
        {
          $lookup: {
            from: 'lights',
            localField: '_id',
            foreignField: 'event',
            as: 'lights'
          }
        },
        {
          $match: {
            'lights.0': { $exists: false } // Events without lights
          }
        },
        {
          $sort: { 'basic.severity': -1, createdAt: -1 }
        },
        {
          $limit: 50 // Process max 50 events per cycle
        }
      ]);

      return events;

    } catch (error) {
      logger.error('Failed to find events for mapping:', error);
      throw error;
    }
  }

  /**
   * Map a single event to a light
   */
  async mapEventToLight(event) {
    try {
      // Validate event has required location data
      if (!event.location?.coordinates?.coordinates) {
        throw new Error('Event missing location coordinates');
      }

      // Determine light properties based on event
      const lightProperties = this.calculateLightProperties(event);

      // Create light data
      const lightData = {
        event: event._id,
        position: {
          coordinates: {
            type: 'Point',
            coordinates: event.location.coordinates.coordinates
          },
          country: event.location.country,
          region: event.location.region,
          city: event.location.city
        },
        display: {
          color: lightProperties.color,
          intensity: lightProperties.intensity,
          size: lightProperties.size,
          animation: lightProperties.animation,
          pulseRate: lightProperties.pulseRate
        },
        interaction: {
          isClickable: true,
          clickCount: 0,
          lastClicked: null
        },
        metadata: {
          eventTitle: event.basic.title,
          eventType: event.basic.type,
          eventSeverity: event.basic.severity,
          createdFromEvent: true,
          autoGenerated: true
        },
        status: {
          isActive: true,
          isVisible: true,
          expiresAt: new Date(Date.now() + this.lightDuration)
        },
        performance: {
          renderPriority: lightProperties.priority,
          lodLevel: this.calculateLODLevel(event),
          lastRendered: null
        }
      };

      // Create the light
      const light = new Light(lightData);
      await light.save();

      // Update event with light reference
      await Event.findByIdAndUpdate(event._id, {
        $inc: { 'engagement.lightCount': 1 }
      });

      logger.info('Created light for event:', {
        lightId: light._id,
        eventId: event._id,
        title: event.basic.title,
        location: `${event.location.city || 'Unknown'}, ${event.location.country}`,
        color: lightProperties.color,
        intensity: lightProperties.intensity
      });

      return light;

    } catch (error) {
      logger.error('Failed to map event to light:', error);
      throw error;
    }
  }

  /**
   * Calculate light properties based on event characteristics
   */
  calculateLightProperties(event) {
    const severity = event.basic.severity;
    const eventType = event.basic.type;
    const hoursOld = (Date.now() - new Date(event.createdAt).getTime()) / (1000 * 60 * 60);

    let properties = {
      color: '#4ECDC4', // Default teal
      intensity: 0.7,
      size: 1.0,
      animation: LIGHT_ANIMATION_TYPES.PULSE,
      pulseRate: 2000, // milliseconds
      priority: 50
    };

    // Adjust based on severity
    switch (severity) {
      case EVENT_SEVERITY.HIGH:
        properties.color = '#FF6B6B'; // Red
        properties.intensity = 1.0;
        properties.size = 1.5;
        properties.pulseRate = 1000;
        properties.priority = 90;
        break;
      case EVENT_SEVERITY.MEDIUM:
        properties.color = '#FFE66D'; // Yellow
        properties.intensity = 0.8;
        properties.size = 1.2;
        properties.pulseRate = 1500;
        properties.priority = 70;
        break;
      case EVENT_SEVERITY.LOW:
        properties.color = '#4ECDC4'; // Teal
        properties.intensity = 0.6;
        properties.size = 1.0;
        properties.pulseRate = 2500;
        properties.priority = 40;
        break;
    }

    // Adjust based on event type
    switch (eventType) {
      case 'disaster':
        properties.animation = LIGHT_ANIMATION_TYPES.URGENT_PULSE;
        properties.color = '#FF4757'; // Bright red
        break;
      case 'conflict':
        properties.animation = LIGHT_ANIMATION_TYPES.FLASH;
        properties.color = '#FF3838'; // Dark red
        break;
      case 'health':
        properties.color = '#FF6348'; // Orange-red
        break;
      case 'accident':
        properties.color = '#FF7675'; // Light red
        break;
      case 'social':
        properties.color = '#FDCB6E'; // Orange
        properties.animation = LIGHT_ANIMATION_TYPES.STEADY;
        break;
    }

    // Fade intensity based on age
    if (hoursOld > 12) {
      properties.intensity *= 0.7;
      properties.priority -= 20;
    } else if (hoursOld > 6) {
      properties.intensity *= 0.85;
      properties.priority -= 10;
    }

    // Ensure values are within valid ranges
    properties.intensity = Math.max(0.1, Math.min(1.0, properties.intensity));
    properties.size = Math.max(0.5, Math.min(2.0, properties.size));
    properties.priority = Math.max(1, Math.min(100, properties.priority));

    return properties;
  }

  /**
   * Calculate Level of Detail (LOD) for rendering optimization
   */
  calculateLODLevel(event) {
    const severity = event.basic.severity;
    const prayerCount = event.engagement?.prayerCount || 0;
    const views = event.engagement?.views || 0;

    let lodLevel = 1; // Default LOD

    // Higher LOD for more severe events
    if (severity === EVENT_SEVERITY.HIGH) {
      lodLevel = 3;
    } else if (severity === EVENT_SEVERITY.MEDIUM) {
      lodLevel = 2;
    }

    // Increase LOD based on engagement
    if (prayerCount > 10 || views > 100) {
      lodLevel = Math.min(3, lodLevel + 1);
    }

    return lodLevel;
  }

  /**
   * Clean up expired lights
   */
  async cleanupExpiredLights() {
    try {
      const expiredLights = await Light.find({
        'status.expiresAt': { $lt: new Date() },
        'status.isActive': true
      });

      if (expiredLights.length === 0) {
        return;
      }

      // Deactivate expired lights
      await Light.updateMany(
        { 'status.expiresAt': { $lt: new Date() } },
        {
          $set: {
            'status.isActive': false,
            'status.isVisible': false
          }
        }
      );

      logger.info(`Deactivated ${expiredLights.length} expired lights`);

    } catch (error) {
      logger.error('Failed to cleanup expired lights:', error);
    }
  }

  /**
   * Manually create light for specific event
   */
  async createLightForEvent(eventId, options = {}) {
    try {
      const event = await Event.findById(eventId);
      if (!event) {
        throw new Error('Event not found');
      }

      if (!event.location?.coordinates?.coordinates) {
        throw new Error('Event missing location coordinates');
      }

      // Check if light already exists
      const existingLight = await Light.findOne({ event: eventId, 'status.isActive': true });
      if (existingLight && !options.force) {
        throw new Error('Light already exists for this event');
      }

      const light = await this.mapEventToLight(event);
      
      logger.info('Manually created light for event:', {
        lightId: light._id,
        eventId: event._id,
        title: event.basic.title
      });

      return light;

    } catch (error) {
      logger.error('Failed to create light for event:', error);
      throw error;
    }
  }

  /**
   * Update light properties
   */
  async updateLightProperties(lightId, properties) {
    try {
      const updateData = {};

      if (properties.color) updateData['display.color'] = properties.color;
      if (properties.intensity !== undefined) updateData['display.intensity'] = properties.intensity;
      if (properties.size !== undefined) updateData['display.size'] = properties.size;
      if (properties.animation) updateData['display.animation'] = properties.animation;
      if (properties.pulseRate !== undefined) updateData['display.pulseRate'] = properties.pulseRate;

      const light = await Light.findByIdAndUpdate(lightId, updateData, { new: true });
      
      if (!light) {
        throw new Error('Light not found');
      }

      logger.info('Updated light properties:', {
        lightId: light._id,
        properties: updateData
      });

      return light;

    } catch (error) {
      logger.error('Failed to update light properties:', error);
      throw error;
    }
  }

  /**
   * Get active lights for globe display
   */
  async getActiveLights(bounds = null, limit = 1000) {
    try {
      let query = {
        'status.isActive': true,
        'status.isVisible': true,
        'status.expiresAt': { $gt: new Date() }
      };

      // Add geographical bounds if provided
      if (bounds) {
        query['position.coordinates'] = {
          $geoWithin: {
            $box: [
              [bounds.southwest.lng, bounds.southwest.lat],
              [bounds.northeast.lng, bounds.northeast.lat]
            ]
          }
        };
      }

      const lights = await Light.find(query)
        .populate('event', 'basic.title basic.type basic.severity engagement.prayerCount')
        .sort({ 'performance.renderPriority': -1, createdAt: -1 })
        .limit(limit)
        .lean();

      return lights;

    } catch (error) {
      logger.error('Failed to get active lights:', error);
      throw error;
    }
  }

  /**
   * Get clustered lights for performance optimization
   */
  async getClusteredLights(zoomLevel, bounds = null) {
    try {
      // Determine cluster size based on zoom level
      const clusterSize = this.calculateClusterSize(zoomLevel);

      const pipeline = [
        {
          $match: {
            'status.isActive': true,
            'status.isVisible': true,
            'status.expiresAt': { $gt: new Date() }
          }
        }
      ];

      // Add geographical bounds if provided
      if (bounds) {
        pipeline.push({
          $match: {
            'position.coordinates': {
              $geoWithin: {
                $box: [
                  [bounds.southwest.lng, bounds.southwest.lat],
                  [bounds.northeast.lng, bounds.northeast.lat]
                ]
              }
            }
          }
        });
      }

      // Add clustering based on zoom level
      if (zoomLevel < 5) {
        pipeline.push({
          $group: {
            _id: {
              country: '$position.country',
              lat: { $round: [{ $arrayElemAt: ['$position.coordinates.coordinates', 1] }, 0] },
              lng: { $round: [{ $arrayElemAt: ['$position.coordinates.coordinates', 0] }, 0] }
            },
            count: { $sum: 1 },
            lights: { $push: '$$ROOT' },
            avgIntensity: { $avg: '$display.intensity' },
            maxSeverity: { $max: '$metadata.eventSeverity' }
          }
        });
      }

      pipeline.push({ $limit: 500 });

      const results = await Light.aggregate(pipeline);
      return results;

    } catch (error) {
      logger.error('Failed to get clustered lights:', error);
      throw error;
    }
  }

  /**
   * Calculate cluster size based on zoom level
   */
  calculateClusterSize(zoomLevel) {
    if (zoomLevel < 3) return 5; // Country level
    if (zoomLevel < 6) return 2; // Region level
    if (zoomLevel < 10) return 1; // City level
    return 0.5; // Street level
  }

  /**
   * Get service statistics
   */
  getStats() {
    return {
      isRunning: this.isRunning,
      mappingInterval: this.mappingInterval,
      maxLightsPerEvent: this.maxLightsPerEvent,
      lightDuration: this.lightDuration
    };
  }

  /**
   * Update service configuration
   */
  updateConfig(config) {
    if (config.mappingInterval) {
      this.mappingInterval = config.mappingInterval;
    }
    
    if (config.lightDuration) {
      this.lightDuration = config.lightDuration;
    }

    if (config.maxLightsPerEvent) {
      this.maxLightsPerEvent = config.maxLightsPerEvent;
    }

    logger.info('Light mapping service configuration updated:', {
      mappingInterval: this.mappingInterval,
      lightDuration: this.lightDuration,
      maxLightsPerEvent: this.maxLightsPerEvent
    });
  }
}

module.exports = LightMappingService;
