import { asc, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { universities } from "@/db/schema";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return Response.json([], { status: 200 });
  }

  const db = getDb();
  const rows = await db
    .select({
      id: universities.id,
      name: universities.name,
      shortName: universities.shortName,
      slug: universities.slug,
    })
    .from(universities)
    .where(eq(universities.isActive, true))
    .orderBy(asc(universities.name));

  return Response.json(rows, {
    headers: {
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
    },
  });
}
