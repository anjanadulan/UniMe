import { Download } from "lucide-react";
import Link from "next/link";
import { AdminHeading, AdminTable, Badge, Pager } from "@/components/admin/AdminData";
import { AdminDialog, AdminForm } from "@/components/admin/AdminForm";
import { getDb } from "@/db";
import { accountStatusEnum, universities, userRoleEnum, verificationBadgeEnum } from "@/db/schema";
import { getUserFilters, listUsers, PAGE_SIZE } from "@/lib/admin/queries";
import { requireAdminContext } from "@/lib/auth/admin";
import { editUserProfile, manageUser } from "./actions";
import { placeholders } from "@/lib/placeholders";

const path = "/admin/users";

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requireAdminContext(path);
  const params = await searchParams;
  const filters = getUserFilters(params);
  const [{ rows, total, page }, campuses] = await Promise.all([
    listUsers(filters), getDb().select({ id: universities.id, name: universities.name }).from(universities).orderBy(universities.name),
  ]);
  const exportQuery = new URLSearchParams({ type: "users" });
  for (const [key, value] of Object.entries(filters)) if (key !== "page" && value) exportQuery.set(key, String(value));
  return (
    <>
      <AdminHeading title="Users & roles" description="Find accounts, fix profile details, and manage access.">
        <a className="admin-button" href={`/api/admin/export?${exportQuery}`}><Download size={16} aria-hidden />Export CSV</a>
      </AdminHeading>
      <section className="admin-panel">
        <form className="admin-filters" action={path}>
          <label>Search<input name="q" defaultValue={filters.q} maxLength={100} placeholder={placeholders.userSearch} /></label>
          <label>University<select name="universityId" defaultValue={filters.universityId}>
            <option value="">All universities</option><option value="custom">Other / Custom</option><option value="unset">Not set</option>
            {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
          </select></label>
          <label>Faculty<input name="faculty" placeholder={placeholders.faculty} defaultValue={filters.faculty} /></label>
          <label>Degree<input name="degree" placeholder={placeholders.degreeProgram} defaultValue={filters.degree} /></label>
          <label>Role<select name="role" defaultValue={filters.role ?? ""}><option value="">All roles</option>{userRoleEnum.enumValues.map(option)}</select></label>
          <label>Account status<select name="status" defaultValue={filters.status ?? ""}><option value="">All statuses</option>{accountStatusEnum.enumValues.map(option)}</select></label>
          <label>Verification<select name="verification" defaultValue={filters.verification ?? ""}><option value="">All statuses</option>{verificationBadgeEnum.enumValues.map(option)}</select></label>
          <label>Service provider<select name="provider" defaultValue={filters.provider ?? ""}><option value="">Anyone</option><option value="yes">Yes</option><option value="no">No</option></select></label>
          <div className="admin-actions"><button className="admin-button admin-button--primary">Filter</button><Link className="admin-button" href={path}>Reset</Link></div>
        </form>
        <AdminTable headers={["User", "University", "Role", "Account", "Verification", "Provider", "Actions"]} empty={!rows.length ? "No users match these filters." : undefined}>
          {rows.map(({ profile, email, campus, activeSessions }) => {
            const self = actor.user.id === profile.userId;
            const deleted = profile.accountStatus === "deleted";
            const hidden = <input type="hidden" name="userId" value={profile.userId} />;
            return (
              <tr key={profile.userId}>
                <td><b>{profile.displayName}</b><small>{email}</small></td>
                <td>{campus ?? profile.customUniversityName ?? "Not set"}<small>{profile.faculty ?? ""}</small></td>
                <td><Badge value={profile.role} /></td><td><Badge value={profile.accountStatus} /></td><td><Badge value={profile.verificationStatus} /></td>
                <td>{profile.canOfferServices ? "Yes" : "No"}</td>
                <td>
                  <AdminDialog label="Details" title={profile.displayName} drawer>
                    <p>{email} · {activeSessions} active {activeSessions === 1 ? "session" : "sessions"}</p>
                    {profile.handle && <Link className="admin-button" href={`/u/${profile.handle}`}>Public profile</Link>}
                    <p>Joined {profile.createdAt.toLocaleDateString("en-LK", { timeZone: "Asia/Colombo" })} · {profile.onboardingCompletedAt ? "Onboarded" : "Onboarding incomplete"}</p>
                    {profile.skills.length > 0 && <p>Skills · {profile.skills.join(", ")}</p>}
                    {profile.statusReason && <p>Current status reason · {profile.statusReason}</p>}
                    {!deleted && (
                      <section><h3>Profile details</h3>
                        <AdminForm action={editUserProfile} submit="Save profile">
                          {hidden}
                          <label>Display name<input name="displayName" placeholder={placeholders.displayName} defaultValue={profile.displayName} required maxLength={60} /></label>
                          <label>Handle<input name="handle" placeholder={placeholders.handle} defaultValue={profile.handle ?? ""} maxLength={24} /></label>
                          <label>University<select name="universityId" defaultValue={profile.universityId ?? ""}><option value="">Other or not set</option>{campuses.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
                          <label>Custom university<input name="customUniversityName" placeholder={placeholders.universityName} defaultValue={profile.customUniversityName ?? ""} minLength={3} maxLength={120} /></label>
                          <label>Faculty<input name="faculty" placeholder={placeholders.faculty} defaultValue={profile.faculty ?? ""} maxLength={80} /></label>
                          <label>Degree program<input name="degreeProgram" placeholder={placeholders.degreeProgram} defaultValue={profile.degreeProgram ?? ""} required={Boolean(profile.onboardingCompletedAt)} minLength={2} maxLength={100} /></label>
                          <label>Intake year<input name="intakeYear" placeholder={placeholders.intakeYear} type="number" min="2015" max="2040" defaultValue={profile.intakeYear ?? ""} /></label>
                          <label>Bio<textarea name="bio" placeholder={placeholders.bio} defaultValue={profile.bio ?? ""} maxLength={280} /></label>
                          <label><input name="canOfferServices" type="checkbox" defaultChecked={profile.canOfferServices} /> Can offer services</label>
                        </AdminForm>
                      </section>
                    )}
                    {!self && !deleted && profile.verificationStatus !== "verified" && (
                      <AdminDialog label="Vouch for student" title="Verify this student manually">
                        <AdminForm action={manageUser} submit="Verify student">
                          {hidden}<input type="hidden" name="operation" value="vouch" /><Reason />
                        </AdminForm>
                      </AdminDialog>
                    )}
                    {!self && !deleted && (
                      <section><h3>Account access</h3>
                        <div className="admin-actions">
                          <AdminDialog label="Change role" title="Confirm role change"><AdminForm action={manageUser} submit="Change role">
                            {hidden}<input type="hidden" name="operation" value="role" />
                            <label>Role<select name="role" defaultValue={profile.role}>{userRoleEnum.enumValues.map(option)}</select></label><Reason />
                          </AdminForm></AdminDialog>
                          <AdminDialog label="Change status" title="Confirm account status"><AdminForm action={manageUser} submit="Change status">
                            {hidden}<input type="hidden" name="operation" value="status" />
                            <label>Status<select name="status" defaultValue={profile.accountStatus}>{["active", "restricted", "suspended"].map(option)}</select></label><Reason />
                          </AdminForm></AdminDialog>
                          <AdminDialog label="Revoke sessions" title="Revoke all sessions"><AdminForm action={manageUser} submit="Revoke sessions">
                            {hidden}<input type="hidden" name="operation" value="sessions" /><Reason />
                          </AdminForm></AdminDialog>
                          <AdminDialog label="Soft-delete" title="Soft-delete this account"><p>This removes access and revokes all sessions.</p><AdminForm action={manageUser} submit="Soft-delete account" danger>
                            {hidden}<input type="hidden" name="operation" value="status" /><input type="hidden" name="status" value="deleted" /><Reason />
                          </AdminForm></AdminDialog>
                        </div>
                      </section>
                    )}
                    <section><h3>Moderation note</h3><AdminForm action={manageUser} submit="Add note">
                      {hidden}<input type="hidden" name="operation" value="note" /><Reason />
                    </AdminForm></section>
                    {!self && deleted && profile.role === "student" && (
                      <AdminDialog label="Permanently delete" title="Permanently delete a test or spam account">
                        <p>Deletes the account, profile, chat messages, verification records, and private proofs. Accounts with moderation history must be kept.</p>
                        <AdminForm action={manageUser} submit="Permanently delete account" danger>
                          {hidden}<input type="hidden" name="operation" value="purge" />
                          <label>Type {email} to confirm<input name="confirmation" placeholder={placeholders.confirmation} required autoComplete="off" /></label>
                          <label><input type="checkbox" name="testOrSpam" required /> This is a test or spam account.</label><Reason />
                        </AdminForm>
                      </AdminDialog>
                    )}
                  </AdminDialog>
                </td>
              </tr>
            );
          })}
        </AdminTable>
        <Pager page={page} total={total} size={PAGE_SIZE} path={path} params={params} />
      </section>
    </>
  );
}

function option(value: string) { return <option value={value} key={value}>{value}</option>; }
function Reason() { return <label>Reason<textarea name="reason" placeholder={placeholders.reason} required minLength={3} maxLength={240} /></label>; }
