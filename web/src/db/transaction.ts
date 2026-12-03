import { neonConfig, Pool } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";

type TransactionDb = ReturnType<typeof drizzle>;
export type DatabaseTransaction = Parameters<Parameters<TransactionDb["transaction"]>[0]>[0];

export async function withTransaction<T>(work: (tx: DatabaseTransaction) => Promise<T>, connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error("DATABASE_URL is not configured.");
  if (typeof WebSocket === "undefined" && !neonConfig.webSocketConstructor) {
    neonConfig.webSocketConstructor = (await import("ws")).default;
  }
  const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 8000 });
  try {
    return await drizzle(pool).transaction(work);
  } finally {
    await pool.end();
  }
}

export function lockAdminWrites(tx: DatabaseTransaction) {
  return tx.execute(sql`select pg_advisory_xact_lock(32516, 1)`);
}
