const AWS = require('aws-sdk');
const config = require('./environment');
const logger = require('../utils/logger');

/**
 * AWS Configuration
 */
const awsConfig = {
  accessKeyId: config.AWS_ACCESS_KEY_ID,
  secretAccessKey: config.AWS_SECRET_ACCESS_KEY,
  region: config.AWS_REGION,
  s3: {
    bucket: config.AWS_S3_BUCKET,
    signedUrlExpires: 3600, // 1 hour
    maxFileSize: 50 * 1024 * 1024, // 50MB
    allowedMimeTypes: [
      'audio/mpeg',
      'audio/wav',
      'audio/ogg',
      'audio/mp4',
      'audio/mp3',
      'image/jpeg',
      'image/png',
      'image/webp',
      'text/plain',
      'application/octet-stream'
    ]
  }
};

/**
 * Configure AWS SDK
 */
const configureAWS = () => {
  if (awsConfig.accessKeyId && awsConfig.secretAccessKey) {
    AWS.config.update({
      accessKeyId: awsConfig.accessKeyId,
      secretAccessKey: awsConfig.secretAccessKey,
      region: awsConfig.region
    });
    
    logger.info('AWS SDK configured successfully', {
      region: awsConfig.region,
      bucket: awsConfig.s3.bucket
    });
  } else {
    logger.warn('AWS credentials not provided - S3 functionality will be unavailable');
  }
};

/**
 * Create S3 client
 */
const createS3Client = () => {
  if (!awsConfig.accessKeyId || !awsConfig.secretAccessKey) {
    throw new Error('AWS credentials not configured');
  }

  return new AWS.S3({
    accessKeyId: awsConfig.accessKeyId,
    secretAccessKey: awsConfig.secretAccessKey,
    region: awsConfig.region,
    signatureVersion: 'v4'
  });
};

/**
 * Generate S3 key for file
 * @param {string} type - File type (audio, image)
 * @param {string} filename - Original filename
 * @returns {string} - S3 key
 */
const generateS3Key = (type, filename) => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  const extension = filename.split('.').pop();
  const cleanFilename = filename.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9]/g, '-');
  
  return `${type}/${timestamp}-${random}-${cleanFilename}.${extension}`;
};

/**
 * Check if AWS is configured
 * @returns {boolean} - Whether AWS is configured
 */
const isAWSConfigured = () => {
  return !!(awsConfig.accessKeyId && awsConfig.secretAccessKey);
};

/**
 * Validate S3 bucket access
 */
const validateS3Access = async () => {
  if (!isAWSConfigured()) {
    throw new Error('AWS not configured');
  }

  try {
    const s3 = createS3Client();
    await s3.headBucket({ Bucket: awsConfig.s3.bucket }).promise();
    logger.info('S3 bucket access validated successfully');
    return true;
  } catch (error) {
    logger.error('S3 bucket access validation failed:', error.message);
    throw error;
  }
};

// Configure AWS on module load
configureAWS();

module.exports = {
  awsConfig,
  createS3Client,
  generateS3Key,
  isAWSConfigured,
  validateS3Access
};
