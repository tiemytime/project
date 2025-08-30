# iPray Backend API

> Production-Level Global Prayer Platform Backend Architecture

![Node.js](https://img.shields.io/badge/node.js-16+-green.svg)
![Express](https://img.shields.io/badge/express-4.18+-blue.svg)
![MongoDB](https://img.shields.io/badge/mongodb-7.0+-green.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)

## 📋 Overview

iPray is a global prayer platform that enables users to share prayers for world events through an interactive 3D globe interface. The platform automatically generates prayers using AI, converts them to audio, and displays them on a collaborative prayer wall.

### ✨ Core Features

- **Interactive 3D Globe**: Real-time event visualization with prayer lights
- **AI-Powered Prayer Generation**: OpenAI + ElevenLabs integration
- **Event Classification**: ML-powered filtering for prayer-worthy events  
- **Location Intelligence**: spaCy NER + Mapbox geocoding
- **Two-Step Prayer Flow**: AI generation → user details submission
- **Wall of Prayers**: Filterable prayer display with audio playback
- **Smart Search**: Advanced search across prayers and events

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend API   │    │   External      │
│   (React/3D)    │◄──►│   (Express.js)  │◄──►│   Services      │
│                 │    │                 │    │   (AI/News/S3)  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │   Database      │
                    │   (MongoDB)     │
                    │   + Redis Cache │
                    └─────────────────┘
```

## 🚀 Quick Start

### Prerequisites

- Node.js (v16+ LTS)
- MongoDB (v7.0+)
- Redis (v6.0+)
- npm or yarn

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd backend

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Configure environment variables
nano .env

# Validate setup
npm run validate

# Seed database (optional)
npm run seed

# Start development server
npm run dev
```

### Environment Configuration

Create a `.env` file with the following variables:

```env
# Server Configuration
NODE_ENV=development
PORT=5000
API_VERSION=v1

# Database
MONGODB_URI=mongodb://localhost:27017/ipray_dev
REDIS_URL=redis://localhost:6379

# Authentication
JWT_SECRET=your_super_secure_jwt_secret_here
JWT_REFRESH_SECRET=your_super_secure_refresh_secret_here
JWT_EXPIRE=15m
JWT_REFRESH_EXPIRE=7d

# External APIs
OPENAI_API_KEY=your_openai_api_key
ELEVENLABS_API_KEY=your_elevenlabs_api_key
NEWSDATA_API_KEY=your_newsdata_api_key
MAPBOX_API_KEY=your_mapbox_api_key

# AWS Configuration
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
AWS_REGION=us-east-1
AWS_S3_BUCKET=ipray-audio-files

# Email (Optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password

# Frontend
FRONTEND_URL=http://localhost:3000
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
```

## 📚 API Documentation

### Base URL
```
Development: http://localhost:5000/api
Production: https://api.ipray.com/api
```

### Authentication
```http
POST /api/auth/register    # User registration
POST /api/auth/login       # User login
POST /api/auth/refresh     # Token refresh
```

### Core Endpoints
```http
# Prayers
GET    /api/prayers                 # List prayers
POST   /api/prayers/generate        # Generate AI prayer
POST   /api/prayers/submit          # Submit prayer
GET    /api/prayers/:id             # Individual prayer view
GET    /api/prayers/wall            # Wall display (no audio)

# Globe & Events
GET    /api/globe/lights            # Globe light markers
GET    /api/globe/featured-prayer   # Featured prayer snippet
GET    /api/events                  # List events
GET    /api/events/:id/prayers      # Event prayers

# Search
GET    /api/search/prayers          # Search prayers
GET    /api/search/events           # Search events
GET    /api/search/suggestions      # Search suggestions

# Health
GET    /api/health                  # Basic health check
GET    /api/health/detailed         # Detailed system health
```

## 🗄️ Database Models

### Core Models
- **User**: Authentication, profile, preferences
- **Prayer**: Content, metadata, engagement
- **Event**: News events, location, classification
- **Light**: Globe markers, interaction tracking
- **Category**: Prayer/event categorization

### Relationships
```
User ──┐
       ├── Prayer ──► Event ──► Light
       └── UserInteraction ──► Prayer/Event/Light
```

## 🛠️ Development

### Available Scripts

```bash
npm run dev          # Start development server with hot reload
npm run start        # Start production server
npm run test         # Run test suite
npm run test:watch   # Run tests in watch mode
npm run lint         # Run ESLint
npm run lint:fix     # Fix ESLint issues
npm run format       # Format code with Prettier
npm run validate     # Validate project setup
npm run seed         # Seed database with sample data
```

### Testing

```bash
# Run all tests
npm test

# Run specific test phases
npm run test:phase2  # Test Phase 2 functionality
npm run test:phase3  # Test Phase 3 functionality
npm run test:docdb   # Test DocumentDB connection
```

### Code Quality

- **ESLint**: Code linting and style enforcement
- **Prettier**: Code formatting
- **Joi/Zod**: Input validation schemas
- **Winston**: Structured logging
- **Jest**: Testing framework

## 📁 Project Structure

```
backend/
├── src/
│   ├── app.js                    # Express app configuration
│   ├── server.js                 # Server startup
│   ├── config/                   # Configuration files
│   ├── controllers/              # Business logic
│   ├── middleware/               # Custom middleware
│   ├── models/                   # Database models
│   ├── routes/                   # API routes
│   ├── services/                 # External integrations
│   ├── schemas/                  # Validation schemas
│   └── utils/                    # Utility functions
├── scripts/                      # Utility scripts
├── logs/                         # Application logs
├── tests/                        # Test files
└── docs/                         # Documentation
```

## 🔐 Security

### Implemented Features
- JWT authentication with refresh tokens
- Password hashing (bcrypt, 12 rounds)
- Rate limiting and request validation
- Security headers (Helmet.js)
- CORS configuration
- Input sanitization

### Production Security Checklist
- [ ] Environment secrets properly configured
- [ ] HTTPS enforcement
- [ ] Database connection encryption
- [ ] API rate limiting tuned
- [ ] Security headers configured
- [ ] Input validation comprehensive

## 🚀 Deployment

### Docker Support
```bash
# Build Docker image
docker build -t ipray-backend .

# Run with Docker Compose
docker-compose up -d
```

### Production Environment
- **Platform**: AWS/GCP/Azure
- **Database**: MongoDB Atlas
- **Cache**: Redis Cluster
- **Storage**: AWS S3
- **CDN**: CloudFront
- **Monitoring**: CloudWatch/Datadog

## 📊 Monitoring & Logging

### Health Checks
- Basic: `/api/health`
- Detailed: `/api/health/detailed`
- Database connectivity
- External service status

### Logging
- Structured logging with Winston
- HTTP request logging with Morgan
- Error tracking and alerting
- Performance monitoring

## 🤝 Contributing

### Development Workflow
1. Create feature branch from `main`
2. Implement changes with tests
3. Run linting and formatting
4. Submit pull request
5. Code review and merge

### Commit Convention
```
feat: add new prayer generation endpoint
fix: resolve authentication token expiry
docs: update API documentation
test: add integration tests for events
```

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Documentation**: [Full Backend Documentation](documentation.md)
- **Issues**: GitHub Issues
- **Email**: support@ipray.com

## 🗺️ Roadmap

### Phase 1: Core Infrastructure ✅
- [x] Express.js setup
- [x] Database models
- [x] Authentication system
- [x] Security middleware

### Phase 2: News & Events 🚧
- [ ] News ingestion pipeline
- [ ] ML classification
- [ ] Event processing
- [ ] Location intelligence

### Phase 3: AI Integration 🚧
- [x] OpenAI service
- [x] ElevenLabs audio
- [ ] Prayer generation workflow
- [ ] Audio processing

### Phase 4: Core Features 📋
- [ ] Prayer submission flow
- [ ] Globe visualization API
- [ ] Search functionality
- [ ] User management

### Phase 5: Production 📋
- [ ] Performance optimization
- [ ] Monitoring setup
- [ ] Deployment automation
- [ ] Documentation completion

---

**Built with ❤️ for global prayer and unity**
