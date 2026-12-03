import { asc, desc, eq, ne } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { signOutAction } from "@/app/auth/actions";
import AccountShell from "@/components/AccountShell";
import { getDb } from "@/db";
import {
  studentVerifications,
  universities,
  user,
  userProfiles,
} from "@/db/schema";
import { requireModeratorContext } from "@/lib/auth/admin";
import VerificationQueueClient, {
  type PendingVerificationItem,
  type ReviewedVerificationItem,
} from "./VerificationQueueClient";

export const metadata: Metadata = {
  title: "Verification Queue — UniMe Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminVerificationsPage() {
  await requireModeratorContext();

  const db = getDb();
  const [pendingRows, recentRows] = await Promise.all([
    db
      .select({
        id: studentVerifications.id,
        userId: studentVerifications.userId,
        displayName: userProfiles.displayName,
        handle: userProfiles.handle,
        email: user.email,
        avatarUrl: userProfiles.avatarUrl,
        avatarSeed: userProfiles.avatarSeed,
        universityName: universities.name,
        universityShortName: universities.shortName,
        customUniversityName: studentVerifications.customUniversityName,
        faculty: userProfiles.faculty,
        intakeYear: userProfiles.intakeYear,
        proofObjectKey: studentVerifications.proofObjectKey,
        aiPrecheck: studentVerifications.aiPrecheck,
        createdAt: studentVerifications.createdAt,
      })
      .from(studentVerifications)
      .innerJoin(user, eq(studentVerifications.userId, user.id))
      .innerJoin(userProfiles, eq(studentVerifications.userId, userProfiles.userId))
      .leftJoin(universities, eq(studentVerifications.universityId, universities.id))
      .where(eq(studentVerifications.status, "pending"))
      .orderBy(asc(studentVerifications.createdAt)),

    db
      .select({
        id: studentVerifications.id,
        displayName: userProfiles.displayName,
        handle: userProfiles.handle,
        universityName: universities.name,
        customUniversityName: studentVerifications.customUniversityName,
        method: studentVerifications.method,
        status: studentVerifications.status,
        rejectionReason: studentVerifications.rejectionReason,
        reviewedAt: studentVerifications.reviewedAt,
      })
      .from(studentVerifications)
      .innerJoin(userProfiles, eq(studentVerifications.userId, userProfiles.userId))
      .leftJoin(universities, eq(studentVerifications.universityId, universities.id))
      .where(ne(studentVerifications.status, "pending"))
      .orderBy(desc(studentVerifications.reviewedAt))
      .limit(12),
  ]);

  const pendingItems: PendingVerificationItem[] = pendingRows.map((row) => ({
    id: row.id,
    userId: row.userId,
    displayName: row.displayName,
    handle: row.handle,
    email: row.email,
    avatarUrl: row.avatarUrl,
    avatarSeed: row.avatarSeed,
    universityName:
      row.universityName ?? row.customUniversityName ?? "Unspecified campus",
    universityShortName: row.universityShortName,
    faculty: row.faculty,
    intakeYear: row.intakeYear,
    hasProof: Boolean(row.proofObjectKey),
    aiPrecheck: row.aiPrecheck ?? null,
    submittedAt: row.createdAt.toISOString(),
  }));

  const recentItems: ReviewedVerificationItem[] = recentRows.map((row) => ({
    id: row.id,
    displayName: row.displayName,
    handle: row.handle,
    universityName:
      row.universityName ?? row.customUniversityName ?? "Unspecified campus",
    method: row.method,
    status: row.status,
    rejectionReason: row.rejectionReason,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
  }));

  return (
    <AccountShell
      rightSlot={
        <>
          <Link className="account-nav-link" href="/settings/profile">
            My profile
          </Link>
          <form action={signOutAction}>
            <button type="submit" className="account-nav-link">
              Sign out
            </button>
          </form>
        </>
      }
    >
      <VerificationQueueClient
        pendingItems={pendingItems}
        recentItems={recentItems}
      />
    </AccountShell>
  );
}
