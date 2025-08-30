const axios = require('axios');
const logger = require('../utils/logger');
const { retryWithBackoff } = require('../utils/helpers');

/**
 * NLP Service for Named Entity Recognition and text processing
 * Uses spaCy NLP pipeline via REST API or local processing
 */
class NLPService {
  constructor() {
    this.spacyEndpoint = process.env.SPACY_API_URL || 'http://localhost:8000';
    this.isAvailable = false;
    this.lastHealthCheck = null;
  }

  /**
   * Initialize NLP service and check availability
   */
  async initialize() {
    try {
      await this.checkHealth();
      logger.info('NLP Service initialized successfully');
    } catch (error) {
      logger.warn('NLP Service not available, using fallback methods:', error.message);
    }
  }

  /**
   * Check if spaCy service is available
   */
  async checkHealth() {
    try {
      const response = await axios.get(`${this.spacyEndpoint}/health`, {
        timeout: 5000
      });
      
      this.isAvailable = response.status === 200;
      this.lastHealthCheck = new Date();
      
      return this.isAvailable;
    } catch (error) {
      this.isAvailable = false;
      this.lastHealthCheck = new Date();
      throw error;
    }
  }

  /**
   * Extract named entities from text
   */
  async extractEntities(text) {
    if (!text || typeof text !== 'string') {
      return { entities: [], locations: [], persons: [], organizations: [] };
    }

    try {
      if (this.isAvailable) {
        return await this.extractEntitiesWithSpacy(text);
      } else {
        return await this.extractEntitiesFallback(text);
      }
    } catch (error) {
      logger.warn('Entity extraction failed, using fallback:', error.message);
      return await this.extractEntitiesFallback(text);
    }
  }

  /**
   * Extract entities using spaCy NLP service
   */
  async extractEntitiesWithSpacy(text) {
    try {
      const response = await retryWithBackoff(async () => {
        return await axios.post(`${this.spacyEndpoint}/extract-entities`, {
          text: text.substring(0, 5000) // Limit text length
        }, {
          timeout: 10000,
          headers: {
            'Content-Type': 'application/json'
          }
        });
      }, 2, 1000);

      const entities = response.data.entities || [];
      
      // Categorize entities
      const categorized = {
        entities: entities,
        locations: entities.filter(e => ['GPE', 'LOC'].includes(e.label)),
        persons: entities.filter(e => e.label === 'PERSON'),
        organizations: entities.filter(e => e.label === 'ORG'),
        dates: entities.filter(e => e.label === 'DATE'),
        events: entities.filter(e => e.label === 'EVENT')
      };

      logger.debug('Extracted entities with spaCy:', {
        totalEntities: entities.length,
        locations: categorized.locations.length,
        persons: categorized.persons.length,
        organizations: categorized.organizations.length
      });

      return categorized;

    } catch (error) {
      logger.error('spaCy entity extraction failed:', error.message);
      throw error;
    }
  }

  /**
   * Fallback entity extraction using regex patterns
   */
  async extractEntitiesFallback(text) {
    const entities = [];
    const locations = [];
    const persons = [];
    const organizations = [];

    // Location patterns
    const locationPatterns = [
      // City, Country format
      /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*),\s*([A-Z][a-z]+)\b/g,
      // Country names
      /\b(United States|United Kingdom|Saudi Arabia|South Africa|New Zealand|North Korea|South Korea)\b/g,
      // Major cities
      /\b(New York|Los Angeles|London|Paris|Tokyo|Beijing|Mumbai|Sydney|Toronto|Berlin|Moscow|Cairo|Lagos|São Paulo)\b/g
    ];

    locationPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const location = {
          text: match[0],
          start: match.index,
          end: match.index + match[0].length,
          label: 'GPE',
          confidence: 0.7
        };
        entities.push(location);
        locations.push(location);
      }
    });

    // Person name patterns (basic)
    const personPattern = /\b([A-Z][a-z]+\s+[A-Z][a-z]+)\b/g;
    let match;
    while ((match = personPattern.exec(text)) !== null) {
      // Filter out common non-person phrases
      const commonPhrases = ['United States', 'United Kingdom', 'New York', 'Los Angeles'];
      if (!commonPhrases.includes(match[1])) {
        const person = {
          text: match[1],
          start: match.index,
          end: match.index + match[1].length,
          label: 'PERSON',
          confidence: 0.5
        };
        entities.push(person);
        persons.push(person);
      }
    }

    // Organization patterns
    const orgPatterns = [
      /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:Corporation|Corp|Company|Co|Inc|Ltd|Organization|Org|Agency|Department|Ministry|University|Hospital|School))\b/g,
      /\b(UN|WHO|NATO|EU|FBI|CIA|NASA|BBC|CNN|Reuters)\b/g
    ];

    orgPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const org = {
          text: match[0],
          start: match.index,
          end: match.index + match[0].length,
          label: 'ORG',
          confidence: 0.6
        };
        entities.push(org);
        organizations.push(org);
      }
    });

    logger.debug('Extracted entities with fallback:', {
      totalEntities: entities.length,
      locations: locations.length,
      persons: persons.length,
      organizations: organizations.length
    });

    return {
      entities,
      locations,
      persons,
      organizations,
      dates: [],
      events: []
    };
  }

  /**
   * Extract location information specifically
   */
  async extractLocations(text) {
    const entities = await this.extractEntities(text);
    return entities.locations.map(loc => ({
      name: loc.text,
      confidence: loc.confidence || 0.5,
      position: {
        start: loc.start,
        end: loc.end
      }
    }));
  }

  /**
   * Analyze text sentiment (basic implementation)
   */
  async analyzeSentiment(text) {
    if (!text || typeof text !== 'string') {
      return { sentiment: 'neutral', score: 0, confidence: 0 };
    }

    try {
      if (this.isAvailable) {
        return await this.analyzeSentimentWithSpacy(text);
      } else {
        return await this.analyzeSentimentFallback(text);
      }
    } catch (error) {
      logger.warn('Sentiment analysis failed, using fallback:', error.message);
      return await this.analyzeSentimentFallback(text);
    }
  }

  /**
   * Analyze sentiment using spaCy service
   */
  async analyzeSentimentWithSpacy(text) {
    try {
      const response = await axios.post(`${this.spacyEndpoint}/analyze-sentiment`, {
        text: text.substring(0, 2000)
      }, {
        timeout: 5000,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      return response.data;
    } catch (error) {
      logger.error('spaCy sentiment analysis failed:', error.message);
      throw error;
    }
  }

  /**
   * Fallback sentiment analysis using keyword matching
   */
  async analyzeSentimentFallback(text) {
    const lowerText = text.toLowerCase();
    
    const positiveWords = [
      'good', 'great', 'excellent', 'amazing', 'wonderful', 'fantastic', 'positive',
      'happy', 'joy', 'success', 'victory', 'achievement', 'celebration', 'hope'
    ];
    
    const negativeWords = [
      'bad', 'terrible', 'awful', 'horrible', 'disaster', 'crisis', 'emergency',
      'death', 'killed', 'injured', 'destroyed', 'damage', 'loss', 'tragedy',
      'attack', 'war', 'conflict', 'violence', 'threat', 'danger', 'fear'
    ];

    let positiveScore = 0;
    let negativeScore = 0;

    positiveWords.forEach(word => {
      const matches = (lowerText.match(new RegExp(word, 'g')) || []).length;
      positiveScore += matches;
    });

    negativeWords.forEach(word => {
      const matches = (lowerText.match(new RegExp(word, 'g')) || []).length;
      negativeScore += matches;
    });

    const totalScore = positiveScore + negativeScore;
    let sentiment = 'neutral';
    let score = 0;
    let confidence = 0.3; // Low confidence for fallback method

    if (totalScore > 0) {
      score = (positiveScore - negativeScore) / totalScore;
      confidence = Math.min(0.7, totalScore / 10); // Increase confidence with more matches
      
      if (score > 0.2) {
        sentiment = 'positive';
      } else if (score < -0.2) {
        sentiment = 'negative';
      }
    }

    return {
      sentiment,
      score,
      confidence,
      details: {
        positiveWords: positiveScore,
        negativeWords: negativeScore
      }
    };
  }

  /**
   * Extract keywords from text
   */
  async extractKeywords(text, maxKeywords = 10) {
    if (!text || typeof text !== 'string') {
      return [];
    }

    try {
      if (this.isAvailable) {
        return await this.extractKeywordsWithSpacy(text, maxKeywords);
      } else {
        return await this.extractKeywordsFallback(text, maxKeywords);
      }
    } catch (error) {
      logger.warn('Keyword extraction failed, using fallback:', error.message);
      return await this.extractKeywordsFallback(text, maxKeywords);
    }
  }

  /**
   * Extract keywords using spaCy service
   */
  async extractKeywordsWithSpacy(text, maxKeywords) {
    try {
      const response = await axios.post(`${this.spacyEndpoint}/extract-keywords`, {
        text: text.substring(0, 3000),
        max_keywords: maxKeywords
      }, {
        timeout: 8000,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      return response.data.keywords || [];
    } catch (error) {
      logger.error('spaCy keyword extraction failed:', error.message);
      throw error;
    }
  }

  /**
   * Fallback keyword extraction using frequency analysis
   */
  async extractKeywordsFallback(text, maxKeywords) {
    // Simple keyword extraction based on word frequency
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 3);

    // Common stop words to filter out
    const stopWords = new Set([
      'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had',
      'her', 'was', 'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his',
      'how', 'its', 'may', 'new', 'now', 'old', 'see', 'two', 'who', 'boy',
      'did', 'man', 'men', 'put', 'say', 'she', 'too', 'use', 'way', 'will',
      'with', 'have', 'this', 'that', 'they', 'from', 'been', 'said', 'each',
      'which', 'their', 'time', 'would', 'there', 'could', 'other', 'after',
      'first', 'well', 'water', 'been', 'call', 'who', 'oil', 'sit', 'now',
      'find', 'long', 'down', 'day', 'did', 'get', 'come', 'made', 'may', 'part'
    ]);

    // Count word frequencies
    const wordCount = {};
    words.forEach(word => {
      if (!stopWords.has(word)) {
        wordCount[word] = (wordCount[word] || 0) + 1;
      }
    });

    // Sort by frequency and return top keywords
    const keywords = Object.entries(wordCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, maxKeywords)
      .map(([word, count]) => ({
        text: word,
        score: count / words.length,
        frequency: count
      }));

    return keywords;
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      isAvailable: this.isAvailable,
      lastHealthCheck: this.lastHealthCheck,
      endpoint: this.spacyEndpoint
    };
  }
}

module.exports = new NLPService();
