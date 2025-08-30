const { z } = require('zod');

/**
 * User registration schema
 */
const registerSchema = {
  body: z.object({
    email: z.string()
      .email('Invalid email format')
      .toLowerCase()
      .trim(),
    password: z.string()
      .min(8, 'Password must be at least 8 characters long')
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])/, 
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
    name: z.string()
      .min(2, 'Name must be at least 2 characters long')
      .max(100, 'Name must not exceed 100 characters')
      .trim(),
    age: z.number()
      .int('Age must be an integer')
      .min(13, 'Must be at least 13 years old')
      .max(120, 'Age must be realistic')
      .optional(),
    location: z.object({
      country: z.string().min(2, 'Country is required').optional(),
      city: z.string().min(2, 'City must be at least 2 characters').optional(),
      coordinates: z.array(z.number()).length(2, 'Coordinates must be [longitude, latitude]').optional()
    }).optional()
  })
};

/**
 * User login schema
 */
const loginSchema = {
  body: z.object({
    email: z.string()
      .email('Invalid email format')
      .toLowerCase()
      .trim(),
    password: z.string()
      .min(1, 'Password is required')
  })
};

/**
 * Token refresh schema
 */
const refreshTokenSchema = {
  body: z.object({
    refreshToken: z.string()
      .min(1, 'Refresh token is required')
  })
};

/**
 * Forgot password schema
 */
const forgotPasswordSchema = {
  body: z.object({
    email: z.string()
      .email('Invalid email format')
      .toLowerCase()
      .trim()
  })
};

/**
 * Reset password schema
 */
const resetPasswordSchema = {
  body: z.object({
    token: z.string()
      .min(1, 'Reset token is required'),
    newPassword: z.string()
      .min(8, 'Password must be at least 8 characters long')
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])/, 
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character')
  })
};

/**
 * Email verification schema
 */
const verifyEmailSchema = {
  body: z.object({
    token: z.string()
      .min(1, 'Verification token is required')
  })
};

/**
 * Resend verification schema
 */
const resendVerificationSchema = {
  body: z.object({
    email: z.string()
      .email('Invalid email format')
      .toLowerCase()
      .trim()
  })
};

module.exports = {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  resendVerificationSchema
};
