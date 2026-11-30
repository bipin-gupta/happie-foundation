import mongoose from 'mongoose';

export type DbStatus = 'connected' | 'disconnected';

export async function connectDb(uri: string): Promise<void> {
  mongoose.connection.on('disconnected', () => console.warn('[db] disconnected'));
  mongoose.connection.on('reconnected', () => console.info('[db] reconnected'));
  mongoose.connection.on('error', (error: Error) => console.error('[db] error:', error.message));

  await mongoose.connect(uri, {
    // Fail within 10s at startup instead of hanging for the 30s default.
    serverSelectionTimeoutMS: 10_000,
  });
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}

export function getDbStatus(): DbStatus {
  // readyState: 0 disconnected, 1 connected, 2 connecting, 3 disconnecting
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected
    ? 'connected'
    : 'disconnected';
}

/**
 * Resolves with the driver client once Mongoose is actually connected.
 * (connection.asPromise() resolves immediately if connect() hasn't been called yet.)
 */
export function whenConnected(): Promise<ReturnType<typeof mongoose.connection.getClient>> {
  const connection = mongoose.connection;
  const client = connection.getClient() as ReturnType<typeof connection.getClient> | undefined;
  if (connection.readyState === mongoose.ConnectionStates.connected && client) {
    return Promise.resolve(client);
  }
  return new Promise((resolve) => {
    connection.once('connected', () => resolve(connection.getClient()));
  });
}
