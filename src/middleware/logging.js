const morgan = require('morgan');
const logger = require('../utils/logger');
const config = require('../config/environment');

/**
 * Custom Morgan token for user ID
 */
morgan.token('user-id', (req) => {
  return req.user?.id || 'anonymous';
});

/**
 * Custom Morgan token for request ID
 */
morgan.token('request-id', (req) => {
  return req.requestId || 'unknown';
});

/**
 * Custom Morgan format for structured logging
 */
const morganFormat = config.isDevelopment() 
  ? 'dev' 
  : ':remote-addr - :user-id [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" :response-time ms :request-id';

/**
 * Morgan middleware with custom stream
 */
const httpLogger = morgan(morganFormat, {
  stream: {
    write: (message) => {
      // Remove trailing newline
      const logMessage = message.trim();
      
      // Parse status code to determine log level
      const statusMatch = logMessage.match(/HTTP\/\d\.\d" (\d{3})/);
      const statusCode = statusMatch ? parseInt(statusMatch[1]) : 200;
      
      if (statusCode >= 400) {
        logger.warn(logMessage);
      } else {
        logger.info(logMessage);
      }
    }
  },
  skip: (req, res) => {
    // Skip logging for health checks in production
    if (config.isProduction() && req.originalUrl === '/api/health') {
      return true;
    }
    return false;
  }
});

/**
 * Request timing middleware
 */
const requestTimer = (req, res, next) => {
  req.startTime = Date.now();
  
  // Override res.end to log response time
  const originalEnd = res.end;
  res.end = function(...args) {
    const responseTime = Date.now() - req.startTime;
    
    // Log slow requests
    if (responseTime > 1000) {
      logger.warn('Slow request detected', {
        method: req.method,
        url: req.originalUrl,
        responseTime: `${responseTime}ms`,
        statusCode: res.statusCode,
        userId: req.user?.id || 'anonymous',
        requestId: req.requestId
      });
    }
    
    originalEnd.apply(this, args);
  };
  
  next();
};

module.exports = {
  httpLogger,
  requestTimer
};
