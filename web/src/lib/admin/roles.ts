import { and, eq, ne } from "drizzle-orm";
import { userProfiles } from "@/db/schema";
import type { DatabaseTransaction } from "@/db/transaction";

export async function hasOtherActiveAdmin(tx: DatabaseTransaction, targetId: string) {
  const [other] = await tx.select({ id: userProfiles.userId }).from(userProfiles).where(and(
    eq(userProfiles.role, "admin"), eq(userProfiles.accountStatus, "active"), ne(userProfiles.userId, targetId),
  )).limit(1);
  return Boolean(other);
}
