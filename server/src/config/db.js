import mongoose from 'mongoose';

/**
 * Establishes a connection to MongoDB using Mongoose.
 * @param {string} uri - MongoDB connection string.
 */
export async function connectDatabase(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB.');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  return mongoose.connection;
}

/**
 * Closes the active Mongoose connection cleanly.
 */
export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
