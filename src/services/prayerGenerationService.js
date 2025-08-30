const OpenAIService = require('./openaiService');
const openaiService = new OpenAIService();
const ElevenLabsService = require('./elevenlabsService');
const elevenlabsService = new ElevenLabsService();
const FileStorageService = require('./fileStorageService');
const fileStorageService = new FileStorageService();
const Prayer = require('../models/Prayer');
const AudioFile = require('../models/AudioFile');
const Event = require('../models/Event');
const Category = require('../models/Category');
const logger = require('../utils/logger');
const { generateUniqueFilename } = require('../utils/helpers');
const { PRAYER_GENERATION_TYPES, PRAYER_MODERATION_STATUS } = require('../utils/constants');

/**
 * Prayer Generation Service for AI-powered prayer creation
 * Handles text generation, audio synthesis, and file management
 */
class PrayerGenerationService {
  constructor() {
    this.maxRetries = 3;
    this.generationTimeout = 30000; // 30 seconds
    this.audioTimeout = 60000; // 60 seconds
  }

  /**
   * Generate a complete prayer with text and audio
   */
  async generatePrayer(options) {
    const {
      eventId,
      category,
      tone = 'compassionate',
      language = 'en',
      includeAudio = true,
      voiceId = null,
      customPrompt = null
    } = options;

    try {
      logger.info('Starting prayer generation', {
        eventId,
        category,
        tone,
        language,
        includeAudio
      });

      // Get event details if provided
      let event = null;
      if (eventId) {
        event = await Event.findById(eventId);
        if (!event) {
          throw new Error('Event not found');
        }
      }

      // Get category details if provided
      let categoryData = null;
      if (category) {
        categoryData = await Category.findById(category);
      }

      // Generate prayer text
      const prayerText = await this.generatePrayerText({
        event,
        category: categoryData,
        tone,
        language,
        customPrompt
      });

      let audioData = null;
      if (includeAudio) {
        // Generate audio
        audioData = await this.generatePrayerAudio({
          text: prayerText.content,
          language,
          voiceId
        });
      }

      // Create prayer record
      const prayer = await this.createPrayerRecord({
        text: prayerText,
        audio: audioData,
        event,
        category: categoryData,
        metadata: {
          tone,
          language,
          generatedAt: new Date()
        }
      });

      logger.info('Prayer generation completed', {
        prayerId: prayer._id,
        hasAudio: !!audioData,
        textLength: prayerText.content.length
      });

      return {
        prayer,
        text: prayerText,
        audio: audioData,
        success: true
      };

    } catch (error) {
      logger.error('Prayer generation failed:', error);
      throw error;
    }
  }

  /**
   * Generate prayer text using OpenAI
   */
  async generatePrayerText(options) {
    const { event, category, tone, language, customPrompt } = options;

    try {
      // Build context for prayer generation
      const context = this.buildPrayerContext(event, category);
      
      // Create prompt
      const prompt = customPrompt || this.createPrayerPrompt({
        context,
        tone,
        language
      });

      // Generate text using OpenAI - use event data directly
      const eventData = event || {
        id: 'default-event',
        title: 'Global Peace Initiative',
        description: 'A prayer for peace and unity',
        location: { city: 'Global', country: 'World' },
        category: 'peace',
        severity: 'medium'
      };
      
      const generatedText = await openaiService.generatePrayer(eventData, {
        tone,
        language,
        maxTokens: 300,
        temperature: 0.7
      });

      // Process and validate generated text
      const processedText = this.processPrayerText(generatedText.content || generatedText.text);

      return {
        content: processedText,
        prompt: prompt,
        model: 'gpt-4',
        generatedAt: new Date(),
        language,
        tone,
        wordCount: processedText.split(' ').length
      };

    } catch (error) {
      logger.error('Prayer text generation failed:', error);
      throw error;
    }
  }

