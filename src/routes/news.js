const express = require('express');
const { generalLimiter, adminLimiter } = require('../middleware/rateLimiter');
const { authenticate, optionalAuth, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const {
  getIngestionStatus,
  startIngestion,
  stopIngestion,
  triggerIngestion,
  classifyArticle,
  getRecentEvents,
  getPrayerWorthyEvents
} = require('../controllers/newsController');
const { z } = require('zod');

const router = express.Router();

// Validation schemas
const classifyArticleSchema = {
  body: z.object({
    article: z.object({
      title: z.string().min(1, 'Title is required'),
      description: z.string().optional(),
      content: z.string().optional(),
      link: z.string().url().optional(),
      source_id: z.string().optional(),
      pubDate: z.string().optional(),
      publishedAt: z.string().optional()
    })
  })
};

const eventsQuerySchema = {
  query: z.object({
    page: z.string().optional().transform(val => val ? parseInt(val) : 1),
    limit: z.string().optional().transform(val => val ? Math.min(50, parseInt(val)) : 20),
    severity: z.enum(['low', 'medium', 'high']).optional(),
    type: z.string().optional(),
    country: z.string().optional()
  })
};

/**
 * Get news processing status
 * GET /api/news/status
 */
router.get('/status', optionalAuth, getIngestionStatus);

/**
 * Start news ingestion pipeline (Admin only)
 * POST /api/news/start-ingestion
 */
router.post('/start-ingestion', adminLimiter, authenticate, requireAdmin, startIngestion);

/**
 * Stop news ingestion pipeline (Admin only)
 * POST /api/news/stop-ingestion
 */
router.post('/stop-ingestion', adminLimiter, authenticate, requireAdmin, stopIngestion);

/**
 * Manually trigger ingestion cycle (Admin only)
 * POST /api/news/trigger-ingestion
 */
router.post('/trigger-ingestion', adminLimiter, authenticate, requireAdmin, triggerIngestion);

/**
 * Classify article for prayer-worthiness
 * POST /api/news/classify
 */
router.post('/classify', generalLimiter, authenticate, validate(classifyArticleSchema), classifyArticle);

/**
 * Get recent events from news processing
 * GET /api/news/events
 */
router.get('/events', generalLimiter, optionalAuth, validate(eventsQuerySchema), getRecentEvents);

/**
 * Get prayer-worthy events
 * GET /api/news/prayer-worthy
 */
router.get('/prayer-worthy', generalLimiter, optionalAuth, validate(eventsQuerySchema), getPrayerWorthyEvents);

module.exports = router;
