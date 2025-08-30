const nlpService = require('./nlpService');
const logger = require('../utils/logger');
const { EVENT_TYPES, EVENT_SEVERITY } = require('../utils/constants');

/**
 * ML Classification Service for prayer-worthy content detection
 * Uses NLP analysis and rule-based classification
 */
class MLClassificationService {
  constructor() {
    this.prayerWorthyThreshold = 0.6;
    this.severityThresholds = {
      high: 0.8,
      medium: 0.5,
      low: 0.2
    };
  }

  /**
   * Initialize the ML classification service
   */
  async initialize() {
    try {
      await nlpService.initialize();
      logger.info('ML Classification Service initialized successfully');
    } catch (error) {
      logger.warn('ML Classification Service initialized with limited functionality:', error.message);
    }
  }

  /**
   * Classify if content is prayer-worthy
   */
  async classifyPrayerWorthy(article) {
    try {
      const analysis = await this.analyzeArticle(article);
      
      const isPrayerWorthy = analysis.prayerWorthyScore >= this.prayerWorthyThreshold;
      
      logger.debug('Prayer-worthy classification:', {
        title: article.title?.substring(0, 50),
        score: analysis.prayerWorthyScore,
        isPrayerWorthy,
        factors: analysis.factors
      });

      return {
        isPrayerWorthy,
        confidence: analysis.confidence,
        score: analysis.prayerWorthyScore,
        reasoning: analysis.reasoning,
        factors: analysis.factors,
        eventType: analysis.eventType,
        severity: analysis.severity
      };

    } catch (error) {
      logger.error('Prayer-worthy classification failed:', error);
      
      // Fallback classification
      return {
        isPrayerWorthy: false,
        confidence: 0.1,
        score: 0,
        reasoning: 'Classification failed, defaulting to not prayer-worthy',
        factors: {},
        eventType: EVENT_TYPES.OTHER,
        severity: EVENT_SEVERITY.LOW
      };
    }
  }

  /**
   * Analyze article content for classification
   */
  async analyzeArticle(article) {
    const text = `${article.title || ''} ${article.description || ''} ${article.content || ''}`;
    
    // Perform multiple analyses
    const [entities, sentiment, keywords] = await Promise.all([
      nlpService.extractEntities(text),
      nlpService.analyzeSentiment(text),
      nlpService.extractKeywords(text, 15)
    ]);

    // Calculate various scoring factors
    const factors = {
      sentiment: this.analyzeSentimentFactor(sentiment),
      keywords: this.analyzeKeywordFactor(keywords),
      entities: this.analyzeEntityFactor(entities),
      content: this.analyzeContentFactor(text),
      source: this.analyzeSourceFactor(article)
    };

    // Calculate overall prayer-worthy score
    const prayerWorthyScore = this.calculatePrayerWorthyScore(factors);
    
    // Determine event type and severity
    const eventClassification = this.classifyEventType(text, keywords, entities);
    
    // Calculate confidence based on analysis quality
    const confidence = this.calculateConfidence(factors, sentiment, entities);

    // Generate reasoning
    const reasoning = this.generateReasoning(factors, prayerWorthyScore);

    return {
      prayerWorthyScore,
      confidence,
      factors,
      reasoning,
      eventType: eventClassification.type,
      severity: eventClassification.severity,
      entities,
      sentiment,
      keywords
    };
  }

  /**
   * Analyze sentiment factor for prayer-worthiness
   */
  analyzeSentimentFactor(sentiment) {
    let score = 0;
    let weight = 0.3;

    if (sentiment.sentiment === 'negative') {
      score = Math.abs(sentiment.score) * 0.8; // Negative sentiment increases prayer-worthiness
    } else if (sentiment.sentiment === 'positive') {
      score = 0.2; // Positive sentiment slightly decreases prayer-worthiness
    } else {
      score = 0.4; // Neutral sentiment has moderate prayer-worthiness
    }

    return {
      score: Math.min(1, score),
      weight,
      confidence: sentiment.confidence,
      details: sentiment
    };
  }

