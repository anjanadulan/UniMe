import { z } from "zod";

export const RESERVED_HANDLES = new Set([
  "admin",
  "administrator",
  "api",
  "auth",
  "callback",
  "help",
  "home",
  "login",
  "logout",
  "me",
  "mod",
  "moderator",
  "onboarding",
  "privacy",
  "profile",
  "root",
  "settings",
  "signin",
  "signup",
  "staff",
  "status",
  "support",
  "system",
  "terms",
  "u",
  "unime",
  "user",
  "users",
  "verify",
]);

export const HANDLE_REGEX = /^[a-z0-9_]{3,24}$/;

export function normalizeHandle(input: string): string {
  return input.trim().toLowerCase().replace(/^@+/, "");
}

/**
 * Normalizes Sri Lankan mobile numbers to E.164 (`+947XXXXXXXX`).
 * Accepts `07XXXXXXXX`, `7XXXXXXXX`, `947XXXXXXXX`, or `+947XXXXXXXX`.
 */
export function normalizeSriLankaWhatsApp(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const digits = trimmed.replace(/[\s()-]+/g, "");
  if (/^\+947\d{8}$/.test(digits)) return digits;
  if (/^947\d{8}$/.test(digits)) return `+${digits}`;
  if (/^07\d{8}$/.test(digits)) return `+94${digits.slice(1)}`;
  if (/^7\d{8}$/.test(digits)) return `+94${digits}`;

  return null;
}

export function parseSkillsInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(",")) {
    const cleaned = part.trim().replace(/\s+/g, " ");
    if (!cleaned || cleaned.length > 32) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= 12) break;
  }

  return result;
}

export const handleSchema = z
  .string()
  .transform(normalizeHandle)
  .refine((val) => HANDLE_REGEX.test(val), {
    message: "Username must be 3–24 lowercase letters, numbers, or underscores.",
  })
  .refine((val) => !RESERVED_HANDLES.has(val), {
    message: "That username is reserved.",
  });

export const onboardingSchema = z
  .object({
    handle: handleSchema,
    displayName: z
      .string()
      .trim()
      .min(2, "Display name must be at least 2 characters.")
      .max(60, "Display name must be at most 60 characters."),
    universityId: z.string().trim().optional().default(""),
    customUniversityName: z
      .string()
      .trim()
      .max(120, "University name must be at most 120 characters.")
      .optional()
      .default(""),
    faculty: z
      .string()
      .trim()
      .max(80, "Faculty must be at most 80 characters.")
      .optional()
      .default(""),
    degreeProgram: z
      .string()
      .trim()
      .max(100, "Degree program must be at most 100 characters.")
      .optional()
      .default(""),
    intakeYear: z
      .string()
      .trim()
      .optional()
      .default("")
      .transform((val) => (val ? Number.parseInt(val, 10) : null))
      .refine(
        (val) => val === null || (Number.isInteger(val) && val >= 2015 && val <= 2040),
        { message: "Intake year must be between 2015 and 2040." }
      ),
    bio: z
      .string()
      .trim()
      .max(280, "Bio must be at most 280 characters.")
      .optional()
      .default(""),
    skillsRaw: z.string().optional().default(""),
    canOfferServices: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (!data.universityId) {
      ctx.addIssue({
        code: "custom",
        path: ["universityId"],
        message: "Select your university or institute.",
      });
      return;
    }
    if (data.universityId === "__other__") {
      if (data.customUniversityName.length < 3) {
        ctx.addIssue({
          code: "custom",
          path: ["customUniversityName"],
          message: "Enter your institute name (min 3 characters).",
        });
      }
      return;
    }
    if (!z.string().uuid().safeParse(data.universityId).success) {
      ctx.addIssue({
        code: "custom",
        path: ["universityId"],
        message: "Invalid university selection.",
      });
    }
  });

export const profileUpdateSchema = onboardingSchema.and(
  z.object({
    whatsappRaw: z.string().optional().default(""),
    contactPreference: z.enum(["in_app", "whatsapp_on_accept"]).default("in_app"),
  })
).superRefine((data, ctx) => {
  const trimmedWa = data.whatsappRaw.trim();
  if (trimmedWa && !normalizeSriLankaWhatsApp(trimmedWa)) {
    ctx.addIssue({
      code: "custom",
      path: ["whatsappRaw"],
      message: "Enter a valid Sri Lankan mobile number (e.g. 0771234567 or +94771234567).",
    });
  }
  if (data.contactPreference === "whatsapp_on_accept" && !trimmedWa) {
    ctx.addIssue({
      code: "custom",
      path: ["whatsappRaw"],
      message: "Add a WhatsApp number or switch contact preference to in-app inquiries.",
    });
  }
});

export const studentIdSubmissionSchema = z
  .object({
    universityId: z.string().trim().optional().default(""),
    customUniversityName: z.string().trim().max(120).optional().default(""),
    studentRegNo: z
      .string()
      .trim()
      .min(3, "Enter your student registration / index number.")
      .max(40, "Registration number is too long."),
    proofObjectKey: z
      .string()
      .trim()
      .min(5, "Upload a photo of your student ID first.")
      .max(255),
  })
  .superRefine((data, ctx) => {
    if (!data.universityId) {
      ctx.addIssue({
        code: "custom",
        path: ["universityId"],
        message: "Select your university or institute.",
      });
      return;
    }
    if (data.universityId === "__other__" && data.customUniversityName.length < 3) {
      ctx.addIssue({
        code: "custom",
        path: ["customUniversityName"],
        message: "Enter your institute name (min 3 characters).",
      });
    }
  });
