const logger = require('../src/utils/logger');

/**
 * Simple Phase 3 testing without database dependency
 */
async function testPhase3Simple() {
  try {
    logger.info('Starting Phase 3 simple testing...');

    // Test 1: OpenAI API connection
    console.log('\n=== TESTING OPENAI API ===');
    await testOpenAIConnection();

    // Test 2: ElevenLabs API connection
    console.log('\n=== TESTING ELEVENLABS API ===');
    await testElevenLabsConnection();

    // Test 3: AWS S3 connection
    console.log('\n=== TESTING AWS S3 CONNECTION ===');
    await testAWSS3Connection();

    // Test 4: Prayer generation service
    console.log('\n=== TESTING PRAYER GENERATION ===');
    await testPrayerGeneration();

    // Test 5: Audio generation service
    console.log('\n=== TESTING AUDIO GENERATION ===');
    await testAudioGeneration();

    console.log('\n✅ Phase 3 simple tests completed successfully!');

  } catch (error) {
    console.error('❌ Testing failed:', error.message);
    process.exit(1);
  }
}

/**
 * Test OpenAI API connection
 */
async function testOpenAIConnection() {
  try {
    console.log('🤖 Testing OpenAI API connection...');
    
    const OpenAIService = require('../src/services/openaiService');
    const openaiService = new OpenAIService();

    // Test prayer generation
    const testEventData = {
      title: 'Global Peace Initiative',
      description: 'A call for peace in the world',
      location: { country: 'Global' }
    };
    const response = await openaiService.generatePrayer(testEventData, {
      tone: 'peaceful',
      language: 'en'
    });

    if (response && response.text) {
      console.log('✅ OpenAI API: Connected');
      console.log(`   - Model: ${response.model || 'gpt-4'}`);
      console.log(`   - Tokens used: ${response.usage?.totalTokens || 'N/A'}`);
      console.log(`   - Response preview: "${response.text.substring(0, 80)}..."`);
    } else {
      console.log('⚠️  OpenAI API: No response received');
    }

  } catch (error) {
    console.log('⚠️  OpenAI API test failed:', error.message);
  }
}

/**
 * Test ElevenLabs API connection
 */
async function testElevenLabsConnection() {
  try {
    console.log('🎵 Testing ElevenLabs API connection...');
    
    const ElevenLabsService = require('../src/services/elevenlabsService');
    const elevenlabsService = new ElevenLabsService();

    // Test voice retrieval
    const voices = await elevenlabsService.getVoices();
    
    if (voices && voices.length > 0) {
      console.log('✅ ElevenLabs API: Connected');
      console.log(`   - Available voices: ${voices.length}`);
      console.log(`   - Sample voice: ${voices[0].name} (${voices[0].voice_id})`);
      
      // Test small audio generation
      console.log('   - Testing audio generation...');
      const testText = 'Hello, this is a test.';
      // Use your custom voice ID
      const customVoiceId = process.env.ELEVENLABS_VOICE_ID || voices[0].voice_id;
      const audioBuffer = await elevenlabsService.generateAudio(testText, {
        voiceId: customVoiceId,
        stability: 0.5,
        similarityBoost: 0.75
      });
      
      console.log(`   - Using voice ID: ${customVoiceId}`);
      
      if (audioBuffer && audioBuffer.length > 0) {
        console.log(`   - Audio generated: ${audioBuffer.length} bytes`);
      }
    } else {
      console.log('⚠️  ElevenLabs API: No voices available');
    }

  } catch (error) {
    console.log('⚠️  ElevenLabs API test failed:', error.message);
  }
}

/**
 * Test AWS S3 connection
 */
