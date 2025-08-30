const express = require('express');
const compression = require('compression');
const config = require('./config/environment');
const logger = require('./utils/logger');

// Middleware imports
const corsMiddleware = require('./middleware/cors');
const { securityMiddleware, additionalSecurityHeaders, requestSizeLimiter } = require('./middleware/security');
const { httpLogger, requestTimer } = require('./middleware/logging');
const { addRequestId, sanitizeInput, validateContentType } = require('./middleware/validation');
const { generalLimiter } = require('./middleware/rateLimiter');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Route imports
const routes = require('./routes');

/**
 * Create Express application
 */
const createApp = () => {
  const app = express();

  // Trust proxy for accurate IP addresses
  app.set('trust proxy', 1);

  // Basic middleware
  app.use(compression());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Security middleware
  app.use(securityMiddleware);
  app.use(additionalSecurityHeaders);
  app.use(requestSizeLimiter);

  // CORS middleware
  app.use(corsMiddleware);

  // Request processing middleware
  app.use(addRequestId);
  app.use(requestTimer);
  app.use(httpLogger);
  app.use(sanitizeInput);

  // Content type validation for non-GET requests
  app.use(validateContentType(['application/json', 'multipart/form-data']));

  // Rate limiting
  app.use(generalLimiter);

  // API routes
  app.use('/api', routes);

  // Root endpoint
  app.get('/', (req, res) => {
    res.json({
      success: true,
      message: 'iPray API Server',
      version: config.API_VERSION,
      environment: config.NODE_ENV,
      timestamp: new Date().toISOString()
    });
  });

  // Health check endpoint (before rate limiting)
  app.get('/health', (req, res) => {
    res.json({
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      environment: config.NODE_ENV
    });
  });

  // 404 handler for undefined routes
  app.use(notFoundHandler);

  // Global error handler (must be last)
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
