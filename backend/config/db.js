import mongoose from 'mongoose';

/**
 * Connect to MongoDB Atlas using MONGO_URI from environment variables.
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri || mongoUri.includes('your_mongodb_atlas_connection_string_here')) {
    console.error('MongoDB connection failed: MONGO_URI is not configured in .env');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
