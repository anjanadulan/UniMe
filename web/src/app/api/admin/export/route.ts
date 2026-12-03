import { count, gte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { aiUsageDaily } from "@/db/schema";
import { academicBreakdown, universityBreakdown } from "@/lib/admin/analytics";
import { getUserFilters, selectUsers } from "@/lib/admin/queries";
import { getAdminContext } from "@/lib/auth/admin";

function csvCell(value: unknown) {
  const text = String(value ?? "");
  const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export async function GET(request: Request) {
  if (!(await getAdminContext(request.headers))) {
    return Response.json({ error: "Forbidden" }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  }
  const params = new URL(request.url).searchParams;
  const type = params.get("type");
  let rows: unknown[][];
  if (type === "universities") {
    rows = [["University", "Sector", "Verified", "Pending", "Unverified", "Total"],
      ...(await universityBreakdown()).map((campus) => [campus.name, campus.kind, campus.verified, campus.pending, campus.unverified, campus.total])];
  } else if (type === "fields") {
    const [faculty, degree] = await Promise.all([academicBreakdown("faculty"), academicBreakdown("degree")]);
    rows = [["Field", "Name", "Users"], ...faculty.map((row) => ["Faculty", row.label, row.total]), ...degree.map((row) => ["Degree", row.label, row.total])];
  } else if (type === "users") {
    const users = await selectUsers(getUserFilters(Object.fromEntries(params)));
    rows = [["Display name", "Email", "Handle", "University", "Faculty", "Degree", "Intake year", "Role", "Account status", "Verification", "Can offer services", "Created at"],
      ...users.map(({ profile, email, campus }) => [
        profile.displayName, email, profile.handle, campus ?? profile.customUniversityName,
        profile.faculty, profile.degreeProgram, profile.intakeYear, profile.role, profile.accountStatus,
        profile.verificationStatus, profile.canOfferServices, profile.createdAt.toISOString(),
      ])];
  } else if (type === "ai") {
    const since30d = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
    const daily = await getDb()
      .select({
        day: aiUsageDaily.day,
        users: count(),
        smart: sql<number>`coalesce(sum(${aiUsageDaily.smartCount}), 0)`.mapWith(Number),
        fast: sql<number>`coalesce(sum(${aiUsageDaily.fastCount}), 0)`.mapWith(Number),
        total: sql<number>`coalesce(sum(${aiUsageDaily.promptCount}), 0)`.mapWith(Number),
      })
      .from(aiUsageDaily)
      .where(gte(aiUsageDaily.day, since30d))
      .groupBy(aiUsageDaily.day)
      .orderBy(aiUsageDaily.day);
    rows = [
      ["Date (UTC)", "Active users", "Smart prompts", "Fast prompts", "Total prompts"],
      ...daily.map((row) => [row.day, row.users, row.smart, row.fast, row.total]),
    ];
  } else {
    return Response.json({ error: "Unknown export type" }, { status: 400 });
  }
  return new Response("\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="unime-${type}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
