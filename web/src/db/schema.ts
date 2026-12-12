import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { AiIdPrecheck } from "@/lib/verification/ai-precheck";

// ============================================================================
// Better Auth Core Tables (managed inside Neon Postgres)
// ============================================================================

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("idx_session_user_id").on(table.userId)]
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_account_user_id").on(table.userId)]
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_verification_identifier").on(table.identifier)]
);

// ============================================================================
// UniMe Domain Tables (Universities, Campus Profiles, Verifications, Moderation)
// ============================================================================

export const userRoleEnum = pgEnum("user_role", ["student", "moderator", "admin"]);

export const accountStatusEnum = pgEnum("account_status", [
  "active",
  "restricted",
  "suspended",
  "deleted",
]);

export const verificationMethodEnum = pgEnum("verification_method", [
  "google_uni_domain",
  "uni_email_otp",
  "student_id_card",
  "moderator_vouch",
]);

export const verificationStatusEnum = pgEnum("verification_status", [
  "pending",
  "approved",
  "rejected",
  "expired",
]);

export const verificationBadgeEnum = pgEnum("verification_badge", [
  "unverified",
  "pending",
  "verified",
]);

export const contactPreferenceEnum = pgEnum("contact_preference", [
  "in_app",
  "whatsapp_on_accept",
]);

export const universities = pgTable(
  "universities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    allowedEmailDomains: text("allowed_email_domains")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_universities_active").on(table.isActive, table.name)]
);

export const userProfiles = pgTable(
  "user_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    role: userRoleEnum("role").notNull().default("student"),
    accountStatus: accountStatusEnum("account_status").notNull().default("active"),
    statusReason: text("status_reason"),
    handle: text("handle"),
    displayName: text("display_name").notNull(),
    avatarUrl: text("avatar_url"),
    avatarSeed: text("avatar_seed").notNull(),
    bio: text("bio"),
    universityId: uuid("university_id").references(() => universities.id, {
      onDelete: "set null",
    }),
    customUniversityName: text("custom_university_name"),
    faculty: text("faculty"),
    degreeProgram: text("degree_program"),
    intakeYear: smallint("intake_year"),
    skills: text("skills")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    canOfferServices: boolean("can_offer_services").notNull().default(false),
    whatsappNumber: text("whatsapp_number"),
    contactPreference: contactPreferenceEnum("contact_preference")
      .notNull()
      .default("in_app"),
    verificationStatus: verificationBadgeEnum("verification_status")
      .notNull()
      .default("unverified"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("idx_user_profiles_handle_lower")
      .on(sql`lower(${table.handle})`)
      .where(sql`${table.handle} IS NOT NULL`),
    index("idx_user_profiles_campus_verified").on(
      table.universityId,
      table.verificationStatus,
      table.canOfferServices
    ),
    check(
      "chk_user_profiles_handle_format",
      sql`${table.handle} IS NULL OR ${table.handle} ~ '^[a-z0-9_]{3,24}$'`
    ),
    check(
      "chk_user_profiles_intake_year",
      sql`${table.intakeYear} IS NULL OR (${table.intakeYear} BETWEEN 2015 AND 2040)`
    ),
    check(
      "chk_user_profiles_bio_length",
      sql`${table.bio} IS NULL OR char_length(${table.bio}) <= 280`
    ),
    check(
      "chk_user_profiles_onboarding_complete",
      sql`${table.onboardingCompletedAt} IS NULL OR (${table.handle} IS NOT NULL AND (${table.universityId} IS NOT NULL OR ${table.customUniversityName} IS NOT NULL))`
    ),
  ]
);

// Outstanding private objects only. No cascading FK: an account purge must
// not discard a cleanup ticket before its object has actually been removed.
export const verificationUploads = pgTable(
  "verification_uploads",
  {
    objectKey: text("object_key").primaryKey(),
    userId: text("user_id").notNull(),
    stage: text("stage", { enum: ["uploading", "ready", "retired"] }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true })
      .notNull()
      .default(sql`now() + interval '1 hour'`),
  },
  (table) => [
    check("chk_upload_stage", sql`${table.stage} in ('uploading', 'ready', 'retired')`),
    uniqueIndex("idx_verification_uploads_current")
      .on(table.userId)
      .where(sql`${table.stage} <> 'retired'`),
    index("idx_verification_uploads_expiry").on(table.expiresAt),
  ]
);

