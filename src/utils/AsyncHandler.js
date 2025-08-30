const logger = require('./logger');
const ApiError = require('./ApiError');

/**
 * Async error handler wrapper for Express route handlers
 * Catches async errors and passes them to the error handling middleware
 * 
 * @param {Function} fn - Async function to wrap
 * @returns {Function} - Express middleware function
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((error) => {
      // Log the error with request context
      logger.logError(error, req, {
        handler: fn.name || 'anonymous',
        timestamp: new Date().toISOString()
      });

      // If it's already an ApiError, pass it through
      if (error instanceof ApiError) {
        return next(error);
      }

      // Convert unknown errors to ApiError
      const apiError = ApiError.internalServer(
        'An unexpected error occurred',
        error.code || 'INTERNAL_ERROR'
      );

      next(apiError);
    });
  };
};

module.exports = asyncHandler;
