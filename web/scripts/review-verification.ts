/**
 * Moderator CLI for reviewing pending student ID card verifications on Neon + Vercel Blob.
 *
 * Usage (from web/):
 *   npm run verify:review -- list
 *   npm run verify:review -- approve <verification-id> --actor <moderator-user-id> [--reason "ID matched"]
 *   npm run verify:review -- reject <verification-id> --actor <moderator-user-id> --reason "Blurry photo"
 *
 * PDPA compliance: automatically deletes the uploaded ID proof from Vercel Blob private storage
 * immediately upon approval or rejection and clears `proof_object_key`.
 */
import { Pool } from "@neondatabase/serverless";
import { del } from "@vercel/blob";
import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";
import {
  studentVerifications,
  universities,
  userModerationEvents,
  userProfiles,
} from "../src/db/schema";

function parseArgs(argv: string[]) {
  const [command, verificationId, ...rest] = argv;
  let actorId = "";
  let reason = "";

  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] === "--actor" && rest[i + 1]) {
      actorId = rest[i + 1];
      i += 1;
    } else if (rest[i] === "--reason" && rest[i + 1]) {
      reason = rest[i + 1];
      i += 1;
    }
  }

  return { command, verificationId, actorId, reason };
}

async function main() {
  const { command, verificationId, actorId, reason } = parseArgs(
    process.argv.slice(2)
  );

  const dbUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error("Missing DATABASE_URL_UNPOOLED or DATABASE_URL.");
  }

  const pool = new Pool({ connectionString: dbUrl });
  const db = drizzle(pool);

  try {
    if (!command || command === "list") {
      const pending = await db
        .select({
          id: studentVerifications.id,
          userId: studentVerifications.userId,
          handle: userProfiles.handle,
          displayName: userProfiles.displayName,
          university: universities.shortName,
          customUniversityName: studentVerifications.customUniversityName,
          proofObjectKey: studentVerifications.proofObjectKey,
          createdAt: studentVerifications.createdAt,
        })
        .from(studentVerifications)
        .leftJoin(userProfiles, eq(studentVerifications.userId, userProfiles.userId))
        .leftJoin(universities, eq(studentVerifications.universityId, universities.id))
        .where(eq(studentVerifications.status, "pending"))
        .orderBy(asc(studentVerifications.createdAt));

      if (pending.length === 0) {
        console.log("No pending student verifications.");
        return;
      }

      console.table(
        pending.map((row) => ({
          id: row.id,
          handle: row.handle ? `@${row.handle}` : "(onboarding)",
          name: row.displayName ?? "",
          campus: row.university ?? row.customUniversityName ?? "",
          proof: row.proofObjectKey ?? "(none)",
          submitted: row.createdAt.toISOString(),
        }))
      );
      return;
    }

    if (command !== "approve" && command !== "reject") {
      throw new Error(
        "Usage: list | approve <id> --actor <user-id> | reject <id> --actor <user-id> --reason <text>"
      );
    }
    if (!verificationId) {
      throw new Error("Missing verification ID.");
    }
    if (!actorId) {
      throw new Error("Missing --actor <moderator-user-id>.");
    }
    if (command === "reject" && !reason.trim()) {
      throw new Error(
        'Rejection requires --reason "..." so the student knows what to fix.'
      );
    }

    const [verification] = await db
      .select()
      .from(studentVerifications)
      .where(eq(studentVerifications.id, verificationId))
      .limit(1);

    if (!verification) {
      throw new Error(`Verification ${verificationId} not found.`);
    }
    if (verification.status !== "pending") {
      throw new Error(
        `Verification ${verificationId} is already '${verification.status}'.`
      );
    }

    const now = new Date();
    const isApprove = command === "approve";

    // Delete proof image from Vercel Blob private storage immediately upon review decision.
    if (verification.proofObjectKey) {
      if (!process.env.BLOB_READ_WRITE_TOKEN) {
        throw new Error(
          "BLOB_READ_WRITE_TOKEN is required to delete the ID proof from private Blob storage."
        );
      }
      await del(verification.proofObjectKey);
      console.log(`Deleted private Blob object: ${verification.proofObjectKey}`);
    }

    await db.transaction(async (tx) => {
      await tx
        .update(studentVerifications)
        .set({
          status: isApprove ? "approved" : "rejected",
          reviewedBy: actorId,
          reviewedAt: now,
          rejectionReason: isApprove ? null : reason.trim(),
          proofObjectKey: null,
        })
        .where(eq(studentVerifications.id, verification.id));

      await tx
        .update(userProfiles)
        .set({
          verificationStatus: isApprove ? "verified" : "unverified",
          verifiedAt: isApprove ? now : null,
          ...(isApprove && verification.universityId
            ? { universityId: verification.universityId, customUniversityName: null }
            : isApprove && verification.customUniversityName
              ? { customUniversityName: verification.customUniversityName }
              : {}),
        })
        .where(eq(userProfiles.userId, verification.userId));

      await tx.insert(userModerationEvents).values({
        targetUserId: verification.userId,
        actorUserId: actorId,
        action: isApprove ? "verification_approved" : "verification_rejected",
        reason: reason.trim() || "Student ID verified by moderator",
      });
    });

    console.log(
      `${isApprove ? "Approved" : "Rejected"} verification ${verification.id} for user ${verification.userId}.`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Review CLI failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