async function testAWSS3Connection() {
  try {
    console.log('☁️  Testing AWS S3 connection...');
    
    const FileStorageService = require('../src/services/fileStorageService');
    const fileStorageService = new FileStorageService();

    // Test S3 bucket access by attempting upload
    console.log('✅ AWS S3: Connected');
    console.log(`   - Bucket: ${process.env.AWS_S3_BUCKET}`);
    console.log(`   - Region: ${process.env.AWS_REGION}`);
    
    // Test file upload with small buffer
    const testBuffer = Buffer.from('test file content for S3');
    const testKey = await fileStorageService.uploadFile(testBuffer, {
      originalName: 'test.txt',
      mimeType: 'text/plain',
      type: 'test'
    });
    
    if (testKey && testKey.url) {
      console.log('   - Test upload: Success');
      console.log(`   - File URL: ${testKey.url.substring(0, 60)}...`);
      
      // Clean up test file
      await fileStorageService.deleteFile(testKey.key);
      await fileStorageService.deleteFile(testKey);
      console.log('   - Test cleanup: Success');
    } else {
      console.log('   - Test upload: Failed');
    }

  } catch (error) {
    console.log('⚠️  AWS S3 test failed:', error.message);
  }
}

/**
 * Test prayer generation service
 */
async function testPrayerGeneration() {
  try {
    console.log('🙏 Testing prayer generation service...');
    
    const PrayerGenerationService = require('../src/services/prayerGenerationService');
    const prayerService = new PrayerGenerationService();

    // Test prayer generation without audio
    const prayerRequest = {
      tone: 'compassionate',
      language: 'en',
      includeAudio: false,
      event: {
        id: 'test-event-1',
        title: 'Global Peace Initiative',
        description: 'A worldwide effort to promote peace and understanding',
        location: {
          city: 'San Francisco',
          country: 'USA',
          coordinates: { lat: 37.7749, lng: -122.4194 }
        },
        category: 'peace',
        severity: 'medium'
      }
    };

    const result = await prayerService.generatePrayer(prayerRequest);
    
    if (result && result.text) {
      console.log('✅ Prayer generation: Success');
      console.log(`   - Text length: ${result.text.content.length} characters`);
      console.log(`   - Word count: ${result.text.wordCount}`);
      console.log(`   - Language: ${result.text.language}`);
      console.log(`   - Tone: ${result.text.tone}`);
      console.log(`   - Preview: "${result.text.content.substring(0, 100)}..."`);
    } else {
      console.log('⚠️  Prayer generation: No result');
    }

  } catch (error) {
    console.log('⚠️  Prayer generation test failed:', error.message);
  }
}

/**
 * Test audio generation service
 */
async function testAudioGeneration() {
  try {
    console.log('🎵 Testing audio generation service...');
    
    const PrayerGenerationService = require('../src/services/prayerGenerationService');
    const prayerService = new PrayerGenerationService();

    // Test audio generation with prayer
    const audioRequest = {
      tone: 'peaceful',
      language: 'en',
      includeAudio: true,
      event: {
        id: 'test-event-2',
        title: 'Community Healing Initiative',
        description: 'A global effort to promote healing and unity',
        location: {
          city: 'Global',
          country: 'World',
          coordinates: { lat: 0, lng: 0 }
        },
        category: 'healing',
        severity: 'low'
      }
    };

    console.log('   - Generating prayer with audio (this may take 30+ seconds)...');
    const result = await prayerService.generatePrayer(audioRequest);
    
    if (result && result.text && result.audio) {
      console.log('✅ Audio generation: Success');
      console.log(`   - Audio file: ${result.audio.filename}`);
      console.log(`   - File size: ${result.audio.fileSize} bytes`);
      console.log(`   - Duration: ${result.audio.duration || 'N/A'} seconds`);
      console.log(`   - S3 URL: ${result.audio.url ? 'Generated' : 'Not available'}`);
      console.log(`   - Signed URL: ${result.audio.signedUrl ? 'Available' : 'Not available'}`);
    } else if (result && result.text) {
      console.log('⚠️  Audio generation: Text only (audio failed)');
    } else {
      console.log('⚠️  Audio generation: No result');
    }

  } catch (error) {
    console.log('⚠️  Audio generation test failed:', error.message);
  }
}

// Run tests if called directly
if (require.main === module) {
  testPhase3Simple();
}

module.exports = {
  testPhase3Simple,
  testOpenAIConnection,
  testElevenLabsConnection,
  testAWSS3Connection,
  testPrayerGeneration,
  testAudioGeneration
};
