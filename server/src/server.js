import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  try {
    await connectDB(env.mongoUri);
    console.log('Connected to MongoDB');

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`SpendFlow API running on http://localhost:${env.port}`);
    });

    const shutdown = async (signal) => {
      console.log(`\n${signal} received. Closing server...`);
      server.close(async () => {
        await disconnectDB();
        console.log('Server and database connection closed.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to start SpendFlow API:', err.message);
    process.exit(1);
  }
}

startServer();
