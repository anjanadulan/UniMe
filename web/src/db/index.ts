import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type Database = ReturnType<typeof createDb>;
type DbInstance = Database;

function createDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Run `vercel integration add neon` and pull env vars into web/.env.local."
    );
  }

  const sql = neon(connectionString);
  return drizzle(sql, { schema });
}

declare global {
  var __unimeNeonDb: DbInstance | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/**
 * Lazy singleton DB getter — safe for Next.js build time without Proxy wrappers.
 */
export function getDb(): DbInstance {
  if (!globalThis.__unimeNeonDb) {
    globalThis.__unimeNeonDb = createDb();
  }
  return globalThis.__unimeNeonDb;
}
