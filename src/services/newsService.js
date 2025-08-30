const axios = require('axios');
const { getAPIConfig, isServiceAvailable } = require('../config/external-apis');
const logger = require('../utils/logger');
const { retryWithBackoff } = require('../utils/helpers');
const ApiError = require('../utils/ApiError');

class NewsService {
  constructor() {
    this.newsdataConfig = getAPIConfig('newsdata');
    this.gnewsConfig = getAPIConfig('gnews');
    
    // Create clients for both services
    this.newsdataClient = axios.create({
      baseURL: this.newsdataConfig.baseURL,
      timeout: this.newsdataConfig.timeout,
      params: {
        apikey: this.newsdataConfig.apiKey
      }
    });

    this.gnewsClient = axios.create({
      baseURL: this.gnewsConfig.baseURL,
      timeout: this.gnewsConfig.timeout,
      params: {
        token: this.gnewsConfig.apiKey
      }
    });
  }

  /**
   * Fetch latest news from primary source (NewsData.io)
   * @param {Object} options - Fetch options
   * @returns {Promise<Array>} - Array of news articles
   */
  async fetchLatestNews(options = {}) {
    const {
      category = null,
      country = null,
      language = 'en',
      size = 50,
      page = null
    } = options;

    try {
      const params = {
        language: language,
        size: size
      };

      if (category) params.category = category;
      if (country) params.country = country;
      if (page) params.page = page;

      const response = await retryWithBackoff(async () => {
        return await this.newsdataClient.get('/news', { params });
      }, this.newsdataConfig.retries);

      const articles = this.normalizeNewsdataArticles(response.data.results || []);
      
      logger.info('News fetched successfully from NewsData.io', {
        count: articles.length,
        category,
        country,
        language
      });

      return articles;
    } catch (error) {
      logger.warn('NewsData.io fetch failed, trying backup service:', error.message);
      return await this.fetchLatestNewsBackup(options);
    }
  }

  /**
   * Fetch news from backup source (GNews)
   * @param {Object} options - Fetch options
   * @returns {Promise<Array>} - Array of news articles
   */
  async fetchLatestNewsBackup(options = {}) {
    if (!isServiceAvailable('gnews')) {
      throw ApiError.serviceUnavailable('News service unavailable');
    }

    const {
      category = null,
      country = null,
      language = 'en',
      size = 50
    } = options;

    try {
      const params = {
        lang: language,
        max: Math.min(size, 100), // GNews max is 100
        sortby: 'publishedAt'
      };

      if (category) params.category = category;
      if (country) params.country = country;

      const response = await retryWithBackoff(async () => {
        return await this.gnewsClient.get('/top-headlines', { params });
      }, this.gnewsConfig.retries);

      const articles = this.normalizeGnewsArticles(response.data.articles || []);
      
      logger.info('News fetched successfully from GNews (backup)', {
        count: articles.length,
        category,
        country,
        language
      });

      return articles;
    } catch (error) {
      logger.error('Both news services failed:', error.message);
      throw ApiError.badGateway('News services unavailable');
    }
  }

  /**
   * Search news articles
   * @param {string} query - Search query
   * @param {Object} options - Search options
   * @returns {Promise<Array>} - Array of matching articles
   */
  async searchNews(query, options = {}) {
    const {
      language = 'en',
      size = 20,
      from_date = null,
      to_date = null
    } = options;

    try {
      const params = {
        q: query,
        language: language,
        size: size
      };

      if (from_date) params.from_date = from_date;
      if (to_date) params.to_date = to_date;

      const response = await retryWithBackoff(async () => {
        return await this.newsdataClient.get('/news', { params });
      }, this.newsdataConfig.retries);

      const articles = this.normalizeNewsdataArticles(response.data.results || []);
      
      logger.info('News search completed', {
        query,
        count: articles.length,
        language
      });

      return articles;
    } catch (error) {
      logger.error('News search failed:', error.message);
      throw ApiError.badGateway('News search service unavailable');
    }
  }

  /**
   * Normalize NewsData.io articles to standard format
   * @param {Array} articles - Raw articles from NewsData.io
   * @returns {Array} - Normalized articles
   */
  normalizeNewsdataArticles(articles) {
    return articles.map(article => ({
      id: article.article_id,
      title: article.title,
      description: article.description || article.content,
      content: article.content,
      url: article.link,
      imageUrl: article.image_url,
      videoUrl: article.video_url,
      publishedAt: new Date(article.pubDate),
      source: {
        name: article.source_id,
        url: article.source_url,
        provider: 'newsdata'
      },
      category: article.category?.[0] || 'general',
      country: article.country?.[0] || null,
      language: article.language,
      keywords: article.keywords || [],
      sentiment: article.sentiment || null,
      duplicate: article.duplicate || false
    }));
  }

  /**
   * Normalize GNews articles to standard format
   * @param {Array} articles - Raw articles from GNews
   * @returns {Array} - Normalized articles
   */
  normalizeGnewsArticles(articles) {
    return articles.map((article, index) => ({
      id: `gnews_${Date.now()}_${index}`,
      title: article.title,
      description: article.description,
      content: article.content,
      url: article.url,
      imageUrl: article.image,
      videoUrl: null,
      publishedAt: new Date(article.publishedAt),
      source: {
        name: article.source.name,
        url: article.source.url,
        provider: 'gnews'
      },
      category: 'general',
      country: null,
      language: 'en',
      keywords: [],
      sentiment: null,
      duplicate: false
    }));
  }

  /**
   * Check if news services are available
   * @returns {Promise<Object>} - Service availability status
   */
  async checkAvailability() {
    const status = {
      primary: false,
      backup: false,
      available: false
    };

    // Check NewsData.io
    try {
      await this.newsdataClient.get('/news', {
        params: { size: 1 },
        timeout: 5000
      });
      status.primary = true;
    } catch (error) {
      logger.warn('NewsData.io unavailable:', error.message);
    }

    // Check GNews
    if (isServiceAvailable('gnews')) {
      try {
        await this.gnewsClient.get('/top-headlines', {
          params: { max: 1 },
          timeout: 5000
        });
        status.backup = true;
      } catch (error) {
        logger.warn('GNews unavailable:', error.message);
      }
    }

    status.available = status.primary || status.backup;
    return status;
  }
}

module.exports = new NewsService();
