const logger = require('../utils/logger');
const ApiError = require('../utils/ApiError');
const { HTTP_STATUS, ERROR_CODES } = require('../utils/constants');
const config = require('../config/environment');

/**
 * Convert error to ApiError instance
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @returns {ApiError} - Converted ApiError
 */
const convertToApiError = (err, req) => {
  let error = err;

  // If it's already an ApiError, return as is
  if (error instanceof ApiError) {
    return error;
  }

  // Handle Mongoose validation errors
  if (error.name === 'ValidationError') {
    const message = Object.values(error.errors).map(val => val.message).join(', ');
    error = ApiError.badRequest(message, ERROR_CODES.VALIDATION_ERROR);
  }
  // Handle Mongoose cast errors
  else if (error.name === 'CastError') {
    error = ApiError.badRequest(`Invalid ${error.path}: ${error.value}`, ERROR_CODES.VALIDATION_ERROR);
  }
  // Handle Mongoose duplicate key errors
  else if (error.code === 11000) {
    const field = Object.keys(error.keyPattern)[0];
    error = ApiError.conflict(`${field} already exists`, ERROR_CODES.DUPLICATE_ERROR);
  }
  // Handle JWT errors
  else if (error.name === 'JsonWebTokenError') {
    error = ApiError.unauthorized('Invalid token', ERROR_CODES.AUTHENTICATION_ERROR);
  }
  else if (error.name === 'TokenExpiredError') {
    error = ApiError.unauthorized('Token expired', ERROR_CODES.AUTHENTICATION_ERROR);
  }
  // Handle Multer errors (file upload)
  else if (error.code === 'LIMIT_FILE_SIZE') {
    error = ApiError.badRequest('File too large', ERROR_CODES.FILE_UPLOAD_ERROR);
  }
  else if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    error = ApiError.badRequest('Unexpected file field', ERROR_CODES.FILE_UPLOAD_ERROR);
  }
  // Handle generic errors
  else {
    error = ApiError.internalServer('Something went wrong', ERROR_CODES.INTERNAL_ERROR);
  }

  return error;
};

/**
 * Global error handling middleware
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const errorHandler = (err, req, res, next) => {
  let error = convertToApiError(err, req);

  // Log error with request context
  logger.logError(err, req, {
    errorCode: error.errorCode,
    statusCode: error.statusCode,
    isOperational: error.isOperational
  });

  // Send error response
  const response = {
    success: false,
    error: {
      code: error.errorCode,
      message: error.message,
      timestamp: error.timestamp
    }
  };

  // Add error details in development
  if (config.isDevelopment()) {
    response.error.stack = error.stack;
    response.error.details = {
      name: error.name,
      isOperational: error.isOperational
    };
  }

  // Add request ID if available
  if (req.requestId) {
    response.error.requestId = req.requestId;
    response.error.path = req.originalUrl;
  }

  res.status(error.statusCode).json(response);
};

/**
 * Handle 404 errors for undefined routes
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const notFoundHandler = (req, res, next) => {
  const error = ApiError.notFound(`Route ${req.originalUrl} not found`);
  next(error);
};

/**
 * Handle unhandled promise rejections
 */
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', {
    promise,
    reason: reason.stack || reason
  });
  
  // Close server gracefully
  process.exit(1);
});

/**
 * Handle uncaught exceptions
 */
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', {
    error: error.stack || error
  });
  
  // Close server gracefully
  process.exit(1);
});

module.exports = {
  errorHandler,
  notFoundHandler,
  convertToApiError
};