export const studentVerifications = pgTable(
  "student_verifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    universityId: uuid("university_id").references(() => universities.id, {
      onDelete: "set null",
    }),
    customUniversityName: text("custom_university_name"),
    method: verificationMethodEnum("method").notNull(),
    status: verificationStatusEnum("status").notNull().default("pending"),
    uniEmail: text("uni_email"),
    studentRegNoHash: text("student_reg_no_hash"),
    proofObjectKey: text("proof_object_key"),
    aiPrecheck: jsonb("ai_precheck").$type<AiIdPrecheck | null>(),
    reviewedBy: text("reviewed_by").references(() => user.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("idx_verifications_approved_uni_email")
      .on(sql`lower(${table.uniEmail})`)
      .where(sql`${table.status} = 'approved' AND ${table.uniEmail} IS NOT NULL`),
    uniqueIndex("idx_verifications_approved_reg_hash")
      .on(
        sql`COALESCE(${table.universityId}::text, lower(${table.customUniversityName}))`,
        table.studentRegNoHash
      )
      .where(sql`${table.status} = 'approved' AND ${table.studentRegNoHash} IS NOT NULL`),
    uniqueIndex("idx_verifications_one_pending_per_user")
      .on(table.userId)
      .where(sql`${table.status} = 'pending'`),
    index("idx_verifications_pending_queue")
      .on(table.createdAt)
      .where(sql`${table.status} = 'pending'`),
    index("idx_verifications_user_id").on(table.userId, table.createdAt),
    index("idx_verifications_proof_key")
      .on(table.proofObjectKey)
      .where(sql`${table.proofObjectKey} IS NOT NULL`),
    check(
      "chk_verifications_campus_present",
      sql`${table.universityId} IS NOT NULL OR ${table.customUniversityName} IS NOT NULL`
    ),
  ]
);

export const userModerationEvents = pgTable(
  "user_moderation_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    targetUserId: text("target_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    actorUserId: text("actor_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    action: text("action").notNull(),
    reason: text("reason").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_moderation_events_target").on(table.targetUserId, table.createdAt),
  ]
);

// ============================================================================
// UniMe Group Chat Tables (Campus Lounge)
// ============================================================================

export const chatRooms = pgTable(
  "chat_rooms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_chat_rooms_active").on(table.isActive, table.slug)]
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roomId: uuid("room_id")
      .notNull()
      .references(() => chatRooms.id, { onDelete: "cascade" }),
    senderId: text("sender_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    replyToId: uuid("reply_to_id").references((): AnyPgColumn => chatMessages.id, {
      onDelete: "set null",
    }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedBy: text("deleted_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_chat_messages_room_timeline").on(
      table.roomId,
      table.createdAt,
      table.id
    ),
    index("idx_chat_messages_sender_recent").on(table.senderId, table.createdAt),
    index("idx_chat_messages_room_deleted")
      .on(table.roomId, table.deletedAt)
      .where(sql`${table.deletedAt} IS NOT NULL`),
    check(
      "chk_chat_messages_body_length",
      sql`char_length(btrim(${table.body})) BETWEEN 1 AND 1000`
    ),
  ]
);

// ============================================================================
// UniMe AI Admin Settings, Per-User Quota Overrides & Privacy-Safe Telemetry
// ============================================================================

export const aiSettings = pgTable(
  "ai_settings",
  {
    id: text("id").primaryKey().default("default"),
    enabled: boolean("enabled").notNull().default(true),
    smartModel: text("smart_model").notNull().default("gemini-2.5-flash"),
    fastModel: text("fast_model").notNull().default("gemini-2.5-flash-lite"),
    dailyLimit: integer("daily_limit").notNull().default(30),
    cooldownMs: integer("cooldown_ms").notNull().default(3000),
    disabledMessage: text("disabled_message"),
    updatedBy: text("updated_by").references(() => user.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("chk_ai_settings_singleton", sql`${table.id} = 'default'`),
    check(
      "chk_ai_settings_daily_limit",
      sql`${table.dailyLimit} BETWEEN 5 AND 500`
    ),
    check(
      "chk_ai_settings_cooldown_ms",
      sql`${table.cooldownMs} BETWEEN 1000 AND 30000`
    ),
  ]
);

export const aiUserQuotas = pgTable(
  "ai_user_quotas",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    dailyLimit: integer("daily_limit").notNull(),
    note: text("note"),
    updatedBy: text("updated_by").references(() => user.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "chk_ai_user_quotas_daily_limit",
      sql`${table.dailyLimit} BETWEEN 0 AND 500`
    ),
  ]
);

