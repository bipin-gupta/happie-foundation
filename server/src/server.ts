import { config } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { createApp } from './app.js';

async function main(): Promise<void> {
  try {
    await connectDb(config.mongodbUri);
    console.info('[db] connected');
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(
      `[db] could not connect to MongoDB: ${reason}\n` +
        '     Check MONGODB_URI and that your IP is on the Atlas access list.',
    );
    process.exit(1);
  }

  const server = createApp().listen(config.port, () => {
    console.info(`[server] listening on http://localhost:${config.port} (${config.env})`);
  });

  server.on('error', (error) => {
    console.error('[server] failed to start:', error.message);
    process.exit(1);
  });

  // Cloud Run sends SIGTERM before stopping an instance; finish in-flight requests.
  const shutdown = (signal: string) => {
    console.info(`[server] ${signal} received, shutting down`);
    server.close(() => {
      disconnectDb()
        .catch((error: unknown) => console.error('[db] error during disconnect:', error))
        .finally(() => process.exit(0));
    });
    // Force exit if connections don't drain in time.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

void main();
