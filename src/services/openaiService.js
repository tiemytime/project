const axios = require('axios');
const { getAPIConfig } = require('../config/external-apis');
const logger = require('../utils/logger');
const { retryWithBackoff } = require('../utils/helpers');
const ApiError = require('../utils/ApiError');

class OpenAIService {
  constructor() {
    this.config = getAPIConfig('openai');
    this.client = axios.create({
      baseURL: this.config.baseURL,
      timeout: this.config.timeout,
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
  }

  /**
   * Generate prayer text for an event
   * @param {Object} eventData - Event information
   * @param {Object} options - Generation options
   * @returns {Promise<Object>} - Generated prayer
   */
  async generatePrayer(eventData, options = {}) {
    try {
      const prompt = this.createPrayerPrompt(eventData, options);
      
      const response = await retryWithBackoff(async () => {
        return await this.client.post('/chat/completions', {
          model: this.config.model,
          messages: [
            {
              role: 'system',
              content: 'You are a compassionate AI that generates heartfelt, inclusive prayers for global events. Create prayers that are respectful of all faiths and cultures, focusing on hope, healing, and unity.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          max_tokens: this.config.maxTokens,
          temperature: this.config.temperature,
          presence_penalty: 0.1,
          frequency_penalty: 0.1
        });
      }, this.config.retries);

      const generatedText = response.data.choices[0].message.content.trim();
      
      logger.info('Prayer generated successfully', {
        eventId: eventData.id,
        eventTitle: eventData.title,
        prayerLength: generatedText.length,
        model: this.config.model
      });

      return {
        content: generatedText,
        text: generatedText,
        model: this.config.model,
        prompt: prompt,
        metadata: {
          tokens: response.data.usage?.total_tokens || 0,
          generatedAt: new Date().toISOString()
        }
      };
    } catch (error) {
      logger.error('Prayer generation failed:', {
        error: error.message,
        eventId: eventData?.id || 'unknown',
        eventTitle: eventData?.title || 'unknown'
      });

      if (error.response?.status === 429) {
        throw ApiError.tooManyRequests('OpenAI rate limit exceeded');
      } else if (error.response?.status === 401) {
        throw ApiError.unauthorized('Invalid OpenAI API key');
      } else {
        throw ApiError.badGateway('Prayer generation service unavailable');
      }
    }
  }

  /**
   * Create prayer prompt based on event data
   * @param {Object} eventData - Event information
   * @param {Object} options - Generation options
   * @returns {string} - Prayer prompt
   */
  createPrayerPrompt(eventData, options = {}) {
    const { title, description, location, category, severity } = eventData || {};
    const { tone = 'hopeful', length = 'medium' } = options;

    let prompt = `Generate a ${tone} prayer for the following event:\n\n`;
    prompt += `Event: ${title || 'Global Peace Initiative'}\n`;
    prompt += `Location: ${location?.city || location?.country || 'Global'}\n`;
    
    if (description) {
      prompt += `Details: ${description}\n`;
    }
    
    if (category) {
      prompt += `Category: ${category}\n`;
    }

    prompt += `\nPlease create a ${length}-length prayer that:\n`;
    prompt += `- Is inclusive and respectful of all faiths\n`;
    prompt += `- Focuses on hope, healing, and unity\n`;
    prompt += `- Is appropriate for the event's severity level: ${severity}\n`;
    prompt += `- Avoids specific religious terminology\n`;
    prompt += `- Is between 50-200 words\n`;
    prompt += `- Ends with a universal blessing\n\n`;
    prompt += `Prayer:`;

    return prompt;
  }

  /**
   * Check if OpenAI service is available
   * @returns {Promise<boolean>} - Service availability
   */
  async isAvailable() {
    try {
      await this.client.get('/models', {
        timeout: 5000
      });
      return true;
    } catch (error) {
      logger.warn('OpenAI service unavailable:', error.message);
      return false;
    }
  }
}

module.exports = OpenAIService;
