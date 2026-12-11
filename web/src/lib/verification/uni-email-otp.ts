import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const UNI_EMAIL_OTP_TTL_MINUTES = 10;
export const UNI_EMAIL_OTP_TTL_MS = UNI_EMAIL_OTP_TTL_MINUTES * 60 * 1000;
export const UNI_EMAIL_OTP_COOLDOWN_MS = 60 * 1000;
export const UNI_EMAIL_OTP_MAX_SENDS_PER_HOUR = 5;
export const UNI_EMAIL_OTP_MAX_ATTEMPTS = 5;

export type StoredUniEmailOtpState = {
  universityId: string;
  universityName: string;
  uniEmail: string;
  studentRegNoHash: string;
  otpHash: string;
  attempts: number;
  sentAt: number[];
};

export function getUniEmailOtpIdentifier(userId: string): string {
  return `uni-email-otp:${userId}`;
}

function getOtpSigningSecret(): string {
  const secret =
    process.env.VERIFICATION_HMAC_SECRET || process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "Missing VERIFICATION_HMAC_SECRET or BETTER_AUTH_SECRET for OTP hashing."
    );
  }
  return secret;
}

export function generateSixDigitOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function hashUniEmailOtp(
  userId: string,
  uniEmail: string,
  otp: string
): string {
  const normalizedEmail = uniEmail.trim().toLowerCase();
  return createHmac("sha256", getOtpSigningSecret())
    .update(`uni-email-otp:${userId}:${normalizedEmail}:${otp.trim()}`)
    .digest("hex");
}

export function verifyUniEmailOtpHash(
  userId: string,
  uniEmail: string,
  otp: string,
  expectedHash: string
): boolean {
  const computed = hashUniEmailOtp(userId, uniEmail, otp);
  const a = Buffer.from(computed, "utf8");
  const b = Buffer.from(expectedHash, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function maskEmailAddress(email: string): string {
  const at = email.indexOf("@");
  if (at <= 1) return email;
  const local = email.slice(0, at);
  const domain = email.slice(at);
  if (local.length <= 4) {
    return `${local[0]}***${domain}`;
  }
  return `${local.slice(0, 2)}***${local.slice(-2)}${domain}`;
}

export function parseStoredOtpState(
  raw: string
): StoredUniEmailOtpState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StoredUniEmailOtpState>;
    if (
      typeof parsed.universityId !== "string" ||
      typeof parsed.universityName !== "string" ||
      typeof parsed.uniEmail !== "string" ||
      typeof parsed.studentRegNoHash !== "string" ||
      typeof parsed.otpHash !== "string" ||
      typeof parsed.attempts !== "number" ||
      !Array.isArray(parsed.sentAt)
    ) {
      return null;
    }
    return parsed as StoredUniEmailOtpState;
  } catch {
    return null;
  }
}