  /**
   * Analyze keyword factor for prayer-worthiness
   */
  analyzeKeywordFactor(keywords) {
    const prayerWorthyKeywords = {
      high: [
        'disaster', 'earthquake', 'tsunami', 'hurricane', 'flood', 'wildfire',
        'death', 'killed', 'died', 'casualties', 'victims', 'tragedy',
        'attack', 'bombing', 'shooting', 'terrorism', 'violence',
        'war', 'conflict', 'crisis', 'emergency', 'pandemic', 'outbreak'
      ],
      medium: [
        'injured', 'wounded', 'hospital', 'rescue', 'evacuation',
        'protest', 'demonstration', 'unrest', 'riot',
        'accident', 'crash', 'collision', 'fire',
        'missing', 'search', 'found', 'survivor'
      ],
      low: [
        'help', 'aid', 'support', 'donation', 'charity',
        'recovery', 'rebuild', 'restore', 'healing',
        'community', 'together', 'unity', 'hope'
      ]
    };

    let score = 0;
    let matchedKeywords = [];
    const keywordTexts = keywords.map(k => k.text || k).join(' ').toLowerCase();

    // Check for high-impact keywords
    prayerWorthyKeywords.high.forEach(keyword => {
      if (keywordTexts.includes(keyword)) {
        score += 0.8;
        matchedKeywords.push({ keyword, impact: 'high' });
      }
    });

    // Check for medium-impact keywords
    prayerWorthyKeywords.medium.forEach(keyword => {
      if (keywordTexts.includes(keyword)) {
        score += 0.5;
        matchedKeywords.push({ keyword, impact: 'medium' });
      }
    });

    // Check for low-impact keywords
    prayerWorthyKeywords.low.forEach(keyword => {
      if (keywordTexts.includes(keyword)) {
        score += 0.3;
        matchedKeywords.push({ keyword, impact: 'low' });
      }
    });

    return {
      score: Math.min(1, score / 3), // Normalize score
      weight: 0.4,
      confidence: matchedKeywords.length > 0 ? 0.8 : 0.3,
      matchedKeywords,
      details: { totalMatches: matchedKeywords.length }
    };
  }

  /**
   * Analyze entity factor for prayer-worthiness
   */
  analyzeEntityFactor(entities) {
    let score = 0;
    let weight = 0.2;

    // Locations increase prayer-worthiness (events happening in specific places)
    if (entities.locations && entities.locations.length > 0) {
      score += 0.4;
    }

    // Organizations (especially emergency services) increase prayer-worthiness
    if (entities.organizations && entities.organizations.length > 0) {
      const emergencyOrgs = ['police', 'hospital', 'rescue', 'emergency', 'fire department'];
      const hasEmergencyOrg = entities.organizations.some(org => 
        emergencyOrgs.some(emergency => org.text.toLowerCase().includes(emergency))
      );
      if (hasEmergencyOrg) {
        score += 0.6;
      } else {
        score += 0.2;
      }
    }

    // Multiple entities suggest a significant event
    const totalEntities = (entities.entities || []).length;
    if (totalEntities > 5) {
      score += 0.3;
    } else if (totalEntities > 2) {
      score += 0.2;
    }

    return {
      score: Math.min(1, score),
      weight,
      confidence: totalEntities > 0 ? 0.7 : 0.2,
      details: {
        locations: entities.locations?.length || 0,
        organizations: entities.organizations?.length || 0,
        persons: entities.persons?.length || 0,
        totalEntities
      }
    };
  }

  /**
   * Analyze content factor for prayer-worthiness
   */
  analyzeContentFactor(text) {
    let score = 0;
    let weight = 0.1;

    // Length factor - longer articles might be more significant
    if (text.length > 1000) {
      score += 0.3;
    } else if (text.length > 500) {
      score += 0.2;
    }

    // Urgency indicators
    const urgencyWords = ['breaking', 'urgent', 'immediate', 'emergency', 'alert'];
    const hasUrgency = urgencyWords.some(word => text.toLowerCase().includes(word));
    if (hasUrgency) {
      score += 0.5;
    }

    // Numbers indicating scale (casualties, affected people, etc.)
    const numberMatches = text.match(/\d+/g);
    if (numberMatches && numberMatches.length > 3) {
      score += 0.2;
    }

    return {
      score: Math.min(1, score),
      weight,
      confidence: 0.5,
      details: {
        length: text.length,
        hasUrgency,
        numberCount: numberMatches?.length || 0
      }
    };
  }

  /**
   * Analyze source factor for prayer-worthiness
   */
  analyzeSourceFactor(article) {
    let score = 0.5; // Default neutral score
    let weight = 0.1;

    // Trusted news sources are more likely to report significant events
    const trustedSources = ['bbc', 'reuters', 'ap', 'cnn', 'guardian', 'nytimes'];
    const sourceId = (article.source_id || '').toLowerCase();
    const sourceName = (article.source?.name || '').toLowerCase();

    if (trustedSources.some(source => sourceId.includes(source) || sourceName.includes(source))) {
      score += 0.3;
    }

    // Recent articles are more relevant
    const publishDate = new Date(article.pubDate || article.publishedAt);
    const hoursOld = (Date.now() - publishDate.getTime()) / (1000 * 60 * 60);
    
    if (hoursOld < 6) {
      score += 0.2;
    } else if (hoursOld < 24) {
      score += 0.1;
    }

    return {
      score: Math.min(1, score),
      weight,
      confidence: 0.6,
      details: {
        sourceId,
        sourceName,
        hoursOld: Math.round(hoursOld)
      }
    };
  }

  /**
   * Calculate overall prayer-worthy score
   */
  calculatePrayerWorthyScore(factors) {
    let weightedSum = 0;
    let totalWeight = 0;

    Object.values(factors).forEach(factor => {
      weightedSum += factor.score * factor.weight;
      totalWeight += factor.weight;
    });

    return totalWeight > 0 ? weightedSum / totalWeight : 0;
  }

