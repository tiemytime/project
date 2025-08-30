const axios = require('axios');
const logger = require('../utils/logger');
const { retryWithBackoff } = require('../utils/helpers');

/**
 * Geocoding Service using OpenStreetMap Nominatim API
 * Converts addresses to coordinates and vice versa
 */
class GeocodingService {
  constructor() {
    this.baseUrl = 'https://nominatim.openstreetmap.org';
    this.cache = new Map();
    this.cacheTimeout = 24 * 60 * 60 * 1000; // 24 hours
    this.requestDelay = 1000; // 1 second delay between requests (Nominatim policy)
    this.lastRequestTime = 0;

    // Create Nominatim client
    this.nominatimClient = axios.create({
      baseURL: this.baseUrl,
      timeout: 10000,
      headers: {
        'User-Agent': 'iPray-Backend/1.0 (prayer-platform)'
      }
    });
  }

  /**
   * Respect Nominatim rate limiting (1 request per second)
   */
  async respectRateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.requestDelay) {
      const waitTime = this.requestDelay - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * Geocode address to coordinates
   * @param {string} address - Address to geocode
   * @param {Object} options - Geocoding options
   * @returns {Promise<Object>} - Geocoding result
   */
  async geocode(address, options = {}) {
    if (!address || typeof address !== 'string') {
      throw new Error('Valid address string is required');
    }

    const cacheKey = `geocode:${address.toLowerCase()}`;
    
    // Check cache first
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }
    }

    try {
      // Respect rate limiting
      await this.respectRateLimit();

      const response = await retryWithBackoff(async () => {
        return await this.nominatimClient.get('/search', {
          params: {
            q: address,
            format: 'json',
            addressdetails: 1,
            limit: options.limit || 1,
            'accept-language': options.language || 'en',
            countrycodes: options.countryCode || undefined
          }
        });
      }, 2, 2000);

      if (!response.data || response.data.length === 0) {
        return null;
      }

      const result = this.parseNominatimResult(response.data[0]);

      // Cache the result
      this.cache.set(cacheKey, {
        data: result,
        timestamp: Date.now()
      });

      return result;

    } catch (error) {
      logger.error('Geocoding failed:', error);
      throw error;
    }
  }

  /**
   * Reverse geocode coordinates to address
   * @param {number} longitude - Longitude
   * @param {number} latitude - Latitude
   * @param {Object} options - Reverse geocoding options
   * @returns {Promise<Object>} - Reverse geocoding result
   */
  async reverseGeocode(longitude, latitude, options = {}) {
    if (typeof longitude !== 'number' || typeof latitude !== 'number') {
      throw new Error('Valid longitude and latitude numbers are required');
    }

    const cacheKey = `reverse:${longitude},${latitude}`;
    
    // Check cache first
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }
    }

    try {
      // Respect rate limiting
      await this.respectRateLimit();

      const response = await retryWithBackoff(async () => {
        return await this.nominatimClient.get('/reverse', {
          params: {
            lat: latitude,
            lon: longitude,
            format: 'json',
            addressdetails: 1,
            'accept-language': options.language || 'en',
            zoom: options.zoom || 18
          }
        });
      }, 2, 2000);

      if (!response.data) {
        return null;
      }

      const result = this.parseNominatimResult(response.data);

      // Cache the result
      this.cache.set(cacheKey, {
        data: result,
        timestamp: Date.now()
      });

      return result;

    } catch (error) {
      logger.error('Reverse geocoding failed:', {
        longitude,
        latitude,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Parse Nominatim result to standard format
   * @param {Object} result - Nominatim result
   * @returns {Object} - Parsed result
   */
  parseNominatimResult(result) {
    const address = result.address || {};
    
    const latitude = parseFloat(result.lat);
    const longitude = parseFloat(result.lon);

    // Extract address components
    const addressComponents = {
      street: address.road || address.pedestrian || null,
      city: address.city || address.town || address.village || address.hamlet || null,
      state: address.state || address.province || address.region || null,
      country: address.country || null,
      postalCode: address.postcode || null
    };

    return {
      coordinates: {
        latitude,
        longitude
      },
      address: {
        formatted: result.display_name,
        components: addressComponents
      },
      confidence: this.calculateConfidence(result),
      source: 'nominatim',
      placeId: result.place_id,
      type: result.type,
      class: result.class
    };
  }

  /**
   * Calculate confidence based on Nominatim result
   * @param {Object} result - Nominatim result
   * @returns {string} - Confidence level
   */
  calculateConfidence(result) {
    const importance = parseFloat(result.importance) || 0;
    
    if (importance > 0.7) return 'high';
    if (importance > 0.4) return 'medium';
    return 'low';
  }

  /**
   * Check if geocoding services are available
   * @returns {Promise<Object>} - Service availability status
   */
  async checkAvailability() {
    const status = {
      mapbox: false,
      nominatim: false,
      available: false
    };

    // Check Mapbox
    if (isServiceAvailable('mapbox')) {
      try {
        await this.mapboxClient.get('/geocoding/v5/mapbox.places/test.json', {
          params: { limit: 1 },
          timeout: 5000
        });
        status.mapbox = true;
      } catch (error) {
        logger.warn('Mapbox geocoding unavailable:', error.message);
      }
    }

    // Check Nominatim
    try {
      await this.nominatimClient.get('/search', {
        params: { q: 'test', format: 'json', limit: 1 },
        timeout: 5000
      });
      status.nominatim = true;
    } catch (error) {
      logger.warn('Nominatim geocoding unavailable:', error.message);
    }

    status.available = status.mapbox || status.nominatim;
    return status;
  }
}

module.exports = GeocodingService;
