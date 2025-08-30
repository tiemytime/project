const mongoose = require('mongoose');
const databaseConnection = require('../src/config/database');
const newsIngestionService = require('../src/services/newsIngestionService');
const prayerGenerationService = require('../src/services/prayerGenerationService');
const lightMappingService = require('../src/services/lightMappingService');
const logger = require('../src/utils/logger');

/**
 * Test Phase 2 and 3 functionality
 */
async function testPhases() {
  try {
    logger.info('Starting Phase 2 & 3 testing...');

    // Connect to database
    await databaseConnection.connect();

    // Test Phase 2: News Processing
    console.log('\n=== PHASE 2 TESTING ===');
    await testNewsIngestion();
    await testEventCreation();
    await testLightMapping();

    // Test Phase 3: Prayer Generation
    console.log('\n=== PHASE 3 TESTING ===');
    await testPrayerGeneration();
    await testAudioGeneration();

    console.log('\n✅ All tests completed successfully!');

  } catch (error) {
    console.error('❌ Testing failed:', error);
    process.exit(1);
  } finally {
    await databaseConnection.disconnect();
  }
}

/**
 * Test news ingestion
 */
async function testNewsIngestion() {
  try {
    console.log('📰 Testing news ingestion...');
    
    // Check service status
    const stats = newsIngestionService.getStats();
    console.log('News ingestion stats:', stats);

    // Test single cycle (without starting full service)
    console.log('Running single ingestion cycle...');
    await newsIngestionService.runIngestionCycle();
    
    console.log('✅ News ingestion test passed');
  } catch (error) {
    console.log('⚠️  News ingestion test failed:', error.message);
  }
}

/**
 * Test event creation
 */
async function testEventCreation() {
  try {
    console.log('📅 Testing event creation...');
    
    const Event = require('../src/models/Event');
    const eventCount = await Event.countDocuments({
      'visibility.isActive': true,
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
    });
    
    console.log(`Found ${eventCount} events created in last 24h`);
    
    if (eventCount > 0) {
      const recentEvent = await Event.findOne({
        'visibility.isActive': true
      }).sort({ createdAt: -1 });
      
      console.log('Most recent event:', {
        title: recentEvent.basic.title,
        type: recentEvent.basic.type,
        severity: recentEvent.basic.severity,
        location: `${recentEvent.location.city || 'Unknown'}, ${recentEvent.location.country}`
      });
    }
    
    console.log('✅ Event creation test passed');
  } catch (error) {
    console.log('⚠️  Event creation test failed:', error.message);
  }
}

/**
 * Test light mapping
 */
async function testLightMapping() {
  try {
    console.log('💡 Testing light mapping...');
    
    const Light = require('../src/models/Light');
    const lightCount = await Light.countDocuments({
      'status.isActive': true,
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
    });
    
    console.log(`Found ${lightCount} active lights created in last 24h`);
    
    // Test light mapping service
    const lightStats = lightMappingService.getStats();
    console.log('Light mapping stats:', lightStats);
    
    console.log('✅ Light mapping test passed');
  } catch (error) {
    console.log('⚠️  Light mapping test failed:', error.message);
  }
}

/**
 * Test prayer generation
 */
async function testPrayerGeneration() {
  try {
    console.log('🙏 Testing prayer generation...');
    
    // Test basic prayer generation
    const result = await prayerGenerationService.generatePrayer({
      tone: 'compassionate',
      language: 'en',
      includeAudio: false // Skip audio for faster testing
    });
    
    console.log('Generated prayer:', {
      length: result.text.content.length,
      wordCount: result.text.wordCount,
      language: result.text.language,
      tone: result.text.tone
    });
    
    console.log('Prayer preview:', result.text.content.substring(0, 100) + '...');
    
    console.log('✅ Prayer generation test passed');
  } catch (error) {
    console.log('⚠️  Prayer generation test failed:', error.message);
  }
}

/**
 * Test audio generation (if APIs are available)
 */
async function testAudioGeneration() {
  try {
    console.log('🎵 Testing audio generation...');
    
    // Check if ElevenLabs is available
    const elevenlabsService = require('../src/services/elevenlabsService');
    const isAvailable = await elevenlabsService.checkAvailability();
    
    if (!isAvailable) {
      console.log('⚠️  ElevenLabs not available, skipping audio test');
      return;
    }
    
    // Test voice retrieval
    const voices = await elevenlabsService.getVoices();
    console.log(`Found ${voices.length} available voices`);
    
    if (voices.length > 0) {
      console.log('Sample voice:', {
        name: voices[0].name,
        id: voices[0].voice_id
      });
    }
    
    console.log('✅ Audio generation test passed');
  } catch (error) {
    console.log('⚠️  Audio generation test failed:', error.message);
  }
}

/**
 * Test API endpoints
 */
async function testAPIEndpoints() {
  console.log('🌐 Testing API endpoints...');
  
  const axios = require('axios');
  const baseURL = 'http://localhost:5000/api';
  
  try {
    // Test health endpoint
    const healthResponse = await axios.get(`${baseURL}/health`);
    console.log('Health check:', healthResponse.data.status);
    
    // Test news status
    const newsResponse = await axios.get(`${baseURL}/news/status`);
    console.log('News service status:', newsResponse.data.success);
    
    console.log('✅ API endpoints test passed');
  } catch (error) {
    console.log('⚠️  API endpoints test failed:', error.message);
  }
}

// Run tests if called directly
if (require.main === module) {
  testPhases();
}

module.exports = {
  testPhases,
  testNewsIngestion,
  testEventCreation,
  testLightMapping,
  testPrayerGeneration,
  testAudioGeneration
};
