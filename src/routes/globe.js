const express = require('express');
const router = express.Router();
const globeController = require('../controllers/globeController');
const { generalLimiter } = require('../middleware/rateLimiter');
const { optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const {
  globeLightsSchema,
  featuredPrayerSchema
} = require('../schemas/globeSchemas');

/**
 * Get globe lights (event markers)
 * GET /api/globe/lights
 */
router.get('/lights', generalLimiter, optionalAuth, validate(globeLightsSchema), globeController.getGlobeLights);

/**
 * Get featured prayer for globe header
 * GET /api/globe/featured-prayer
 */
router.get('/featured-prayer', generalLimiter, optionalAuth, validate(featuredPrayerSchema), globeController.getFeaturedPrayer);

/**
 * Get globe statistics
 * GET /api/globe/stats
 */
router.get('/stats', generalLimiter, optionalAuth, globeController.getGlobeStats);

module.exports = router;
