import { z } from "zod";

export const aiPrecheckResultSchema = z.object({
  isStudentIdCard: z.boolean(),
  readability: z.enum(["clear", "slightly_blurry", "unreadable"]),
  nameMatches: z.enum(["match", "partial", "mismatch", "unclear"]),
  universityMatches: z.enum(["match", "partial", "mismatch", "unclear"]),
  regNoMatches: z.enum(["match", "mismatch", "unclear"]),
  recommendation: z.enum([
    "likely_valid",
    "needs_careful_review",
    "likely_invalid",
  ]),
  flags: z.array(z.string().max(120)).max(5),
});

export type AiIdPrecheck = z.infer<typeof aiPrecheckResultSchema> & {
  model: string;
  checkedAt: string;
};

type PrecheckInput = {
  imageBytes: ArrayBuffer;
  mimeType: string;
  expectedName: string;
  expectedUniversity: string;
  expectedRegNo: string;
};

const DEFAULT_MODEL = "gemini-2.5-flash";

export function isAiPrecheckConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * Uses Gemini Vision (structured JSON output) to pre-check a student ID upload
 * against the student's profile details. Returns null on missing key or network/API
 * error so students are never blocked by AI downtime.
 *
 * Privacy: instructs the model to output ONLY match statuses and short non-PII flags
 * (never echo raw NIC numbers or registration numbers into stored JSON).
 */
export async function runAiStudentIdPrecheck(
  input: PrecheckInput
): Promise<AiIdPrecheck | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_PRECHECK_MODEL || DEFAULT_MODEL;
  const base64Image = Buffer.from(input.imageBytes).toString("base64");

  const prompt = [
    "You are a student verification assistant for UniMe, a Sri Lankan university platform.",
    "Inspect this uploaded image and compare it against the student's submitted details:",
    `- Submitted display name: ${input.expectedName}`,
    `- Submitted university/institute: ${input.expectedUniversity}`,
    `- Submitted registration/index number: ${input.expectedRegNo}`,
    "",
    "Rules:",
    "1. Check whether the image is actually a university or higher-education student ID card (or official student registration document).",
    "2. Students are encouraged to cover their NIC number for privacy; a covered NIC is normal and NOT a defect.",
    "3. Compare visible name, university/institute name or logo, and registration/index number against the submitted values (allow reasonable initials/abbreviations for Sri Lankan names and campus acronyms like UOM, UCSC, SLIIT, NSBM, NIBM).",
    "4. NEVER include any NIC number, raw registration number, phone number, or full personal address in `flags`. Keep flags short, neutral, and non-PII (e.g. 'Matches university logo', 'Photo slightly dark', 'Name initials match').",
  ].join("\n");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14_000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: input.mimeType,
                  data: base64Image,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              isStudentIdCard: { type: "BOOLEAN" },
              readability: {
                type: "STRING",
                enum: ["clear", "slightly_blurry", "unreadable"],
              },
              nameMatches: {
                type: "STRING",
                enum: ["match", "partial", "mismatch", "unclear"],
              },
              universityMatches: {
                type: "STRING",
                enum: ["match", "partial", "mismatch", "unclear"],
              },
              regNoMatches: {
                type: "STRING",
                enum: ["match", "mismatch", "unclear"],
              },
              recommendation: {
                type: "STRING",
                enum: ["likely_valid", "needs_careful_review", "likely_invalid"],
              },
              flags: {
                type: "ARRAY",
                items: { type: "STRING" },
              },
            },
            required: [
              "isStudentIdCard",
              "readability",
              "nameMatches",
              "universityMatches",
              "regNoMatches",
              "recommendation",
              "flags",
            ],
          },
        },
      }),
    });

    if (!response.ok) {
      console.warn(
        `Gemini ID pre-check returned HTTP ${response.status}; falling back to manual review.`
      );
      return null;
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsed = aiPrecheckResultSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success) {
      console.warn("Gemini ID pre-check returned unexpected schema; skipping.");
      return null;
    }

    return {
      ...parsed.data,
      model,
      checkedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.warn(
      "Gemini ID pre-check failed; falling back to manual review:",
      err instanceof Error ? err.message : err
    );
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
