const axios = require('axios');
const { getAPIConfig } = require('../config/external-apis');
const logger = require('../utils/logger');
const { retryWithBackoff } = require('../utils/helpers');
const ApiError = require('../utils/ApiError');

class ElevenLabsService {
  constructor() {
    this.config = getAPIConfig('elevenlabs');
    this.client = axios.create({
      baseURL: this.config.baseURL,
      timeout: this.config.timeout,
      headers: {
        'xi-api-key': this.config.apiKey,
        'Content-Type': 'application/json'
      }
    });
  }

  /**
   * Generate audio from text
   * @param {string} text - Text to convert to speech
   * @param {Object} options - Audio generation options
   * @returns {Promise<Buffer>} - Audio buffer
   */
  async generateAudio(text, options = {}) {
    try {
      const {
        voiceId = this.config.defaultVoice,
        model = this.config.model,
        stability = this.config.stability,
        similarityBoost = this.config.similarityBoost,
        style = 0,
        useSpeakerBoost = true
      } = options;

      const response = await retryWithBackoff(async () => {
        return await this.client.post(`/text-to-speech/${voiceId}`, {
          text: text,
          model_id: model,
          voice_settings: {
            stability: stability,
            similarity_boost: similarityBoost,
            style: style,
            use_speaker_boost: useSpeakerBoost
          }
        }, {
          responseType: 'arraybuffer'
        });
      }, this.config.retries);

      const audioBuffer = Buffer.from(response.data);
      
      logger.info('Audio generated successfully', {
        textLength: text.length,
        audioSize: audioBuffer.length,
        voiceId: voiceId,
        model: model
      });

      return {
        audioBuffer,
        metadata: {
          voiceId,
          model,
          settings: {
            stability,
            similarityBoost,
            style,
            useSpeakerBoost
          },
          size: audioBuffer.length,
          generatedAt: new Date().toISOString()
        }
      };
    } catch (error) {
      logger.error('Audio generation failed:', {
        error: error.message,
        textLength: text.length,
        voiceId: options.voiceId || this.config.defaultVoice
      });

      if (error.response?.status === 429) {
        throw ApiError.tooManyRequests('ElevenLabs rate limit exceeded');
      } else if (error.response?.status === 401) {
        throw ApiError.unauthorized('Invalid ElevenLabs API key');
      } else if (error.response?.status === 422) {
        throw ApiError.badRequest('Invalid text or voice settings');
      } else {
        throw ApiError.badGateway('Audio generation service unavailable');
      }
    }
  }

  /**
   * Get available voices
   * @returns {Promise<Array>} - List of available voices
   */
  async getVoices() {
    try {
      const response = await this.client.get('/voices');
      
      return response.data.voices.map(voice => ({
        id: voice.voice_id,
        name: voice.name,
        category: voice.category,
        description: voice.description,
        previewUrl: voice.preview_url,
        settings: voice.settings
      }));
    } catch (error) {
      logger.error('Failed to fetch voices:', error.message);
      throw ApiError.badGateway('Voice service unavailable');
    }
  }

  /**
   * Get voice details
   * @param {string} voiceId - Voice ID
   * @returns {Promise<Object>} - Voice details
   */
  async getVoice(voiceId) {
    try {
      const response = await this.client.get(`/voices/${voiceId}`);
      
      return {
        id: response.data.voice_id,
        name: response.data.name,
        category: response.data.category,
        description: response.data.description,
        previewUrl: response.data.preview_url,
        settings: response.data.settings,
        samples: response.data.samples
      };
    } catch (error) {
      if (error.response?.status === 404) {
        throw ApiError.notFound('Voice not found');
      }
      logger.error('Failed to fetch voice details:', error.message);
      throw ApiError.badGateway('Voice service unavailable');
    }
  }

  /**
   * Check if ElevenLabs service is available
   * @returns {Promise<boolean>} - Service availability
   */
  async isAvailable() {
    try {
      await this.client.get('/user', {
        timeout: 5000
      });
      return true;
    } catch (error) {
      logger.warn('ElevenLabs service unavailable:', error.message);
      return false;
    }
  }

  /**
   * Get user subscription info
   * @returns {Promise<Object>} - User subscription details
   */
  async getUserInfo() {
    try {
      const response = await this.client.get('/user/subscription');
      
      return {
        tier: response.data.tier,
        characterCount: response.data.character_count,
        characterLimit: response.data.character_limit,
        canExtendCharacterLimit: response.data.can_extend_character_limit,
        allowedToExtendCharacterLimit: response.data.allowed_to_extend_character_limit,
        nextCharacterCountResetUnix: response.data.next_character_count_reset_unix
      };
    } catch (error) {
      logger.error('Failed to fetch user info:', error.message);
      throw ApiError.badGateway('User service unavailable');
    }
  }
}

module.exports = ElevenLabsService;
