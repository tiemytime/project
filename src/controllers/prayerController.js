const prayerGenerationService = require('../services/prayerGenerationService');
const Prayer = require('../models/Prayer');
const Event = require('../models/Event');
const Category = require('../models/Category');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/AsyncHandler');
const logger = require('../utils/logger');
const { formatSuccessResponse, parsePagination } = require('../utils/helpers');

/**
 * Generate AI prayer
 * POST /api/prayers/generate
 */
const generatePrayer = asyncHandler(async (req, res) => {
  const {
    eventId,
    category,
    tone = 'compassionate',
    language = 'en',
    includeAudio = true,
    voiceId,
    customPrompt,
    variations = 1
  } = req.body;

  // Validate inputs
  if (variations > 5) {
    throw ApiError.badRequest('Maximum 5 variations allowed');
  }

  if (eventId) {
    const event = await Event.findById(eventId);
    if (!event) {
      throw ApiError.notFound('Event not found');
    }
  }

  if (category) {
    const categoryDoc = await Category.findById(category);
    if (!categoryDoc) {
      throw ApiError.notFound('Category not found');
    }
  }

  try {
    let result;

    if (variations > 1) {
      // Generate multiple variations
      const variationsResult = await prayerGenerationService.generatePrayerVariations({
        eventId,
        category,
        tone,
        language,
        voiceId,
        customPrompt
      }, variations);

      result = {
        variations: variationsResult,
        count: variationsResult.length
      };
    } else {
      // Generate single prayer
      result = await prayerGenerationService.generatePrayer({
        eventId,
        category,
        tone,
        language,
        includeAudio,
        voiceId,
        customPrompt
      });
    }

    logger.info('Prayer generated via API', {
      userId: req.user?.id,
      eventId,
      category,
      variations,
      hasAudio: includeAudio
    });

    res.json(formatSuccessResponse(result, 'Prayer generated successfully'));

  } catch (error) {
    logger.error('Prayer generation failed:', error);
    throw ApiError.internalServer('Prayer generation failed: ' + error.message);
  }
});

/**
 * Generate audio for existing prayer
 * POST /api/prayers/:id/generate-audio
 */
const generateAudio = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { voiceId, language } = req.body;

  const prayer = await Prayer.findById(id);
  if (!prayer) {
    throw ApiError.notFound('Prayer not found');
  }

  // Check if audio already exists
  if (prayer.content.audioFileId) {
    throw ApiError.conflict('Audio already exists for this prayer');
  }

  try {
    const audioData = await prayerGenerationService.generatePrayerAudio({
      text: prayer.content.text,
      language: language || prayer.content.language || 'en',
      voiceId
    });

    // Update prayer with audio information
    prayer.content.audioFileId = audioData.audioFile._id;
    prayer.content.audioUrl = audioData.url;
    prayer.content.audioDuration = audioData.duration;
    await prayer.save();

    logger.info('Audio generated for existing prayer', {
      prayerId: prayer._id,
      audioFileId: audioData.audioFile._id,
      userId: req.user?.id
    });

    res.json(formatSuccessResponse({
      audioFile: audioData.audioFile,
      url: audioData.url,
      signedUrl: audioData.signedUrl,
      duration: audioData.duration
    }, 'Audio generated successfully'));

  } catch (error) {
    logger.error('Audio generation failed:', error);
    throw ApiError.internalServer('Audio generation failed: ' + error.message);
  }
});

/**
 * Get prayers list
 * GET /api/prayers
 */
const getPrayers = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    eventId,
    category,
    language,
    generatedBy,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = req.query;

  // Build query
  const query = {
    'visibility.isPublic': true,
    'visibility.isDeleted': false,
    'moderation.status': 'approved'
  };

  if (eventId) query['event.eventId'] = eventId;
  if (category) query['metadata.category'] = category;
  if (language) query['content.language'] = language;
  if (generatedBy) query['metadata.generatedBy'] = generatedBy;

  // Build sort
  const sort = {};
  sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

  const prayers = await Prayer.find(query)
    .populate('metadata.category', 'name description')
    .populate('event.eventId', 'basic.title basic.type location.country location.city')
    .sort(sort)
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .lean();

  const total = await Prayer.countDocuments(query);

  const response = {
    prayers,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  };

  res.json(formatSuccessResponse(response, 'Prayers retrieved successfully'));
});

/**
 * Get single prayer
 * GET /api/prayers/:id
 */
