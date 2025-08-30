const Joi = require('joi');

/**
 * Prayer generation schema
 */
const generatePrayerSchema = {
  body: Joi.object({
    eventId: Joi.string().optional(),
    category: Joi.string().optional(),
    tone: Joi.string().valid('compassionate', 'hopeful', 'comforting', 'uplifting', 'peaceful').default('compassionate'),
    language: Joi.string().min(2).max(5).default('en'),
    includeAudio: Joi.boolean().default(true),
    voiceId: Joi.string().optional(),
    customPrompt: Joi.string().max(500).optional(),
    variations: Joi.number().integer().min(1).max(5).default(1)
  })
};

/**
 * Audio generation schema
 */
const generateAudioSchema = {
  body: Joi.object({
    voiceId: Joi.string().optional(),
    language: Joi.string().min(2).max(5).optional()
  })
};

/**
 * Prayer submission schema
 */
const submitPrayerSchema = {
  body: Joi.object({
    text: Joi.string()
      .min(10)
      .max(2000)
      .trim()
      .required(),
    eventId: Joi.string().optional(),
    category: Joi.string().optional(),
    author: Joi.object({
      name: Joi.string()
        .min(2)
        .max(100)
        .trim()
        .required(),
      email: Joi.string().email().optional(),
      location: Joi.string().optional(),
      age: Joi.number().integer().min(13).max(120).optional()
    }).required(),
    language: Joi.string().min(2).max(5).default('en'),
    isAnonymous: Joi.boolean().default(false)
  })
};

/**
 * Prayer query schema
 */
const prayerQuerySchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    eventId: Joi.string().optional(),
    category: Joi.string().optional(),
    language: Joi.string().optional(),
    generatedBy: Joi.string().valid('ai', 'user').optional(),
    sortBy: Joi.string().valid('createdAt', 'likes', 'views').default('createdAt'),
    sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
    includeAudio: Joi.boolean().default(false)
  })
};

/**
 * Wall prayers query schema
 */
const wallPrayersSchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(50),
    eventId: Joi.string().optional(),
    category: Joi.string().optional(),
    language: Joi.string().min(2).max(5).default('en')
  })
};

/**
 * Prayer stats query schema
 */
const prayerStatsSchema = {
  query: Joi.object({
    timeframe: Joi.string().pattern(/^\d+[hdw]$/).default('24h')
  })
};

module.exports = {
  generatePrayerSchema,
  generateAudioSchema,
  submitPrayerSchema,
  prayerQuerySchema,
  wallPrayersSchema,
  prayerStatsSchema
};
