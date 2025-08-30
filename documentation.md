#  Backend Documentation
*Production-Level Global Prayer Platform Backend Architecture*

## Table of Contents
1. [Project Overview](#project-overview)
2. [Architecture Design](#architecture-design)
3. [Technology Stack](#technology-stack)
4. [File Structure](#file-structure)
5. [Database Models](#database-models)
6. [API Endpoints](#api-endpoints)
7. [Security Implementation](#security-implementation)
8. [External Services Integration](#external-services-integration)
9. [Caching Strategy](#caching-strategy)
10. [Error Handling](#error-handling)
11. [Validation & Data Integrity](#validation--data-integrity)
12. [Authentication & Authorization](#authentication--authorization)
13. [Performance Optimization](#performance-optimization)
14. [Monitoring & Logging](#monitoring--logging)
15. [Deployment Strategy](#deployment-strategy)
16. [Development Workflow](#development-workflow)

## Project Overview

iPray is a global prayer platform that enables users to share prayers for world events through an interactive 3D globe interface. The platform automatically generates prayers using AI, converts them to audio, and displays them on a collaborative prayer wall.

### Core Features
- **Interactive 3D Globe**: Stylized black map with shiny lights appearing over event locations
- **Globe Header Feature**: "The world is praying for ->" with AI-generated prayer snippet for major events
- **Event Light System**: Real-time conversion of news events to interactive globe markers
- **AI-Powered Prayer Generation**: Automatic prayer text and audio generation using OpenAI + ElevenLabs
- **Two-Step Prayer Submission**: AI generation → user details submission (Name, Email, Location, Age)
- **Wall of Prayers**: Grid display of all prayers with category filtering (Environment, Religion, etc.) - no audio playback
- **Individual Prayer View**: Detailed prayer view with audio playback capability and "Share prayer" button
- **Smart Search & Filtering**: Advanced search across prayers and events with categories
- **News Classification**: ML-powered filtering to identify "prayer-worthy" events using Hugging Face models
- **Location Intelligence**: spaCy NER + Mapbox/OSM geocoding for accurate event positioning
- **Share Your Light Button**: Initiates prayer process from globe interface

## Architecture Design

### Architectural Pattern
- **MVC (Model-View-Controller)** pattern for clear separation of concerns
- **RESTful API** design for standardized communication
- **Microservices-ready** architecture for future scalability
- **Event-driven** architecture for real-time features

### System Components
1. **API Gateway Layer**: Request routing and rate limiting
2. **Authentication Service**: JWT-based authentication
3. **Core Business Logic**: Prayer, Event, and User management
4. **External Service Adapters**: News APIs, AI services, Geocoding
5. **Caching Layer**: Redis for performance optimization
6. **File Storage**: AWS S3 for audio files and assets
7. **Database Layer**: MongoDB for primary data storage

## Technology Stack

### Core Technologies
- **Runtime**: Node.js (Latest LTS)
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (jsonwebtoken)
- **Validation**: Zod for schema validation
- **Security**: bcrypt, helmet, express-rate-limit

### External Services
- **AI Text Generation**: OpenAI GPT API
- **Audio Generation**: ElevenLabs API
- **News Sources**: NewsData.io (primary), GNews (backup)
- **Geocoding**: Mapbox/OpenStreetMap
- **NLP**: spaCy for Named Entity Recognition
- **ML Classification**: Hugging Face Transformers for prayer-worthy content classification
- **Cloud Storage**: AWS S3
- **Caching**: Redis

### Development Tools
- **Testing**: Jest, Supertest
- **Code Quality**: ESLint, Prettier
- **Documentation**: Swagger/OpenAPI
- **Monitoring**: Winston (logging), Morgan (HTTP logging)
- **Process Management**: PM2

## File Structure

```
backend/
├── src/
│   ├── app.js                     # Express app configuration
│   ├── server.js                  # Server startup and configuration
│   │
│   ├── config/                    # Configuration files
│   │   ├── database.js           # MongoDB connection config
│   │   ├── redis.js              # Redis configuration
│   │   ├── aws.js                # AWS S3 configuration
│   │   ├── external-apis.js      # External service configurations
│   │   └── environment.js        # Environment-specific settings
│   │
│   ├── models/                    # Database models
│   │   ├── User.js               # User model
│   │   ├── Prayer.js             # Prayer model
│   │   ├── Event.js              # Event model
│   │   ├── Light.js              # Globe event lights/markers
│   │   ├── Category.js           # Prayer/Event categories
│   │   ├── Location.js           # Geocoded locations
│   │   ├── AudioFile.js          # Audio file metadata
│   │   ├── UserInteraction.js    # Likes, shares, views
│   │   ├── PrayerNote.js         # User notes/comments on prayers
│   │   ├── NewsClassification.js # ML training data
│   │   ├── Notification.js       # User notifications
│   │   └── AuditLog.js           # System audit trail
│   │
│   ├── controllers/               # Business logic controllers
│   │   ├── authController.js     # Authentication logic
│   │   ├── userController.js     # User management
│   │   ├── prayerController.js   # Prayer CRUD operations
│   │   ├── eventController.js    # Event management
│   │   ├── lightController.js    # Globe lights/markers management
│   │   ├── searchController.js   # Search functionality
│   │   ├── audioController.js    # Audio file management
│   │   ├── locationController.js # Geocoding and location services
│   │   └── adminController.js    # Administrative functions
│   │
│   ├── services/                  # External service integrations
│   │   ├── openaiService.js      # OpenAI API integration
│   │   ├── elevenlabsService.js  # ElevenLabs audio generation
│   │   ├── newsService.js        # News API integration
│   │   ├── geocodingService.js   # Location services
│   │   ├── nlpService.js         # Natural language processing
│   │   ├── mlClassificationService.js # ML model for prayer-worthy content
│   │   ├── emailService.js       # Email notifications
│   │   ├── cacheService.js       # Redis caching service
│   │   └── fileStorageService.js # AWS S3 file operations
│   │
│   ├── middleware/                # Custom middleware
│   │   ├── auth.js               # Authentication middleware
│   │   ├── validation.js         # Request validation
│   │   ├── errorHandler.js       # Global error handling
│   │   ├── rateLimiter.js        # Rate limiting
│   │   ├── logging.js            # Request logging
│   │   ├── cors.js               # CORS configuration
│   │   └── security.js           # Security headers
│   │
│   ├── routes/                    # API route definitions
│   │   ├── index.js              # Main route aggregator
│   │   ├── auth.js               # Authentication routes
│   │   ├── users.js              # User management routes
│   │   ├── prayers.js            # Prayer-related routes
│   │   ├── events.js             # Event management routes
│   │   ├── lights.js             # Globe lights/markers routes
│   │   ├── search.js             # Search and filter routes
│   │   ├── admin.js              # Administrative routes
│   │   └── health.js             # Health check endpoints
│   │
│   ├── schemas/                   # Validation schemas
│   │   ├── authSchemas.js        # Authentication validation
│   │   ├── userSchemas.js        # User data validation
│   │   ├── prayerSchemas.js      # Prayer validation
│   │   ├── eventSchemas.js       # Event validation
│   │   └── searchSchemas.js      # Search parameter validation
│   │
│   ├── utils/                     # Utility functions
│   │   ├── validators.js         # Custom validation functions
│   │   ├── helpers.js            # General helper functions
│   │   ├── constants.js          # Application constants
│   │   ├── ApiError.js           # Custom error classes
│   │   ├── AsyncHandler.js       # Async error wrapper
│   │   ├── logger.js             # Logging configuration
│   │   └── dateUtils.js          # Date manipulation utilities
│   │
│   └── jobs/                      # Background jobs
│       ├── newsAggregator.js     # News fetching scheduler
│       ├── cacheWarmer.js        # Cache warming jobs
│       ├── dataCleanup.js        # Database cleanup tasks
│       └── analyticsProcessor.js  # Analytics data processing
│
├── tests/                         # Test files
│   ├── unit/                     # Unit tests
│   ├── integration/              # Integration tests
│   ├── e2e/                      # End-to-end tests
│   └── fixtures/                 # Test data fixtures
│
├── docs/                          # Documentation
│   ├── api/                      # API documentation
│   ├── deployment/               # Deployment guides
│   └── architecture/             # System architecture docs
│
├── scripts/                       # Utility scripts
│   ├── seed.js                   # Database seeding
│   ├── migrate.js                # Database migrations
│   └── deploy.js                 # Deployment scripts
│
├── .env.example                   # Environment variables template
├── .env.production               # Production environment
├── package.json                  # Dependencies and scripts
├── jest.config.js                # Testing configuration
├── eslint.config.js              # Code linting rules
└── README.md                     # Project documentation
```

## Database Models

### User Model
```
User {
  _id: ObjectId
  email: String (required, unique, indexed)
  password: String (hashed)
  profile: {
    name: String (required)
    age: Number (optional)
    location: {
      country: String
      city: String
      coordinates: [longitude, latitude]
    }
    avatar: String (S3 URL)
    bio: String
  }
  preferences: {
    emailNotifications: Boolean
    prayerCategories: [ObjectId] (ref: Category)
    language: String
  }
  statistics: {
    prayersShared: Number
    prayersLiked: Number
    joinedAt: Date
    lastActive: Date
  }
  verification: {
    isVerified: Boolean
    verificationToken: String
    verificationExpires: Date
  }
  security: {
    loginAttempts: Number
    lockUntil: Date
    passwordResetToken: String
    passwordResetExpires: Date
  }
  role: String (enum: ['user', 'moderator', 'admin'])
  status: String (enum: ['active', 'suspended', 'deleted'])
  createdAt: Date
  updatedAt: Date
}
```

### Prayer Model
```
Prayer {
  _id: ObjectId
  content: {
    text: String (required, max: 2000)
    language: String
    audioFileId: ObjectId (ref: AudioFile)
    audioUrl: String (S3 URL)
    audioDuration: Number (seconds)
  }
  metadata: {
    generatedBy: String (enum: ['ai', 'user'])
    aiModel: String (if AI-generated)
    prompt: String (AI prompt used)
    category: ObjectId (ref: Category)
    tags: [String]
  }
  author: {
    userId: ObjectId (ref: User, optional - only if registered user)
    name: String (required - always provided in step 3)
    email: String (optional - from step 3 form)
    location: {
      country: String (from step 3 form)
      city: String (from step 3 form)
      coordinates: [longitude, latitude] (geocoded)
    }
    age: Number (optional - from step 3 form)
    isRegisteredUser: Boolean (true if userId exists)
  }
  event: {
    eventId: ObjectId (ref: Event, required - prayer is always for an event)
    eventTitle: String
    eventLocation: String
  }
  engagement: {
    views: Number (default: 0)
    likes: Number (default: 0)
    shares: Number (default: 0)
    reports: Number (default: 0)
  }
  moderation: {
    status: String (enum: ['pending', 'approved', 'rejected'])
    moderatedBy: ObjectId (ref: User)
    moderationReason: String
    moderatedAt: Date
  }
  visibility: {
    isPublic: Boolean (default: true)
    isDeleted: Boolean (default: false)
    deletedAt: Date
    deletedBy: ObjectId (ref: User)
  }
  createdAt: Date
  updatedAt: Date
}
```

### Event Model
```
Event {
  _id: ObjectId
  basic: {
    title: String (required, max: 200)
    description: String (required, max: 2000)
    type: String (enum: ['news', 'user_created', 'religious', 'natural_disaster'])
    category: ObjectId (ref: Category)
    severity: String (enum: ['low', 'medium', 'high', 'critical'])
  }
  location: {
    country: String (required)
    region: String
    city: String
    coordinates: {
      type: "Point"
      coordinates: [longitude, latitude] (required, indexed: 2dsphere)
    }
    address: String
    geocoded: Boolean (default: false)
  }
  temporal: {
    startDate: Date
    endDate: Date
    publishedAt: Date
    lastUpdated: Date
    isOngoing: Boolean (default: true)
  }
  source: {
    type: String (enum: ['newsapi', 'user', 'admin'])
    sourceUrl: String
    sourceName: String
    apiProvider: String
    credibilityScore: Number (0-100)
  }
  content: {
    imageUrl: String
    videoUrl: String
    tags: [String]
    keywords: [String]
    entities: [{ // NLP extracted entities
      type: String
      text: String
      confidence: Number
    }]
  }
  engagement: {
    prayerCount: Number (default: 0)
    viewCount: Number (default: 0)
    shareCount: Number (default: 0)
  }
  visibility: {
    isActive: Boolean (default: true)
    isDeleted: Boolean (default: false)
    priority: Number (default: 0)
  }
  createdAt: Date
  updatedAt: Date
}
```

### Category Model
```
Category {
  _id: ObjectId
  name: String (required, unique)
  slug: String (required, unique, indexed)
  description: String
  parent: ObjectId (ref: Category, for hierarchical categories)
  metadata: {
    color: String (hex color for UI)
    icon: String (icon identifier)
    order: Number (display order)
  }
  statistics: {
    prayerCount: Number (default: 0)
    eventCount: Number (default: 0)
  }
  isActive: Boolean (default: true)
  createdAt: Date
  updatedAt: Date
}
```

### Location Model
```
Location {
  _id: ObjectId
  address: {
    formatted: String (required)
    country: String (required)
    region: String
    city: String
    postcode: String
  }
  coordinates: {
    type: "Point"
    coordinates: [longitude, latitude] (required, indexed: 2dsphere)
  }
  metadata: {
    source: String (geocoding service used)
    confidence: Number (0-100)
    timezone: String
    locale: String
  }
  usage: {
    eventsCount: Number (default: 0)
    prayersCount: Number (default: 0)
    lastUsed: Date
  }
  createdAt: Date
  updatedAt: Date
}
```

### AudioFile Model
```
AudioFile {
  _id: ObjectId
  metadata: {
    filename: String (required)
    originalName: String
    mimeType: String (required)
    size: Number (bytes)
    duration: Number (seconds)
    format: String (mp3, wav, etc.)
  }
  storage: {
    s3Bucket: String
    s3Key: String (required, unique)
    s3Url: String (required)
    region: String
  }
  generation: {
    service: String (elevenlabs, aws-polly, etc.)
    voice: String (voice ID used)
    settings: Object (voice settings)
    textSource: String (original text)
    language: String
  }
  usage: {
    prayerId: ObjectId (ref: Prayer)
    downloadCount: Number (default: 0)
    lastAccessed: Date
  }
  status: String (enum: ['processing', 'ready', 'failed', 'deleted'])
  createdAt: Date
  updatedAt: Date
}
```

### UserInteraction Model
```
UserInteraction {
  _id: ObjectId
  user: ObjectId (ref: User, required)
  target: {
    type: String (enum: ['prayer', 'event', 'light'])
    id: ObjectId (required)
  }
  interaction: {
    type: String (enum: ['like', 'share', 'view', 'report', 'light_click'])
    metadata: Object (additional interaction data)
  }
  context: {
    sessionId: String
    userAgent: String
    ipAddress: String (hashed for privacy)
    location: {
      country: String
      city: String
    }
    globePosition: { // For light interactions
      latitude: Number
      longitude: Number
      zoom: Number
    }
  }
  createdAt: Date (indexed)
}
```

### Light Model (Globe Interaction Points)
```
Light {
  _id: ObjectId
  event: ObjectId (ref: Event, required)
  position: {
    coordinates: {
      type: "Point"
      coordinates: [longitude, latitude] (required, indexed: 2dsphere)
    }
    country: String (required)
    region: String
    city: String
    address: String (human-readable location)
  }
  display: {
    isVisible: Boolean (default: true)
    brightness: Number (0-100, default: 50)
    color: String (hex color, default: "#ffffff")
    size: Number (1-10, for different marker sizes)
    animationType: String (enum: ['pulse', 'glow', 'flash', 'static'])
    animationSpeed: Number (ms, animation duration)
    priority: Number (0-10, for rendering order and clustering)
    zIndex: Number (display layer priority)
  }
  interaction: {
    clickCount: Number (default: 0)
    lastClicked: Date
    associatedPrayers: [ObjectId] (ref: Prayer)
    hoverCount: Number (default: 0)
    totalInteractions: Number (default: 0)
  }
  metadata: {
    eventSeverity: String (enum: ['low', 'medium', 'high', 'critical'])
    eventCategory: String (disaster, conflict, celebration, etc.)
    autoGenerated: Boolean (default: true) // vs manually placed
    clustered: Boolean (default: false) // if part of a cluster
    clusterParent: ObjectId (ref: Light, for clustered lights)
  }
  status: {
    isActive: Boolean (default: true)
    isDeleted: Boolean (default: false)
    isExpired: Boolean (default: false) // for time-sensitive events
    expiresAt: Date (optional, for temporary events)
    createdAt: Date
    updatedAt: Date
  }
  performance: {
    renderTime: Number (ms, for optimization)
    lastRendered: Date
    viewportAppearances: Number (how often it appears in view)
  }
}
```

### PrayerNote Model (User Notes on Prayers)
```
PrayerNote {
  _id: ObjectId
  prayer: ObjectId (ref: Prayer, required)
  author: ObjectId (ref: User, required)
  content: {
    text: String (required, max: 1000)
    isPublic: Boolean (default: true)
  }
  metadata: {
    replyTo: ObjectId (ref: PrayerNote, for threaded comments)
    mentions: [ObjectId] (ref: User, tagged users)
  }
  moderation: {
    status: String (enum: ['pending', 'approved', 'rejected'])
    moderatedBy: ObjectId (ref: User)
    moderationReason: String
    moderatedAt: Date
  }
  engagement: {
    likes: Number (default: 0)
    replies: Number (default: 0)
  }
  visibility: {
    isDeleted: Boolean (default: false)
    deletedAt: Date
    deletedBy: ObjectId (ref: User)
  }
  createdAt: Date
  updatedAt: Date
}
```

### NewsClassification Model (ML Training Data)
```
NewsClassification {
  _id: ObjectId
  article: {
    title: String (required)
    content: String (required)
    url: String (unique)
    source: String
    publishedAt: Date
  }
  classification: {
    isPrayerWorthy: Boolean (required) // Manual label
    confidence: Number (0-1) // Model confidence if predicted
    category: String (disaster, conflict, celebration, etc.)
    severity: String (enum: ['low', 'medium', 'high', 'critical'])
  }
  features: {
    keywords: [String] // Extracted keywords
    entities: [Object] // NLP extracted entities
    sentiment: Number (-1 to 1) // Sentiment score
    emotionalTone: String // fear, hope, sadness, etc.
  }
  training: {
    isTrainingData: Boolean (default: false)
    labeledBy: ObjectId (ref: User) // Who labeled it
    labeledAt: Date
    modelVersion: String // Which model was used
  }
  createdAt: Date
  updatedAt: Date
}
```

### Notification Model
```
Notification {
  _id: ObjectId
  recipient: ObjectId (ref: User, required)
  type: String (enum: ['prayer_liked', 'new_prayer_for_event', 'system_announcement'])
  content: {
    title: String (required)
    message: String (required)
    actionUrl: String
    imageUrl: String
  }
  metadata: {
    relatedPrayer: ObjectId (ref: Prayer)
    relatedEvent: ObjectId (ref: Event)
    relatedUser: ObjectId (ref: User)
  }
  delivery: {
    channels: [String] (email, push, in-app)
    sentAt: Date
    readAt: Date
    isRead: Boolean (default: false)
  }
  createdAt: Date
  updatedAt: Date
}
```

### AuditLog Model
```
AuditLog {
  _id: ObjectId
  actor: {
    userId: ObjectId (ref: User)
    type: String (enum: ['user', 'system', 'admin'])
    ipAddress: String (hashed)
    userAgent: String
  }
  action: {
    type: String (required) // CRUD operations, login, etc.
    resource: String (required) // prayer, user, event, etc.
    resourceId: ObjectId
    details: Object // action-specific details
  }
  result: {
    status: String (enum: ['success', 'failure'])
    error: String // if failure
  }
  metadata: {
    sessionId: String
    requestId: String
    duration: Number (ms)
  }
  createdAt: Date (indexed, TTL: 365 days)
}
```

## API Endpoints

### Authentication Endpoints
```
POST   /api/auth/register           # User registration
POST   /api/auth/login              # User login
POST   /api/auth/logout             # User logout
POST   /api/auth/refresh            # Token refresh
POST   /api/auth/forgot-password    # Password reset request
POST   /api/auth/reset-password     # Password reset confirmation
POST   /api/auth/verify-email       # Email verification
POST   /api/auth/resend-verification # Resend verification email
```

### User Management Endpoints
```
GET    /api/users/profile           # Get current user profile
PUT    /api/users/profile           # Update user profile (edit basic info, add picture and bio)
DELETE /api/users/profile           # Delete user account
GET    /api/users/prayers           # Get user's prayers (see list of published prayers)
GET    /api/users/interactions      # Get user's interactions
PUT    /api/users/preferences       # Update user preferences
POST   /api/users/upload-avatar     # Upload profile picture
GET    /api/users/notes             # Get user's notes/comments on prayers
POST   /api/users/invite            # Invite friend to join community (send web link)
```

### Prayer Endpoints
```
GET    /api/prayers                 # List prayers (paginated, filtered)
POST   /api/prayers/submit          # Submit prayer with user details (step 3 of flow)
GET    /api/prayers/:id             # Get specific prayer (for individual view)
PUT    /api/prayers/:id             # Update prayer (author only)
DELETE /api/prayers/:id             # Delete prayer (author/admin)
POST   /api/prayers/:id/like        # Like/unlike prayer
POST   /api/prayers/:id/share       # Share prayer (restart submission process)
POST   /api/prayers/:id/report      # Report inappropriate content
GET    /api/prayers/:id/audio       # Get prayer audio file (individual view only)
POST   /api/prayers/generate        # Generate AI prayer for event (step 2 of flow)
GET    /api/prayers/wall            # Get prayers for wall display (no audio URLs)
GET    /api/prayers/trending        # Get trending prayers
POST   /api/prayers/share-light     # Initiate prayer process from "Share Your Light" button
```

### Event Endpoints
```
GET    /api/events                  # List events (paginated, filtered)
POST   /api/events                  # Create user event (authenticated)
GET    /api/events/:id              # Get specific event
PUT    /api/events/:id              # Update event (creator/admin)
DELETE /api/events/:id              # Delete event (creator/admin)
GET    /api/events/:id/prayers      # Get prayers for event
GET    /api/events/nearby           # Get events near location
GET    /api/events/trending         # Get trending events
GET    /api/events/globe            # Get events for globe display with lights
POST   /api/events/:id/interest     # Express interest in event (show people interested)
GET    /api/events/:id/sources      # Get links to sources where event information was taken
GET    /api/events/notifications    # Notify users about specific events that need enlightenment
```

### Globe & Light Endpoints
```
GET    /api/globe/lights            # Get all active lights for globe
GET    /api/globe/lights/region     # Get lights for specific region
GET    /api/globe/lights/bounds     # Get lights within geographic bounds
POST   /api/globe/lights/:id/click  # Track light click interaction
POST   /api/globe/lights/:id/hover  # Track light hover interaction
GET    /api/globe/lights/clustered  # Get clustered lights for performance
POST   /api/globe/lights/batch-update # Bulk update light properties
GET    /api/globe/featured-prayer   # Get featured prayer snippet for "The world is praying for ->"
GET    /api/globe/stats             # Get global statistics for display
GET    /api/globe/performance       # Get globe rendering performance data
POST   /api/globe/viewport          # Track user viewport and zoom level
```

### Light Management Endpoints
```
GET    /api/lights                  # List all lights (admin)
POST   /api/lights                  # Create new light (admin/auto)
GET    /api/lights/:id              # Get specific light details
PUT    /api/lights/:id              # Update light properties
DELETE /api/lights/:id              # Delete light (admin)
POST   /api/lights/:id/activate     # Activate/deactivate light
POST   /api/lights/auto-generate    # Auto-generate lights from events
POST   /api/lights/cluster          # Trigger light clustering algorithm
GET    /api/lights/analytics        # Get light interaction analytics
```

### Prayer Note Endpoints
```
GET    /api/prayers/:id/notes       # Get notes for a prayer
POST   /api/prayers/:id/notes       # Add note to prayer
PUT    /api/notes/:id               # Update note (author only)
DELETE /api/notes/:id               # Delete note (author/admin)
POST   /api/notes/:id/like          # Like/unlike note
POST   /api/notes/:id/reply         # Reply to note
```

### Anonymous Prayer Endpoints
```
# These endpoints are not needed - prayers always include user details from step 3
```

### User Invite Endpoints
```
# Simple sharing functionality - no complex invitation system needed
POST   /api/prayers/:id/share       # Generate shareable link for prayer
GET    /api/prayers/shared/:token   # Access shared prayer via link
```

### ML Classification Endpoints
```
POST   /api/ml/classify             # Classify content as prayer-worthy
POST   /api/ml/train                # Submit training data (admin)
GET    /api/ml/model/stats          # Get model performance stats
POST   /api/ml/model/retrain        # Trigger model retraining (admin)
GET    /api/ml/predictions/review   # Review classification results
```

### Search Endpoints
```
GET    /api/search/prayers          # Search prayers
GET    /api/search/events           # Search events  
GET    /api/search/locations        # Search locations
GET    /api/search/suggestions      # Get search suggestions (smart search bar)
POST   /api/search/advanced         # Advanced search with filters
GET    /api/search/autocomplete     # Auto-complete for smart search bar
```

### Location Endpoints
```
POST   /api/locations/geocode       # Geocode address to coordinates
POST   /api/locations/reverse       # Reverse geocode coordinates
GET    /api/locations/countries     # List available countries
GET    /api/locations/:country/cities # List cities in country
```

### Audio Endpoints
```
POST   /api/audio/generate          # Generate audio from text
GET    /api/audio/:id               # Get audio file metadata
GET    /api/audio/:id/download      # Download audio file
DELETE /api/audio/:id               # Delete audio file (admin)
```

### Category Endpoints
```
GET    /api/categories              # List all categories
GET    /api/categories/:id          # Get category details
GET    /api/categories/:id/prayers  # Get prayers in category
GET    /api/categories/:id/events   # Get events in category
```

### Admin Endpoints
```
GET    /api/admin/dashboard         # Admin dashboard data
GET    /api/admin/users             # Manage users
GET    /api/admin/prayers/moderation # Prayer moderation queue
POST   /api/admin/prayers/:id/approve # Approve prayer
POST   /api/admin/prayers/:id/reject  # Reject prayer
GET    /api/admin/events/pending    # Pending user events
GET    /api/admin/analytics         # System analytics
GET    /api/admin/audit-logs        # System audit trail
```

### Health & Utility Endpoints
```
GET    /api/health                  # Basic health check
GET    /api/health/detailed         # Detailed system health
GET    /api/status                  # System status
GET    /api/version                 # API version info
```

## Security Implementation

### Authentication Security
- **JWT Token Management**: Secure token generation with expiration
- **Password Security**: bcrypt hashing with salt rounds (12+)
- **Account Lockout**: Prevent brute force attacks
- **Session Management**: Secure session handling and cleanup
- **Multi-Factor Authentication**: Optional 2FA for enhanced security

### Authorization Levels
```
- Public: Read access to approved prayers and events
- Authenticated: Create prayers, like/share, user events
- Moderator: Content moderation, user management
- Admin: Full system access, analytics, user promotion
```

### Data Protection
- **Input Sanitization**: Comprehensive input validation and sanitization
- **SQL Injection Prevention**: Parameterized queries and ORM usage
- **XSS Protection**: Content sanitization and CSP headers
- **CSRF Protection**: Token-based CSRF prevention
- **Rate Limiting**: API endpoint rate limiting
- **Data Encryption**: Sensitive data encryption at rest

### Privacy Measures
- **Data Minimization**: Collect only necessary user data
- **Anonymous Prayers**: Option for anonymous prayer submission
- **IP Address Hashing**: Hash IP addresses for privacy
- **GDPR Compliance**: Right to deletion and data export
- **Audit Logging**: Comprehensive action logging

### API Security
- **HTTPS Enforcement**: Force SSL/TLS encryption
- **Security Headers**: Helmet.js for security headers
- **CORS Configuration**: Restrictive CORS policy
- **Request Size Limits**: Prevent DoS through large payloads
- **File Upload Security**: Secure file handling and validation

## External Services Integration

### News Data Integration
```
Primary: NewsData.io API
- Real-time global news fetching
- Category-based filtering
- Geolocation-aware news
- Rate limiting compliance
- Error handling and fallback

Backup: GNews API
- Secondary news source
- Similar filtering capabilities
- Automatic failover mechanism
- Data normalization layer
```

### AI Services Integration
```
OpenAI API Integration:
- GPT-4 for prayer text generation
- Context-aware prompts
- Content moderation
- Token usage optimization
- Response caching

ElevenLabs Audio Generation:
- High-quality voice synthesis
- Multiple voice options
- Emotion and tone control
- Audio format optimization
- File storage integration
```

### ML Classification Service (Prayer-Worthy Content Detection)
```
Architecture:
- Hugging Face Transformers integration
- Custom trained binary classification model
- Real-time prediction API
- Model versioning and A/B testing
- Performance monitoring and retraining

Training Pipeline:
1. Data Collection:
   - Gather large dataset of news articles
   - Include diverse sources and languages
   - Ensure representative coverage of topics

2. Data Labeling:
   - Manual labeling: "prayer-worthy" vs "not prayer-worthy"
   - Quality control with multiple annotators
   - Inter-annotator agreement validation
   - Continuous label quality improvement

3. Feature Engineering:
   - Text preprocessing and tokenization
   - Keyword extraction and weighting
   - Sentiment analysis features
   - Named entity recognition features
   - Topic modeling features

4. Model Training:
   - Multiple model architectures (BERT, RoBERTa, DistilBERT)
   - Cross-validation and hyperparameter tuning
   - Performance metrics: precision, recall, F1-score
   - Bias detection and mitigation
   - Model interpretability analysis

5. Model Deployment:
   - A/B testing framework
   - Gradual rollout strategy
   - Performance monitoring
   - Fallback to rule-based system
   - Real-time prediction API

Classification Categories:
- Natural disasters (earthquakes, floods, hurricanes)
- Human conflicts (wars, terrorism, violence)
- Health crises (pandemics, disease outbreaks)
- Social issues (poverty, discrimination, injustice)
- Environmental issues (climate change, pollution)
- Celebration events (achievements, milestones)
- Religious/spiritual events
- Community needs (fundraising, support)

Model Features:
- Binary classification (prayer-worthy: yes/no)
- Confidence scores (0.0 to 1.0)
- Category prediction (disaster, conflict, etc.)
- Severity assessment (low, medium, high, critical)
- Geographic relevance scoring
- Temporal urgency assessment

Integration Points:
- News ingestion pipeline
- Real-time event processing
- Admin review interface
- Model performance dashboard
- Retraining automation
```

### Geocoding Services
```
Primary: Mapbox Geocoding API
- Address to coordinates conversion
- Reverse geocoding
- Location validation
- Rate limiting compliance

Backup: OpenStreetMap Nominatim
- Free alternative service
- Lower rate limits
- Community-driven data
- Fallback implementation
```

### NLP Services
```
spaCy Integration:
- Named Entity Recognition (NER)
- Location extraction from text
- Event classification
- Language detection
- Local processing (no API calls)

ML Classification Service:
- Prayer-worthy content classification
- Hugging Face Transformers integration
- Custom trained models
- Real-time prediction API
- Model versioning and updates
```

### Cloud Storage
```
AWS S3 Integration:
- Audio file storage
- Profile image storage
- Backup and archival
- CDN distribution
- Secure access controls
```

### Email Services
```
Nodemailer with SMTP:
- User verification emails
- Password reset emails
- Notification emails
- Template-based emails
- Delivery tracking
```

## Caching Strategy

### Multi-Level Caching
```
Level 1 - Application Cache (In-Memory):
- Frequently accessed data
- User session data
- Configuration settings
- Short TTL (5-15 minutes)

Level 2 - Redis Cache:
- API responses
- Database query results
- Generated prayers and audio
- Medium TTL (1-24 hours)

Level 3 - CDN Cache:
- Static assets
- Audio files
- Public API responses
- Long TTL (1-30 days)
```

### Cache Invalidation Strategy
```
Time-based Expiration:
- Automatic cache expiry
- Configurable TTL per data type
- Background refresh jobs

Event-based Invalidation:
- Cache invalidation on data updates
- Cascade invalidation for related data
- Real-time cache synchronization

Manual Invalidation:
- Admin tools for cache management
- Debug endpoints for cache clearing
- Selective cache invalidation
```

### Caching Implementation
```
News Data Caching:
- Cache news API responses
- Aggregate similar events
- Background refresh scheduling
- Fallback to cached data on API failure

Prayer Generation Caching:
- Cache generated prayers by event
- Store audio file references
- Prevent duplicate generation
- LRU eviction policy

Location Data Caching:
- Cache geocoding results
- Store reverse geocoding data
- Optimize location searches
- Permanent storage for accuracy
```

## Error Handling

### Error Classification
```
Client Errors (4xx):
- 400: Bad Request (validation errors)
- 401: Unauthorized (authentication required)
- 403: Forbidden (insufficient permissions)
- 404: Not Found (resource doesn't exist)
- 409: Conflict (duplicate resource)
- 422: Unprocessable Entity (semantic errors)
- 429: Too Many Requests (rate limiting)

Server Errors (5xx):
- 500: Internal Server Error (generic error)
- 502: Bad Gateway (external service error)
- 503: Service Unavailable (maintenance mode)
- 504: Gateway Timeout (external service timeout)
```

### Error Response Format
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "User-friendly error message",
    "details": {
      "field": "email",
      "reason": "Invalid email format"
    },
    "timestamp": "2025-08-30T12:00:00Z",
    "requestId": "req_123456789",
    "path": "/api/users/register"
  }
}
```

### Error Handling Strategy
```
Graceful Degradation:
- Fallback to cached data
- Alternative service providers
- Reduced functionality mode
- User-friendly error messages

Error Recovery:
- Automatic retry mechanisms
- Circuit breaker pattern
- Exponential backoff
- Dead letter queue

Error Monitoring:
- Comprehensive error logging
- Real-time error alerts
- Error rate monitoring
- Performance impact tracking
```

## Validation & Data Integrity

### Input Validation Layers
```
Schema Validation (Zod):
- Request body validation
- Query parameter validation
- Type safety enforcement
- Custom validation rules

Business Logic Validation:
- Domain-specific rules
- Cross-field validation
- Database constraints
- Data consistency checks

Security Validation:
- Input sanitization
- XSS prevention
- SQL injection prevention
- File upload validation
```

### Data Integrity Measures
```
Database Constraints:
- Unique constraints
- Foreign key constraints
- Check constraints
- Index constraints

Application-Level Checks:
- Pre-save validation
- Post-save verification
- Relationship integrity
- Data consistency audits

Audit Trail:
- Change tracking
- User action logging
- Data modification history
- Compliance reporting
```

### Validation Schema Examples
```
User Registration Schema:
- Email: valid format, unique
- Password: minimum 8 chars, complexity rules
- Name: 2-50 characters, no special chars
- Age: optional, 13-120 range
- Location: valid country/city combination

Prayer Creation Schema:
- Text: 10-2000 characters
- Category: valid category ID
- Event: optional, valid event ID
- User: authenticated user or anonymous
- Language: supported language code

Event Creation Schema:
- Title: 5-200 characters
- Description: 20-2000 characters
- Location: valid coordinates or address
- Date: future date, logical end date
- Category: valid category
```

## Authentication & Authorization

### Authentication Flow
```
1. User Registration:
   - Email/password collection
   - Password hashing (bcrypt)
   - Email verification token
   - Account activation

2. User Login:
   - Credential validation
   - Rate limiting (5 attempts/15 min)
   - JWT token generation
   - Refresh token creation

3. Token Management:
   - Access token (15 minutes)
   - Refresh token (7 days)
   - Token rotation on refresh
   - Secure token storage

4. Session Management:
   - Active session tracking
   - Concurrent session limits
   - Session invalidation
   - Logout all devices
```

### Authorization Matrix
```
                     | Public | Auth | Moderator | Admin
---------------------|--------|------|-----------|-------
View Prayers         |   ✓    |  ✓   |     ✓     |   ✓
Create Prayer        |   ✗    |  ✓   |     ✓     |   ✓
Edit Own Prayer      |   ✗    |  ✓   |     ✓     |   ✓
Edit Any Prayer      |   ✗    |  ✗   |     ✓     |   ✓
Delete Own Prayer    |   ✗    |  ✓   |     ✓     |   ✓
Delete Any Prayer    |   ✗    |  ✗   |     ✓     |   ✓
Create Event         |   ✗    |  ✓   |     ✓     |   ✓
Moderate Content     |   ✗    |  ✗   |     ✓     |   ✓
Manage Users         |   ✗    |  ✗   |     ✗     |   ✓
System Admin         |   ✗    |  ✗   |     ✗     |   ✓
```

### Security Features
```
Account Protection:
- Account lockout after failed attempts
- Suspicious activity detection
- Login notification emails
- Device fingerprinting

Password Security:
- Minimum complexity requirements
- Password history (prevent reuse)
- Secure password reset flow
- Optional two-factor authentication

Session Security:
- Secure cookie settings
- Session fixation prevention
- CSRF token validation
- IP address validation
```

## Performance Optimization

### Database Optimization
```
Indexing Strategy:
- Primary indexes on commonly queried fields
- Compound indexes for complex queries
- Text indexes for search functionality
- Geospatial indexes for location queries

Query Optimization:
- Query performance monitoring
- N+1 query prevention
- Pagination optimization
- Aggregation pipeline optimization

Connection Management:
- Connection pooling
- Connection timeout settings
- Read/write splitting
- Database replica usage
```

### API Performance
```
Response Optimization:
- Response compression (gzip)
- JSON response minification
- Partial response support
- Response time monitoring

Request Optimization:
- Request size limiting
- Concurrent request limiting
- Batch operation support
- Background job processing

Caching Optimization:
- Intelligent cache warming
- Cache hit rate monitoring
- Cache size optimization
- Cache performance metrics
```

### Resource Management
```
Memory Management:
- Memory usage monitoring
- Memory leak detection
- Garbage collection optimization
- Process memory limits

CPU Optimization:
- CPU usage monitoring
- Process optimization
- Async operation usage
- Worker thread utilization

I/O Optimization:
- File system optimization
- Network I/O optimization
- Database I/O optimization
- External API optimization
```

## Monitoring & Logging

### Application Logging
```
Log Levels:
- ERROR: System errors, exceptions
- WARN: Performance issues, deprecations
- INFO: User actions, system events
- DEBUG: Development debugging (dev only)

Log Structure:
- Timestamp (ISO 8601)
- Log level
- Request ID
- User ID (if applicable)
- Action/event type
- Additional context

Log Destinations:
- File system (rotating logs)
- Database (structured logs)
- External service (log aggregation)
- Console (development only)
```

### Performance Monitoring
```
Metrics Collection:
- Response times (P50, P95, P99)
- Throughput (requests per second)
- Error rates (4xx, 5xx)
- Database query performance
- External API response times

Resource Monitoring:
- CPU usage
- Memory usage
- Disk usage
- Network I/O
- Database connections

Business Metrics:
- User registrations
- Prayer submissions
- Event interactions
- Search queries
- Audio generations
```

### Health Checks
```
Basic Health Check:
- Application status
- Database connectivity
- Memory usage
- Response time

Detailed Health Check:
- External service status
- Cache service status
- File storage status
- Background job status
- Database performance

Monitoring Alerts:
- High error rates
- Slow response times
- Service downtime
- Resource exhaustion
- Security incidents
```

## Deployment Strategy

### Environment Configuration
```
Development Environment:
- Local MongoDB instance
- Local Redis instance
- Development API keys
- Hot reloading enabled
- Debug logging enabled

Staging Environment:
- Production-like setup
- Staging database
- Limited external API calls
- Performance testing
- Integration testing

Production Environment:
- High availability setup
- Production database cluster
- Redis cluster
- Full monitoring
- Optimized configuration
```

### Deployment Architecture
```
Infrastructure:
- Load balancer (NGINX/AWS ALB)
- Application servers (multiple instances)
- Database cluster (MongoDB Atlas/self-hosted)
- Cache cluster (Redis Cluster)
- File storage (AWS S3)
- CDN (CloudFront/CloudFlare)

Deployment Pipeline:
- Git-based deployment
- Automated testing
- Staging deployment
- Production deployment
- Rollback capability

Scaling Strategy:
- Horizontal scaling (multiple instances)
- Auto-scaling based on metrics
- Database read replicas
- Cache distribution
- CDN optimization
```

### Monitoring & Maintenance
```
Application Monitoring:
- Uptime monitoring
- Performance monitoring
- Error tracking
- User analytics

Infrastructure Monitoring:
- Server health
- Network performance
- Storage usage
- Security monitoring

Maintenance Tasks:
- Regular backups
- Database optimization
- Cache warming
- Security updates
- Performance tuning
```

## Development Workflow

### Code Quality Standards
```
Code Style:
- ESLint configuration
- Prettier formatting
- JSDoc documentation
- Consistent naming conventions

Testing Requirements:
- Unit test coverage (>80%)
- Integration tests
- End-to-end tests
- Performance tests

Code Review Process:
- Peer review required
- Automated testing
- Security review
- Performance review
```

### Development Process
```
Feature Development:
1. Requirements analysis
2. Technical design
3. Implementation
4. Unit testing
5. Integration testing
6. Code review
7. Staging deployment
8. User acceptance testing
9. Production deployment
10. Monitoring and feedback

Bug Fix Process:
1. Bug reproduction
2. Root cause analysis
3. Fix implementation
4. Testing
5. Code review
6. Deployment
7. Verification

Release Process:
1. Feature freeze
2. Regression testing
3. Performance testing
4. Security testing
5. Staging deployment
6. Production deployment
7. Post-deployment monitoring
```

### Documentation Standards
```
Code Documentation:
- Inline comments
- Function documentation
- API documentation
- Architecture documentation

Process Documentation:
- Development guidelines
- Deployment procedures
- Troubleshooting guides
- Runbook documentation

User Documentation:
- API reference
- Integration guides
- Usage examples
- FAQ section
```

---

## Implementation Steps

### Phase 1: Core Infrastructure (Weeks 1-2)
1. Set up development environment and basic Express.js structure
2. Configure MongoDB with core models (User, Prayer, Event, Light, Category)
3. Implement basic authentication system (optional registration)
4. Set up external service connections (NewsData.io, OpenAI, ElevenLabs, Mapbox)
5. Configure security middleware and CORS

### Phase 2: News & Event Processing (Weeks 3-4)
1. Implement news ingestion pipeline from NewsData.io/GNews
2. Set up spaCy for Named Entity Recognition and location extraction  
3. Implement ML classification service for prayer-worthy content detection
4. Create automatic event-to-light mapping system
5. Set up geocoding service for location intelligence

### Phase 3: AI Prayer Generation (Weeks 5-6)
1. Implement OpenAI integration for prayer text generation
2. Set up ElevenLabs audio generation service
3. Configure AWS S3 for audio file storage and CDN
4. Create prayer generation API endpoint (step 2 of flow)
5. Implement audio file management and optimization

### Phase 4: Core Prayer Flow (Weeks 7-8)
1. Build prayer submission endpoint with user details collection
2. Implement globe lights API for frontend integration
3. Create Wall of Prayers API (no audio URLs)
4. Build Individual Prayer View API (with audio)
5. Add search and filtering capabilities

### Phase 5: Globe & Frontend Integration (Weeks 9-10)
1. Optimize globe lights API for performance (clustering, caching)
2. Implement featured prayer rotation for globe header
3. Add interaction tracking (light clicks, prayer views)
4. Set up real-time updates for new events and prayers
5. Performance optimization and caching strategy

### Phase 6: Production Preparation (Weeks 11-12)
1. Comprehensive testing (unit, integration, e2e)
2. Security hardening and rate limiting
3. ML model training and validation for news classification
4. Performance monitoring and logging setup
5. Deployment preparation and documentation

This streamlined implementation focuses on the actual project requirements:
- Interactive globe with event lights (from news sources)
- AI prayer generation with audio (OpenAI + ElevenLabs)  
- Two-step prayer submission flow (generation → user details)
- Wall of Prayers display (no audio) vs Individual Prayer View (with audio)
- ML-powered news filtering for prayer-worthy events
- Location-based event mapping and search
