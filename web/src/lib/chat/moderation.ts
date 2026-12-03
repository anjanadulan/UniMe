export const MAX_CHAT_MESSAGE_LENGTH = 1000;

/**
 * Matches strings containing ONLY:
 * - Standard printable English ASCII characters (letters, digits, punctuation, space)
 * - Newlines and tabs
 * - Valid Unicode emojis (single pictographics, skin-tone modifiers, ZWJ sequences,
 *   regional indicator flags, subdivision tag flags, and keycap sequences)
 *
 * Rejects non-English scripts, control characters, bidi overrides, and bare invisible chars.
 */
const ENGLISH_AND_EMOJI_ONLY_RE =
  /^(?:[\x20-\x7E\n\t]|(?:[\u{1F1E6}-\u{1F1FF}]{2})|(?:\u{1F3F4}[\u{E0061}-\u{E007A}]+\u{E007F})|(?:[#*0-9]\uFE0F?\u20E3)|(?:\p{Extended_Pictographic}(?:\uFE0E|\uFE0F|[\u{1F3FB}-\u{1F3FF}])?(?:\u200D\p{Extended_Pictographic}(?:\uFE0E|\uFE0F|[\u{1F3FB}-\u{1F3FF}])?)*))+$/u;

// Whole-word English profanity, slurs, and severe harassment blocklist.
// Matched on normalized whole tokens to avoid false positives on benign words
// (e.g. "class", "assignment", "assistant", "hello", "document").
const BLOCKED_WORDS: readonly string[] = [
  "arsehole",
  "asshole",
  "assholes",
  "bastard",
  "bastards",
  "bitch",
  "bitches",
  "bitching",
  "blowjob",
  "bullshit",
  "cock",
  "cocks",
  "cocksucker",
  "cunt",
  "cunts",
  "dick",
  "dickhead",
  "dicks",
  "dumbass",
  "fag",
  "faggot",
  "faggots",
  "fuck",
  "fucked",
  "fucker",
  "fuckers",
  "fuckin",
  "fucking",
  "fucks",
  "handjob",
  "jackass",
  "jerkoff",
  "kys",
  "motherfucker",
  "motherfuckers",
  "motherfucking",
  "nigga",
  "niggas",
  "nigger",
  "niggers",
  "porn",
  "porno",
  "pussy",
  "pussies",
  "rape",
  "rapist",
  "retard",
  "retarded",
  "retards",
  "shit",
  "shithead",
  "shits",
  "shitty",
  "slut",
  "sluts",
  "stfu",
  "twat",
  "whore",
  "whores",
  "wanker",
  "wankers",
];

const BLOCKED_PHRASES: readonly string[] = [
  "kill yourself",
  "kill urself",
  "go kill yourself",
  "son of a bitch",
  "piece of shit",
  "fuck off",
  "fuck you",
  "f u c k",
  "s h i t",
];

const LEET_MAP: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
};

function decodeLeet(token: string): string {
  let out = "";
  for (const ch of token) {
    out += LEET_MAP[ch] ?? ch;
  }
  return out;
}

function getBlockedWordSet(): Set<string> {
  const set = new Set<string>(BLOCKED_WORDS);
  if (typeof process !== "undefined" && process.env?.CHAT_EXTRA_BLOCKED_WORDS) {
    for (const raw of process.env.CHAT_EXTRA_BLOCKED_WORDS.split(",")) {
      const cleaned = raw.trim().toLowerCase();
      if (cleaned) set.add(cleaned);
    }
  }
  return set;
}

/**
 * Normalizes line breaks and common mobile smart punctuation into standard ASCII
 * so mobile keyboard auto-punctuation does not trigger false character rejections.
 */
export function normalizeChatInput(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function isEnglishAndEmojiOnly(normalizedText: string): boolean {
  if (!normalizedText) return false;
  return ENGLISH_AND_EMOJI_ONLY_RE.test(normalizedText);
}

export function containsBlockedWords(normalizedText: string): boolean {
  const blockedSet = getBlockedWordSet();
  const lowered = normalizedText.toLowerCase();

  // Check multi-word phrases (ignoring repeated whitespace and punctuation)
  const phraseNormalized = decodeLeet(lowered)
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const phrase of BLOCKED_PHRASES) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(phraseNormalized)) {
      return true;
    }
  }

  // Tokenize keeping letters, digits, and common leetspeak symbols attached to words
  const rawTokens = lowered.match(/[a-z0-9@$!]+/g) ?? [];
  for (const rawToken of rawTokens) {
    const decoded = decodeLeet(rawToken).replace(/[^a-z]/g, "");
    if (!decoded) continue;

    // 1. Direct normalized word match
    if (blockedSet.has(decoded)) return true;

    // 2. Collapse stretched characters (e.g. "fuuuuck" -> "fuck", "shiiiit" -> "shit")
    const collapsedSingle = decoded.replace(/(.)\1+/g, "$1");
    if (blockedSet.has(collapsedSingle)) return true;

    const collapsedDouble = decoded.replace(/(.)\1{2,}/g, "$1$1");
    if (blockedSet.has(collapsedDouble)) return true;
  }

  return false;
}

export type ChatValidationResult =
  | { ok: true; body: string }
  | { ok: false; code: "empty" | "too_long" | "invalid_chars" | "blocked_words"; error: string };

export function validateAndPrepareChatMessage(raw: string): ChatValidationResult {
  const body = normalizeChatInput(raw);

  if (body.length === 0) {
    return {
      ok: false,
      code: "empty",
      error: "Message cannot be empty.",
    };
  }

  if (body.length > MAX_CHAT_MESSAGE_LENGTH) {
    return {
      ok: false,
      code: "too_long",
      error: `Message must be ${MAX_CHAT_MESSAGE_LENGTH} characters or fewer.`,
    };
  }

  if (!isEnglishAndEmojiOnly(body)) {
    return {
      ok: false,
      code: "invalid_chars",
      error: "Only English characters, numbers, punctuation, and emojis are allowed.",
    };
  }

  if (containsBlockedWords(body)) {
    return {
      ok: false,
      code: "blocked_words",
      error: "Message contains blocked language. Please keep Campus Lounge respectful.",
    };
  }

  return { ok: true, body };
}
