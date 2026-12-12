import { and, asc, count, eq, isNotNull, isNull, sql } from "drizzle-orm";
import Link from "next/link";
import { AdminHeading, AdminTable, Badge } from "@/components/admin/AdminData";
import { AdminDialog, AdminForm } from "@/components/admin/AdminForm";
import { getDb } from "@/db";
import { universities, userProfiles, type University } from "@/db/schema";
import { requireAdminContext } from "@/lib/auth/admin";
import { manageUniversity } from "./actions";
import { placeholders } from "@/lib/placeholders";

const path = "/admin/universities";

export default async function UniversitiesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdminContext(path);
  const { tab } = await searchParams;
  const custom = tab === "custom";
  const db = getDb();
  const [campuses, unmatched] = await Promise.all([
    db.select({ university: universities, users: count(userProfiles.userId),
      verified: sql<number>`count(${userProfiles.userId}) filter (where ${userProfiles.verificationStatus} = 'verified')`.mapWith(Number),
    }).from(universities).leftJoin(userProfiles, and(eq(userProfiles.universityId, universities.id), sql`${userProfiles.accountStatus} <> 'deleted'`))
      .groupBy(universities.id).orderBy(asc(universities.name)),
    custom ? db.select({ name: sql<string>`min(trim(${userProfiles.customUniversityName}))`, users: count() })
      .from(userProfiles).where(and(isNull(userProfiles.universityId), isNotNull(userProfiles.customUniversityName), sql`${userProfiles.accountStatus} <> 'deleted'`))
      .groupBy(sql`lower(trim(${userProfiles.customUniversityName}))`).orderBy(sql`count(*) desc, min(${userProfiles.customUniversityName})`) : [],
  ]);
  return (
    <>
      <AdminHeading title="Universities" description="Maintain the campus directory and Google verification domains.">
        <AdminDialog label="Add university" title="Add a university" drawer><CampusForm /></AdminDialog>
      </AdminHeading>
      <nav className="admin-segments" aria-label="University views">
        <Link className="admin-button" aria-current={!custom ? "page" : undefined} href={path}>Directory</Link>
        <Link className="admin-button" aria-current={custom ? "page" : undefined} href={path + "?tab=custom"}>Unmatched custom campuses</Link>
      </nav>
      <section className="admin-panel">
        {custom ? (
          <AdminTable headers={["Custom campus", "Users", "Actions"]} empty={!unmatched.length ? "All campus names are matched." : undefined}>
            {unmatched.map(({ name, users }) => (
              <tr key={name}><td>{name}</td><td data-align="end">{users}</td><td><div className="admin-actions">
                <AdminDialog label="Promote" title={`Promote ${name}`} drawer><CampusForm customName={name} /></AdminDialog>
                <AdminDialog label="Reassign" title={`Match ${name} to a university`}>
                  <AdminForm action={manageUniversity} submit="Reassign profiles">
                    <input type="hidden" name="operation" value="reassign" /><input type="hidden" name="customName" value={name} />
                    <label>Official university<select name="id" required><option value="">Select a university</option>
                      {campuses.filter(({ university }) => university.isActive).map(({ university }) => <option key={university.id} value={university.id}>{university.name}</option>)}
                    </select></label>
                  </AdminForm>
                </AdminDialog>
              </div></td></tr>
            ))}
          </AdminTable>
        ) : (
          <AdminTable headers={["University", "Email domains", "Users", "Verified", "Status", "Actions"]} empty={!campuses.length ? "No universities in the directory." : undefined}>
            {campuses.map(({ university, users, verified }) => (
              <tr key={university.id}><td><b>{university.name}</b><small>{university.shortName} · {university.slug}</small></td>
                <td>{university.allowedEmailDomains.join(", ") || "None"}</td>
                <td data-align="end"><Link href={`/admin/users?universityId=${university.id}`}>{users}</Link></td><td data-align="end">{verified}</td>
                <td><Badge value={university.isActive ? "active" : "inactive"} /></td>
                <td><div className="admin-actions">
                  <AdminDialog label="Edit" title={university.name} drawer><CampusForm university={university} /></AdminDialog>
                  {university.isActive && <UniversityConfirmation university={university} operation="deactivate" />}
                  {!users && <UniversityConfirmation university={university} operation="delete" />}
                </div></td>
              </tr>
            ))}
          </AdminTable>
        )}
      </section>
    </>
  );
}

function UniversityConfirmation({ university, operation }: { university: University; operation: "deactivate" | "delete" }) {
  const label = operation === "delete" ? "Delete" : "Deactivate";
  return <AdminDialog label={label} title={`${label} ${university.name}?`}>
    <p>{operation === "delete" ? "Deletion requires a university with no linked profiles or verification records." : "This removes the university from onboarding and stops domain-based verification for it."}</p>
    <AdminForm action={manageUniversity} submit={label} danger>
      <input type="hidden" name="id" value={university.id} /><input type="hidden" name="operation" value={operation} />
    </AdminForm>
  </AdminDialog>;
}

function CampusForm({ university, customName }: { university?: University; customName?: string }) {
  return (
    <AdminForm action={manageUniversity} submit={customName ? "Promote and reassign" : "Save university"}>
      <input type="hidden" name="operation" value={university ? "edit" : "create"} />
      {university && <input type="hidden" name="id" value={university.id} />}
      {customName && <input type="hidden" name="customName" value={customName} />}
      <label>Name<input name="name" placeholder={placeholders.universityName} maxLength={120} required defaultValue={university?.name ?? customName} /></label>
      <label>Short name<input name="shortName" placeholder={placeholders.universityShortName} maxLength={40} required defaultValue={university?.shortName ?? customName?.slice(0, 40)} /></label>
      <label>Slug<input name="slug" placeholder={placeholders.universitySlug} maxLength={72} required defaultValue={university?.slug ?? customName?.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 72).replace(/^-|-$/g, "")} /></label>
      <label>Allowed email domains<textarea name="domains" placeholder={placeholders.domains} defaultValue={university?.allowedEmailDomains.join(", ")} /></label>
      <label><input name="active" type="checkbox" defaultChecked={university?.isActive ?? true} /> Active in onboarding</label>
    </AdminForm>
  );
}
