const createApp = require('./app');
const config = require('./config/environment');
const logger = require('./utils/logger');
const databaseConnection = require('./config/database');
const redisConnection = require('./config/redis');

/**
 * Start the server
 */
const startServer = async () => {
  try {
    logger.info('Starting iPray Backend Server...');

    // Connect to MongoDB
    logger.info('Connecting to MongoDB...');
    await databaseConnection.connect();

    // Connect to Redis (optional - server can run without Redis)
    try {
      logger.info('Connecting to Redis...');
      await redisConnection.connect();
    } catch (error) {
      logger.warn('Redis connection failed, continuing without cache:', error.message);
    }

    // Create Express app
    const app = createApp();

    // Start HTTP server
    const server = app.listen(config.PORT, () => {
      logger.info(`Server running on port ${config.PORT}`, {
        environment: config.NODE_ENV,
        port: config.PORT,
        apiVersion: config.API_VERSION,
        nodeVersion: process.version,
        pid: process.pid
      });
    });

    // Graceful shutdown handling
    const gracefulShutdown = async (signal) => {
      logger.info(`Received ${signal}, starting graceful shutdown...`);

      // Stop accepting new connections
      server.close(async () => {
        logger.info('HTTP server closed');

        try {
          // Close database connection
          await databaseConnection.disconnect();
          logger.info('Database connection closed');

          // Close Redis connection
          await redisConnection.disconnect();
          logger.info('Redis connection closed');

          logger.info('Graceful shutdown completed');
          process.exit(0);
        } catch (error) {
          logger.error('Error during graceful shutdown:', error);
          process.exit(1);
        }
      });

      // Force shutdown after 30 seconds
      setTimeout(() => {
        logger.error('Forceful shutdown after timeout');
        process.exit(1);
      }, 30000);
    };

    // Handle shutdown signals
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      gracefulShutdown('uncaughtException');
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', { promise, reason });
      gracefulShutdown('unhandledRejection');
    });

    return server;
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Start server if this file is run directly
if (require.main === module) {
  startServer();
}

module.exports = startServer;