const getPrayer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { includeAudio = false } = req.query;

  const prayer = await Prayer.findById(id)
    .populate('metadata.category', 'name description color')
    .populate('event.eventId', 'basic.title basic.type basic.severity location engagement')
    .populate('content.audioFileId', 'metadata storage generation');

  if (!prayer) {
    throw ApiError.notFound('Prayer not found');
  }

  if (!prayer.visibility.isPublic || prayer.visibility.isDeleted) {
    throw ApiError.notFound('Prayer not found');
  }

  // Increment view count
  await Prayer.findByIdAndUpdate(id, { $inc: { 'engagement.views': 1 } });

  let response = prayer.toObject();

  // Include signed audio URL if requested and available
  if (includeAudio && prayer.content.audioFileId) {
    try {
      const audioFile = prayer.content.audioFileId;
      if (audioFile && audioFile.storage.s3Key) {
        const signedUrl = await require('../services/fileStorageService')
          .getSignedUrl(audioFile.storage.s3Key, 3600); // 1 hour
        response.content.signedAudioUrl = signedUrl;
      }
    } catch (error) {
      logger.warn('Failed to generate signed audio URL:', error.message);
    }
  }

  res.json(formatSuccessResponse(response, 'Prayer retrieved successfully'));
});

/**
 * Get prayers for wall display (no audio URLs)
 * GET /api/prayers/wall
 */
const getPrayersForWall = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 50,
    eventId,
    category,
    language = 'en'
  } = req.query;

  const query = {
    'visibility.isPublic': true,
    'visibility.isDeleted': false,
    'moderation.status': 'approved',
    'content.language': language
  };

  if (eventId) query['event.eventId'] = eventId;
  if (category) query['metadata.category'] = category;

  const prayers = await Prayer.find(query)
    .select('-content.audioUrl -content.audioFileId -content.signedAudioUrl')
    .populate('metadata.category', 'name color')
    .populate('event.eventId', 'basic.title location.country location.city')
    .sort({ 'engagement.likes': -1, createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .lean();

  const total = await Prayer.countDocuments(query);

  const response = {
    prayers,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  };

  res.json(formatSuccessResponse(response, 'Wall prayers retrieved successfully'));
});

/**
 * Submit user prayer (step 2 of flow)
 * POST /api/prayers/submit
 */
const submitPrayer = asyncHandler(async (req, res) => {
  const {
    text,
    eventId,
    category,
    author,
    language = 'en',
    isAnonymous = false
  } = req.body;

  // Validate required fields
  if (!text || text.trim().length < 10) {
    throw ApiError.badRequest('Prayer text must be at least 10 characters');
  }

  if (!author || !author.name) {
    throw ApiError.badRequest('Author name is required');
  }

  // Validate event if provided
  let event = null;
  if (eventId) {
    event = await Event.findById(eventId);
    if (!event) {
      throw ApiError.notFound('Event not found');
    }
  }

  // Validate category if provided
  let categoryDoc = null;
  if (category) {
    categoryDoc = await Category.findById(category);
    if (!categoryDoc) {
      throw ApiError.notFound('Category not found');
    }
  }

  try {
    const prayerData = {
      content: {
        text: text.trim(),
        language
      },
      metadata: {
        generatedBy: 'user',
        category: categoryDoc?._id,
        tags: []
      },
      author: {
        userId: req.user?._id,
        name: isAnonymous ? 'Anonymous' : author.name,
        email: isAnonymous ? null : author.email,
        location: author.location,
        age: author.age,
        isRegisteredUser: !!req.user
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
        status: 'pending', // User prayers need moderation
        moderatedAt: null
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

    logger.info('User prayer submitted', {
      prayerId: prayer._id,
      userId: req.user?.id,
      eventId: event?._id,
      isAnonymous
    });

    res.status(201).json(formatSuccessResponse({
      prayer: {
        id: prayer._id,
        text: prayer.content.text,
        author: prayer.author,
        event: prayer.event,
        createdAt: prayer.createdAt
      }
    }, 'Prayer submitted successfully'));

  } catch (error) {
    logger.error('Prayer submission failed:', error);
    throw ApiError.internalServer('Prayer submission failed: ' + error.message);
  }
});

/**
 * Like/unlike prayer
 * POST /api/prayers/:id/like
 */
const likePrayer = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const prayer = await Prayer.findById(id);
  if (!prayer) {
    throw ApiError.notFound('Prayer not found');
  }

  // For now, just increment likes (in production, track user likes to prevent duplicates)
  await Prayer.findByIdAndUpdate(id, { $inc: { 'engagement.likes': 1 } });

  logger.info('Prayer liked', {
    prayerId: id,
    userId: req.user?.id
  });

  res.json(formatSuccessResponse(null, 'Prayer liked successfully'));
});

/**
 * Get prayer generation statistics
 * GET /api/prayers/stats
 */
const getPrayerStats = asyncHandler(async (req, res) => {
  const { timeframe = '24h' } = req.query;

  const stats = await prayerGenerationService.getGenerationStats(timeframe);

  res.json(formatSuccessResponse(stats, 'Prayer statistics retrieved'));
});

module.exports = {
  generatePrayer,
  generateAudio,
  getPrayers,
  getPrayer,
  getPrayersForWall,
  submitPrayer,
  likePrayer,
  getPrayerStats
};
