const Joi = require('joi');

const globeLightsSchema = {
  query: Joi.object({
    limit: Joi.number().integer().min(1).max(500).default(100),
    severity: Joi.string().valid('low', 'medium', 'high', 'critical').optional(),
    category: Joi.string().valid(
      'natural-disaster', 'conflict', 'humanitarian', 'health', 
      'environment', 'social', 'economic', 'political'
    ).optional(),
    minPrayerCount: Joi.number().integer().min(0).default(0),
    includeInactive: Joi.boolean().default(false)
  })
};

const featuredPrayerSchema = {
  query: Joi.object({
    language: Joi.string().min(2).max(5).default('en'),
    maxLength: Joi.number().integer().min(50).max(300).default(150)
  })
};

module.exports = {
  globeLightsSchema,
  featuredPrayerSchema
};
