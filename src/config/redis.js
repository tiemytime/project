const redis = require('redis');
const config = require('./environment');
const logger = require('../utils/logger');

class RedisConnection {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  async connect() {
    try {
      const redisConfig = {
        url: config.REDIS_URL,
        socket: {
          reconnectStrategy: (retries) => {
            if (retries > 10) {
              logger.error('Redis reconnection failed after 10 attempts');
              return false;
            }
            return Math.min(retries * 100, 3000);
          }
        }
      };

      if (config.REDIS_PASSWORD) {
        redisConfig.password = config.REDIS_PASSWORD;
      }

      this.client = redis.createClient(redisConfig);

      // Handle connection events
      this.client.on('connect', () => {
        logger.info('Redis client connecting...');
      });

      this.client.on('ready', () => {
        logger.info('Redis client connected successfully');
        this.isConnected = true;
      });

      this.client.on('error', (error) => {
        logger.error('Redis connection error:', error);
        this.isConnected = false;
      });

      this.client.on('end', () => {
        logger.warn('Redis connection ended');
        this.isConnected = false;
      });

      this.client.on('reconnecting', () => {
        logger.info('Redis client reconnecting...');
      });

      await this.client.connect();

      // Graceful shutdown
      process.on('SIGINT', async () => {
        await this.disconnect();
      });

      return this.client;
    } catch (error) {
      logger.error('Redis connection failed:', error);
      throw error;
    }
  }

  async disconnect() {
    if (this.client) {
      await this.client.quit();
      this.isConnected = false;
      logger.info('Redis disconnected gracefully');
    }
  }

  getClient() {
    return this.client;
  }

  isHealthy() {
    return this.isConnected && this.client?.isReady;
  }

  async healthCheck() {
    try {
      if (!this.isHealthy()) {
        throw new Error('Redis not connected');
      }

      // Simple ping to check Redis responsiveness
      const pong = await this.client.ping();
      
      return {
        status: 'healthy',
        response: pong,
        isReady: this.client.isReady,
        isOpen: this.client.isOpen
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
        isReady: this.client?.isReady || false,
        isOpen: this.client?.isOpen || false
      };
    }
  }

  // Cache utility methods
  async set(key, value, ttl = 3600) {
    try {
      if (!this.isHealthy()) {
        logger.warn('Redis not available, skipping cache set');
        return false;
      }

      const serializedValue = JSON.stringify(value);
      await this.client.setEx(key, ttl, serializedValue);
      return true;
    } catch (error) {
      logger.error('Redis set error:', error);
      return false;
    }
  }

  async get(key) {
    try {
      if (!this.isHealthy()) {
        logger.warn('Redis not available, skipping cache get');
        return null;
      }

      const value = await this.client.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error('Redis get error:', error);
      return null;
    }
  }

  async del(key) {
    try {
      if (!this.isHealthy()) {
        logger.warn('Redis not available, skipping cache delete');
        return false;
      }

      await this.client.del(key);
      return true;
    } catch (error) {
      logger.error('Redis delete error:', error);
      return false;
    }
  }

  async exists(key) {
    try {
      if (!this.isHealthy()) {
        return false;
      }

      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      logger.error('Redis exists error:', error);
      return false;
    }
  }
}

// Create singleton instance
const redisConnection = new RedisConnection();

module.exports = redisConnection;
