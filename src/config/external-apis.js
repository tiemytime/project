const config = require('./environment');
const logger = require('../utils/logger');

/**
 * External API configurations
 */
const externalAPIs = {
  // OpenAI Configuration
  openai: {
    apiKey: config.OPENAI_API_KEY,
    baseURL: 'https://api.openai.com/v1',
    model: 'gpt-4',
    maxTokens: 500,
    temperature: 0.7,
    timeout: 30000, // 30 seconds
    retries: 3
  },

  // ElevenLabs Configuration
  elevenlabs: {
    apiKey: config.ELEVENLABS_API_KEY,
    baseURL: 'https://api.elevenlabs.io/v1',
    defaultVoice: 'pNInz6obpgDQGcFmaJgB', // Adam voice
    model: 'eleven_multilingual_v2',
    stability: 0.5,
    similarityBoost: 0.5,
    timeout: 60000, // 60 seconds for audio generation
    retries: 2
  },

  // NewsData.io Configuration (Primary)
  newsdata: {
    apiKey: config.NEWSDATA_API_KEY,
    baseURL: 'https://newsdata.io/api/1',
    language: 'en',
    country: null, // Global news
    category: null, // All categories
    size: 50, // Max articles per request
    timeout: 15000, // 15 seconds
    retries: 3
  },

  // GNews Configuration (Backup)
  gnews: {
    apiKey: config.GNEWS_API_KEY,
    baseURL: 'https://gnews.io/api/v4',
    language: 'en',
    country: null, // Global news
    category: null, // All categories
    max: 50, // Max articles per request
    timeout: 15000, // 15 seconds
    retries: 3
  },

  // Mapbox Configuration
  mapbox: {
    apiKey: config.MAPBOX_API_KEY,
    baseURL: 'https://api.mapbox.com',
    geocodingEndpoint: '/geocoding/v5/mapbox.places',
    reverseGeocodingEndpoint: '/geocoding/v5/mapbox.places',
    timeout: 10000, // 10 seconds
    retries: 2,
    types: ['country', 'region', 'place', 'locality'], // Location types to return
    limit: 5 // Max results per request
  },

  // OpenStreetMap Nominatim (Backup geocoding)
  nominatim: {
    baseURL: 'https://nominatim.openstreetmap.org',
    format: 'json',
    addressdetails: 1,
    limit: 5,
    timeout: 10000, // 10 seconds
    retries: 2,
    userAgent: 'iPray-Backend/1.0'
  }
};

/**
 * Validate API configurations
 */
const validateAPIConfigs = () => {
  const errors = [];

  // Check required API keys
  if (!externalAPIs.openai.apiKey) {
    errors.push('OpenAI API key is missing');
  }

  if (!externalAPIs.elevenlabs.apiKey) {
    errors.push('ElevenLabs API key is missing');
  }

  if (!externalAPIs.newsdata.apiKey) {
    errors.push('NewsData.io API key is missing');
  }

  if (!externalAPIs.mapbox.apiKey) {
    errors.push('Mapbox API key is missing');
  }

  // Log warnings for missing optional keys
  if (!externalAPIs.gnews.apiKey) {
    logger.warn('GNews API key is missing - backup news service unavailable');
  }

  // In production, all required keys must be present
  if (config.isProduction() && errors.length > 0) {
    throw new Error(`Missing required API keys: ${errors.join(', ')}`);
  }

  if (errors.length > 0) {
    logger.warn('Missing API keys (development mode):', errors);
  }

  return errors.length === 0;
};

/**
 * Get API configuration for a service
 * @param {string} service - Service name
 * @returns {Object} - API configuration
 */
const getAPIConfig = (service) => {
  if (!externalAPIs[service]) {
    throw new Error(`Unknown external service: ${service}`);
  }
  return externalAPIs[service];
};

/**
 * Check if a service is available (has API key)
 * @param {string} service - Service name
 * @returns {boolean} - Whether service is available
 */
const isServiceAvailable = (service) => {
  const config = getAPIConfig(service);
  return !!config.apiKey;
};

module.exports = {
  externalAPIs,
  validateAPIConfigs,
  getAPIConfig,
  isServiceAvailable
};
