const newsService = require('./newsService');
const geocodingService = require('./geocodingService');
const Event = require('../models/Event');
const Location = require('../models/Location');
const logger = require('../utils/logger');
const { retryWithBackoff } = require('../utils/helpers');
const { EVENT_TYPES, EVENT_SEVERITY, NEWS_SOURCE_TYPES } = require('../utils/constants');

/**
 * News ingestion pipeline service
 * Fetches news, processes content, and creates events
 */
class NewsIngestionService {
  constructor() {
    this.isRunning = false;
    this.lastIngestionTime = null;
    this.ingestionInterval = 15 * 60 * 1000; // 15 minutes
    this.batchSize = 50;
  }

  /**
   * Start the news ingestion pipeline
   */
  async start() {
    if (this.isRunning) {
      logger.warn('News ingestion pipeline is already running');
      return;
    }

    this.isRunning = true;
    logger.info('Starting news ingestion pipeline');

    // Run initial ingestion
    await this.runIngestionCycle();

    // Set up periodic ingestion
    this.intervalId = setInterval(async () => {
      try {
        await this.runIngestionCycle();
      } catch (error) {
        logger.error('Error in periodic news ingestion:', error);
      }
    }, this.ingestionInterval);
  }

  /**
   * Stop the news ingestion pipeline
   */
  stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    logger.info('News ingestion pipeline stopped');
  }

  /**
   * Run a single ingestion cycle
   */
  async runIngestionCycle() {
    const startTime = Date.now();
    logger.info('Starting news ingestion cycle');

    try {
      // Fetch latest news from multiple sources
      const newsArticles = await this.fetchLatestNews();
      
      if (newsArticles.length === 0) {
        logger.info('No new articles found');
        return;
      }

      logger.info(`Processing ${newsArticles.length} news articles`);

      // Process articles in batches
      const processedEvents = [];
      for (let i = 0; i < newsArticles.length; i += this.batchSize) {
        const batch = newsArticles.slice(i, i + this.batchSize);
        const batchResults = await this.processBatch(batch);
        processedEvents.push(...batchResults);
      }

      const successCount = processedEvents.filter(result => result.success).length;
      const duration = Date.now() - startTime;

      logger.info('News ingestion cycle completed', {
        totalArticles: newsArticles.length,
        processedEvents: successCount,
        duration: `${duration}ms`,
        errors: processedEvents.length - successCount
      });

      this.lastIngestionTime = new Date();

    } catch (error) {
      logger.error('News ingestion cycle failed:', error);
      throw error;
    }
  }

  /**
   * Fetch latest news from all available sources
   */
  async fetchLatestNews() {
    const allArticles = [];
    const sources = ['newsdata', 'gnews'];

    for (const source of sources) {
      try {
        logger.debug(`Fetching news from ${source}`);
        
        const articles = await retryWithBackoff(async () => {
          if (source === 'newsdata') {
            return await newsService.fetchLatestNews({
              category: 'general',
              language: 'en',
              size: this.batchSize
            });
          } else {
            return await newsService.searchNews({
              q: 'breaking news OR disaster OR crisis OR emergency',
              lang: 'en',
              max: this.batchSize
            });
          }
        }, 3, 1000);

        if (articles && articles.length > 0) {
          // Add source metadata
          const articlesWithSource = articles.map(article => ({
            ...article,
            sourceType: source === 'newsdata' ? NEWS_SOURCE_TYPES.NEWSDATA : NEWS_SOURCE_TYPES.GNEWS,
            ingestionTime: new Date()
          }));

          allArticles.push(...articlesWithSource);
          logger.debug(`Fetched ${articles.length} articles from ${source}`);
        }

      } catch (error) {
        logger.warn(`Failed to fetch news from ${source}:`, error.message);
      }
    }

    // Remove duplicates based on title similarity
    const uniqueArticles = this.deduplicateArticles(allArticles);
    
    logger.info(`Fetched ${allArticles.length} total articles, ${uniqueArticles.length} unique`);
    return uniqueArticles;
  }

  /**
   * Process a batch of news articles
   */
  async processBatch(articles) {
    const results = [];

    for (const article of articles) {
      try {
        const result = await this.processArticle(article);
        results.push({ success: true, article: article.title, eventId: result?._id });
      } catch (error) {
        logger.warn('Failed to process article:', {
          title: article.title,
          error: error.message
        });
        results.push({ success: false, article: article.title, error: error.message });
      }
    }

    return results;
  }

  /**
   * Process a single news article into an event
   */
  async processArticle(article) {
    // Check if event already exists
    const existingEvent = await Event.findOne({
      $or: [
        { 'source.url': article.link },
        { 'basic.title': article.title }
      ]
    });

    if (existingEvent) {
      logger.debug('Event already exists:', article.title);
      return existingEvent;
    }

    // Extract location information
    const locationData = await this.extractLocationFromArticle(article);

    // Determine event type and severity
    const eventClassification = this.classifyEvent(article);

    // Create event data
    const eventData = {
      basic: {
        title: article.title,
        description: article.description || article.content?.substring(0, 500),
        category: eventClassification.category,
        type: eventClassification.type,
        severity: eventClassification.severity
      },
      location: locationData,
      temporal: {
        eventDate: new Date(article.pubDate || article.publishedAt),
        timezone: locationData?.timezone || 'UTC'
      },
      source: {
        type: article.sourceType,
        name: article.source_id || article.source?.name,
        url: article.link,
        publishedAt: new Date(article.pubDate || article.publishedAt),
        author: article.creator?.[0] || article.author,
        credibilityScore: this.calculateCredibilityScore(article)
      },
      content: {
        summary: article.description || article.content?.substring(0, 500),
        keywords: article.keywords || [],
        language: article.language || 'en',
        imageUrl: article.image_url || article.urlToImage
      },
      engagement: {
        views: 0,
        prayerCount: 0,
        lightCount: 0
      },
      visibility: {
        isActive: true,
        isDeleted: false,
        isPrayerWorthy: eventClassification.isPrayerWorthy
      }
    };

    // Create the event
    const event = new Event(eventData);
    await event.save();

    logger.info('Created new event:', {
      id: event._id,
      title: event.basic.title,
      type: event.basic.type,
      severity: event.basic.severity,
      location: `${event.location.city || 'Unknown'}, ${event.location.country || 'Unknown'}`
    });

    return event;
  }

  /**
   * Extract location information from article
   */
  async extractLocationFromArticle(article) {
    try {
      // Try to extract location from article content
      const locationText = this.extractLocationText(article);
      
      if (!locationText) {
        return {
          country: 'Unknown',
          city: null,
          coordinates: null
        };
      }

      // Geocode the location
      const geocodeResult = await geocodingService.geocode(locationText);
      
      if (geocodeResult) {
        // Check if location already exists in database
        let location = await Location.findOne({
          'coordinates.coordinates': {
            $near: {
              $geometry: {
                type: 'Point',
                coordinates: geocodeResult.coordinates
              },
              $maxDistance: 10000 // 10km radius
            }
          }
        });

        if (!location) {
          // Create new location
          location = new Location({
            address: geocodeResult.address,
            coordinates: {
              type: 'Point',
              coordinates: geocodeResult.coordinates
            },
            metadata: geocodeResult.metadata,
            usage: {
              eventsCount: 1,
              lastUsed: new Date()
            }
          });
          await location.save();
        } else {
          // Update usage
          await location.incrementUsage('events');
        }

        return {
          locationId: location._id,
          country: geocodeResult.address.country,
          region: geocodeResult.address.region,
          city: geocodeResult.address.city,
          coordinates: {
            type: 'Point',
            coordinates: geocodeResult.coordinates
          },
          timezone: geocodeResult.metadata?.timezone
        };
      }

    } catch (error) {
      logger.warn('Failed to extract location from article:', error.message);
    }

    return {
      country: 'Unknown',
      city: null,
      coordinates: null
    };
  }

  /**
   * Extract location text from article content
   */
  extractLocationText(article) {
    const text = `${article.title} ${article.description || ''} ${article.content || ''}`;
    
    // Simple regex patterns for location extraction
    const locationPatterns = [
      /in ([A-Z][a-z]+ ?[A-Z]?[a-z]*),? ([A-Z][a-z]+)/g, // "in New York, USA"
      /([A-Z][a-z]+ ?[A-Z]?[a-z]*),? ([A-Z][a-z]+) -/g,   // "London, UK -"
      /\b([A-Z][a-z]{2,}),? ([A-Z][a-z]{2,})\b/g          // "Paris, France"
    ];

    for (const pattern of locationPatterns) {
      const matches = text.match(pattern);
      if (matches && matches.length > 0) {
        return matches[0].replace(/^in\s+/, '').replace(/\s*-\s*$/, '');
      }
    }

    return null;
  }

  /**
   * Classify event type and severity
   */
  classifyEvent(article) {
    const text = `${article.title} ${article.description || ''}`.toLowerCase();
    
    // Keywords for different event types and severities
    const classifications = {
      disaster: {
        keywords: ['earthquake', 'tsunami', 'hurricane', 'flood', 'wildfire', 'tornado', 'volcano', 'landslide'],
        type: EVENT_TYPES.DISASTER,
        severity: EVENT_SEVERITY.HIGH,
        isPrayerWorthy: true
      },
      conflict: {
        keywords: ['war', 'conflict', 'attack', 'bombing', 'shooting', 'violence', 'terror'],
        type: EVENT_TYPES.CONFLICT,
        severity: EVENT_SEVERITY.HIGH,
        isPrayerWorthy: true
      },
      health: {
        keywords: ['pandemic', 'outbreak', 'disease', 'virus', 'epidemic', 'health crisis'],
        type: EVENT_TYPES.HEALTH,
        severity: EVENT_SEVERITY.MEDIUM,
        isPrayerWorthy: true
      },
      social: {
        keywords: ['protest', 'demonstration', 'rally', 'march', 'strike'],
        type: EVENT_TYPES.SOCIAL,
        severity: EVENT_SEVERITY.MEDIUM,
        isPrayerWorthy: false
      },
      economic: {
        keywords: ['recession', 'crisis', 'crash', 'bankruptcy', 'unemployment'],
        type: EVENT_TYPES.ECONOMIC,
        severity: EVENT_SEVERITY.MEDIUM,
        isPrayerWorthy: false
      }
    };

    // Check for classification matches
    for (const [category, config] of Object.entries(classifications)) {
      if (config.keywords.some(keyword => text.includes(keyword))) {
        return {
          category,
          type: config.type,
          severity: config.severity,
          isPrayerWorthy: config.isPrayerWorthy
        };
      }
    }

    // Default classification
    return {
      category: 'general',
      type: EVENT_TYPES.OTHER,
      severity: EVENT_SEVERITY.LOW,
      isPrayerWorthy: false
    };
  }

  /**
   * Calculate credibility score for news source
   */
  calculateCredibilityScore(article) {
    let score = 50; // Base score

    // Adjust based on source
    if (article.source_id) {
      const trustedSources = ['bbc', 'reuters', 'ap', 'cnn', 'guardian'];
      if (trustedSources.some(source => article.source_id.toLowerCase().includes(source))) {
        score += 30;
      }
    }

    // Adjust based on content quality
    if (article.description && article.description.length > 100) {
      score += 10;
    }

    if (article.image_url) {
      score += 5;
    }

    if (article.creator && article.creator.length > 0) {
      score += 5;
    }

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Remove duplicate articles based on title similarity
   */
  deduplicateArticles(articles) {
    const unique = [];
    const seenTitles = new Set();

    for (const article of articles) {
      const normalizedTitle = article.title.toLowerCase().replace(/[^\w\s]/g, '');
      
      if (!seenTitles.has(normalizedTitle)) {
        seenTitles.add(normalizedTitle);
        unique.push(article);
      }
    }

    return unique;
  }

  /**
   * Get ingestion statistics
   */
  getStats() {
    return {
      isRunning: this.isRunning,
      lastIngestionTime: this.lastIngestionTime,
      ingestionInterval: this.ingestionInterval,
      batchSize: this.batchSize
    };
  }
}

module.exports = NewsIngestionService;
