const express = require('express');
const databaseConnection = require('../config/database');
const redisConnection = require('../config/redis');
const { formatSuccessResponse } = require('../utils/helpers');
const asyncHandler = require('../utils/AsyncHandler');

const router = express.Router();

/**
 * Basic health check
 * GET /api/health
 */
router.get('/', asyncHandler(async (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    services: {
      database: 'unknown',
      cache: 'unknown'
    }
  };

  // Check database health
  try {
    const dbHealth = await databaseConnection.healthCheck();
    health.services.database = dbHealth.status;
  } catch (error) {
    health.services.database = 'unhealthy';
    health.status = 'degraded';
  }

  // Check Redis health
  try {
    const redisHealth = await redisConnection.healthCheck();
    health.services.cache = redisHealth.status;
  } catch (error) {
    health.services.cache = 'unhealthy';
    // Redis is optional, so don't mark overall status as degraded
  }

  res.json(formatSuccessResponse(health, 'Health check completed'));
}));

/**
 * Detailed health check
 * GET /api/health/detailed
 */
router.get('/detailed', asyncHandler(async (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    environment: process.env.NODE_ENV,
    nodeVersion: process.version,
    pid: process.pid,
    services: {}
  };

  // Database health check
  try {
    health.services.database = await databaseConnection.healthCheck();
  } catch (error) {
    health.services.database = {
      status: 'unhealthy',
      error: error.message
    };
    health.status = 'unhealthy';
  }

  // Redis health check
  try {
    health.services.cache = await redisConnection.healthCheck();
  } catch (error) {
    health.services.cache = {
      status: 'unhealthy',
      error: error.message
    };
  }

  const statusCode = health.status === 'healthy' ? 200 : 503;
  res.status(statusCode).json(formatSuccessResponse(health, 'Detailed health check completed'));
}));

module.exports = router;
