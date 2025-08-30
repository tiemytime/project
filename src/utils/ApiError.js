const { HTTP_STATUS, ERROR_CODES } = require('./constants');

class ApiError extends Error {
  constructor(message, statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR, errorCode = ERROR_CODES.INTERNAL_ERROR, isOperational = true, stack = '') {
    super(message);
    
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();
    
    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  // Static methods for common errors
  static badRequest(message = 'Bad Request', errorCode = ERROR_CODES.VALIDATION_ERROR) {
    return new ApiError(message, HTTP_STATUS.BAD_REQUEST, errorCode);
  }

  static unauthorized(message = 'Unauthorized', errorCode = ERROR_CODES.AUTHENTICATION_ERROR) {
    return new ApiError(message, HTTP_STATUS.UNAUTHORIZED, errorCode);
  }

  static forbidden(message = 'Forbidden', errorCode = ERROR_CODES.AUTHORIZATION_ERROR) {
    return new ApiError(message, HTTP_STATUS.FORBIDDEN, errorCode);
  }

  static notFound(message = 'Resource not found', errorCode = ERROR_CODES.NOT_FOUND_ERROR) {
    return new ApiError(message, HTTP_STATUS.NOT_FOUND, errorCode);
  }

  static conflict(message = 'Resource already exists', errorCode = ERROR_CODES.DUPLICATE_ERROR) {
    return new ApiError(message, HTTP_STATUS.CONFLICT, errorCode);
  }

  static unprocessableEntity(message = 'Unprocessable Entity', errorCode = ERROR_CODES.VALIDATION_ERROR) {
    return new ApiError(message, HTTP_STATUS.UNPROCESSABLE_ENTITY, errorCode);
  }

  static tooManyRequests(message = 'Too many requests', errorCode = ERROR_CODES.RATE_LIMIT_ERROR) {
    return new ApiError(message, HTTP_STATUS.TOO_MANY_REQUESTS, errorCode);
  }

  static internalServer(message = 'Internal Server Error', errorCode = ERROR_CODES.INTERNAL_ERROR) {
    return new ApiError(message, HTTP_STATUS.INTERNAL_SERVER_ERROR, errorCode);
  }

  static badGateway(message = 'External service error', errorCode = ERROR_CODES.EXTERNAL_SERVICE_ERROR) {
    return new ApiError(message, HTTP_STATUS.BAD_GATEWAY, errorCode);
  }

  static serviceUnavailable(message = 'Service temporarily unavailable', errorCode = ERROR_CODES.EXTERNAL_SERVICE_ERROR) {
    return new ApiError(message, HTTP_STATUS.SERVICE_UNAVAILABLE, errorCode);
  }

  static gatewayTimeout(message = 'Gateway timeout', errorCode = ERROR_CODES.EXTERNAL_SERVICE_ERROR) {
    return new ApiError(message, HTTP_STATUS.GATEWAY_TIMEOUT, errorCode);
  }

  // Convert to JSON for API responses
  toJSON() {
    return {
      success: false,
      error: {
        code: this.errorCode,
        message: this.message,
        statusCode: this.statusCode,
        timestamp: this.timestamp
      }
    };
  }
}

module.exports = ApiError;
