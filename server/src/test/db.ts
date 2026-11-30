import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll, inject } from 'vitest';

/**
 * Opt-in for test files that need a database: connects to a fresh database,
 * builds indexes, clears collections between tests, drops the database after.
 */
export function useTestDb(): void {
  beforeAll(async () => {
    // DB name goes in the URI (like MONGODB_URI in .env) so the session store,
    // which uses the URI's default database, writes to the same database.
    const uri = inject('mongoUri').replace(/\/?$/, `/test-${randomUUID()}`);
    await mongoose.connect(uri);
    await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).init()));
  });

  afterEach(async () => {
    const collections = await mongoose.connection.db!.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}
