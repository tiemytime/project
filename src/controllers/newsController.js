const newsIngestionService = require('../services/newsIngestionService');
const mlClassificationService = require('../services/mlClassificationService');
const lightMappingService = require('../services/lightMappingService');
const Event = require('../models/Event');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/AsyncHandler');
const logger = require('../utils/logger');
const { formatSuccessResponse } = require('../utils/helpers');

/**
 * Get news ingestion status
 * GET /api/news/status
 */
const getIngestionStatus = asyncHandler(async (req, res) => {
  const status = {
    newsIngestion: newsIngestionService.getStats(),
    mlClassification: mlClassificationService.getStats(),
    lightMapping: lightMappingService.getStats()
  };

  res.json(formatSuccessResponse(status, 'News processing status retrieved'));
});

/**
 * Start news ingestion pipeline
 * POST /api/news/start-ingestion
 */
const startIngestion = asyncHandler(async (req, res) => {
  await newsIngestionService.start();
  await lightMappingService.start();

  logger.info('News ingestion pipeline started via API');

  res.json(formatSuccessResponse(null, 'News ingestion pipeline started'));
});

/**
 * Stop news ingestion pipeline
 * POST /api/news/stop-ingestion
 */
const stopIngestion = asyncHandler(async (req, res) => {
  newsIngestionService.stop();
  lightMappingService.stop();

  logger.info('News ingestion pipeline stopped via API');

  res.json(formatSuccessResponse(null, 'News ingestion pipeline stopped'));
});

/**
 * Manually trigger ingestion cycle
 * POST /api/news/trigger-ingestion
 */
const triggerIngestion = asyncHandler(async (req, res) => {
  await newsIngestionService.runIngestionCycle();

  res.json(formatSuccessResponse(null, 'Ingestion cycle triggered'));
});

/**
 * Classify article for prayer-worthiness
 * POST /api/news/classify
 */
const classifyArticle = asyncHandler(async (req, res) => {
  const { article } = req.body;

  if (!article || !article.title) {
    throw ApiError.badRequest('Article with title is required');
  }

  const classification = await mlClassificationService.classifyPrayerWorthy(article);

  res.json(formatSuccessResponse(classification, 'Article classified'));
});

/**
 * Get recent events from news processing
 * GET /api/news/events
 */
const getRecentEvents = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, severity, type, country } = req.query;

  const query = {
    'visibility.isActive': true,
    'visibility.isDeleted': false
  };

  if (severity) query['basic.severity'] = severity;
  if (type) query['basic.type'] = type;
  if (country) query['location.country'] = new RegExp(country, 'i');

  const events = await Event.find(query)
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .populate('location.locationId', 'address coordinates')
    .lean();

  const total = await Event.countDocuments(query);

  const response = {
    events,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  };

  res.json(formatSuccessResponse(response, 'Recent events retrieved'));
});

/**
 * Get prayer-worthy events
 * GET /api/news/prayer-worthy
 */
const getPrayerWorthyEvents = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;

  const events = await Event.find({
    'visibility.isActive': true,
    'visibility.isDeleted': false,
    'visibility.isPrayerWorthy': true
  })
    .sort({ 'basic.severity': -1, createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .populate('location.locationId', 'address coordinates')
    .lean();

  const total = await Event.countDocuments({
    'visibility.isActive': true,
    'visibility.isDeleted': false,
    'visibility.isPrayerWorthy': true
  });

  const response = {
    events,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  };

  res.json(formatSuccessResponse(response, 'Prayer-worthy events retrieved'));
});

module.exports = {
  getIngestionStatus,
  startIngestion,
  stopIngestion,
  triggerIngestion,
  classifyArticle,
  getRecentEvents,
  getPrayerWorthyEvents
};
