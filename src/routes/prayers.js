const express = require('express');
const { prayerLimiter, generalLimiter } = require('../middleware/rateLimiter');
const { optionalAuth, authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const {
  generatePrayer,
  generateAudio,
  getPrayers,
  getPrayer,
  getPrayersForWall,
  submitPrayer,
  likePrayer,
  getPrayerStats
} = require('../controllers/prayerController');
const {
  generatePrayerSchema,
  generateAudioSchema,
  submitPrayerSchema,
  prayerQuerySchema,
  wallPrayersSchema,
  prayerStatsSchema
} = require('../schemas/prayerSchemas');

const router = express.Router();

/**
 * Get prayers list
 * GET /api/prayers
 */
router.get('/', generalLimiter, optionalAuth, validate(prayerQuerySchema), getPrayers);

/**
 * Generate AI prayer
 * POST /api/prayers/generate
 */
router.post('/generate', prayerLimiter, optionalAuth, validate(generatePrayerSchema), generatePrayer);

/**
 * Submit prayer with user details
 * POST /api/prayers/submit
 */
router.post('/submit', generalLimiter, optionalAuth, validate(submitPrayerSchema), submitPrayer);

/**
 * Get prayers for wall display (no audio URLs)
 * GET /api/prayers/wall
 */
router.get('/wall', generalLimiter, optionalAuth, validate(wallPrayersSchema), getPrayersForWall);

/**
 * Get individual prayer with audio
 * GET /api/prayers/:id
 */
router.get('/:id', generalLimiter, optionalAuth, validate(prayerQuerySchema), getPrayer);

/**
 * Generate audio for existing prayer
 * POST /api/prayers/:id/generate-audio
 */
router.post('/:id/generate-audio', prayerLimiter, authenticate, validate(generateAudioSchema), generateAudio);

/**
 * Like prayer
 * POST /api/prayers/:id/like
 */
router.post('/:id/like', generalLimiter, optionalAuth, likePrayer);

/**
 * Get prayer generation statistics
 * GET /api/prayers/stats
 */
router.get('/stats', generalLimiter, optionalAuth, validate(prayerStatsSchema), getPrayerStats);

module.exports = router;
