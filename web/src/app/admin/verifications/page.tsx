import { and, asc, count, desc, eq, ilike, ne, or } from "drizzle-orm";
import Link from "next/link";
import { AdminHeading, AdminTable, Badge, Pager } from "@/components/admin/AdminData";
import { AdminDialog, AdminForm } from "@/components/admin/AdminForm";
import { getDb } from "@/db";
import { studentVerifications, universities, user, userProfiles, verificationStatusEnum } from "@/db/schema";
import { PAGE_SIZE } from "@/lib/admin/queries";
import { pageNumber, searchPattern, searchText } from "@/lib/admin/validators";
import { requireAdminContext } from "@/lib/auth/admin";
import VerificationQueueClient from "./VerificationQueueClient";
import { manageVerification } from "./actions";
import { placeholders } from "@/lib/placeholders";

const path = "/admin/verifications";
export const metadata = { title: "Verifications" };

export default async function VerificationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requireAdminContext(path);
  const params = await searchParams;
  const tab = params.tab === "history" || params.tab === "manual" ? params.tab : "pending";
  const keyword = searchText(params.q);
  const status = verificationStatusEnum.enumValues.find((value) => value !== "pending" && value === params.status);
  const db = getDb();
  const matchUser = keyword ? or(
    ilike(userProfiles.displayName, searchPattern(keyword)),
    ilike(userProfiles.handle, searchPattern(keyword)),
    ilike(user.email, searchPattern(keyword)),
  ) : undefined;
  const campus = { universityName: universities.name, shortName: universities.shortName };
  const records = db.select({
    ...campus, record: studentVerifications, name: userProfiles.displayName, handle: userProfiles.handle,
    avatarUrl: userProfiles.avatarUrl, avatarSeed: userProfiles.avatarSeed, faculty: userProfiles.faculty,
    intakeYear: userProfiles.intakeYear, email: user.email,
  }).from(studentVerifications)
    .innerJoin(userProfiles, eq(studentVerifications.userId, userProfiles.userId))
    .innerJoin(user, eq(studentVerifications.userId, user.id))
    .leftJoin(universities, eq(studentVerifications.universityId, universities.id));
  const where = tab === "pending" ? eq(studentVerifications.status, "pending") : and(
    status ? eq(studentVerifications.status, status) : ne(studentVerifications.status, "pending"), matchUser,
  );
  const [{ total }] = tab === "manual" ? [{ total: 0 }] : await db.select({ total: count() }).from(studentVerifications)
    .innerJoin(userProfiles, eq(studentVerifications.userId, userProfiles.userId))
    .innerJoin(user, eq(studentVerifications.userId, user.id)).where(where);
  const page = Math.min(pageNumber.parse(params.page), Math.max(1, Math.ceil(total / PAGE_SIZE)));
  const rows = tab === "manual" ? [] : await records.where(where).orderBy(
    tab === "pending" ? asc(studentVerifications.createdAt) : desc(studentVerifications.createdAt),
    studentVerifications.id,
  ).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
  const students = tab === "manual" && keyword ? await db.select({
    id: userProfiles.userId, name: userProfiles.displayName, email: user.email, badge: userProfiles.verificationStatus,
  }).from(userProfiles).innerJoin(user, eq(userProfiles.userId, user.id)).where(and(
    ne(userProfiles.userId, actor.user.id), ne(userProfiles.accountStatus, "deleted"), matchUser,
  )).orderBy(userProfiles.displayName).limit(PAGE_SIZE) : [];
  return (
    <>
      <AdminHeading title="Verifications" description="Review student ID requests and manage verification history." />
      <nav className="admin-segments" aria-label="Verification views">
        {([["pending", "Pending"], ["history", "History"], ["manual", "Manual vouch"]] as const).map(([value, label]) =>
          <Link className="admin-button" href={`${path}?tab=${value}`} key={value} aria-current={value === tab ? "page" : undefined}>{label}</Link>
        )}
      </nav>
      {tab !== "pending" && (
        <section className="admin-panel">
          <form className="admin-filters" action={path}>
            <input type="hidden" name="tab" value={tab} />
            <label>Find a student<input name="q" defaultValue={keyword} placeholder={placeholders.userSearch} required={tab === "manual"} maxLength={100} /></label>
            {tab === "history" && <label>Decision<select name="status" defaultValue={status ?? ""}>
              <option value="">All decisions</option>{["approved", "rejected", "expired"].map((value) => <option key={value}>{value}</option>)}
            </select></label>}
            <div><button className="admin-button admin-button--primary">Search</button></div>
          </form>
        </section>
      )}
      {tab === "pending" && <VerificationQueueClient pendingTotal={total} pendingItems={rows.map((row) => ({
        id: row.record.id, userId: row.record.userId, displayName: row.name, handle: row.handle, email: row.email,
        avatarUrl: row.avatarUrl, avatarSeed: row.avatarSeed,
        universityName: row.universityName ?? row.record.customUniversityName ?? "Unspecified campus",
        universityShortName: row.shortName, faculty: row.faculty, intakeYear: row.intakeYear,
        hasProof: Boolean(row.record.proofObjectKey), aiPrecheck: row.record.aiPrecheck,
        submittedAt: row.record.createdAt.toISOString(),
      }))} />}
      {tab === "history" && (
        <section className="admin-panel">
          <AdminTable headers={["Student", "University", "Method", "Decision", "Reviewed", "Actions"]} empty={!rows.length ? "No decisions match this search." : undefined}>
            {rows.map(({ record, name, email, universityName }) => (
              <tr key={record.id}>
                <td><b>{name}</b><small>{email}</small></td><td>{universityName ?? record.customUniversityName ?? "Not set"}</td>
                <td><Badge value={record.method} /></td><td><Badge value={record.status} /><small>{record.rejectionReason}</small></td>
                <td>{record.reviewedAt?.toLocaleDateString("en-LK", { timeZone: "Asia/Colombo" }) ?? "—"}</td>
                <td>{(record.status === "expired" || record.status === "rejected") && (
                  <AdminDialog label="Delete" title="Delete verification record">
                    <p>Any private ID proof attached to this record will be removed.</p>
                    <AdminForm action={manageVerification} submit="Delete record" danger>
                      <input type="hidden" name="operation" value="delete" /><input type="hidden" name="id" value={record.id} />
                    </AdminForm>
                  </AdminDialog>
                )}</td>
              </tr>
            ))}
          </AdminTable>
        </section>
      )}
      {tab === "manual" && (
        <section className="admin-panel">
          <AdminTable headers={["Student", "Verification", "Actions"]} empty={!students.length ? keyword ? "No students match this search." : "Search by name, email, or handle." : undefined}>
            {students.map(({ id, name, email, badge }) => {
              const operation = badge === "verified" ? "revoke" : "vouch";
              return <tr key={id}><td><b>{name}</b><small>{email}</small></td><td><Badge value={badge} /></td><td>
                <AdminDialog label={operation === "vouch" ? "Vouch" : "Revoke"} title={operation === "vouch" ? `Verify ${name}` : `Revoke verification for ${name}`}>
                  <AdminForm action={manageVerification} submit={operation === "vouch" ? "Verify student" : "Revoke verification"} danger={operation === "revoke"}>
                    <input type="hidden" name="operation" value={operation} /><input type="hidden" name="userId" value={id} />
                    <label>Reason<textarea name="reason" placeholder={placeholders.reason} minLength={3} maxLength={240} required /></label>
                  </AdminForm>
                </AdminDialog>
              </td></tr>;
            })}
          </AdminTable>
        </section>
      )}
      {tab !== "manual" && <Pager page={page} total={total} size={PAGE_SIZE} path={path} params={params} />}
    </>
  );
}
