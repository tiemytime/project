const { z } = require('zod');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/AsyncHandler');
const logger = require('../utils/logger');

/**
 * Validation middleware factory
 * @param {Object} schema - Zod validation schema object
 * @returns {Function} - Express middleware function
 */
const validate = (schema) => {
  return asyncHandler(async (req, res, next) => {
    try {
      const validatedData = {};

      // Validate request body
      if (schema.body) {
        validatedData.body = await schema.body.parseAsync(req.body);
        req.body = validatedData.body;
      }

      // Validate query parameters
      if (schema.query) {
        validatedData.query = await schema.query.parseAsync(req.query);
        req.query = validatedData.query;
      }

      // Validate route parameters
      if (schema.params) {
        validatedData.params = await schema.params.parseAsync(req.params);
        req.params = validatedData.params;
      }

      // Validate headers
      if (schema.headers) {
        validatedData.headers = await schema.headers.parseAsync(req.headers);
      }

      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessage = error.errors
          .map(err => `${err.path.join('.')}: ${err.message}`)
          .join(', ');
        
        logger.warn('Validation error:', {
          path: req.originalUrl,
          method: req.method,
          errors: error.errors,
          body: req.body,
          query: req.query,
          params: req.params
        });

        throw ApiError.badRequest(`Validation failed: ${errorMessage}`);
      }
      throw error;
    }
  });
};

/**
 * Sanitize input middleware
 */
const sanitizeInput = asyncHandler(async (req, res, next) => {
  const sanitizeString = (str) => {
    if (typeof str !== 'string') return str;
    
    return str
      .replace(/[<>]/g, '') // Remove < and > to prevent XSS
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .replace(/on\w+=/gi, '') // Remove event handlers
      .trim();
  };

  const sanitizeObject = (obj) => {
    if (typeof obj !== 'object' || obj === null) return obj;
    
    if (Array.isArray(obj)) {
      return obj.map(sanitizeObject);
    }
    
    const sanitized = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        if (typeof obj[key] === 'string') {
          sanitized[key] = sanitizeString(obj[key]);
        } else if (typeof obj[key] === 'object') {
          sanitized[key] = sanitizeObject(obj[key]);
        } else {
          sanitized[key] = obj[key];
        }
      }
    }
    return sanitized;
  };

  // Sanitize request body
  if (req.body) {
    req.body = sanitizeObject(req.body);
  }

  // Sanitize query parameters
  if (req.query) {
    req.query = sanitizeObject(req.query);
  }

  next();
});

/**
 * Request ID middleware - adds unique ID to each request
 */
const addRequestId = (req, res, next) => {
  req.requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  res.setHeader('X-Request-ID', req.requestId);
  next();
};

/**
 * Content type validation middleware
 * @param {Array} allowedTypes - Array of allowed content types
 */
const validateContentType = (allowedTypes = ['application/json']) => {
  return (req, res, next) => {
    if (req.method === 'GET' || req.method === 'DELETE') {
      return next();
    }

    const contentType = req.headers['content-type'];
    
    if (!contentType) {
      throw ApiError.badRequest('Content-Type header is required');
    }

    const isAllowed = allowedTypes.some(type => 
      contentType.toLowerCase().includes(type.toLowerCase())
    );

    if (!isAllowed) {
      throw ApiError.badRequest(
        `Invalid Content-Type. Allowed types: ${allowedTypes.join(', ')}`
      );
    }

    next();
  };
};

/**
 * File upload validation middleware
 * @param {Object} options - Upload options
 */
const validateFileUpload = (options = {}) => {
  const {
    maxSize = 10 * 1024 * 1024, // 10MB
    allowedTypes = ['image/jpeg', 'image/png', 'image/webp'],
    required = false
  } = options;

  return (req, res, next) => {
    if (!req.file && !req.files) {
      if (required) {
        throw ApiError.badRequest('File upload is required');
      }
      return next();
    }

    const files = req.files || [req.file];
    
    for (const file of files) {
      if (!file) continue;

      // Check file size
      if (file.size > maxSize) {
        throw ApiError.badRequest(
          `File size too large. Maximum allowed: ${maxSize / (1024 * 1024)}MB`
        );
      }

      // Check file type
      if (!allowedTypes.includes(file.mimetype)) {
        throw ApiError.badRequest(
          `Invalid file type. Allowed types: ${allowedTypes.join(', ')}`
        );
      }
    }

    next();
  };
};

/**
 * Pagination validation middleware
 */
const validatePagination = asyncHandler(async (req, res, next) => {
  const paginationSchema = z.object({
    page: z.string().optional().transform(val => val ? parseInt(val) : 1),
    limit: z.string().optional().transform(val => val ? parseInt(val) : 20),
    sort: z.string().optional(),
    order: z.enum(['asc', 'desc']).optional().default('desc')
  });

  const validated = await paginationSchema.parseAsync(req.query);
  
  // Ensure page is at least 1
  validated.page = Math.max(1, validated.page);
  
  // Ensure limit is between 1 and 100
  validated.limit = Math.min(100, Math.max(1, validated.limit));

  req.pagination = validated;
  next();
});

module.exports = {
  validate,
  sanitizeInput,
  addRequestId,
  validateContentType,
  validateFileUpload,
  validatePagination
};
