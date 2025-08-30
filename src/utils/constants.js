// Application Constants

// User Roles
const USER_ROLES = {
  USER: 'user',
  MODERATOR: 'moderator',
  ADMIN: 'admin'
};

// User Status
const USER_STATUS = {
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  DELETED: 'deleted'
};

// Prayer Generation Types
const PRAYER_GENERATION_TYPES = {
  AI: 'ai',
  USER: 'user'
};

// Prayer Moderation Status
const PRAYER_MODERATION_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected'
};

// Event Types
const EVENT_TYPES = {
  NEWS: 'news',
  USER_CREATED: 'user_created',
  RELIGIOUS: 'religious',
  NATURAL_DISASTER: 'natural_disaster'
};

// Event Severity Levels
const EVENT_SEVERITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical'
};

// News Source Types
const NEWS_SOURCE_TYPES = {
  NEWSAPI: 'newsapi',
  USER: 'user',
  ADMIN: 'admin'
};

// Light Animation Types
const LIGHT_ANIMATION_TYPES = {
  PULSE: 'pulse',
  GLOW: 'glow',
  FLASH: 'flash',
  STATIC: 'static'
};

// User Interaction Types
const INTERACTION_TYPES = {
  LIKE: 'like',
  SHARE: 'share',
  VIEW: 'view',
  REPORT: 'report',
  LIGHT_CLICK: 'light_click'
};

// Notification Types
const NOTIFICATION_TYPES = {
  PRAYER_LIKED: 'prayer_liked',
  NEW_PRAYER_FOR_EVENT: 'new_prayer_for_event',
  SYSTEM_ANNOUNCEMENT: 'system_announcement'
};

// Notification Channels
const NOTIFICATION_CHANNELS = {
  EMAIL: 'email',
  PUSH: 'push',
  IN_APP: 'in-app'
};

// Audio File Status
const AUDIO_FILE_STATUS = {
  PROCESSING: 'processing',
  READY: 'ready',
  FAILED: 'failed',
  DELETED: 'deleted'
};

// Audit Log Actor Types
const AUDIT_ACTOR_TYPES = {
  USER: 'user',
  SYSTEM: 'system',
  ADMIN: 'admin'
};

// Audit Log Result Status
const AUDIT_RESULT_STATUS = {
  SUCCESS: 'success',
  FAILURE: 'failure'
};

// API Response Status
const API_RESPONSE_STATUS = {
  SUCCESS: 'success',
  ERROR: 'error'
};

// HTTP Status Codes
const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504
};

// Error Codes
const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  AUTHENTICATION_ERROR: 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR: 'AUTHORIZATION_ERROR',
  NOT_FOUND_ERROR: 'NOT_FOUND_ERROR',
  DUPLICATE_ERROR: 'DUPLICATE_ERROR',
  RATE_LIMIT_ERROR: 'RATE_LIMIT_ERROR',
  EXTERNAL_SERVICE_ERROR: 'EXTERNAL_SERVICE_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',
  FILE_UPLOAD_ERROR: 'FILE_UPLOAD_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR'
};

// Cache TTL (in seconds)
const CACHE_TTL = {
  SHORT: 300,      // 5 minutes
  MEDIUM: 3600,    // 1 hour
  LONG: 86400,     // 24 hours
  VERY_LONG: 604800 // 7 days
};

// Pagination Defaults
const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100
};

// File Upload Limits
const FILE_LIMITS = {
  MAX_SIZE: 10485760, // 10MB
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
  ALLOWED_AUDIO_TYPES: ['audio/mpeg', 'audio/wav', 'audio/ogg']
};

// Rate Limiting
const RATE_LIMITS = {
  GENERAL: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 100
  },
  AUTH: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 5
  },
  PRAYER_GENERATION: {
    WINDOW_MS: 60 * 1000, // 1 minute
    MAX_REQUESTS: 3
  }
};

// Default Categories
const DEFAULT_CATEGORIES = [
  {
    name: 'Natural Disasters',
    slug: 'natural-disasters',
    description: 'Earthquakes, floods, hurricanes, and other natural calamities',
    color: '#FF6B6B',
    icon: 'natural-disaster'
  },
  {
    name: 'Conflicts & Wars',
    slug: 'conflicts-wars',
    description: 'Wars, terrorism, violence, and human conflicts',
    color: '#FF8E53',
    icon: 'conflict'
  },
  {
    name: 'Health Crises',
    slug: 'health-crises',
    description: 'Pandemics, disease outbreaks, and health emergencies',
    color: '#FF6B9D',
    icon: 'health'
  },
  {
    name: 'Social Issues',
    slug: 'social-issues',
    description: 'Poverty, discrimination, injustice, and social problems',
    color: '#4ECDC4',
    icon: 'social'
  },
  {
    name: 'Environment',
    slug: 'environment',
    description: 'Climate change, pollution, and environmental issues',
    color: '#45B7D1',
    icon: 'environment'
  },
  {
    name: 'Celebrations',
    slug: 'celebrations',
    description: 'Achievements, milestones, and positive events',
    color: '#96CEB4',
    icon: 'celebration'
  },
  {
    name: 'Religious & Spiritual',
    slug: 'religious-spiritual',
    description: 'Religious events, spiritual gatherings, and faith-based occasions',
    color: '#FFEAA7',
    icon: 'religious'
  },
  {
    name: 'Community Support',
    slug: 'community-support',
    description: 'Fundraising, community needs, and support requests',
    color: '#DDA0DD',
    icon: 'community'
  }
];

module.exports = {
  USER_ROLES,
  USER_STATUS,
  PRAYER_GENERATION_TYPES,
  PRAYER_MODERATION_STATUS,
  EVENT_TYPES,
  EVENT_SEVERITY,
  NEWS_SOURCE_TYPES,
  LIGHT_ANIMATION_TYPES,
  INTERACTION_TYPES,
  NOTIFICATION_TYPES,
  NOTIFICATION_CHANNELS,
  AUDIO_FILE_STATUS,
  AUDIT_ACTOR_TYPES,
  AUDIT_RESULT_STATUS,
  API_RESPONSE_STATUS,
  HTTP_STATUS,
  ERROR_CODES,
  CACHE_TTL,
  PAGINATION,
  FILE_LIMITS,
  RATE_LIMITS,
  DEFAULT_CATEGORIES
};