export const aiUsageDaily = pgTable(
  "ai_usage_daily",
  {
    day: text("day").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    promptCount: integer("prompt_count").notNull().default(0),
    smartCount: integer("smart_count").notNull().default(0),
    fastCount: integer("fast_count").notNull().default(0),
    lastPromptAt: timestamp("last_prompt_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.day, table.userId] }),
    index("idx_ai_usage_daily_user").on(table.userId, table.day),
    index("idx_ai_usage_daily_day").on(table.day),
    check(
      "chk_ai_usage_daily_counts",
      sql`${table.promptCount} >= 0 AND ${table.smartCount} >= 0 AND ${table.fastCount} >= 0`
    ),
  ]
);

// ============================================================================
// UniMe Tech Marketplace — Catalog Categories, Sri Lankan Stores & Price Offers
// ============================================================================

export const marketplaceCategories = pgTable(
  "marketplace_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    description: text("description").notNull(),
    kind: text("kind").notNull().default("catalog"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("chk_marketplace_categories_kind", sql`${table.kind} IN ('catalog', 'p2p')`),
  ]
);

export const catalogVendors = pgTable(
  "catalog_vendors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    websiteUrl: text("website_url").notNull(),
    city: text("city").notNull().default("Colombo"),
    specialty: text("specialty").notNull().default("electronics"),
    parserType: text("parser_type").notNull().default("jsonld"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "chk_catalog_vendors_specialty",
      sql`${table.specialty} IN ('electronics', 'accessories', 'both')`
    ),
    check(
      "chk_catalog_vendors_parser",
      sql`${table.parserType} IN ('jsonld', 'woocommerce', 'shopify', 'manual')`
    ),
  ]
);

export const catalogProducts = pgTable(
  "catalog_products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => marketplaceCategories.id, { onDelete: "restrict" }),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    brand: text("brand"),
    imageUrl: text("image_url"),
    shortSpecs: text("short_specs").notNull(),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    isPopular: boolean("is_popular").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_catalog_products_category").on(table.categoryId, table.isPopular),
    index("idx_catalog_products_active").on(table.isActive),
  ]
);

export const catalogOffers = pgTable(
  "catalog_offers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => catalogProducts.id, { onDelete: "cascade" }),
    vendorId: uuid("vendor_id")
      .notNull()
      .references(() => catalogVendors.id, { onDelete: "cascade" }),
    productUrl: text("product_url").notNull(),
    priceLkr: integer("price_lkr").notNull(),
    inStock: boolean("in_stock").notNull().default(true),
    fetchStatus: text("fetch_status").notNull().default("manual"),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_catalog_offers_product_vendor").on(table.productId, table.vendorId),
    index("idx_catalog_offers_product_price").on(table.productId, table.priceLkr),
    check("chk_catalog_offers_price", sql`${table.priceLkr} > 0`),
    check(
      "chk_catalog_offers_status",
      sql`${table.fetchStatus} IN ('ok', 'manual', 'stale', 'error')`
    ),
  ]
);

export type AuthUser = typeof user.$inferSelect;
export type University = typeof universities.$inferSelect;
export type UserProfile = typeof userProfiles.$inferSelect;
export type StudentVerification = typeof studentVerifications.$inferSelect;
export type UserModerationEvent = typeof userModerationEvents.$inferSelect;
export type ChatRoom = typeof chatRooms.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type AiSettings = typeof aiSettings.$inferSelect;
export type AiUserQuota = typeof aiUserQuotas.$inferSelect;
export type AiUsageDaily = typeof aiUsageDaily.$inferSelect;
export type MarketplaceCategory = typeof marketplaceCategories.$inferSelect;
export type CatalogVendor = typeof catalogVendors.$inferSelect;
export type CatalogProduct = typeof catalogProducts.$inferSelect;
export type CatalogOffer = typeof catalogOffers.$inferSelect;
