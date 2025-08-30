require('dotenv').config();

/**
 * Direct test of prayer generation without service layers
 */
async function testDirectPrayerGeneration() {
  try {
    console.log('🤖 Testing direct OpenAI prayer generation...');
    
    const OpenAIService = require('../src/services/openaiService');
    const openaiService = new OpenAIService();

    // Test event data
    const testEvent = {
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
    };

    console.log('   - Generating prayer...');
    const result = await openaiService.generatePrayer(testEvent, {
      tone: 'compassionate',
      language: 'en'
    });

    if (result && result.content) {
      console.log('✅ Direct prayer generation: Success');
      console.log(`   - Content length: ${result.content.length} characters`);
      console.log(`   - Preview: ${result.content.substring(0, 80)}...`);
      console.log(`   - Model: ${result.model}`);
    } else {
      console.log('⚠️  Direct prayer generation: No content returned');
    }

  } catch (error) {
    console.log('❌ Direct prayer generation failed:', error.message);
    console.log('   Stack:', error.stack);
  }
}

// Run the test
testDirectPrayerGeneration()
  .then(() => {
    console.log('\n✅ Direct prayer test completed');
    process.exit(0);
  })
  .catch(error => {
    console.error('❌ Test failed:', error);
    process.exit(1);
  });
