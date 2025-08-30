const { createS3Client, generateS3Key, isAWSConfigured, awsConfig } = require('../config/aws');
const logger = require('../utils/logger');
const ApiError = require('../utils/ApiError');
const { generateUniqueFilename } = require('../utils/helpers');

class FileStorageService {
  constructor() {
    this.s3Client = null;
    this.isConfigured = isAWSConfigured();
    
    if (this.isConfigured) {
      this.s3Client = createS3Client();
    }
  }

  /**
   * Upload file to S3
   * @param {Buffer} fileBuffer - File buffer
   * @param {Object} fileInfo - File information
   * @returns {Promise<Object>} - Upload result
   */
  async uploadFile(fileBuffer, fileInfo) {
    if (!this.isConfigured) {
      throw ApiError.serviceUnavailable('File storage not configured');
    }

    const { originalName, mimeType, type = 'general' } = fileInfo;
    
    try {
      // Validate file
      this.validateFile(fileBuffer, mimeType);
      
      // Generate unique S3 key
      const s3Key = generateS3Key(type, originalName);
      
      // Upload parameters
      const allowedTypes = [
        'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4',
        'image/jpeg', 'image/png', 'image/webp',
        'text/plain', 'application/octet-stream' // For testing
      ];
      const uploadParams = {
        Bucket: awsConfig.s3.bucket,
        Key: s3Key,
        Body: fileBuffer,
        ContentType: mimeType,
        ServerSideEncryption: 'AES256',
        Metadata: {
          originalName: originalName,
          uploadedAt: new Date().toISOString(),
          type: type
        }
      };

      // Upload to S3
      const result = await this.s3Client.upload(uploadParams).promise();
      
      logger.info('File uploaded successfully', {
        s3Key,
        bucket: awsConfig.s3.bucket,
        size: fileBuffer.length,
        mimeType,
        type
      });

      return {
        s3Key: result.Key,
        s3Url: result.Location,
        bucket: result.Bucket,
        etag: result.ETag,
        size: fileBuffer.length,
        mimeType,
        originalName
      };
    } catch (error) {
      logger.error('File upload failed:', {
        error: error.message,
        originalName,
        mimeType,
        size: fileBuffer.length
      });

      if (error.code === 'NoSuchBucket') {
        throw ApiError.serviceUnavailable('Storage bucket not found');
      } else if (error.code === 'AccessDenied') {
        throw ApiError.serviceUnavailable('Storage access denied');
      } else {
        throw ApiError.internalServer('File upload failed');
      }
    }
  }

  /**
   * Download file from S3
   * @param {string} s3Key - S3 key
   * @returns {Promise<Buffer>} - File buffer
   */
  async downloadFile(s3Key) {
    if (!this.isConfigured) {
      throw ApiError.serviceUnavailable('File storage not configured');
    }

    try {
      const params = {
        Bucket: awsConfig.s3.bucket,
        Key: s3Key
      };

      const result = await this.s3Client.getObject(params).promise();
      
      logger.info('File downloaded successfully', {
        s3Key,
        size: result.ContentLength
      });

      return result.Body;
    } catch (error) {
      logger.error('File download failed:', {
        error: error.message,
        s3Key
      });

      if (error.code === 'NoSuchKey') {
        throw ApiError.notFound('File not found');
      } else {
        throw ApiError.internalServer('File download failed');
      }
    }
  }

  /**
   * Generate signed URL for file access
   * @param {string} s3Key - S3 key
   * @param {Object} options - URL options
   * @returns {Promise<string>} - Signed URL
   */
  async getSignedUrl(s3Key, options = {}) {
    if (!this.isConfigured) {
      throw ApiError.serviceUnavailable('File storage not configured');
    }

    const {
      operation = 'getObject',
      expires = awsConfig.s3.signedUrlExpires,
      responseContentType = null,
      responseContentDisposition = null
    } = options;

    try {
      const params = {
        Bucket: awsConfig.s3.bucket,
        Key: s3Key,
        Expires: expires
      };

      if (responseContentType) {
        params.ResponseContentType = responseContentType;
      }

      if (responseContentDisposition) {
        params.ResponseContentDisposition = responseContentDisposition;
      }

      const signedUrl = await this.s3Client.getSignedUrlPromise(operation, params);
      
      logger.info('Signed URL generated', {
        s3Key,
        operation,
        expires
      });

      return signedUrl;
    } catch (error) {
      logger.error('Signed URL generation failed:', {
        error: error.message,
        s3Key,
        operation
      });

      throw ApiError.internalServer('URL generation failed');
    }
  }

  /**
   * Delete file from S3
   * @param {string} s3Key - S3 key
   * @returns {Promise<boolean>} - Success status
   */
  async deleteFile(s3Key) {
    if (!this.isConfigured) {
      throw ApiError.serviceUnavailable('File storage not configured');
    }

    try {
      const params = {
        Bucket: awsConfig.s3.bucket,
        Key: s3Key
      };

      await this.s3Client.deleteObject(params).promise();
      
      logger.info('File deleted successfully', { s3Key });
      return true;
    } catch (error) {
      logger.error('File deletion failed:', {
        error: error.message,
        s3Key
      });

      throw ApiError.internalServer('File deletion failed');
    }
  }

  /**
   * Get file metadata
   * @param {string} s3Key - S3 key
   * @returns {Promise<Object>} - File metadata
   */
  async getFileMetadata(s3Key) {
    if (!this.isConfigured) {
      throw ApiError.serviceUnavailable('File storage not configured');
    }

    try {
      const params = {
        Bucket: awsConfig.s3.bucket,
        Key: s3Key
      };

      const result = await this.s3Client.headObject(params).promise();
      
      return {
        size: result.ContentLength,
        mimeType: result.ContentType,
        lastModified: result.LastModified,
        etag: result.ETag,
        metadata: result.Metadata || {}
      };
    } catch (error) {
      logger.error('File metadata retrieval failed:', {
        error: error.message,
        s3Key
      });

      if (error.code === 'NotFound') {
        throw ApiError.notFound('File not found');
      } else {
        throw ApiError.internalServer('Metadata retrieval failed');
      }
    }
  }

  /**
   * Validate file before upload
   * @param {Buffer} fileBuffer - File buffer
   * @param {string} mimeType - MIME type
   */
  validateFile(fileBuffer, mimeType) {
    // Check file size
    if (fileBuffer.length > awsConfig.s3.maxFileSize) {
      throw ApiError.badRequest(
        `File too large. Maximum size: ${awsConfig.s3.maxFileSize / (1024 * 1024)}MB`
      );
    }

    // Check MIME type
    if (!awsConfig.s3.allowedMimeTypes.includes(mimeType)) {
      throw ApiError.badRequest(
        `Invalid file type. Allowed types: ${awsConfig.s3.allowedMimeTypes.join(', ')}`
      );
    }

    // Check if file is empty
    if (fileBuffer.length === 0) {
      throw ApiError.badRequest('File is empty');
    }
  }

  /**
   * Check if file storage is available
   * @returns {Promise<boolean>} - Availability status
   */
  async isAvailable() {
    if (!this.isConfigured) {
      return false;
    }

    try {
      await this.s3Client.headBucket({ Bucket: awsConfig.s3.bucket }).promise();
      return true;
    } catch (error) {
      logger.warn('File storage unavailable:', error.message);
      return false;
    }
  }
}

module.exports = FileStorageService;
