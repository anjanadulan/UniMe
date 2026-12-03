/**
 * Promote or change a user's UniMe role (`student` | `moderator` | `admin`).
 *
 * Usage (from web/):
 *   npm run admin:role -- your-email@gmail.com admin
 */
import { neon } from "@neondatabase/serverless";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { user, userProfiles } from "../src/db/schema";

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

  const db = drizzle(neon(dbUrl));
  const email = rawEmail.trim().toLowerCase();
  const role = rawRole as "student" | "moderator" | "admin";

  const [foundUser] = await db
    .select({ id: user.id, email: user.email, name: user.name })
    .from(user)
    .where(sql`lower(${user.email}) = ${email}`)
    .limit(1);

  if (!foundUser) {
    throw new Error(
      `No user found with email '${email}'. Sign in once on UniMe first, then rerun this command.`
    );
  }

  const [updated] = await db
    .update(userProfiles)
    .set({ role })
    .where(eq(userProfiles.userId, foundUser.id))
    .returning({
      userId: userProfiles.userId,
      handle: userProfiles.handle,
      role: userProfiles.role,
    });

  if (!updated) {
    throw new Error(`Profile missing for user ${foundUser.id}.`);
  }

  console.log(
    `Updated ${foundUser.email} (${updated.handle ? `@${updated.handle}` : updated.userId}) -> role='${updated.role}'.`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
