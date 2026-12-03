import { and, count, desc, eq, ilike, isNotNull, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { session, universities, user, userProfiles } from "@/db/schema";
import { searchPattern, userFilters } from "./validators";

export const PAGE_SIZE = 25;

export function getUserFilters(input: Record<string, unknown>) {
  return userFilters.parse(input);
}

export function buildUserQuery(filters: ReturnType<typeof getUserFilters>) {
  const query = filters.q ? searchPattern(filters.q) : null;
  const campus = filters.universityId === "custom"
    ? and(isNull(userProfiles.universityId), isNotNull(userProfiles.customUniversityName))
    : filters.universityId === "unset"
      ? and(isNull(userProfiles.universityId), isNull(userProfiles.customUniversityName))
      : filters.universityId ? eq(userProfiles.universityId, filters.universityId) : undefined;
  return and(
    query ? or(ilike(userProfiles.displayName, query), ilike(userProfiles.handle, query), ilike(user.email, query)) : undefined,
    campus,
    filters.faculty ? ilike(userProfiles.faculty, searchPattern(filters.faculty)) : undefined,
    filters.degree ? ilike(userProfiles.degreeProgram, searchPattern(filters.degree)) : undefined,
    filters.role ? eq(userProfiles.role, filters.role) : undefined,
    filters.status ? eq(userProfiles.accountStatus, filters.status) : undefined,
    filters.verification ? eq(userProfiles.verificationStatus, filters.verification) : undefined,
    filters.provider ? eq(userProfiles.canOfferServices, filters.provider === "yes") : undefined,
  );
}

export function selectUsers(filters: ReturnType<typeof getUserFilters>) {
  return getDb().select({
    profile: userProfiles, email: user.email, campus: universities.name,
    activeSessions: sql<number>`(select count(*)::int from "session" where "session"."user_id" = "user_profiles"."user_id" and ${session.expiresAt} > now())`,
  }).from(userProfiles).innerJoin(user, eq(user.id, userProfiles.userId))
    .leftJoin(universities, eq(universities.id, userProfiles.universityId)).where(buildUserQuery(filters))
    .orderBy(desc(userProfiles.createdAt), userProfiles.userId);
}

export async function listUsers(filters: ReturnType<typeof getUserFilters>) {
  const [{ total }] = await getDb().select({ total: count() }).from(userProfiles)
    .innerJoin(user, eq(user.id, userProfiles.userId)).where(buildUserQuery(filters));
  const page = Math.min(filters.page, Math.max(1, Math.ceil(total / PAGE_SIZE)));
  const rows = await selectUsers(filters).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
  return { rows, total, page };
}
