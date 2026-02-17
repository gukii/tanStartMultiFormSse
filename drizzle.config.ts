import { defineConfig } from 'drizzle-kit';
import dotenv from 'dotenv';

dotenv.config();

const DB_URL = process.env.DB_URL!;
const DB_TOKEN = process.env.DB_TOKEN;

// Detect if using local file or Turso
const isLocalFile = DB_URL?.startsWith('file:');

export default defineConfig({
  schema: './drizzle/schema.ts',
  out: './drizzle',
  dialect: isLocalFile ? 'sqlite' : 'turso',
  dbCredentials: isLocalFile
    ? { url: DB_URL }
    : {
        url: DB_URL,
        authToken: DB_TOKEN!,
      },
  verbose: true,
});
