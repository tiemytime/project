const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/AsyncHandler');
const config = require('../config/environment');
const logger = require('../utils/logger');
const { USER_ROLES } = require('../utils/constants');

/**
 * Generate JWT tokens
 * @param {Object} payload - Token payload
 * @returns {Object} - Access and refresh tokens
 */
const generateTokens = (payload) => {
  const accessToken = jwt.sign(payload, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRE
  });

  const refreshToken = jwt.sign(payload, config.JWT_REFRESH_SECRET, {
    expiresIn: config.JWT_REFRESH_EXPIRE
  });

  return { accessToken, refreshToken };
};

/**
 * Verify JWT token
 * @param {string} token - JWT token
 * @param {string} secret - JWT secret
 * @returns {Object} - Decoded token payload
 */
const verifyToken = (token, secret) => {
  return jwt.verify(token, secret);
};

/**
 * Extract token from request headers
 * @param {Object} req - Express request object
 * @returns {string|null} - Extracted token
 */
const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  
  return null;
};

/**
 * Authentication middleware - verifies JWT token
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    throw ApiError.unauthorized('Access token required');
  }

  try {
    const decoded = verifyToken(token, config.JWT_SECRET);
    
    // Find user and check if still active
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      throw ApiError.unauthorized('User not found');
    }

    if (user.status !== 'active') {
      throw ApiError.unauthorized('Account is not active');
    }

    if (user.isLocked) {
      throw ApiError.unauthorized('Account is temporarily locked');
    }

    // Update last active
    user.updateLastActive();

    // Attach user to request
    req.user = user;
    req.userId = user._id;

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Token expired');
    } else if (error.name === 'JsonWebTokenError') {
      throw ApiError.unauthorized('Invalid token');
    } else {
      throw error;
    }
  }
});

/**
 * Optional authentication middleware - doesn't throw error if no token
 */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return next();
  }

  try {
    const decoded = verifyToken(token, config.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password');
    
    if (user && user.status === 'active' && !user.isLocked) {
      req.user = user;
      req.userId = user._id;
      user.updateLastActive();
    }
  } catch (error) {
    // Silently ignore token errors in optional auth
    logger.warn('Optional auth token error:', error.message);
  }

  next();
});

/**
 * Authorization middleware - checks user roles
 * @param {...string} roles - Required roles
 */
const authorize = (...roles) => {
  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    if (!roles.includes(req.user.role)) {
      throw ApiError.forbidden('Insufficient permissions');
    }

    next();
  });
};

/**
 * Check if user is admin
 */
const requireAdmin = authorize(USER_ROLES.ADMIN);

/**
 * Check if user is moderator or admin
 */
const requireModerator = authorize(USER_ROLES.MODERATOR, USER_ROLES.ADMIN);

/**
 * Resource ownership middleware - checks if user owns the resource
 * @param {string} resourceModel - Mongoose model name
 * @param {string} resourceIdParam - Request parameter containing resource ID
 * @param {string} ownerField - Field in resource that contains owner ID
 */
const requireOwnership = (resourceModel, resourceIdParam = 'id', ownerField = 'userId') => {
  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const resourceId = req.params[resourceIdParam];
    const Model = require(`../models/${resourceModel}`);
    
    const resource = await Model.findById(resourceId);
    
    if (!resource) {
      throw ApiError.notFound(`${resourceModel} not found`);
    }

    // Check ownership or admin/moderator privileges
    const isOwner = resource[ownerField] && resource[ownerField].toString() === req.user._id.toString();
    const hasPrivileges = [USER_ROLES.ADMIN, USER_ROLES.MODERATOR].includes(req.user.role);

    if (!isOwner && !hasPrivileges) {
      throw ApiError.forbidden('Access denied');
    }

    // Attach resource to request for use in controller
    req.resource = resource;
    next();
  });
};

/**
 * Refresh token middleware
 */
const refreshToken = asyncHandler(async (req, res, next) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw ApiError.badRequest('Refresh token required');
  }

  try {
    const decoded = verifyToken(refreshToken, config.JWT_REFRESH_SECRET);
    
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user || user.status !== 'active' || user.isLocked) {
      throw ApiError.unauthorized('Invalid refresh token');
    }

    // Generate new tokens
    const tokens = generateTokens({ userId: user._id, email: user.email });
    
    req.user = user;
    req.tokens = tokens;
    
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Refresh token expired');
    } else if (error.name === 'JsonWebTokenError') {
      throw ApiError.unauthorized('Invalid refresh token');
    } else {
      throw error;
    }
  }
});

module.exports = {
  generateTokens,
  verifyToken,
  extractToken,
  authenticate,
  optionalAuth,
  authorize,
  requireAdmin,
  requireModerator,
  requireOwnership,
  refreshToken
};
