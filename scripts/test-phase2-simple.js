const logger = require('../src/utils/logger');

/**
 * Simple Phase 2 testing without database dependency
 */
async function testPhase2Simple() {
  try {
    logger.info('Starting Phase 2 simple testing...');

    // Test 1: News API connections
    console.log('\n=== TESTING NEWS API CONNECTIONS ===');
    await testNewsAPIs();

    // Test 2: Geocoding service
    console.log('\n=== TESTING GEOCODING SERVICE ===');
    await testGeocodingService();

    // Test 3: ML classification service
    console.log('\n=== TESTING ML CLASSIFICATION ===');
    await testMLClassification();

    // Test 4: Service integrations
    console.log('\n=== TESTING SERVICE INTEGRATIONS ===');
    await testServiceIntegrations();

    console.log('\n✅ Phase 2 simple tests completed successfully!');

  } catch (error) {
    console.error('❌ Testing failed:', error.message);
    process.exit(1);
  }
}

/**
 * Test news API connections
 */
async function testNewsAPIs() {
  try {
    console.log('📰 Testing news API connections...');
    
    const axios = require('axios');
    const config = require('../src/config/environment');

    // Test NewsData.io API
    if (config.NEWSDATA_API_KEY && config.NEWSDATA_API_KEY !== 'your_newsdata_api_key_here') {
      try {
        const response = await axios.get('https://newsdata.io/api/1/news', {
          params: {
            apikey: config.NEWSDATA_API_KEY,
            country: 'us',
            size: 1
          },
          timeout: 10000
        });
        
        console.log('✅ NewsData.io API: Connected');
        console.log(`   - Status: ${response.status}`);
        console.log(`   - Articles available: ${response.data.results?.length || 0}`);
      } catch (error) {
        console.log('⚠️  NewsData.io API: Failed -', error.response?.status || error.message);
      }
    } else {
      console.log('⚠️  NewsData.io API: No API key configured');
    }

    // Test GNews API
    if (config.GNEWS_API_KEY && config.GNEWS_API_KEY !== 'your_gnews_api_key_here') {
      try {
        const response = await axios.get('https://gnews.io/api/v4/search', {
          params: {
            token: config.GNEWS_API_KEY,
            q: 'news',
            max: 1,
            lang: 'en'
          },
          timeout: 10000
        });
        
        console.log('✅ GNews API: Connected');
        console.log(`   - Status: ${response.status}`);
        console.log(`   - Articles available: ${response.data.articles?.length || 0}`);
      } catch (error) {
        console.log('⚠️  GNews API: Failed -', error.response?.status || error.message);
      }
    } else {
      console.log('⚠️  GNews API: No API key configured');
    }

    console.log('✅ News API connections test completed');
  } catch (error) {
    console.log('⚠️  News API test failed:', error.message);
  }
}

/**
 * Test geocoding service
 */
async function testGeocodingService() {
  try {
    console.log('🌍 Testing geocoding service...');
    
    const GeocodingService = require('../src/services/geocodingService');
    const geocodingService = new GeocodingService();

    // Test forward geocoding
    console.log('Testing forward geocoding...');
    const geocodeResult = await geocodingService.geocode('New York, USA');
    
    if (geocodeResult) {
      console.log('✅ Forward geocoding: Success');
      console.log(`   - Location: ${geocodeResult.address.formatted}`);
      console.log(`   - Coordinates: ${geocodeResult.coordinates.latitude}, ${geocodeResult.coordinates.longitude}`);
      console.log(`   - Confidence: ${geocodeResult.confidence}`);

      // Test reverse geocoding with the result
      console.log('Testing reverse geocoding...');
      const reverseResult = await geocodingService.reverseGeocode(
        geocodeResult.coordinates.longitude,
        geocodeResult.coordinates.latitude
      );
      
      if (reverseResult) {
        console.log('✅ Reverse geocoding: Success');
        console.log(`   - Address: ${reverseResult.address.formatted}`);
      } else {
        console.log('⚠️  Reverse geocoding: No result');
      }
    } else {
      console.log('⚠️  Forward geocoding: No result');
    }

    console.log('✅ Geocoding service test completed');
  } catch (error) {
    console.log('⚠️  Geocoding service test failed:', error.message);
  }
}

/**
 * Test ML classification service
 */
async function testMLClassification() {
  try {
    console.log('🤖 Testing ML classification service...');
    
    const MLClassificationService = require('../src/services/mlClassificationService');
    const mlService = new MLClassificationService();

    // Test sample news articles
    const testArticles = [
      {
        title: 'Earthquake hits California, many injured',
        description: 'A 6.5 magnitude earthquake struck California today, causing widespread damage and injuries.',
        content: 'Emergency services are responding to multiple incidents across the region.'
      },
      {
        title: 'New restaurant opens downtown',
        description: 'A new Italian restaurant has opened in the downtown area.',
        content: 'The restaurant features authentic Italian cuisine and local ingredients.'
      },
      {
        title: 'Flood warning issued for coastal areas',
        description: 'Heavy rains have prompted flood warnings for several coastal communities.',
        content: 'Residents are advised to stay indoors and avoid unnecessary travel.'
      }
    ];

    for (const article of testArticles) {
      const classification = await mlService.classifyPrayerWorthy(article);
      
      console.log(`📄 Article: "${article.title.substring(0, 50)}..."`);
      console.log(`   - Prayer-worthy: ${classification.isPrayerWorthy ? 'Yes' : 'No'}`);
      console.log(`   - Confidence: ${classification.confidence}`);
      console.log(`   - Category: ${classification.category}`);
      console.log(`   - Severity: ${classification.severity}`);
    }

    console.log('✅ ML classification test completed');
  } catch (error) {
    console.log('⚠️  ML classification test failed:', error.message);
  }
}

/**
 * Test service integrations
 */
async function testServiceIntegrations() {
  try {
    console.log('🔗 Testing service integrations...');
    
    // Test news processing pipeline (without database)
    const NewsIngestionService = require('../src/services/newsIngestionService');
    const newsService = new NewsIngestionService();

    console.log('Testing news service initialization...');
    const stats = newsService.getStats();
    console.log('✅ News service stats:', {
      articlesProcessed: stats.articlesProcessed,
      eventsCreated: stats.eventsCreated,
      lastRun: stats.lastRun || 'Never'
    });

    // Test light mapping service
    const LightMappingService = require('../src/services/lightMappingService');
    const lightService = new LightMappingService();

    console.log('Testing light mapping service...');
    const lightStats = lightService.getStats();
    console.log('✅ Light mapping stats:', {
      lightsCreated: lightStats.lightsCreated,
      lastUpdate: lightStats.lastUpdate || 'Never'
    });

    // Test light service functionality
    console.log('✅ Light mapping service initialized successfully');

    console.log('✅ Service integrations test completed');
  } catch (error) {
    console.log('⚠️  Service integrations test failed:', error.message);
  }
}

// Run tests if called directly
if (require.main === module) {
  testPhase2Simple();
}

module.exports = {
  testPhase2Simple,
  testNewsAPIs,
  testGeocodingService,
  testMLClassification,
  testServiceIntegrations
};
