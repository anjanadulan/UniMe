import { and, count, desc, eq, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { chatMessages, chatRooms, studentVerifications, universities, user, userModerationEvents, userProfiles } from "@/db/schema";

const profiles = ne(userProfiles.accountStatus, "deleted");
const dateLocal = (field: typeof user.createdAt | typeof chatMessages.createdAt) =>
  sql<string>`timezone('Asia/Colombo', ${field})::date::text`;
const state = new Set("uom uoc ucsc uop usj uok uor wusl susl rusl uoj eusl seusl uwu ousl uov uvpa kdu univotec".split(" "));
const privateCampuses = new Set("sliit nsbm iit apiit cinec nibm sltc horizon icbt esoft kiu anc".split(" "));
const counted = (filter: ReturnType<typeof sql>) => sql<number>`count(*) filter (where ${filter})`.mapWith(Number);
const verified = counted(sql`${userProfiles.verificationStatus} = 'verified'`);
const pending = counted(sql`${userProfiles.verificationStatus} = 'pending'`);
const unverified = counted(sql`${userProfiles.verificationStatus} = 'unverified'`);

export async function universityBreakdown() {
  const db = getDb();
  const [official, unlinked] = await Promise.all([
    db.select({ id: universities.id, slug: universities.slug, name: universities.name, short: universities.shortName, verified, pending, unverified })
      .from(universities).leftJoin(userProfiles, and(profiles, eq(universities.id, userProfiles.universityId)))
      .groupBy(universities.id).orderBy(universities.name),
    db.select({
      custom: sql<boolean>`${userProfiles.customUniversityName} is not null`, verified, pending, unverified,
    }).from(userProfiles).where(and(profiles, sql`${userProfiles.universityId} is null`))
      .groupBy(sql`${userProfiles.customUniversityName} is not null`),
  ]);
  const withTotals = (row: { verified: number; pending: number; unverified: number }) => ({ ...row, total: row.verified + row.pending + row.unverified });
  return [
    ...official.map((row) => ({
      id: row.id, name: row.name, short: row.short, kind: state.has(row.slug) ? "State" : privateCampuses.has(row.slug) ? "Private" : "Unclassified",
      ...withTotals(row), href: `/admin/users?universityId=${row.id}`,
    })),
    ...[true, false].map((custom) => {
      const row = unlinked.find((entry) => entry.custom === custom) ?? { verified: 0, pending: 0, unverified: 0 };
      const name = custom ? "Other / Custom" : "Not set";
      return {
        id: custom ? "custom" : "unset", name, short: name, kind: "Other", ...withTotals(row),
        href: custom ? "/admin/universities?tab=custom" : "/admin/users?universityId=unset",
      };
    }),
  ];
}

export function academicBreakdown(field: "faculty" | "degree") {
  const column = field === "faculty" ? userProfiles.faculty : userProfiles.degreeProgram;
  const label = sql<string>`coalesce(nullif(trim(${column}), ''), 'Unspecified')`;
  return getDb().select({ label, total: count() }).from(userProfiles).where(profiles).groupBy(label).orderBy(desc(count()), label);
}

export async function loadAnalytics() {
  const db = getDb();
  const signupDay = dateLocal(user.createdAt);
  const chatDay = dateLocal(chatMessages.createdAt);
  const auditActor = alias(user, "audit_actor");
  const auditTarget = alias(user, "audit_target");
  const last7d = sql`now() - interval '7 days'`;
  const chatWindow = sql`${chatMessages.deletedAt} is null and ${chatMessages.createdAt} >= now() - interval '30 days'`;
  const precheck = sql<string>`${studentVerifications.aiPrecheck}->>'recommendation'`;
  const starts = await Promise.all([
    db.select({
      users: count(), newer7: counted(sql`${userProfiles.createdAt} >= ${last7d}`),
      newer30: counted(sql`${userProfiles.createdAt} >= now() - interval '30 days'`),
      verified, onboarded: counted(sql`${userProfiles.onboardingCompletedAt} is not null`),
      providers: counted(sql`${userProfiles.canOfferServices}`),
    }).from(userProfiles).where(profiles),
    db.select({ pending: count() }).from(studentVerifications).where(eq(studentVerifications.status, "pending")),
    db.select({
      weekly: counted(sql`${chatMessages.createdAt} >= ${last7d}`),
      rooms: sql<number>`count(distinct ${chatMessages.roomId}) filter (where ${chatMessages.createdAt} >= ${last7d})`.mapWith(Number),
      total: count(),
    }).from(chatMessages).where(sql`${chatMessages.deletedAt} is null`),
    universityBreakdown(),
    academicBreakdown("faculty"),
    academicBreakdown("degree"),
    db.select({ label: sql<string>`coalesce(${userProfiles.intakeYear}::text, 'Unspecified')`, total: count() })
      .from(userProfiles).where(profiles).groupBy(userProfiles.intakeYear).orderBy(userProfiles.intakeYear),
    db.select({ label: sql<string>`skill.name`, total: sql<number>`count(distinct ${userProfiles.userId})`.mapWith(Number) })
      .from(sql`user_profiles cross join lateral unnest(skills) as skill(name)`).where(profiles)
      .groupBy(sql`skill.name`).orderBy(sql`count(distinct ${userProfiles.userId}) desc, skill.name`).limit(12),
    db.select({ day: signupDay, total: count() }).from(user).groupBy(signupDay).orderBy(signupDay),
    db.select({ day: chatDay, total: count() }).from(chatMessages).where(chatWindow).groupBy(chatDay).orderBy(chatDay),
    db.select({ label: chatRooms.name, id: chatRooms.id, total: count() }).from(chatMessages)
      .innerJoin(chatRooms, eq(chatMessages.roomId, chatRooms.id)).where(chatWindow)
      .groupBy(chatRooms.id).orderBy(desc(count()), chatRooms.name).limit(8),
    db.select({
      onboarded: sql<boolean>`${userProfiles.onboardingCompletedAt} is not null`,
      verified: sql<boolean>`${userProfiles.verificationStatus} = 'verified'`,
      provider: sql<boolean>`${userProfiles.canOfferServices}`,
      method: sql<string | null>`latest.method`, total: count(),
    }).from(sql`user_profiles left join lateral (
      select method from student_verifications v where v.user_id = user_profiles.user_id and v.status = 'approved'
      order by v.reviewed_at desc nulls last, v.created_at desc, v.id desc limit 1
    ) latest on true`).where(profiles).groupBy(
      sql`${userProfiles.onboardingCompletedAt} is not null`, sql`${userProfiles.verificationStatus} = 'verified'`,
      userProfiles.canOfferServices, sql`latest.method`,
    ),
    db.select({ label: precheck, total: count() }).from(studentVerifications)
      .where(sql`${precheck} is not null`).groupBy(precheck).orderBy(desc(count())),
    db.select({ event: userModerationEvents, actor: auditActor.name, target: auditTarget.name }).from(userModerationEvents)
      .innerJoin(auditActor, eq(auditActor.id, userModerationEvents.actorUserId))
      .innerJoin(auditTarget, eq(auditTarget.id, userModerationEvents.targetUserId))
      .orderBy(desc(userModerationEvents.createdAt), desc(userModerationEvents.id)).limit(10),
  ]);
  const [[stats], [queue], [chat], campuses, faculties, degrees, cohorts, skills, signups, messages, rooms, activation, prechecks, audit] = starts;
  return {
    stats, queue, chat, campuses, faculties, degrees, cohorts, skills, signups, messages, rooms, activation, prechecks, audit,
    asOf: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()),
  };
}
