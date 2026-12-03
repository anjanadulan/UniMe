import { get } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { studentVerifications } from "@/db/schema";
import { getAdminContext } from "@/lib/auth/admin";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const admin = await getAdminContext(request.headers);
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid verification ID" }, { status: 400 });
  }

  const db = getDb();
  const [verification] = await db
    .select({
      status: studentVerifications.status,
      proofObjectKey: studentVerifications.proofObjectKey,
    })
    .from(studentVerifications)
    .where(eq(studentVerifications.id, id))
    .limit(1);

  if (!verification || verification.status !== "pending" || !verification.proofObjectKey) {
    return NextResponse.json({ error: "Proof not found" }, { status: 404 });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: "Blob storage not configured" },
      { status: 503 }
    );
  }

  try {
    const result = await get(verification.proofObjectKey, {
      access: "private",
      useCache: false,
    });

    if (!result || result.statusCode !== 200 || !result.stream) {
      return NextResponse.json({ error: "Proof file missing" }, { status: 404 });
    }

    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        "Content-Type": result.blob.contentType || "image/jpeg",
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("Failed to stream private verification proof:", err);
    return NextResponse.json(
      { error: "Could not load proof image" },
      { status: 500 }
    );
  }
}
