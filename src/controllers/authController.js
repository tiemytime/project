const User = require('../models/User');
const { generateTokens } = require('../middleware/auth');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/AsyncHandler');
const logger = require('../utils/logger');
const { formatSuccessResponse } = require('../utils/helpers');
const { generateSecureToken } = require('../utils/helpers');

/**
 * Register new user
 * POST /api/auth/register
 */
const register = asyncHandler(async (req, res) => {
  const { email, password, name, age, location } = req.body;

  // Check if user already exists
  const existingUser = await User.findByEmail(email);
  if (existingUser) {
    throw ApiError.conflict('User with this email already exists');
  }

  // Create new user
  const userData = {
    email,
    password,
    profile: {
      name,
      age,
      location
    },
    verification: {
      verificationToken: generateSecureToken(),
      verificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    }
  };

  const user = new User(userData);
  await user.save();

  // Generate tokens
  const tokens = generateTokens({
    userId: user._id,
    email: user.email
  });

  logger.info('User registered successfully', {
    userId: user._id,
    email: user.email,
    name: user.profile.name
  });

  res.status(201).json(formatSuccessResponse({
    user: {
      id: user._id,
      email: user.email,
      profile: user.profile,
      isVerified: user.verification.isVerified,
      role: user.role,
      createdAt: user.createdAt
    },
    tokens
  }, 'User registered successfully'));
});

/**
 * Login user
 * POST /api/auth/login
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Find user by email
  const user = await User.findByEmail(email).select('+password');
  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  // Check if account is locked
  if (user.isLocked) {
    throw ApiError.unauthorized('Account is temporarily locked due to too many failed login attempts');
  }

  // Check if account is active
  if (user.status !== 'active') {
    throw ApiError.unauthorized('Account is not active');
  }

  // Verify password
  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    // Increment login attempts
    await user.incLoginAttempts();
    throw ApiError.unauthorized('Invalid email or password');
  }

  // Reset login attempts on successful login
  if (user.security.loginAttempts > 0) {
    await user.resetLoginAttempts();
  }

  // Update last active
  await user.updateLastActive();

  // Generate tokens
  const tokens = generateTokens({
    userId: user._id,
    email: user.email
  });

  logger.info('User logged in successfully', {
    userId: user._id,
    email: user.email
  });

  res.json(formatSuccessResponse({
    user: {
      id: user._id,
      email: user.email,
      profile: user.profile,
      isVerified: user.verification.isVerified,
      role: user.role,
      lastActive: user.statistics.lastActive
    },
    tokens
  }, 'Login successful'));
});

/**
 * Logout user
 * POST /api/auth/logout
 */
const logout = asyncHandler(async (req, res) => {
  // In a stateless JWT system, logout is handled client-side
  // Here we can log the logout event and potentially blacklist the token
  
  logger.info('User logged out', {
    userId: req.user?.id || 'unknown',
    email: req.user?.email || 'unknown'
  });

  res.json(formatSuccessResponse(null, 'Logout successful'));
});

/**
 * Refresh access token
 * POST /api/auth/refresh
 */
const refreshToken = asyncHandler(async (req, res) => {
  // The refresh token validation is handled by middleware
  // req.user and req.tokens are set by the refreshToken middleware
  
  logger.info('Token refreshed successfully', {
    userId: req.user._id,
    email: req.user.email
  });

  res.json(formatSuccessResponse({
    user: {
      id: req.user._id,
      email: req.user.email,
      profile: req.user.profile,
      isVerified: req.user.verification.isVerified,
      role: req.user.role
    },
    tokens: req.tokens
  }, 'Token refreshed successfully'));
});

/**
 * Forgot password - send reset email
 * POST /api/auth/forgot-password
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findByEmail(email);
  if (!user) {
    // Don't reveal if email exists or not
    return res.json(formatSuccessResponse(null, 'If the email exists, a password reset link has been sent'));
  }

  // Generate password reset token
  const resetToken = generateSecureToken();
  const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  user.security.passwordResetToken = resetToken;
  user.security.passwordResetExpires = resetExpires;
  await user.save();

  // TODO: Send password reset email
  logger.info('Password reset requested', {
    userId: user._id,
    email: user.email
  });

  res.json(formatSuccessResponse(null, 'If the email exists, a password reset link has been sent'));
});

/**
 * Reset password with token
 * POST /api/auth/reset-password
 */
const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;

  const user = await User.findOne({
    'security.passwordResetToken': token,
    'security.passwordResetExpires': { $gt: Date.now() }
  });

  if (!user) {
    throw ApiError.badRequest('Invalid or expired reset token');
  }

  // Update password
  user.password = newPassword;
  user.security.passwordResetToken = undefined;
  user.security.passwordResetExpires = undefined;
  
  // Reset login attempts
  user.security.loginAttempts = 0;
  user.security.lockUntil = undefined;

  await user.save();

  logger.info('Password reset successfully', {
    userId: user._id,
    email: user.email
  });

  res.json(formatSuccessResponse(null, 'Password reset successfully'));
});

/**
 * Verify email address
 * POST /api/auth/verify-email
 */
const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;

  const user = await User.findOne({
    'verification.verificationToken': token,
    'verification.verificationExpires': { $gt: Date.now() }
  });

  if (!user) {
    throw ApiError.badRequest('Invalid or expired verification token');
  }

  // Mark email as verified
  user.verification.isVerified = true;
  user.verification.verificationToken = undefined;
  user.verification.verificationExpires = undefined;

  await user.save();

  logger.info('Email verified successfully', {
    userId: user._id,
    email: user.email
  });

  res.json(formatSuccessResponse(null, 'Email verified successfully'));
});

/**
 * Resend verification email
 * POST /api/auth/resend-verification
 */
const resendVerification = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findByEmail(email);
  if (!user) {
    throw ApiError.notFound('User not found');
  }

  if (user.verification.isVerified) {
    throw ApiError.badRequest('Email is already verified');
  }

  // Generate new verification token
  user.verification.verificationToken = generateSecureToken();
  user.verification.verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  await user.save();

  // TODO: Send verification email
  logger.info('Verification email resent', {
    userId: user._id,
    email: user.email
  });

  res.json(formatSuccessResponse(null, 'Verification email sent'));
});

module.exports = {
  register,
  login,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification
};