  /**
   * Generate prayer audio using ElevenLabs
   */
  async generatePrayerAudio(options) {
    const { text, language, voiceId } = options;

    try {
      // Select appropriate voice
      const selectedVoice = voiceId || await this.selectVoiceForLanguage(language);

      // Generate audio
      const audioBuffer = await elevenlabsService.generateAudio(text, {
        voiceId: selectedVoice,
        stability: 0.5,
        similarityBoost: 0.75,
        style: 0.2,
        useSpeakerBoost: true
      });

      // Generate unique filename
      const filename = generateUniqueFilename('prayer', 'mp3');

      // Upload to S3
      const uploadResult = await fileStorageService.uploadFile(audioBuffer, {
        originalName: filename,
        mimeType: 'audio/mpeg',
        type: 'audio'
      });

      // Create audio file record
      const audioFile = new AudioFile({
        metadata: {
          filename,
          originalName: `prayer_${Date.now()}.mp3`,
          mimeType: 'audio/mpeg',
          size: audioBuffer.length,
          duration: this.estimateAudioDuration(text),
          format: 'mp3'
        },
        storage: {
          s3Bucket: uploadResult.bucket,
          s3Key: uploadResult.key,
          s3Url: uploadResult.url,
          region: uploadResult.region
        },
        generation: {
          service: 'elevenlabs',
          voice: selectedVoice,
          settings: {
            stability: 0.5,
            similarityBoost: 0.75,
            style: 0.2
          },
          textSource: text,
          language
        },
        status: 'ready'
      });

      await audioFile.save();

      logger.info('Prayer audio generated', {
        audioFileId: audioFile._id,
        filename,
        size: audioBuffer.length,
        voice: selectedVoice
      });

      return {
        audioFile,
        url: uploadResult.url,
        signedUrl: await fileStorageService.getSignedUrl(uploadResult.key, 3600), // 1 hour
        duration: audioFile.metadata.duration,
        voice: selectedVoice
      };

    } catch (error) {
      logger.error('Prayer audio generation failed:', error);
      throw error;
    }
  }

  /**
   * Build context for prayer generation
   */
  buildPrayerContext(event, category) {
    let context = {
      type: 'general',
      subject: 'those in need',
      location: null,
      situation: null
    };

    if (event) {
      context = {
        type: 'event-specific',
        subject: `those affected by ${event.basic.title}`,
        location: event.location.city ? 
          `${event.location.city}, ${event.location.country}` : 
          event.location.country,
        situation: event.basic.description,
        eventType: event.basic.type,
        severity: event.basic.severity
      };
    }

    if (category) {
      context.category = category.name;
      context.categoryDescription = category.description;
    }

    return context;
  }

  /**
   * Create prayer prompt for OpenAI
   */
  createPrayerPrompt(options) {
    const { context, tone, language } = options;

    let prompt = '';

    if (context.type === 'event-specific') {
      prompt = `Write a ${tone} prayer for ${context.subject}`;
      
      if (context.location) {
        prompt += ` in ${context.location}`;
      }

      if (context.situation) {
        prompt += `. The situation: ${context.situation}`;
      }

      prompt += `. Please provide comfort, hope, and strength to those affected.`;
    } else {
      prompt = `Write a ${tone} prayer for ${context.subject}`;
      
      if (context.category) {
        prompt += ` focusing on ${context.category}`;
      }
    }

    // Add language and formatting instructions
    prompt += `\n\nRequirements:
- Write in ${language === 'en' ? 'English' : language}
- Keep it between 100-200 words
- Use ${tone} and respectful language
- Include themes of hope, comfort, and healing
- Make it universal and inclusive
- End with "Amen" or appropriate closing
- Do not include any formatting or special characters`;

    return prompt;
  }

