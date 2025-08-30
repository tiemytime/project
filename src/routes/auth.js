const express = require('express');
const { authLimiter } = require('../middleware/rateLimiter');
const { validate } = require('../middleware/validation');
const { refreshToken: refreshTokenMiddleware, authenticate } = require('../middleware/auth');
const {
  register,
  login,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification
} = require('../controllers/authController');
const {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  resendVerificationSchema
} = require('../schemas/authSchemas');

const router = express.Router();

// Apply auth rate limiting to all auth routes
router.use(authLimiter);

/**
 * User registration
 * POST /api/auth/register
 */
router.post('/register', validate(registerSchema), register);

/**
 * User login
 * POST /api/auth/login
 */
router.post('/login', validate(loginSchema), login);

/**
 * User logout
 * POST /api/auth/logout
 */
router.post('/logout', authenticate, logout);

/**
 * Token refresh
 * POST /api/auth/refresh
 */
router.post('/refresh', validate(refreshTokenSchema), refreshTokenMiddleware, refreshToken);

/**
 * Forgot password
 * POST /api/auth/forgot-password
 */
router.post('/forgot-password', validate(forgotPasswordSchema), forgotPassword);

/**
 * Reset password
 * POST /api/auth/reset-password
 */
router.post('/reset-password', validate(resetPasswordSchema), resetPassword);

/**
 * Verify email
 * POST /api/auth/verify-email
 */
router.post('/verify-email', validate(verifyEmailSchema), verifyEmail);

/**
 * Resend verification email
 * POST /api/auth/resend-verification
 */
router.post('/resend-verification', validate(resendVerificationSchema), resendVerification);

module.exports = router;
