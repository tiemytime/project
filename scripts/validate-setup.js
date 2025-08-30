const fs = require('fs');
const path = require('path');
const logger = require('../src/utils/logger');
const databaseConnection = require('../src/config/database');
const redisClient = require('../src/config/redis');
const { checkExternalAPIs } = require('../src/config/external-apis');
const { checkAWSAccess } = require('../src/config/aws');

/**
 * Validate environment variables
 */
const validateEnvironment = () => {
  const requiredVars = [
    'NODE_ENV',
    'PORT',
    'MONGODB_URI',
    'JWT_SECRET',
    'JWT_REFRESH_SECRET'
  ];

  const missing = requiredVars.filter(varName => !process.env[varName]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  logger.info('Environment variables validated');
};

/**
 * Validate file structure
 */
const validateFileStructure = () => {
  const requiredPaths = [
    'src/app.js',
    'src/server.js',
    'src/config/database.js',
    'src/config/redis.js',
    'src/models/User.js',
    'src/models/Prayer.js',
    'src/models/Event.js',
    'src/models/Light.js',
    'src/models/Category.js',
    'src/middleware/auth.js',
    'src/middleware/validation.js',
    'src/middleware/errorHandler.js',
    'src/routes/index.js',
    'src/controllers/authController.js'
  ];

  const missing = requiredPaths.filter(filePath => {
    const fullPath = path.join(__dirname, '..', filePath);
    return !fs.existsSync(fullPath);
  });

  if (missing.length > 0) {
    throw new Error(`Missing required files: ${missing.join(', ')}`);
  }

  logger.info('File structure validated');
};

/**
 * Validate database connection
 */
const validateDatabase = async () => {
  try {
    await databaseConnection.connect();
    const health = await databaseConnection.getHealth();
    
    if (health.status !== 'connected') {
      throw new Error(`Database connection failed: ${health.message}`);
    }

    logger.info('Database connection validated');
  } catch (error) {
    throw new Error(`Database validation failed: ${error.message}`);
  }
};

/**
 * Validate Redis connection
 */
const validateRedis = async () => {
  try {
    await redisClient.connect();
    const health = await redisClient.getHealth();
    
    if (health.status !== 'connected') {
      throw new Error(`Redis connection failed: ${health.message}`);
    }

    logger.info('Redis connection validated');
  } catch (error) {
    logger.warn('Redis validation failed (optional):', error.message);
  }
};

/**
 * Validate external services
 */
const validateExternalServices = async () => {
  try {
    const apiStatus = await checkExternalAPIs();
    const availableAPIs = Object.entries(apiStatus)
      .filter(([, status]) => status.available)
      .map(([name]) => name);

    logger.info('External APIs validated', {
      available: availableAPIs,
      total: Object.keys(apiStatus).length
    });

    // Check AWS if configured
    if (process.env.AWS_ACCESS_KEY_ID) {
      try {
        await checkAWSAccess();
        logger.info('AWS S3 access validated');
      } catch (error) {
        logger.warn('AWS S3 validation failed (optional):', error.message);
      }
    }
  } catch (error) {
    logger.warn('External services validation failed (optional):', error.message);
  }
};

/**
 * Main validation function
 */
const validateSetup = async () => {
  try {
    logger.info('Starting setup validation...');

    // Validate environment
    validateEnvironment();

    // Validate file structure
    validateFileStructure();

    // Validate database
    await validateDatabase();

    // Validate Redis
    await validateRedis();

    // Validate external services
    await validateExternalServices();

    logger.info('Setup validation completed successfully');
    return true;
  } catch (error) {
    logger.error('Setup validation failed:', error);
    return false;
  } finally {
    // Clean up connections
    try {
      await databaseConnection.disconnect();
      await redisClient.disconnect();
    } catch (error) {
      logger.warn('Error during cleanup:', error.message);
    }
  }
};

// Run validation if this file is executed directly
if (require.main === module) {
  validateSetup().then(success => {
    process.exit(success ? 0 : 1);
  });
}

module.exports = {
  validateSetup,
  validateEnvironment,
  validateFileStructure,
  validateDatabase,
  validateRedis,
  validateExternalServices
};
