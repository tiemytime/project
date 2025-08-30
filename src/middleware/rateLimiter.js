const rateLimit = require('express-rate-limit');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { RATE_LIMITS } = require('../utils/constants');
const redisConnection = require('../config/redis');

/**
 * Create rate limiter with Redis store if available
 * @param {Object} options - Rate limiting options
 * @returns {Function} - Express middleware
 */
const createRateLimiter = (options = {}) => {
  const defaultOptions = {
    windowMs: RATE_LIMITS.GENERAL.WINDOW_MS,
    max: RATE_LIMITS.GENERAL.MAX_REQUESTS,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later.',
        timestamp: new Date().toISOString()
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger.warn('Rate limit exceeded', {
        ip: req.ip,
        path: req.originalUrl,
        method: req.method,
        userAgent: req.get('User-Agent'),
        userId: req.user?.id || 'anonymous'
      });

      const error = ApiError.tooManyRequests('Rate limit exceeded');
      res.status(error.statusCode).json(error.toJSON());
    },
    skip: (req) => {
      // Skip rate limiting for health checks
      return req.originalUrl === '/api/health';
    },
    keyGenerator: (req) => {
      // Use user ID if authenticated, otherwise IP
      return req.user?.id || req.ip;
    }
  };

  const mergedOptions = { ...defaultOptions, ...options };

  // Use Redis store if available
  if (redisConnection.isHealthy()) {
    const RedisStore = require('rate-limit-redis');
    mergedOptions.store = new RedisStore({
      sendCommand: (...args) => redisConnection.getClient().sendCommand(args)
    });
  }

  return rateLimit(mergedOptions);
};

/**
 * General API rate limiter
 */
const generalLimiter = createRateLimiter({
  windowMs: RATE_LIMITS.GENERAL.WINDOW_MS,
  max: RATE_LIMITS.GENERAL.MAX_REQUESTS,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests. Please try again in 15 minutes.',
      timestamp: new Date().toISOString()
    }
  }
});

/**
 * Authentication rate limiter (stricter)
 */
const authLimiter = createRateLimiter({
  windowMs: RATE_LIMITS.AUTH.WINDOW_MS,
  max: RATE_LIMITS.AUTH.MAX_REQUESTS,
  message: {
    success: false,
    error: {
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts. Please try again in 15 minutes.',
      timestamp: new Date().toISOString()
    }
  },
  skipSuccessfulRequests: true // Don't count successful requests
});

/**
 * Prayer generation rate limiter (very strict)
 */
const prayerGenerationLimiter = createRateLimiter({
  windowMs: RATE_LIMITS.PRAYER_GENERATION.WINDOW_MS,
  max: RATE_LIMITS.PRAYER_GENERATION.MAX_REQUESTS,
  message: {
    success: false,
    error: {
      code: 'PRAYER_GENERATION_RATE_LIMIT_EXCEEDED',
      message: 'Too many prayer generation requests. Please wait a minute before trying again.',
      timestamp: new Date().toISOString()
    }
  }
});

/**
 * File upload rate limiter
 */
const uploadLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 uploads per 15 minutes
  message: {
    success: false,
    error: {
      code: 'UPLOAD_RATE_LIMIT_EXCEEDED',
      message: 'Too many file uploads. Please try again later.',
      timestamp: new Date().toISOString()
    }
  }
});

/**
 * Search rate limiter
 */
const searchLimiter = createRateLimiter({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 30, // 30 searches per minute
  message: {
    success: false,
    error: {
      code: 'SEARCH_RATE_LIMIT_EXCEEDED',
      message: 'Too many search requests. Please slow down.',
      timestamp: new Date().toISOString()
    }
  }
});

/**
 * Admin operations rate limiter (more lenient)
 */
const adminLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // 500 requests per 15 minutes for admins
  message: {
    success: false,
    error: {
      code: 'ADMIN_RATE_LIMIT_EXCEEDED',
      message: 'Admin rate limit exceeded. Please contact system administrator.',
      timestamp: new Date().toISOString()
    }
  }
});

module.exports = {
  createRateLimiter,
  generalLimiter,
  authLimiter,
  prayerGenerationLimiter,
  uploadLimiter,
  searchLimiter,
  adminLimiter
};
