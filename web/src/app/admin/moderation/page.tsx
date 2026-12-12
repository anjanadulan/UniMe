import { and, count, desc, eq, gte, ilike, lt, ne, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import Link from "next/link";
import { AdminHeading, AdminTable, Badge, Pager } from "@/components/admin/AdminData";
import { AdminDialog, AdminForm } from "@/components/admin/AdminForm";
import { getDb } from "@/db";
import { user, userModerationEvents, userProfiles } from "@/db/schema";
import { PAGE_SIZE } from "@/lib/admin/queries";
import { pageNumber, searchPattern, searchText } from "@/lib/admin/validators";
import { requireAdminContext } from "@/lib/auth/admin";
import { moderateUser } from "./actions";
import { placeholders } from "@/lib/placeholders";

const path = "/admin/moderation";
const time = new Intl.DateTimeFormat("en-LK", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" });
const actor = alias(user, "actor");
const target = alias(user, "target");

function date(value: string | undefined, end = false) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const start = Date.parse(`${value}T00:00:00+05:30`);
  return Number.isFinite(start) ? new Date(start + (end ? 86400000 : 0)) : undefined;
}

export default async function ModerationPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireAdminContext(path);
  const params = await searchParams;
  const action = searchText(params.action);
  const actorQuery = searchText(params.actor);
  const targetQuery = searchText(params.target);
  const userQuery = searchText(params.user);
  const from = date(params.from), until = date(params.until, true);
  const filter = and(
    action ? eq(userModerationEvents.action, action) : undefined,
    actorQuery ? or(ilike(actor.name, searchPattern(actorQuery)), ilike(actor.email, searchPattern(actorQuery))) : undefined,
    targetQuery ? or(ilike(target.name, searchPattern(targetQuery)), ilike(target.email, searchPattern(targetQuery))) : undefined,
    from ? gte(userModerationEvents.createdAt, from) : undefined, until ? lt(userModerationEvents.createdAt, until) : undefined,
  );
  const db = getDb();
  const [{ total }] = await db.select({ total: count() }).from(userModerationEvents)
    .innerJoin(actor, eq(actor.id, userModerationEvents.actorUserId)).innerJoin(target, eq(target.id, userModerationEvents.targetUserId)).where(filter);
  const page = Math.min(pageNumber.parse(params.page), Math.max(1, Math.ceil(total / PAGE_SIZE)));
  const [rows, kinds, users] = await Promise.all([
    db.select({ event: userModerationEvents, actor: actor.name, target: target.name, email: target.email }).from(userModerationEvents)
      .innerJoin(actor, eq(actor.id, userModerationEvents.actorUserId)).innerJoin(target, eq(target.id, userModerationEvents.targetUserId))
      .where(filter).orderBy(desc(userModerationEvents.createdAt), desc(userModerationEvents.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.selectDistinct({ action: userModerationEvents.action }).from(userModerationEvents).orderBy(userModerationEvents.action),
    userQuery ? db.select({ id: userProfiles.userId, name: userProfiles.displayName, status: userProfiles.accountStatus, email: user.email })
      .from(userProfiles).innerJoin(user, eq(user.id, userProfiles.userId)).where(and(
        ne(userProfiles.userId, admin.user.id), ne(userProfiles.accountStatus, "deleted"),
        or(ilike(userProfiles.displayName, searchPattern(userQuery)), ilike(userProfiles.handle, searchPattern(userQuery)), ilike(user.email, searchPattern(userQuery))),
      )).orderBy(userProfiles.displayName).limit(PAGE_SIZE) : [],
  ]);
  return (
    <>
      <AdminHeading title="Moderation log" description="Review account actions and issue warnings, restrictions, or suspensions." />
      <section className="admin-panel">
        <h2>Moderate an account</h2>
        <form className="admin-filters" action={path}>
          <label>Find a user<input name="user" maxLength={100} defaultValue={userQuery} placeholder={placeholders.userSearch} required /></label>
          <div><button className="admin-button admin-button--primary">Find users</button></div>
        </form>
        {userQuery && <AdminTable headers={["User", "Current status", "Actions"]} empty={!users.length ? "No eligible users match." : undefined}>
          {users.map(({ id, name, status, email }) => <tr key={id}>
            <td><b>{name}</b><small>{email}</small></td><td><Badge value={status} /></td>
            <td><AdminDialog label="Moderate" title={`Moderate ${name}`}>
              <AdminForm action={moderateUser} submit="Confirm action">
                <input type="hidden" name="userId" value={id} />
                <label>Action<select name="action"><option value="warning">Record warning</option>
                  {status !== "restricted" && <option value="restricted">Restrict account</option>}
                  {status !== "suspended" && <option value="suspended">Suspend account</option>}
                  {status !== "active" && <option value="active">Restore access</option>}
                </select></label>
                <label>Expires at (optional, Sri Lanka time)<input type="datetime-local" name="expiresAt" /></label>
                <label>Reason<textarea name="reason" placeholder={placeholders.reason} required minLength={3} maxLength={240} /></label>
              </AdminForm>
            </AdminDialog></td>
          </tr>)}
        </AdminTable>}
      </section>
      <section className="admin-panel">
        <h2>Audit history</h2>
        <form className="admin-filters" action={path}>
          <label>Action<select name="action" defaultValue={action}><option value="">All actions</option>
            {kinds.map((kind) => <option key={kind.action} value={kind.action}>{kind.action.replaceAll("_", " ")}</option>)}
          </select></label>
          <label>Actor<input name="actor" placeholder={placeholders.accountSearch} defaultValue={actorQuery} maxLength={100} /></label>
          <label>Target<input name="target" placeholder={placeholders.accountSearch} defaultValue={targetQuery} maxLength={100} /></label>
          <label>From<input name="from" type="date" defaultValue={params.from} /></label>
          <label>Through<input name="until" type="date" defaultValue={params.until} /></label>
          <div className="admin-actions"><button className="admin-button admin-button--primary">Filter</button><Link className="admin-button" href={path}>Reset</Link></div>
        </form>
        <AdminTable headers={["Action", "Actor", "Target", "Reason", "Time", "Expiration"]} empty={!rows.length ? "No events match these filters." : undefined}>
          {rows.map((row) => <tr key={row.event.id}>
            <td><Badge value={row.event.action} /></td><td>{row.actor}</td><td>{row.target}<small>{row.email}</small></td>
            <td>{row.event.reason}</td><td>{time.format(row.event.createdAt)}</td><td>{row.event.expiresAt ? time.format(row.event.expiresAt) : "—"}</td>
          </tr>)}
        </AdminTable>
        <Pager page={page} total={total} size={PAGE_SIZE} path={path} params={params} />
      </section>
    </>
  );
}
