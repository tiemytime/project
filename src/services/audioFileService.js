const AudioFile = require('../models/AudioFile');
const fileStorageService = require('./fileStorageService');
const logger = require('../utils/logger');
const { AUDIO_FILE_STATUS } = require('../utils/constants');

/**
 * Audio File Management Service
 * Handles audio file operations, optimization, and lifecycle management
 */
class AudioFileService {
  constructor() {
    this.cleanupInterval = 24 * 60 * 60 * 1000; // 24 hours
    this.maxFileAge = 30 * 24 * 60 * 60 * 1000; // 30 days
    this.compressionThreshold = 5 * 1024 * 1024; // 5MB
  }

  /**
   * Initialize the audio file service
   */
  async initialize() {
    logger.info('Audio File Service initialized');
    
    // Start periodic cleanup
    this.startPeriodicCleanup();
  }

  /**
   * Get audio file with signed URL
   */
  async getAudioFile(audioFileId, expirationHours = 1) {
    try {
      const audioFile = await AudioFile.findById(audioFileId);
      
      if (!audioFile) {
        throw new Error('Audio file not found');
      }

      if (audioFile.status !== AUDIO_FILE_STATUS.READY) {
        throw new Error(`Audio file not ready (status: ${audioFile.status})`);
      }

      // Generate signed URL
      const signedUrl = await fileStorageService.getSignedUrl(
        audioFile.storage.s3Key,
        expirationHours * 3600
      );

      // Update access tracking
      await this.updateAccessTracking(audioFileId);

      return {
        audioFile,
        signedUrl,
        expiresAt: new Date(Date.now() + expirationHours * 60 * 60 * 1000)
      };

    } catch (error) {
      logger.error('Failed to get audio file:', error);
      throw error;
    }
  }

  /**
   * Update access tracking for audio file
   */
  async updateAccessTracking(audioFileId) {
    try {
      await AudioFile.findByIdAndUpdate(audioFileId, {
        $inc: { 'usage.downloadCount': 1 },
        $set: { 'usage.lastAccessed': new Date() }
      });
    } catch (error) {
      logger.warn('Failed to update access tracking:', error);
    }
  }

  /**
   * Delete audio file
   */
  async deleteAudioFile(audioFileId) {
    try {
      const audioFile = await AudioFile.findById(audioFileId);
      
      if (!audioFile) {
        throw new Error('Audio file not found');
      }

      // Delete from S3
      await fileStorageService.deleteFile(audioFile.storage.s3Key);

      // Update database status
      audioFile.status = AUDIO_FILE_STATUS.DELETED;
      await audioFile.save();

      logger.info('Audio file deleted', {
        audioFileId,
        s3Key: audioFile.storage.s3Key
      });

      return true;

    } catch (error) {
      logger.error('Failed to delete audio file:', error);
      throw error;
    }
  }

  /**
   * Get audio file statistics
   */
  async getAudioStats(timeframe = '24h') {
    try {
      const timeframMs = this.parseTimeframe(timeframe);
      const since = new Date(Date.now() - timeframMs);

      const stats = await AudioFile.aggregate([
        {
          $match: {
            createdAt: { $gte: since },
            status: { $ne: AUDIO_FILE_STATUS.DELETED }
          }
        },
        {
          $group: {
            _id: null,
            totalFiles: { $sum: 1 },
            totalSize: { $sum: '$metadata.size' },
            totalDuration: { $sum: '$metadata.duration' },
            totalDownloads: { $sum: '$usage.downloadCount' },
            avgSize: { $avg: '$metadata.size' },
            avgDuration: { $avg: '$metadata.duration' },
            statusBreakdown: {
              $push: '$status'
            },
            serviceBreakdown: {
              $push: '$generation.service'
            }
          }
        }
      ]);

      const result = stats[0] || {
        totalFiles: 0,
        totalSize: 0,
        totalDuration: 0,
        totalDownloads: 0,
        avgSize: 0,
        avgDuration: 0,
        statusBreakdown: [],
        serviceBreakdown: []
      };

      // Process breakdowns
      result.statusCounts = this.countArray(result.statusBreakdown);
      result.serviceCounts = this.countArray(result.serviceBreakdown);
      delete result.statusBreakdown;
      delete result.serviceBreakdown;

      // Format sizes
      result.totalSizeMB = Math.round(result.totalSize / (1024 * 1024) * 100) / 100;
      result.avgSizeMB = Math.round(result.avgSize / (1024 * 1024) * 100) / 100;

      return result;

    } catch (error) {
      logger.error('Failed to get audio stats:', error);
      return null;
    }
  }

  /**
   * Start periodic cleanup of old/unused files
   */
  startPeriodicCleanup() {
    setInterval(async () => {
      try {
        await this.cleanupOldFiles();
      } catch (error) {
        logger.error('Periodic cleanup failed:', error);
      }
    }, this.cleanupInterval);

    logger.info('Periodic audio file cleanup started');
  }

