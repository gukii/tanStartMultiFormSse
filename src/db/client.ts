import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from '../../drizzle/schema';

// Only create database client on server-side
const DB_URL = process.env.DB_URL || 'file:local.db';
const DB_TOKEN = process.env.DB_TOKEN;

let _client: ReturnType<typeof createClient> | null = null;
let _db: ReturnType<typeof drizzle> | null = null;

// Lazy initialization - only on server
function getClient() {
  if (typeof window !== 'undefined') {
    throw new Error('Database client should only be used server-side');
  }

  if (!_client) {
    _client = createClient({
      url: DB_URL,
      ...(DB_TOKEN && { authToken: DB_TOKEN }),
    });
  }

  return _client;
}

function getDb() {
  if (!_db) {
    _db = drizzle(getClient(), { schema });
  }
  return _db;
}

export const db = new Proxy({} as ReturnType<typeof drizzle>, {
  get(target, prop) {
    return getDb()[prop as keyof ReturnType<typeof drizzle>];
  }
});
