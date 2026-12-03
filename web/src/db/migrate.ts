import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "@neondatabase/serverless";

async function migrate() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Missing DATABASE_URL_UNPOOLED or DATABASE_URL in environment.");
  }

  const sqlDir = path.resolve(process.cwd(), "drizzle");
  const files = (await readdir(sqlDir))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const pool = new Pool({ connectionString: url });

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS public._unime_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const appliedResult = await pool.query<{ filename: string }>(
      "SELECT filename FROM public._unime_migrations"
    );
    const applied = new Set(appliedResult.rows.map((row) => row.filename));

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      const content = await readFile(path.join(sqlDir, file), "utf8");
      console.log(`Applying migration: ${file}`);

      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(content);
        await client.query(
          "INSERT INTO public._unime_migrations (filename) VALUES ($1)",
          [file]
        );
        await client.query("COMMIT");
        console.log(`Applied migration: ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    }
  } finally {
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
