import { and, asc, eq, gt, inArray, lte, ne, notExists, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { studentVerifications, userProfiles, verificationUploads as uploads } from "@/db/schema";
import { withTransaction, type DatabaseTransaction } from "@/db/transaction";
import { deletePrivateProofs, putPrivateProof } from "@/lib/storage/proofs";
import { isOwnedProofKey } from "./proof-file";

const now = sql`statement_timestamp()`;

function unlinked() {
  return notExists(getDb().select({ id: studentVerifications.id })
    .from(studentVerifications)
    .where(eq(studentVerifications.proofObjectKey, uploads.objectKey)));
}

export function currentUpload(userId: string, key: string) {
  return and(
    eq(uploads.objectKey, key),
    eq(uploads.userId, userId),
    eq(uploads.stage, "ready"),
    gt(uploads.expiresAt, now),
    unlinked()
  );
}

// Call while holding the profile lock. Keep the original deadline for PUTs
// still in flight so a sweep cannot run ahead of their writes.
export async function retireUserUploads(tx: DatabaseTransaction, userId: string) {
  await tx.update(uploads).set({
    stage: "retired",
    expiresAt: sql`case when ${uploads.stage} = 'ready' then ${now} else ${uploads.expiresAt} end`,
  }).where(and(eq(uploads.userId, userId), ne(uploads.stage, "retired")));
}

export async function storeProofUpload(userId: string, key: string, file: File) {
  if (!isOwnedProofKey(userId, key)) return false;

  // Register BEFORE writing R2, so even an interrupted request leaves a
  // durable cleanup ticket. A replacement supersedes any earlier ticket.
  const reserved = await withTransaction(async (tx) => {
    const [profile] = await tx.select().from(userProfiles)
      .where(eq(userProfiles.userId, userId)).for("update");
    if (profile?.accountStatus !== "active" || profile.verificationStatus !== "unverified") {
      return false;
    }
    await retireUserUploads(tx, userId);
    await tx.insert(uploads).values({ objectKey: key, userId, stage: "uploading" });
    return true;
  });
  if (!reserved) return false;

  await putPrivateProof(key, file, file.type);
  const db = getDb();
  const [ready] = await db.update(uploads).set({ stage: "ready" }).where(and(
    eq(uploads.objectKey, key),
    eq(uploads.userId, userId),
    eq(uploads.stage, "uploading"),
    gt(uploads.expiresAt, now)
  )).returning({ key: uploads.objectKey });

  if (!ready) {
    // A late PUT can finish after replacement, closure or a previous sweep.
    await db.insert(uploads).values({ objectKey: key, userId, stage: "retired", expiresAt: now })
      .onConflictDoUpdate({
        target: uploads.objectKey,
        set: { stage: "retired", expiresAt: now },
        setWhere: and(eq(uploads.userId, userId), ne(uploads.stage, "ready")),
      });
  }
  return Boolean(ready);
}

export async function discardProofUpload(userId: string, key: string) {
  // A parallel successful submission has consumed this ticket. Never issue
  // an unconditional object delete in response to a failed pre-check.
  await getDb().update(uploads).set({ stage: "retired", expiresAt: now })
    .where(currentUpload(userId, key));
  await tryCleanupProofUploads(userId);
}

export async function cleanupProofUploads(userId?: string) {
  const db = getDb();
  // This single statement leases a bounded batch and revokes its eligibility
  // BEFORE R2 deletion. A submission locks and consumes the same ticket in
  // its review transaction, so a running claim is skipped and a committed
  // claim no longer has a ticket. Also exclude any linked historical rows.
  const due = db.select({ key: uploads.objectKey }).from(uploads)
    .where(and(lte(uploads.expiresAt, now), unlinked(), userId ? eq(uploads.userId, userId) : undefined))
    .orderBy(asc(uploads.expiresAt)).limit(50).for("update", { skipLocked: true });
  const leased = await db.update(uploads).set({
    stage: "retired",
    expiresAt: sql`${now} + interval '5 minutes'`,
  }).where(inArray(uploads.objectKey, due))
    .returning({ key: uploads.objectKey, owner: uploads.userId });

  const keys = leased.filter(({ owner, key }) => isOwnedProofKey(owner, key)).map(({ key }) => key);
  if (keys.length > 0) {
    await deletePrivateProofs(keys);
    await db.delete(uploads).where(and(eq(uploads.stage, "retired"), inArray(uploads.objectKey, keys)));
  }
  if (keys.length !== leased.length) throw new Error("Unexpected proof key; manual review required.");
  return keys.length;
}

// Immediate best effort for interactive requests. The scheduled job retries
// expired leases even if the user never returns.
export async function tryCleanupProofUploads(userId?: string) {
  try {
    await cleanupProofUploads(userId);
  } catch {
    console.warn("Private proof cleanup incomplete; scheduled retry required.");
  }
}