  /**
   * Clean up old and unused audio files
   */
  async cleanupOldFiles() {
    try {
      const cutoffDate = new Date(Date.now() - this.maxFileAge);

      // Find old files that haven't been accessed recently
      const oldFiles = await AudioFile.find({
        $or: [
          { 'usage.lastAccessed': { $lt: cutoffDate } },
          { 
            'usage.lastAccessed': { $exists: false },
            createdAt: { $lt: cutoffDate }
          }
        ],
        status: { $ne: AUDIO_FILE_STATUS.DELETED },
        'usage.downloadCount': { $lt: 5 } // Low usage threshold
      }).limit(100); // Process in batches

      let deletedCount = 0;
      for (const file of oldFiles) {
        try {
          await this.deleteAudioFile(file._id);
          deletedCount++;
        } catch (error) {
          logger.warn('Failed to delete old audio file:', {
            fileId: file._id,
            error: error.message
          });
        }
      }

      if (deletedCount > 0) {
        logger.info(`Cleaned up ${deletedCount} old audio files`);
      }

    } catch (error) {
      logger.error('Audio file cleanup failed:', error);
    }
  }

  /**
   * Optimize audio file storage
   */
  async optimizeStorage() {
    try {
      // Find large files that could be compressed
      const largeFiles = await AudioFile.find({
        'metadata.size': { $gt: this.compressionThreshold },
        status: AUDIO_FILE_STATUS.READY
      }).limit(50);

      let optimizedCount = 0;
      for (const file of largeFiles) {
        try {
          // This would involve re-encoding the audio file
          // For now, just log the opportunity
          logger.info('Large audio file found for potential optimization', {
            fileId: file._id,
            sizeMB: Math.round(file.metadata.size / (1024 * 1024) * 100) / 100,
            duration: file.metadata.duration
          });
        } catch (error) {
          logger.warn('Failed to optimize audio file:', {
            fileId: file._id,
            error: error.message
          });
        }
      }

      return optimizedCount;

    } catch (error) {
      logger.error('Storage optimization failed:', error);
      return 0;
    }
  }

  /**
   * Get audio files by prayer
   */
  async getAudioFilesByPrayer(prayerId) {
    try {
      const audioFiles = await AudioFile.find({
        'usage.prayerId': prayerId,
        status: { $ne: AUDIO_FILE_STATUS.DELETED }
      }).sort({ createdAt: -1 });

      return audioFiles;

    } catch (error) {
      logger.error('Failed to get audio files by prayer:', error);
      return [];
    }
  }

  /**
   * Update audio file status
   */
  async updateStatus(audioFileId, status, metadata = {}) {
    try {
      const updateData = { status };
      
      if (metadata.error) {
        updateData.error = metadata.error;
      }

      if (metadata.duration) {
        updateData['metadata.duration'] = metadata.duration;
      }

      const audioFile = await AudioFile.findByIdAndUpdate(
        audioFileId,
        updateData,
        { new: true }
      );

      if (!audioFile) {
        throw new Error('Audio file not found');
      }

      logger.info('Audio file status updated', {
        audioFileId,
        status,
        metadata
      });

      return audioFile;

    } catch (error) {
      logger.error('Failed to update audio file status:', error);
      throw error;
    }
  }

  /**
   * Count array elements
   */
  countArray(arr) {
    return arr.reduce((acc, item) => {
      acc[item] = (acc[item] || 0) + 1;
      return acc;
    }, {});
  }

  /**
   * Parse timeframe string to milliseconds
   */
  parseTimeframe(timeframe) {
    const units = {
      'h': 60 * 60 * 1000,
      'd': 24 * 60 * 60 * 1000,
      'w': 7 * 24 * 60 * 60 * 1000
    };

    const match = timeframe.match(/^(\d+)([hdw])$/);
    if (!match) return 24 * 60 * 60 * 1000; // Default 24h

    const [, amount, unit] = match;
    return parseInt(amount) * units[unit];
  }

  /**
   * Get service configuration
   */
  getConfig() {
    return {
      cleanupInterval: this.cleanupInterval,
      maxFileAge: this.maxFileAge,
      compressionThreshold: this.compressionThreshold
    };
  }

  /**
   * Update service configuration
   */
  updateConfig(config) {
    if (config.cleanupInterval) {
      this.cleanupInterval = config.cleanupInterval;
    }
    
    if (config.maxFileAge) {
      this.maxFileAge = config.maxFileAge;
    }

    if (config.compressionThreshold) {
      this.compressionThreshold = config.compressionThreshold;
    }

    logger.info('Audio file service configuration updated:', {
      cleanupInterval: this.cleanupInterval,
      maxFileAge: this.maxFileAge,
      compressionThreshold: this.compressionThreshold
    });
  }
}

module.exports = new AudioFileService();
