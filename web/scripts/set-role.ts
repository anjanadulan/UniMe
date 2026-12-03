/**
 * Promote or change a user's UniMe role (`student` | `moderator` | `admin`).
 *
 * Usage (from web/):
 *   npm run admin:role -- your-email@gmail.com admin
 */
import { eq, sql } from "drizzle-orm";
import { user, userProfiles } from "../src/db/schema";
import { lockAdminWrites, withTransaction } from "../src/db/transaction";
import { hasOtherActiveAdmin } from "../src/lib/admin/roles";

const VALID_ROLES = new Set(["student", "moderator", "admin"]);

async function main() {
  const [rawEmail, rawRole] = process.argv.slice(2);
  if (!rawEmail || !rawRole || !VALID_ROLES.has(rawRole)) {
    throw new Error("Usage: npm run admin:role -- <email> <student|moderator|admin>");
  }

  const dbUrl = process.env.DATABASE_URL ?? process.env.DATABASE_URL_UNPOOLED;
  if (!dbUrl) {
    throw new Error("Missing DATABASE_URL in environment.");
  }

  const email = rawEmail.trim().toLowerCase();
  const role = rawRole as "student" | "moderator" | "admin";
  const updated = await withTransaction(async (db) => {
    await lockAdminWrites(db);
    const [target] = await db.select({ profile: userProfiles }).from(userProfiles)
      .innerJoin(user, eq(user.id, userProfiles.userId))
      .where(sql`lower(${user.email}) = ${email}`).for("update", { of: userProfiles });
    if (!target) throw new Error(`No profile found for '${email}'. Sign in once, then rerun this command.`);
    if (target.profile.accountStatus === "deleted") throw new Error("This account has been deleted.");
    if (target.profile.role === "admin" && target.profile.accountStatus === "active" && role !== "admin") {
      if (!(await hasOtherActiveAdmin(db, target.profile.userId))) throw new Error("At least one active admin must remain.");
    }
    const [changed] = await db.update(userProfiles).set({ role, updatedAt: new Date() })
      .where(eq(userProfiles.userId, target.profile.userId)).returning();
    return changed;
  }, dbUrl);

  console.log(
    `Updated ${email} (${updated.handle ? `@${updated.handle}` : updated.userId}) -> role='${updated.role}'.`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
