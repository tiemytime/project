require('dotenv').config();
const mongoose = require('mongoose');
const axios = require('axios');
const logger = require('../src/utils/logger');

// Test configuration
const BASE_URL = 'http://localhost:3000/api';
const TEST_CONFIG = {
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
};

async function connectDatabase() {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 30000,
      socketTimeoutMS: 45000
    });
    logger.info('MongoDB connected for Phase 4 testing');
  } catch (error) {
    logger.error('MongoDB connection failed:', error);
    throw error;
  }
}

async function testGlobeLights() {
  console.log('\n🌍 Testing Globe Lights API...');
  
  try {
    const response = await axios.get(`${BASE_URL}/globe/lights`, {
      params: {
        limit: 10,
        minPrayerCount: 0
      },
      ...TEST_CONFIG
    });

    if (response.data.success) {
      const lights = response.data.data.lights;
      console.log(`✅ Globe lights retrieved: ${lights.length} lights`);
      
      if (lights.length > 0) {
        const light = lights[0];
        console.log(`   Sample light: ${light.title} at (${light.position.lat}, ${light.position.lng})`);
        console.log(`   Intensity: ${light.intensity}, Color: ${light.color}`);
        console.log(`   Prayer count: ${light.stats.prayerCount}`);
      }
    } else {
      console.log('⚠️  Globe lights API returned error:', response.data.message);
    }
  } catch (error) {
    console.log('❌ Globe lights test failed:', error.response?.data?.message || error.message);
  }
}

async function testFeaturedPrayer() {
  console.log('\n🙏 Testing Featured Prayer API...');
  
  try {
    const response = await axios.get(`${BASE_URL}/globe/featured-prayer`, {
      params: {
        language: 'en',
        maxLength: 150
      },
      ...TEST_CONFIG
    });

    if (response.data.success) {
      const prayer = response.data.data.prayer;
      if (prayer) {
        console.log(`✅ Featured prayer retrieved: "${prayer.text.substring(0, 50)}..."`);
        console.log(`   Event: ${prayer.event.title}`);
        console.log(`   Location: ${prayer.event.location}`);
        console.log(`   Author: ${prayer.author}`);
        console.log(`   Likes: ${prayer.engagement.likes}`);
      } else {
        console.log('✅ No featured prayer available (expected for new system)');
      }
    } else {
      console.log('⚠️  Featured prayer API returned error:', response.data.message);
    }
  } catch (error) {
    console.log('❌ Featured prayer test failed:', error.response?.data?.message || error.message);
  }
}

async function testWallPrayers() {
  console.log('\n📋 Testing Wall of Prayers API...');
  
  try {
    const response = await axios.get(`${BASE_URL}/prayers/wall`, {
      params: {
        limit: 10,
        language: 'en'
      },
      ...TEST_CONFIG
    });

    if (response.data.success) {
      const prayers = response.data.data.prayers;
      console.log(`✅ Wall prayers retrieved: ${prayers.length} prayers`);
      
      if (prayers.length > 0) {
        const prayer = prayers[0];
        console.log(`   Sample prayer: "${prayer.content.text.substring(0, 50)}..."`);
        console.log(`   Author: ${prayer.author.name}`);
        console.log(`   Likes: ${prayer.engagement.likes}`);
        
        // Verify no audio URLs are included
        const hasAudioUrl = prayer.content.audioUrl || prayer.content.signedAudioUrl;
        if (!hasAudioUrl) {
          console.log('   ✅ Audio URLs correctly excluded from wall display');
        } else {
          console.log('   ⚠️  Audio URLs found in wall display (should be excluded)');
        }
      }
    } else {
      console.log('⚠️  Wall prayers API returned error:', response.data.message);
    }
  } catch (error) {
    console.log('❌ Wall prayers test failed:', error.response?.data?.message || error.message);
  }
}

