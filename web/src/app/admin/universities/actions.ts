"use server";

import { and, eq, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { studentVerifications, universities, userProfiles } from "@/db/schema";
import { parseAdminForm, recordEvent, rejectAdminChange, runAdminMutation, type AdminResult } from "@/lib/admin/mutations";
import { slug, uuid } from "@/lib/admin/validators";

const campusFields = z.object({
  name: z.string().trim().min(2).max(120),
  shortName: z.string().trim().min(2).max(40),
  slug,
  domains: z.string().max(1500).transform((text) => [...new Set(text.toLowerCase().split(/[\s,]+/).filter(Boolean))])
    .pipe(z.array(z.string().max(253).regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/, "Enter bare email domains, such as campus.ac.lk.")).max(20)),
  active: z.literal("on").optional(),
});
const inputSchema = z.discriminatedUnion("operation", [
  campusFields.extend({ operation: z.literal("create"), customName: z.string().trim().min(1).max(120).optional() }),
  campusFields.extend({ operation: z.literal("edit"), id: uuid }),
  z.object({ operation: z.enum(["deactivate", "delete"]), id: uuid }),
  z.object({ operation: z.literal("reassign"), id: uuid, customName: z.string().trim().min(1).max(120) }),
]);

export async function manageUniversity(_state: AdminResult | null, form: FormData) {
  return runAdminMutation("/admin/universities", async (tx, actor) => {
    const input = parseAdminForm(inputSchema, form);
    let campusId: string;
    let label: string;
    if (input.operation === "create" || input.operation === "edit") {
      const values = { name: input.name, shortName: input.shortName, slug: input.slug, isActive: Boolean(input.active), allowedEmailDomains: input.domains };
      if (values.isActive && input.domains.length) {
        const [duplicate] = await tx.select({ name: universities.name }).from(universities).where(and(
          eq(universities.isActive, true),
          input.operation === "edit" ? sql`${universities.id} <> ${input.id}` : undefined,
          or(...input.domains.map((domain) => sql`exists (select 1 from unnest(${universities.allowedEmailDomains}) as e(domain) where lower(trim(e.domain)) = ${domain})`)),
        )).limit(1);
        if (duplicate) rejectAdminChange(`A listed domain is already in use by ${duplicate.name}.`);
      }
      const [campus] = input.operation === "create"
        ? await tx.insert(universities).values(values).returning()
        : await tx.update(universities).set(values).where(eq(universities.id, input.id)).returning();
      if (!campus) rejectAdminChange("University not found.");
      campusId = campus.id;
      label = campus.name;
    } else {
      const [campus] = await tx.select().from(universities).where(eq(universities.id, input.id)).for("update");
      if (!campus) rejectAdminChange("University not found.");
      campusId = campus.id;
      label = campus.name;
      if (input.operation === "deactivate") {
        await tx.update(universities).set({ isActive: false }).where(eq(universities.id, campusId));
      }
      if (input.operation === "delete") {
        const [[profile], [verification]] = await Promise.all([
          tx.select({ id: userProfiles.userId }).from(userProfiles).where(eq(userProfiles.universityId, campusId)).limit(1),
          tx.select({ id: studentVerifications.id }).from(studentVerifications).where(eq(studentVerifications.universityId, campusId)).limit(1),
        ]);
        if (profile || verification) rejectAdminChange("University has linked profiles or verification records. Deactivate it instead.");
        await tx.delete(universities).where(eq(universities.id, campusId));
      }
      if (input.operation === "reassign" && !campus.isActive) rejectAdminChange("Choose an active university.");
    }
    if ((input.operation === "create" || input.operation === "reassign") && input.customName) {
      const changed = await tx.update(userProfiles).set({ universityId: campusId, customUniversityName: null, updatedAt: new Date() })
        .where(and(isNull(userProfiles.universityId), sql`lower(trim(${userProfiles.customUniversityName})) = lower(trim(${input.customName}))`))
        .returning({ id: userProfiles.userId });
      if (!changed.length) rejectAdminChange("No profiles still use that custom university name.");
      await recordEvent(tx, actor, "university_promoted", `${input.customName} to ${label}. ${changed.length} profiles reassigned.`);
      return `${changed.length} profiles reassigned to ${label}.`;
    }
    await recordEvent(tx, actor, `university_${input.operation}`, `${label} (${campusId})`);
    return "University directory updated.";
  }, ["/onboarding", "/settings/profile"]);
}