  /**
   * Classify event type based on content analysis
   */
  classifyEventType(text, keywords, entities) {
    const lowerText = text.toLowerCase();
    const keywordTexts = keywords.map(k => k.text || k).join(' ').toLowerCase();

    // Event type classification rules
    const eventRules = [
      {
        type: EVENT_TYPES.DISASTER,
        severity: EVENT_SEVERITY.HIGH,
        keywords: ['earthquake', 'tsunami', 'hurricane', 'flood', 'wildfire', 'tornado', 'volcano'],
        weight: 1.0
      },
      {
        type: EVENT_TYPES.CONFLICT,
        severity: EVENT_SEVERITY.HIGH,
        keywords: ['war', 'attack', 'bombing', 'shooting', 'terrorism', 'violence', 'conflict'],
        weight: 1.0
      },
      {
        type: EVENT_TYPES.HEALTH,
        severity: EVENT_SEVERITY.MEDIUM,
        keywords: ['pandemic', 'outbreak', 'virus', 'disease', 'epidemic', 'health crisis'],
        weight: 0.8
      },
      {
        type: EVENT_TYPES.ACCIDENT,
        severity: EVENT_SEVERITY.MEDIUM,
        keywords: ['accident', 'crash', 'collision', 'derailment', 'explosion'],
        weight: 0.7
      },
      {
        type: EVENT_TYPES.SOCIAL,
        severity: EVENT_SEVERITY.LOW,
        keywords: ['protest', 'demonstration', 'rally', 'strike', 'march'],
        weight: 0.4
      }
    ];

    // Find best matching event type
    let bestMatch = {
      type: EVENT_TYPES.OTHER,
      severity: EVENT_SEVERITY.LOW,
      confidence: 0
    };

    eventRules.forEach(rule => {
      const matches = rule.keywords.filter(keyword => 
        lowerText.includes(keyword) || keywordTexts.includes(keyword)
      );

      if (matches.length > 0) {
        const confidence = (matches.length / rule.keywords.length) * rule.weight;
        if (confidence > bestMatch.confidence) {
          bestMatch = {
            type: rule.type,
            severity: rule.severity,
            confidence,
            matchedKeywords: matches
          };
        }
      }
    });

    return bestMatch;
  }

  /**
   * Calculate confidence in the classification
   */
  calculateConfidence(factors, sentiment, entities) {
    let confidence = 0;
    let factorCount = 0;

    // Average factor confidences
    Object.values(factors).forEach(factor => {
      confidence += factor.confidence;
      factorCount++;
    });

    if (factorCount > 0) {
      confidence = confidence / factorCount;
    }

    // Boost confidence if we have good NLP data
    if (sentiment.confidence > 0.7) {
      confidence += 0.1;
    }

    if (entities.entities && entities.entities.length > 3) {
      confidence += 0.1;
    }

    return Math.min(1, confidence);
  }

  /**
   * Generate human-readable reasoning for the classification
   */
  generateReasoning(factors, score) {
    const reasons = [];

    if (factors.sentiment.score > 0.6) {
      reasons.push(`Strong negative sentiment (${factors.sentiment.details.sentiment})`);
    }

    if (factors.keywords.matchedKeywords.length > 0) {
      const highImpact = factors.keywords.matchedKeywords.filter(k => k.impact === 'high');
      if (highImpact.length > 0) {
        reasons.push(`Contains high-impact keywords: ${highImpact.map(k => k.keyword).join(', ')}`);
      }
    }

    if (factors.entities.details.locations > 0) {
      reasons.push(`Mentions specific locations (${factors.entities.details.locations})`);
    }

    if (factors.content.details.hasUrgency) {
      reasons.push('Contains urgency indicators');
    }

    if (reasons.length === 0) {
      if (score > 0.5) {
        reasons.push('Multiple moderate indicators suggest prayer-worthy content');
      } else {
        reasons.push('Limited indicators of prayer-worthy content');
      }
    }

    return reasons.join('; ');
  }

  /**
   * Batch classify multiple articles
   */
  async batchClassify(articles) {
    const results = [];
    
    for (const article of articles) {
      try {
        const classification = await this.classifyPrayerWorthy(article);
        results.push({
          article: {
            title: article.title,
            url: article.link
          },
          classification,
          success: true
        });
      } catch (error) {
        results.push({
          article: {
            title: article.title,
            url: article.link
          },
          error: error.message,
          success: false
        });
      }
    }

    return results;
  }

  /**
   * Get classification statistics
   */
  getStats() {
    return {
      prayerWorthyThreshold: this.prayerWorthyThreshold,
      severityThresholds: this.severityThresholds,
      nlpServiceStatus: nlpService.getStatus()
    };
  }

  /**
   * Update classification thresholds
   */
  updateThresholds(thresholds) {
    if (thresholds.prayerWorthy) {
      this.prayerWorthyThreshold = thresholds.prayerWorthy;
    }
    
    if (thresholds.severity) {
      this.severityThresholds = { ...this.severityThresholds, ...thresholds.severity };
    }

    logger.info('Classification thresholds updated:', {
      prayerWorthyThreshold: this.prayerWorthyThreshold,
      severityThresholds: this.severityThresholds
    });
  }
}

module.exports = MLClassificationService;