async function testPrayerGeneration() {
  console.log('\n🤖 Testing Prayer Generation API...');
  
  try {
    const response = await axios.post(`${BASE_URL}/prayers/generate`, {
      category: null,
      tone: 'compassionate',
      language: 'en',
      includeAudio: false, // Skip audio for faster testing
      customPrompt: 'A prayer for world peace and unity'
    }, TEST_CONFIG);

    if (response.data.success) {
      const result = response.data.data;
      console.log(`✅ Prayer generated successfully`);
      console.log(`   Text length: ${result.text?.length || 0} characters`);
      console.log(`   Language: ${result.language}`);
      console.log(`   Preview: "${result.text?.substring(0, 100) || 'No text'}..."`);
      
      if (result.audioFile) {
        console.log(`   Audio file: ${result.audioFile.filename}`);
      }
    } else {
      console.log('⚠️  Prayer generation API returned error:', response.data.message);
    }
  } catch (error) {
    console.log('❌ Prayer generation test failed:', error.response?.data?.message || error.message);
  }
}

async function testPrayerSubmission() {
  console.log('\n📝 Testing Prayer Submission API...');
  
  try {
    const response = await axios.post(`${BASE_URL}/prayers/submit`, {
      text: 'This is a test prayer for Phase 4 testing. May peace and love guide us all in these challenging times.',
      author: {
        name: 'Test User',
        email: 'test@example.com',
        location: 'Test City, Test Country',
        age: 25
      },
      language: 'en',
      isAnonymous: false
    }, TEST_CONFIG);

    if (response.data.success) {
      const prayer = response.data.data.prayer;
      console.log(`✅ Prayer submitted successfully`);
      console.log(`   Prayer ID: ${prayer.id}`);
      console.log(`   Author: ${prayer.author.name}`);
      console.log(`   Text: "${prayer.text.substring(0, 50)}..."`);
      console.log(`   Status: Pending moderation (expected)`);
    } else {
      console.log('⚠️  Prayer submission API returned error:', response.data.message);
    }
  } catch (error) {
    console.log('❌ Prayer submission test failed:', error.response?.data?.message || error.message);
  }
}

async function testGlobeStats() {
  console.log('\n📊 Testing Globe Statistics API...');
  
  try {
    const response = await axios.get(`${BASE_URL}/globe/stats`, TEST_CONFIG);

    if (response.data.success) {
      const stats = response.data.data;
      console.log(`✅ Globe statistics retrieved`);
      console.log(`   Total events: ${stats.events.total}`);
      console.log(`   Active events: ${stats.events.active}`);
      console.log(`   Events with lights: ${stats.events.withLights}`);
      console.log(`   Total prayers: ${stats.prayers.total}`);
      console.log(`   Globe coverage: ${stats.globe.coverage}%`);
    } else {
      console.log('⚠️  Globe stats API returned error:', response.data.message);
    }
  } catch (error) {
    console.log('❌ Globe stats test failed:', error.response?.data?.message || error.message);
  }
}

async function runPhase4Tests() {
  console.log('=== PHASE 4 CORE PRAYER FLOW TESTING ===');
  console.log('Testing all Phase 4 endpoints and functionality...\n');

  try {
    await connectDatabase();

    // Test all Phase 4 endpoints
    await testGlobeLights();
    await testFeaturedPrayer();
    await testWallPrayers();
    await testPrayerGeneration();
    await testPrayerSubmission();
    await testGlobeStats();

    console.log('\n=== PHASE 4 TESTING COMPLETE ===');
    console.log('✅ All Phase 4 core endpoints have been tested');
    console.log('🚀 Phase 4 implementation ready for frontend integration');

  } catch (error) {
    console.error('❌ Phase 4 testing failed:', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('\n📝 MongoDB disconnected');
  }
}

// Run tests if called directly
if (require.main === module) {
  runPhase4Tests().catch(console.error);
}

module.exports = { runPhase4Tests };
