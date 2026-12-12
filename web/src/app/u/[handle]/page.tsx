import { and, eq, inArray, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AccountShell from "@/components/AccountShell";
import LiquidLensSync from "@/components/LiquidLensSync";
import NavbarAccountLink from "@/components/NavbarAccountLink";
import StudentAvatar from "@/components/StudentAvatar";
import { getDb, isDatabaseConfigured } from "@/db";
import { universities, userProfiles } from "@/db/schema";
import { normalizeHandle } from "@/lib/validators/profile";

export const dynamic = "force-dynamic";

type PublicProfileDto = {
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  avatarSeed: string;
  bio: string | null;
  universityName: string | null;
  universityShortName: string | null;
  faculty: string | null;
  degreeProgram: string | null;
  intakeYear: number | null;
  skills: string[];
  canOfferServices: boolean;
  verificationStatus: "unverified" | "pending" | "verified";
};

async function getPublicProfile(rawHandle: string): Promise<PublicProfileDto | null> {
  if (!isDatabaseConfigured()) return null;

  const normalized = normalizeHandle(rawHandle);
  if (!normalized) return null;

  const db = getDb();
  // Explicit projection: never query or leak private fields (whatsappNumber, statusReason, role, deletedAt).
  const [row] = await db
    .select({
      handle: userProfiles.handle,
      displayName: userProfiles.displayName,
      avatarUrl: userProfiles.avatarUrl,
      avatarSeed: userProfiles.avatarSeed,
      bio: userProfiles.bio,
      customUniversityName: userProfiles.customUniversityName,
      universityName: universities.name,
      universityShortName: universities.shortName,
      faculty: userProfiles.faculty,
      degreeProgram: userProfiles.degreeProgram,
      intakeYear: userProfiles.intakeYear,
      skills: userProfiles.skills,
      canOfferServices: userProfiles.canOfferServices,
      verificationStatus: userProfiles.verificationStatus,
    })
    .from(userProfiles)
    .leftJoin(universities, eq(userProfiles.universityId, universities.id))
    .where(
      and(
        sql`lower(${userProfiles.handle}) = ${normalized}`,
        inArray(userProfiles.accountStatus, ["active", "restricted"]),
        sql`${userProfiles.onboardingCompletedAt} IS NOT NULL`
      )
    )
    .limit(1);

  if (!row || !row.handle) return null;

  return {
    handle: row.handle,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl,
    avatarSeed: row.avatarSeed,
    bio: row.bio,
    universityName: row.universityName ?? row.customUniversityName,
    universityShortName: row.universityShortName,
    faculty: row.faculty,
    degreeProgram: row.degreeProgram,
    intakeYear: row.intakeYear,
    skills: row.skills,
    canOfferServices: row.canOfferServices,
    verificationStatus: row.verificationStatus,
  };
}

type PublicProfilePageProps = {
  params: Promise<{ handle: string }>;
};

export async function generateMetadata({
  params,
}: PublicProfilePageProps): Promise<Metadata> {
  const { handle } = await params;
  const profile = await getPublicProfile(handle);

  if (!profile) {
    return {
      title: "Student not found — UniMe",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `${profile.displayName} (@${profile.handle}) — UniMe`,
    description:
      profile.bio ??
      `${profile.displayName}${profile.universityName ? ` · ${profile.universityName}` : ""} on UniMe.`,
  };
}

export default async function PublicProfilePage({
  params,
}: PublicProfilePageProps) {
  const { handle } = await params;
  const profile = await getPublicProfile(handle);

  if (!profile) {
    notFound();
  }

  return (
    <AccountShell
      rightSlot={<NavbarAccountLink />}
      pageClassName="auth-doodle-page profile-glass-page"
    >
      <LiquidLensSync />
      <div className="profile-glass-frame profile-glass-frame--single">
        <article
          className="account-card public-card profile-glass-card lg-glass"
          data-glass=""
          data-lg-refraction="28"
          data-lg-bezel="26"
          data-lg-blur="6"
          data-lg-saturation="1.9"
        >
        <div className="public-card__header">
          <StudentAvatar
            avatarUrl={profile.avatarUrl}
            avatarSeed={profile.avatarSeed}
            displayName={profile.displayName}
            size={84}
          />
          <div>
            <div className="account-summary__title-row">
              <h1 className="account-title account-title--sm">{profile.displayName}</h1>
              {profile.verificationStatus === "verified" && (
                <span className="verify-pill verify-pill--verified">
                  Verified student
                </span>
              )}
            </div>
            <p className="account-muted">@{profile.handle}</p>
            {profile.universityName && (
              <p className="public-card__campus">
                {profile.universityName}
                {profile.universityShortName ? ` (${profile.universityShortName})` : ""}
              </p>
            )}
          </div>
        </div>

        {(profile.faculty || profile.degreeProgram || profile.intakeYear) && (
          <dl className="public-card__meta">
            {profile.faculty && (
              <div>
                <dt>Faculty</dt>
                <dd>{profile.faculty}</dd>
              </div>
            )}
            {profile.degreeProgram && (
              <div>
                <dt>Program</dt>
                <dd>{profile.degreeProgram}</dd>
              </div>
            )}
            {profile.intakeYear && (
              <div>
                <dt>Intake</dt>
                <dd>{profile.intakeYear}</dd>
              </div>
            )}
          </dl>
        )}

        {profile.bio && <p className="public-card__bio">{profile.bio}</p>}

        {profile.skills.length > 0 && (
          <div className="public-card__section">
            <h2 className="public-card__subheading">Skills &amp; interests</h2>
            <ul className="skill-chips">
              {profile.skills.map((skill) => (
                <li key={skill} className="skill-chip">
                  {skill}
                </li>
              ))}
            </ul>
          </div>
        )}

        {profile.canOfferServices && (
          <div className="account-alert account-alert--ok">
            Open to offering peer IT support &amp; tutoring once campus listings go live.
          </div>
        )}
        </article>
      </div>
    </AccountShell>
  );
}
