require('dotenv').config();
const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/rangasthlaam';

console.log('🔄 Testing MongoDB connection...');
console.log(`🔗 Connection string: ${MONGODB_URI}`);

mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 5000,
})
.then(() => {
  console.log('✅ Successfully connected to MongoDB');
  console.log('📊 Database name:', mongoose.connection.name);
  
  // List all collections
  mongoose.connection.db.listCollections().toArray((err, collections) => {
    if (err) {
      console.error('❌ Error listing collections:', err);
      process.exit(1);
    }
    console.log('\n📂 Collections in database:');
    collections.forEach(collection => {
      console.log(`- ${collection.name}`);
    });
    process.exit(0);
  });
})
.catch(err => {
  console.error('❌ MongoDB connection error:', err.message);
  console.log('\nTroubleshooting steps:');
  console.log('1. Make sure MongoDB is running');
  console.log('2. Try running "mongod" in a new terminal');
  console.log('3. Check if MongoDB service is running (services.msc)');
  process.exit(1);
});
