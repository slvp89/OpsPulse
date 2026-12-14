import 'dotenv/config';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';

const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/opspulse';

async function startServer() {
  await connectDatabase(MONGODB_URI);
  console.log(`Connected to MongoDB at ${MONGODB_URI}`);

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`OpsPulse API listening on http://localhost:${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`\nReceived ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start OpsPulse server:', err);
  process.exit(1);
});
