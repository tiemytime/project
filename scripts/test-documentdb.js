const mongoose = require('mongoose');
const logger = require('../src/utils/logger');

/**
 * Test DocumentDB connection
 */
async function testDocumentDBConnection() {
  try {
    console.log('🔗 Testing DocumentDB connection...');
    
    const mongoUri = process.env.MONGODB_URI;
    console.log(`Connecting to: ${mongoUri.replace(/:[^:]*@/, ':****@')}`);
    
    const options = {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 30000,
      socketTimeoutMS: 45000
    };

    console.log('Connection options:', {
      ssl: options.ssl,
      sslValidate: options.sslValidate,
      serverSelectionTimeoutMS: options.serverSelectionTimeoutMS
    });

    const connection = await mongoose.connect(mongoUri, options);
    
    console.log('✅ DocumentDB connected successfully!');
    console.log(`   - Host: ${connection.connection.host}`);
    console.log(`   - Port: ${connection.connection.port}`);
    console.log(`   - Database: ${connection.connection.name}`);
    console.log(`   - Ready State: ${connection.connection.readyState}`);

    // Test basic operations
    console.log('\n📝 Testing basic database operations...');
    
    // Test collection creation
    const testCollection = connection.connection.db.collection('connection_test');
    
    // Insert test document
    const testDoc = {
      test: true,
      timestamp: new Date(),
      message: 'DocumentDB connection test'
    };
    
    const insertResult = await testCollection.insertOne(testDoc);
    console.log('✅ Document inserted:', insertResult.insertedId);
    
    // Read test document
    const foundDoc = await testCollection.findOne({ _id: insertResult.insertedId });
    console.log('✅ Document retrieved:', foundDoc ? 'Success' : 'Failed');
    
    // Clean up test document
    await testCollection.deleteOne({ _id: insertResult.insertedId });
    console.log('✅ Test document cleaned up');
    
    await mongoose.connection.close();
    console.log('✅ Connection closed gracefully');
    
    return true;

  } catch (error) {
    console.error('❌ DocumentDB connection failed:', error.message);
    
    if (error.message.includes('ECONNREFUSED')) {
      console.log('\n🔧 Connection refused - Check:');
      console.log('   1. Security group allows inbound on port 27017');
      console.log('   2. Your IP is whitelisted in security group');
      console.log('   3. DocumentDB cluster is in "Available" state');
    }
    
    if (error.message.includes('authentication failed')) {
      console.log('\n🔧 Authentication failed - Check:');
      console.log('   1. Username and password are correct');
      console.log('   2. User has proper permissions');
    }
    
    if (error.message.includes('SSL')) {
      console.log('\n🔧 SSL issues - Check:');
      console.log('   1. SSL certificate file exists');
      console.log('   2. SSL is enabled in connection string');
    }
    
    return false;
  }
}

// Run test if called directly
if (require.main === module) {
  testDocumentDBConnection().then(success => {
    process.exit(success ? 0 : 1);
  });
}

module.exports = { testDocumentDBConnection };
