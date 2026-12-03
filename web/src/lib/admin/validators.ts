import { z } from "zod";
import { accountStatusEnum, userRoleEnum, verificationBadgeEnum } from "@/db/schema";

export const userId = z.string().trim().min(1).max(128);
export const uuid = z.uuid();
export const reason = z.string().trim().min(3, "Enter a reason of at least 3 characters.").max(240);
export const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use letters, numbers, and hyphens for the slug.").max(72);

export const userFilters = z.object({
  q: z.string().trim().max(100).catch("").default(""),
  universityId: z.union([uuid, z.literal("custom"), z.literal("unset"), z.literal("")]).catch("").default(""),
  faculty: z.string().trim().max(120).catch("").default(""),
  degree: z.string().trim().max(160).catch("").default(""),
  role: z.enum(userRoleEnum.enumValues).optional().catch(undefined),
  status: z.enum(accountStatusEnum.enumValues).optional().catch(undefined),
  verification: z.enum(verificationBadgeEnum.enumValues).optional().catch(undefined),
  provider: z.enum(["yes", "no"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(100000).catch(1).default(1),
});

export const pageNumber = userFilters.shape.page;

export function searchText(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

export function searchPattern(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}