  /**
   * Process and clean generated prayer text
   */
  processPrayerText(text) {
    // Clean up the text
    let processed = text.trim();
    
    // Remove any unwanted formatting
    processed = processed.replace(/\*\*/g, '');
    processed = processed.replace(/\*/g, '');
    processed = processed.replace(/#{1,6}\s*/g, '');
    
    // Ensure proper sentence structure
    processed = processed.replace(/\s+/g, ' ');
    processed = processed.replace(/\.\s*\./g, '.');
    
    // Ensure it ends properly
    if (!processed.match(/[.!?]$/)) {
      processed += '.';
    }

    // Add "Amen" if not present and appropriate
    if (!processed.toLowerCase().includes('amen') && 
        !processed.toLowerCase().includes('peace') && 
        processed.length > 50) {
      processed += ' Amen.';
    }

    return processed;
  }

  /**
   * Select appropriate voice for language
   */
  async selectVoiceForLanguage(language) {
    try {
      const voices = await elevenlabsService.getVoices();
      
      // Default voice mappings
      const voiceMap = {
        'en': 'Rachel', // English - warm female voice
        'es': 'Domi',   // Spanish
        'fr': 'Charlotte', // French
        'de': 'Freya',  // German
        'it': 'Bella',  // Italian
        'pt': 'Elli',   // Portuguese
        'hi': 'Rachel', // Hindi - fallback to English voice
        'ar': 'Rachel'  // Arabic - fallback to English voice
      };

      const preferredVoiceName = voiceMap[language] || 'Rachel';
      
      // Find voice by name
      const voice = voices.find(v => v.name === preferredVoiceName);
      
      return voice ? voice.voice_id : voices[0]?.voice_id || 'default';

    } catch (error) {
      logger.warn('Failed to select voice, using default:', error.message);
      return 'default';
    }
  }

  /**
   * Estimate audio duration based on text length
   */
  estimateAudioDuration(text) {
    // Rough estimate: 150 words per minute, average 5 characters per word
    const wordsPerMinute = 150;
    const charactersPerWord = 5;
    const estimatedWords = text.length / charactersPerWord;
    const estimatedMinutes = estimatedWords / wordsPerMinute;
    
    return Math.max(10, Math.round(estimatedMinutes * 60)); // At least 10 seconds
  }

  /**
   * Create prayer database record
   */
  async createPrayerRecord(options) {
    const { text, audio, event, category, metadata } = options;

    const prayerData = {
      content: {
        text: text.content,
        language: text.language,
        audioFileId: audio?.audioFile?._id,
        audioUrl: audio?.url,
        audioDuration: audio?.duration
      },
      metadata: {
        generatedBy: PRAYER_GENERATION_TYPES.AI,
        aiModel: text.model,
        prompt: text.prompt,
        category: category?._id,
        tags: this.extractTags(text.content),
        ...metadata
      },
      author: {
        name: 'AI Prayer Generator',
        isRegisteredUser: false
      },
      event: event ? {
        eventId: event._id,
        eventTitle: event.basic.title,
        eventLocation: event.location.city ? 
          `${event.location.city}, ${event.location.country}` : 
          event.location.country
      } : undefined,
      engagement: {
        views: 0,
        likes: 0,
        shares: 0
      },
      moderation: {
        status: PRAYER_MODERATION_STATUS.APPROVED, // AI-generated prayers are pre-approved
        moderatedAt: new Date(),
        moderationReason: 'AI-generated content'
      },
      visibility: {
        isPublic: true,
        isDeleted: false
      }
    };

    const prayer = new Prayer(prayerData);
    await prayer.save();

    // Update event prayer count if applicable
    if (event) {
      await Event.findByIdAndUpdate(event._id, {
        $inc: { 'engagement.prayerCount': 1 }
      });
    }

    return prayer;
  }

  /**
   * Extract tags from prayer text
   */
  extractTags(text) {
    const commonTags = [
      'hope', 'healing', 'comfort', 'strength', 'peace', 'love',
      'guidance', 'protection', 'blessing', 'faith', 'courage',
      'support', 'recovery', 'unity', 'compassion'
    ];

    const lowerText = text.toLowerCase();
    const foundTags = commonTags.filter(tag => lowerText.includes(tag));
    
    return foundTags.slice(0, 5); // Limit to 5 tags
  }

  /**
   * Generate multiple prayer variations
   */
  async generatePrayerVariations(options, count = 3) {
    const variations = [];
    
    for (let i = 0; i < count; i++) {
      try {
        const variation = await this.generatePrayer({
          ...options,
          includeAudio: false // Generate audio only for selected prayer
        });
        variations.push(variation);
      } catch (error) {
        logger.warn(`Failed to generate prayer variation ${i + 1}:`, error.message);
      }
    }

    return variations;
  }

  /**
   * Get generation statistics
   */
  async getGenerationStats(timeframe = '24h') {
    try {
      const timeframMs = this.parseTimeframe(timeframe);
      const since = new Date(Date.now() - timeframMs);

      const stats = await Prayer.aggregate([
        {
          $match: {
            'metadata.generatedBy': PRAYER_GENERATION_TYPES.AI,
            createdAt: { $gte: since }
          }
        },
        {
          $group: {
            _id: null,
            totalGenerated: { $sum: 1 },
            withAudio: {
              $sum: { $cond: [{ $ne: ['$content.audioFileId', null] }, 1, 0] }
            },
            avgLength: { $avg: { $strLenCP: '$content.text' } },
            languages: { $addToSet: '$content.language' }
          }
        }
      ]);

      return stats[0] || {
        totalGenerated: 0,
        withAudio: 0,
        avgLength: 0,
        languages: []
      };

    } catch (error) {
      logger.error('Failed to get generation stats:', error);
      return null;
    }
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
}

module.exports = PrayerGenerationService;
