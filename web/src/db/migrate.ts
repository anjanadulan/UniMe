import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

/**
 * Splits a PostgreSQL script into individual executable statements while
 * preserving single-quoted strings, `--` line comments, and `$$ ... $$` blocks.
 */
function splitSqlStatements(source: string): string[] {
  const statements: string[] = [];
  let current = "";
  let inSingleQuote = false;
  let inDollarQuote = false;
  let inLineComment = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];

    if (inLineComment) {
      if (ch === "\n") {
        inLineComment = false;
        current += ch;
      }
      continue;
    }

    if (!inSingleQuote && !inDollarQuote && ch === "-" && next === "-") {
      inLineComment = true;
      i += 1;
      continue;
    }

    if (!inSingleQuote && ch === "$" && next === "$") {
      inDollarQuote = !inDollarQuote;
      current += "$$";
      i += 1;
      continue;
    }

    if (!inDollarQuote && ch === "'") {
      current += ch;
      if (inSingleQuote && next === "'") {
        current += next;
        i += 1;
      } else {
        inSingleQuote = !inSingleQuote;
      }
      continue;
    }

    if (!inSingleQuote && !inDollarQuote && ch === ";") {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = "";
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function migrate() {
  const url = process.env.DATABASE_URL ?? process.env.DATABASE_URL_UNPOOLED;
  if (!url) {
    throw new Error("Missing DATABASE_URL or DATABASE_URL_UNPOOLED in environment.");
  }

  const sqlDir = path.resolve(process.cwd(), "drizzle");
  const files = (await readdir(sqlDir))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const sql = neon(url);

  await sql.query(`
    CREATE TABLE IF NOT EXISTS public._unime_migrations (
      filename text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const appliedRows = (await sql.query(
    "SELECT filename FROM public._unime_migrations"
  )) as Array<{ filename: string }>;
  const applied = new Set(appliedRows.map((row) => row.filename));

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`Skipping already applied migration: ${file}`);
      continue;
    }

    const content = await readFile(path.join(sqlDir, file), "utf8");
    const statements = splitSqlStatements(content);
    console.log(`Applying migration: ${file} (${statements.length} statements)`);

    for (const stmt of statements) {
      await sql.query(stmt);
    }

    await sql.query(
      "INSERT INTO public._unime_migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING",
      [file]
    );
    console.log(`Applied migration: ${file}`);
  }
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
