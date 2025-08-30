const geocodingService = require('./geocodingService');
const nlpService = require('./nlpService');
const Location = require('../models/Location');
const logger = require('../utils/logger');
const { retryWithBackoff } = require('../utils/helpers');

/**
 * Location Intelligence Service for enhanced location processing
 */
class LocationIntelligenceService {
  constructor() {
    this.cache = new Map();
    this.cacheTimeout = 60 * 60 * 1000; // 1 hour
  }

  /**
   * Extract and enrich location data from text
   */
  async extractLocationIntelligence(text, options = {}) {
    try {
      // Extract locations using NLP
      const locations = await nlpService.extractLocations(text);
      
      if (locations.length === 0) {
        return { locations: [], primaryLocation: null };
      }

      // Enrich locations with geocoding data
      const enrichedLocations = [];
      for (const location of locations) {
        try {
          const enriched = await this.enrichLocation(location);
          if (enriched) {
            enrichedLocations.push(enriched);
          }
        } catch (error) {
          logger.warn('Failed to enrich location:', { location: location.name, error: error.message });
        }
      }

      // Determine primary location
      const primaryLocation = this.determinePrimaryLocation(enrichedLocations);

      return {
        locations: enrichedLocations,
        primaryLocation,
        confidence: this.calculateLocationConfidence(enrichedLocations)
      };

    } catch (error) {
      logger.error('Location intelligence extraction failed:', error);
      return { locations: [], primaryLocation: null, confidence: 0 };
    }
  }

  /**
   * Enrich location with geocoding and database data
   */
  async enrichLocation(location) {
    const cacheKey = `location:${location.name}`;
    
    // Check cache first
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }
    }

    try {
      // Geocode the location
      const geocodeResult = await geocodingService.geocode(location.name);
      
      if (!geocodeResult) {
        return null;
      }

      // Check if location exists in database
      let dbLocation = await Location.findOne({
        'coordinates.coordinates': {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: geocodeResult.coordinates
            },
            $maxDistance: 10000 // 10km
          }
        }
      });

      if (!dbLocation) {
        // Create new location entry
        dbLocation = new Location({
          address: geocodeResult.address,
          coordinates: {
            type: 'Point',
            coordinates: geocodeResult.coordinates
          },
          metadata: geocodeResult.metadata,
          usage: { eventsCount: 0, prayersCount: 0, lastUsed: new Date() }
        });
        await dbLocation.save();
      }

      const enriched = {
        ...location,
        geocoding: geocodeResult,
        database: {
          id: dbLocation._id,
          usage: dbLocation.usage,
          metadata: dbLocation.metadata
        },
        coordinates: geocodeResult.coordinates,
        address: geocodeResult.address,
        timezone: geocodeResult.metadata?.timezone
      };

      // Cache the result
      this.cache.set(cacheKey, {
        data: enriched,
        timestamp: Date.now()
      });

      return enriched;

    } catch (error) {
      logger.warn('Failed to enrich location:', error);
      return null;
    }
  }

  /**
   * Determine primary location from multiple locations
   */
  determinePrimaryLocation(locations) {
    if (locations.length === 0) return null;
    if (locations.length === 1) return locations[0];

    // Score locations based on various factors
    const scored = locations.map(location => ({
      ...location,
      score: this.calculateLocationScore(location)
    }));

    // Return highest scoring location
    return scored.sort((a, b) => b.score - a.score)[0];
  }

  /**
   * Calculate location relevance score
   */
  calculateLocationScore(location) {
    let score = location.confidence || 0.5;

    // Boost score for countries and major cities
    if (location.address?.country) score += 0.2;
    if (location.address?.city) score += 0.3;

    // Boost for locations with usage history
    if (location.database?.usage?.eventsCount > 0) {
      score += Math.min(0.3, location.database.usage.eventsCount * 0.1);
    }

    // Boost for locations with timezone info
    if (location.timezone) score += 0.1;

    return Math.min(1, score);
  }

  /**
   * Calculate overall location confidence
   */
  calculateLocationConfidence(locations) {
    if (locations.length === 0) return 0;

    const avgConfidence = locations.reduce((sum, loc) => sum + (loc.confidence || 0.5), 0) / locations.length;
    const countBonus = Math.min(0.2, locations.length * 0.05);

    return Math.min(1, avgConfidence + countBonus);
  }

  /**
   * Get location statistics for analytics
   */
  async getLocationStats(timeframe = '24h') {
    try {
      const timeframMs = this.parseTimeframe(timeframe);
      const since = new Date(Date.now() - timeframMs);

      const stats = await Location.aggregate([
        { $match: { 'usage.lastUsed': { $gte: since } } },
        {
          $group: {
            _id: '$address.country',
            locations: { $sum: 1 },
            totalEvents: { $sum: '$usage.eventsCount' },
            totalPrayers: { $sum: '$usage.prayersCount' }
          }
        },
        { $sort: { totalEvents: -1 } },
        { $limit: 20 }
      ]);

      return stats;

    } catch (error) {
      logger.error('Failed to get location stats:', error);
      return [];
    }
  }

  /**
   * Parse timeframe string to milliseconds
   */
  parseTimeframe(timeframe) {
    const units = {
      'h': 60 * 60 * 1000,
      'd': 24 * 60 * 60 * 1000,
      'w': 7 * 24 * 60 * 60 * 1000
    };

    const match = timeframe.match(/^(\d+)([hdw])$/);
    if (!match) return 24 * 60 * 60 * 1000; // Default 24h

    const [, amount, unit] = match;
    return parseInt(amount) * units[unit];
  }

  /**
   * Clear location cache
   */
  clearCache() {
    this.cache.clear();
    logger.info('Location intelligence cache cleared');
  }
}

module.exports = new LocationIntelligenceService();
