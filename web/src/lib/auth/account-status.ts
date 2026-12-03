import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { userProfiles, type UserProfile } from "@/db/schema";

export async function refreshAccountStatus(profile: UserProfile): Promise<UserProfile> {
  if (profile.accountStatus !== "restricted" && profile.accountStatus !== "suspended") return profile;
  const db = getDb();
  // The latest status event must still own this profile state when its deadline passes.
  await db.execute(sql`
    with last_event as (
      select actor_user_id, action, expires_at
      from user_moderation_events
      where target_user_id = ${profile.userId}
        and action in ('account_active', 'account_restricted', 'account_suspended', 'account_deleted')
      order by created_at desc, id desc limit 1
    ), released as (
      update user_profiles as p
      set account_status = 'active', status_reason = null, updated_at = now()
      from last_event e
      where p.user_id = ${profile.userId}
        and p.account_status = ${profile.accountStatus}
        and date_trunc('milliseconds', p.updated_at) = ${profile.updatedAt.toISOString()}
        and e.action = ('account_' || p.account_status::text) and e.expires_at <= now()
      returning p.user_id, e.actor_user_id
    )
    insert into user_moderation_events (target_user_id, actor_user_id, action, reason)
    select user_id, actor_user_id, 'account_active', 'Scheduled restriction or suspension expired.' from released
  `);
  const [current] = await db.select().from(userProfiles).where(eq(userProfiles.userId, profile.userId)).limit(1);
  return current ?? profile;
}
