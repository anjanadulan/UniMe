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
      .min(2, "Enter your degree program.")
      .max(100, "Degree program must be at most 100 characters."),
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


export const requestUniEmailOtpSchema = z.object({
  universityId: z
    .string()
    .trim()
    .uuid("Select a listed university with campus email support."),
  studentRegNo: z
    .string()
    .trim()
    .min(3, "Enter your student registration / index number.")
    .max(40, "Registration number is too long."),
  uniEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid university student email address.")
    .max(160, "Email address is too long."),
});

export const verifyUniEmailOtpSchema = z.object({
  otp: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]+/g, ""))
    .refine((v) => /^\d{6}$/.test(v), {
      message: "Enter the 6-digit verification code sent to your campus email.",
    }),
});

/**
 * Checks whether an email's domain matches any allowed domain (exact or subdomain)
 * for the selected university.
 */
export function emailMatchesAllowedDomains(
  email: string,
  allowedEmailDomains: string[]
): boolean {
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex === -1 || atIndex === trimmed.length - 1) return false;
  const domain = trimmed.slice(atIndex + 1);

  return allowedEmailDomains.some((rawAllowed) => {
    const allowed = rawAllowed.trim().toLowerCase();
    if (!allowed) return false;
    return domain === allowed || domain.endsWith(`.${allowed}`);
  });
}

/**
 * Cross-checks an entered student registration/index number against a campus email local part.
 * - If the email local part looks index-based (contains 4+ digits, e.g. `it22123456@my.sliit.lk`,
 *   `220123x@uom.lk`, `2022cs001@stu.ucsc.cmb.ac.lk`, `e21001@eng.pdn.ac.lk`), verifies the
 *   index number aligns with the email local part.
 * - If the email local part is name-based (e.g. `anjana.dulan@iit.ac.lk`), allows it cleanly.
 */
export function checkIndexMatchesUniEmail(
  studentRegNo: string,
  uniEmail: string
): { ok: true } | { ok: false; reason: string } {
  const atIndex = uniEmail.lastIndexOf("@");
  if (atIndex <= 0) {
    return { ok: false, reason: "Invalid student email address." };
  }

  const cleanLocal = uniEmail
    .slice(0, atIndex)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  const cleanReg = studentRegNo
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

  if (cleanReg.length < 3) {
    return { ok: false, reason: "Enter a valid student registration / index number." };
  }

  const localDigits = cleanLocal.replace(/[^0-9]/g, "");
  if (localDigits.length < 4) {
    return { ok: true };
  }

  const regDigits = cleanReg.replace(/[^0-9]/g, "");
  const alnumMatch =
    cleanLocal.includes(cleanReg) || cleanReg.includes(cleanLocal);
  const digitMatch =
    regDigits.length >= 4 &&
    (localDigits.includes(regDigits) || regDigits.includes(localDigits));

  if (alnumMatch || digitMatch) {
    return { ok: true };
  }

  return {
    ok: false,
    reason:
      "The student email address does not match the registration / index number you entered. Use your own campus email and matching index number.",
  };
}

export type RequiredProfileSnapshot = {
  handle: string | null | undefined;
  displayName: string | null | undefined;
  universityId: string | null | undefined;
  customUniversityName: string | null | undefined;
  degreeProgram: string | null | undefined;
};

export type RequiredProfileFieldKey =
  | "handle"
  | "displayName"
  | "universityId"
  | "customUniversityName"
  | "degreeProgram";

export function getMissingRequiredProfileFields(
  profile: RequiredProfileSnapshot
): RequiredProfileFieldKey[] {
  const missing: RequiredProfileFieldKey[] = [];
  const handleCheck = handleSchema.safeParse(profile.handle ?? "");
  if (!handleCheck.success) missing.push("handle");

  const displayName = (profile.displayName ?? "").trim();
  if (displayName.length < 2 || displayName.length > 60) {
    missing.push("displayName");
  }

  const hasUniversityId = Boolean(profile.universityId?.trim());
  const customUni = (profile.customUniversityName ?? "").trim();
  if (!hasUniversityId && customUni.length < 3) {
    missing.push("universityId");
  }

  const degree = (profile.degreeProgram ?? "").trim();
  if (degree.length < 2 || degree.length > 100) {
    missing.push("degreeProgram");
  }

  return missing;
}

export function isRequiredProfileComplete(profile: RequiredProfileSnapshot): boolean {
  return getMissingRequiredProfileFields(profile).length === 0;
}

export function validateRequiredProfileFields(input: {
  handle: string;
  displayName: string;
  universityId: string;
  customUniversityName: string;
  degreeProgram: string;
}): Record<string, string> {
  const fieldErrors: Record<string, string> = {};

  const parsedHandle = handleSchema.safeParse(input.handle);
  if (!parsedHandle.success) {
    fieldErrors.handle =
      parsedHandle.error.issues[0]?.message ?? "Enter a valid username (3–24 chars).";
  }

  const cleanName = input.displayName.trim();
  if (cleanName.length < 2) {
    fieldErrors.displayName = "Display name must be at least 2 characters.";
  } else if (cleanName.length > 60) {
    fieldErrors.displayName = "Display name must be at most 60 characters.";
  }

  const cleanUni = input.universityId.trim();
  const cleanCustomUni = input.customUniversityName.trim();
  if (!cleanUni) {
    fieldErrors.universityId = "Select your university or institute.";
  } else if (cleanUni === "__other__") {
    if (cleanCustomUni.length < 3) {
      fieldErrors.customUniversityName = "Enter your institute name (min 3 characters).";
    } else if (cleanCustomUni.length > 120) {
      fieldErrors.customUniversityName = "University name must be at most 120 characters.";
    }
  } else if (!z.string().uuid().safeParse(cleanUni).success) {
    fieldErrors.universityId = "Invalid university selection.";
  }

  const cleanDegree = input.degreeProgram.trim();
  if (cleanDegree.length < 2) {
    fieldErrors.degreeProgram = "Enter your degree program.";
  } else if (cleanDegree.length > 100) {
    fieldErrors.degreeProgram = "Degree program must be at most 100 characters.";
  }

  return fieldErrors;
}
