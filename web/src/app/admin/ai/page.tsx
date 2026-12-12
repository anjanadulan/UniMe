import { Bot, Download, Gauge, ShieldCheck, SlidersHorizontal, Sparkles } from "lucide-react";
import Link from "next/link";
import { and, count, desc, eq, gte, ilike, ne, or, sql } from "drizzle-orm";
import { AdminHeading, AdminTable, Badge } from "@/components/admin/AdminData";
import { AdminDialog, AdminForm } from "@/components/admin/AdminForm";
import { getDb } from "@/db";
import {
  aiUsageDaily,
  aiUserQuotas,
  universities,
  user,
  userProfiles,
} from "@/db/schema";
import { searchPattern, searchText } from "@/lib/admin/validators";
import {
  ALLOWED_AI_MODELS,
  getUtcDayKey,
  loadAiRuntimeSettings,
} from "@/lib/ai/settings";
import { requireAdminContext } from "@/lib/auth/admin";
import AiCharts from "./AiCharts";
import { manageAiQuota, updateAiSettings } from "./actions";
import { placeholders } from "@/lib/placeholders";

const path = "/admin/ai";
export const metadata = { title: "UniMe AI" };

const number = new Intl.NumberFormat("en-LK");
const time = new Intl.DateTimeFormat("en-LK", {
  timeZone: "Asia/Colombo",
  dateStyle: "medium",
  timeStyle: "short",
});

function utcDaysAgo(days: number): string {
  return new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
}

export default async function AdminAiPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireAdminContext(path);
  const params = await searchParams;
  const tab =
    params.tab === "overrides" || params.tab === "usage"
      ? params.tab
      : "overview";
  const keyword = searchText(params.q);

  const db = getDb();
  const todayUtc = getUtcDayKey();
  const since7d = utcDaysAgo(7);
  const since30d = utcDaysAgo(30);
  const apiKeyReady = Boolean(process.env.GEMINI_API_KEY);

  const [
    settings,
    [todayStats],
    [weekStats],
    [monthStats],
    [overrideCount],
    [eligibleCount],
    dailySeries,
    overrides,
    topUsers,
    matchedUsers,
  ] = await Promise.all([
    loadAiRuntimeSettings(),
    db
      .select({
        prompts: sql<number>`coalesce(sum(${aiUsageDaily.promptCount}), 0)`.mapWith(Number),
        users: count(),
      })
      .from(aiUsageDaily)
      .where(eq(aiUsageDaily.day, todayUtc)),
    db
      .select({
        prompts: sql<number>`coalesce(sum(${aiUsageDaily.promptCount}), 0)`.mapWith(Number),
      })
      .from(aiUsageDaily)
      .where(gte(aiUsageDaily.day, since7d)),
    db
      .select({
        prompts: sql<number>`coalesce(sum(${aiUsageDaily.promptCount}), 0)`.mapWith(Number),
        smart: sql<number>`coalesce(sum(${aiUsageDaily.smartCount}), 0)`.mapWith(Number),
        fast: sql<number>`coalesce(sum(${aiUsageDaily.fastCount}), 0)`.mapWith(Number),
      })
      .from(aiUsageDaily)
      .where(gte(aiUsageDaily.day, since30d)),
    db.select({ total: count() }).from(aiUserQuotas),
    db
      .select({ total: count() })
      .from(userProfiles)
      .where(
        and(
          eq(userProfiles.accountStatus, "active"),
          or(
            eq(userProfiles.verificationStatus, "verified"),
            eq(userProfiles.role, "admin"),
            eq(userProfiles.role, "moderator")
          )
        )
      ),
    db
      .select({
        day: aiUsageDaily.day,
        smart: sql<number>`coalesce(sum(${aiUsageDaily.smartCount}), 0)`.mapWith(Number),
        fast: sql<number>`coalesce(sum(${aiUsageDaily.fastCount}), 0)`.mapWith(Number),
        total: sql<number>`coalesce(sum(${aiUsageDaily.promptCount}), 0)`.mapWith(Number),
        users: count(),
      })
      .from(aiUsageDaily)
      .where(gte(aiUsageDaily.day, since30d))
      .groupBy(aiUsageDaily.day)
      .orderBy(aiUsageDaily.day),
    db
      .select({
        quota: aiUserQuotas,
        name: userProfiles.displayName,
        email: user.email,
        campus: universities.shortName,
        customCampus: userProfiles.customUniversityName,
        usedToday: sql<number>`coalesce((select prompt_count from ai_usage_daily u where u.user_id = ${aiUserQuotas.userId} and u.day = ${todayUtc}), 0)`.mapWith(Number),
      })
      .from(aiUserQuotas)
      .innerJoin(userProfiles, eq(userProfiles.userId, aiUserQuotas.userId))
      .innerJoin(user, eq(user.id, aiUserQuotas.userId))
      .leftJoin(universities, eq(universities.id, userProfiles.universityId))
      .orderBy(desc(aiUserQuotas.updatedAt)),
    tab === "usage"
      ? db
          .select({
            userId: aiUsageDaily.userId,
            name: userProfiles.displayName,
            email: user.email,
            campus: universities.shortName,
            customCampus: userProfiles.customUniversityName,
            prompts30d: sql<number>`coalesce(sum(${aiUsageDaily.promptCount}), 0)`.mapWith(Number),
            smart30d: sql<number>`coalesce(sum(${aiUsageDaily.smartCount}), 0)`.mapWith(Number),
            fast30d: sql<number>`coalesce(sum(${aiUsageDaily.fastCount}), 0)`.mapWith(Number),
            todayUsed: sql<number>`coalesce(sum(${aiUsageDaily.promptCount}) filter (where ${aiUsageDaily.day} = ${todayUtc}), 0)`.mapWith(Number),
            lastPromptAt: sql<Date>`max(${aiUsageDaily.lastPromptAt})`,
            overrideLimit: aiUserQuotas.dailyLimit,
          })
          .from(aiUsageDaily)
          .innerJoin(userProfiles, eq(userProfiles.userId, aiUsageDaily.userId))
          .innerJoin(user, eq(user.id, aiUsageDaily.userId))
          .leftJoin(universities, eq(universities.id, userProfiles.universityId))
          .leftJoin(aiUserQuotas, eq(aiUserQuotas.userId, aiUsageDaily.userId))
          .where(gte(aiUsageDaily.day, since30d))
          .groupBy(
            aiUsageDaily.userId,
            userProfiles.displayName,
            user.email,
            universities.shortName,
            userProfiles.customUniversityName,
            aiUserQuotas.dailyLimit
          )
          .orderBy(desc(sql`sum(${aiUsageDaily.promptCount})`))
          .limit(30)
      : [],
    tab === "overrides" && keyword
      ? db
          .select({
            id: userProfiles.userId,
            name: userProfiles.displayName,
            email: user.email,
            overrideLimit: aiUserQuotas.dailyLimit,
            note: aiUserQuotas.note,
          })
          .from(userProfiles)
          .innerJoin(user, eq(user.id, userProfiles.userId))
          .leftJoin(aiUserQuotas, eq(aiUserQuotas.userId, userProfiles.userId))
          .where(
            and(
              ne(userProfiles.accountStatus, "deleted"),
              or(
                ilike(userProfiles.displayName, searchPattern(keyword)),
                ilike(userProfiles.handle, searchPattern(keyword)),
                ilike(user.email, searchPattern(keyword))
              )
            )
          )
          .orderBy(userProfiles.displayName)
          .limit(20)
      : [],
  ]);

  return (
    <>
      <AdminHeading
        title="UniMe AI"
        description="Manage AI availability, models, daily quotas, and privacy-safe usage counts. Student chat histories remain local-only."
      >
        <a className="admin-button" href="/api/admin/export?type=ai">
          <Download size={15} aria-hidden />
          Export 30d CSV
        </a>
        <Link className="admin-button" href="/ai">
          <Sparkles size={15} aria-hidden />
          Open UniMe AI
        </Link>
      </AdminHeading>

      <div className="admin-kpis admin-kpis--4">
        <div className="admin-panel admin-kpi">
          <div className="admin-kpi-heading">
            <h2>Prompts today (UTC)</h2>
            <Bot size={17} aria-hidden />
          </div>
          <strong>{number.format(todayStats.prompts)}</strong>
          <p>{number.format(todayStats.users)} active students today</p>
        </div>
        <div className="admin-panel admin-kpi">
          <div className="admin-kpi-heading">
            <h2>Prompts · 7 days</h2>
            <Gauge size={17} aria-hidden />
          </div>
          <strong>{number.format(weekStats.prompts)}</strong>
          <p>{number.format(monthStats.prompts)} total in 30 days</p>
        </div>
        <div className="admin-panel admin-kpi">
          <div className="admin-kpi-heading">
            <h2>Service status</h2>
            <ShieldCheck size={17} aria-hidden />
          </div>
          <strong>{settings.enabled && apiKeyReady ? "Live" : "Paused"}</strong>
          <p>
            {apiKeyReady ? "GEMINI_API_KEY ready" : "Missing GEMINI_API_KEY"} ·{" "}
            {settings.dailyLimit}/day default
          </p>
        </div>
        <div className="admin-panel admin-kpi">
          <div className="admin-kpi-heading">
            <h2>Custom overrides</h2>
            <SlidersHorizontal size={17} aria-hidden />
          </div>
          <strong>{number.format(overrideCount.total)}</strong>
          <p>{number.format(eligibleCount.total)} eligible verified students</p>
        </div>
      </div>

      <nav className="admin-segments" aria-label="UniMe AI views">
        {(
          [
            ["overview", "Overview & settings"],
            ["overrides", `Quota overrides (${overrideCount.total})`],
            ["usage", "30-day usage"],
          ] as const
        ).map(([value, label]) => (
          <Link
            key={value}
            className="admin-button"
            href={value === "overview" ? path : `${path}?tab=${value}`}
            aria-current={tab === value ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "overview" && (
        <>
          <AiCharts
            daily={dailySeries}
            asOfUtc={todayUtc}
            smartTotal={monthStats.smart}
            fastTotal={monthStats.fast}
          />

          <section className="admin-panel">
            <header>
              <h2>Global AI settings</h2>
              <Badge value={settings.enabled ? "active" : "suspended"} />
            </header>
            <AdminForm action={updateAiSettings} submit="Save AI settings">
              <label>
                <input
                  type="checkbox"
                  name="enabled"
                  defaultChecked={settings.enabled}
                />
                Enable UniMe AI for verified students
              </label>
              <div className="admin-grid">
                <label>
                  Smart model
                  <select name="smartModel" defaultValue={settings.smartModel}>
                    {ALLOWED_AI_MODELS.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Fast / fallback model
                  <select name="fastModel" defaultValue={settings.fastModel}>
                    {ALLOWED_AI_MODELS.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Default daily prompt limit (5–500)
                  <input
                    type="number"
                    name="dailyLimit"
                    placeholder={placeholders.dailyLimit}
                    min={5}
                    max={500}
                    required
                    defaultValue={settings.dailyLimit}
                  />
                </label>
                <label>
                  Cooldown between prompts (seconds, 1–30)
                  <input
                    type="number"
                    name="cooldownSec"
                    placeholder={placeholders.cooldownSec}
                    min={1}
                    max={30}
                    required
                    defaultValue={Math.round(settings.cooldownMs / 1000)}
                  />
                </label>
              </div>
              <label>
                Maintenance notice (shown when disabled, optional)
                <input
                  type="text"
                  name="disabledMessage"
                  maxLength={240}
                  defaultValue={settings.disabledMessage ?? ""}
                  placeholder={placeholders.disabledMessage}
                />
              </label>
            </AdminForm>
          </section>
        </>
      )}

      {tab === "overrides" && (
        <>
          <section className="admin-panel">
            <header>
              <h2>Add or edit a student quota override</h2>
            </header>
            <form className="admin-filters" action={path}>
              <input type="hidden" name="tab" value="overrides" />
              <label>
                Find a student
                <input
                  name="q"
                  defaultValue={keyword}
                  maxLength={100}
                  placeholder={placeholders.userSearch}
                  required
                />
              </label>
              <div className="admin-actions">
                <button className="admin-button admin-button--primary">
                  Find students
                </button>
              </div>
            </form>
            {keyword && (
              <AdminTable
                headers={["Student", "Effective limit", "Actions"]}
                empty={
                  !matchedUsers.length ? "No students match this search." : undefined
                }
              >
                {matchedUsers.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <b>{student.name}</b>
                      <small>{student.email}</small>
                    </td>
                    <td>
                      {student.overrideLimit !== null ? (
                        <Badge
                          value={
                            student.overrideLimit === 0
                              ? "suspended"
                              : "active"
                          }
                        />
                      ) : (
                        `Default (${settings.dailyLimit}/day)`
                      )}
                      {student.overrideLimit !== null && (
                        <small>
                          {student.overrideLimit}/day · {student.note ?? ""}
                        </small>
                      )}
                    </td>
                    <td>
                      <AdminDialog
                        label="Set override"
                        title={`Set AI quota for ${student.name}`}
                      >
                        <p>
                          Set 0 to block AI access for this student, or up to
                          500 prompts per UTC day.
                        </p>
                        <AdminForm action={manageAiQuota} submit="Save override">
                          <input type="hidden" name="operation" value="set" />
                          <input type="hidden" name="userId" value={student.id} />
                          <label>
                            Daily prompt limit (0–500)
                            <input
                              type="number"
                              name="dailyLimit"
                              placeholder={placeholders.dailyLimit}
                              min={0}
                              max={500}
                              required
                              defaultValue={
                                student.overrideLimit ?? settings.dailyLimit
                              }
                            />
                          </label>
                          <label>
                            Reason
                            <textarea
                              name="note"
                              placeholder={placeholders.reason}
                              required
                              minLength={3}
                              maxLength={240}
                              defaultValue={student.note ?? ""}
                            />
                          </label>
                        </AdminForm>
                      </AdminDialog>
                    </td>
                  </tr>
                ))}
              </AdminTable>
            )}
          </section>

          <section className="admin-panel">
            <header>
              <h2>Active quota overrides</h2>
            </header>
            <AdminTable
              headers={["Student", "Campus", "Today", "Custom limit", "Note", "Actions"]}
              empty={
                !overrides.length
                  ? "No custom quota overrides. All students use the global daily limit."
                  : undefined
              }
            >
              {overrides.map(({ quota, name, email, campus, customCampus, usedToday }) => (
                <tr key={quota.userId}>
                  <td>
                    <b>{name}</b>
                    <small>{email}</small>
                  </td>
                  <td>{campus ?? customCampus ?? "—"}</td>
                  <td>
                    {usedToday} / {quota.dailyLimit}
                  </td>
                  <td>
                    <Badge
                      value={quota.dailyLimit === 0 ? "suspended" : "active"}
                    />
                    <small>{quota.dailyLimit}/day</small>
                  </td>
                  <td>{quota.note ?? "—"}</td>
                  <td>
                    <div className="admin-actions">
                      <AdminDialog label="Edit" title={`Edit quota for ${name}`}>
                        <AdminForm action={manageAiQuota} submit="Save override">
                          <input type="hidden" name="operation" value="set" />
                          <input type="hidden" name="userId" value={quota.userId} />
                          <label>
                            Daily prompt limit (0–500)
                            <input
                              type="number"
                              name="dailyLimit"
                              placeholder={placeholders.dailyLimit}
                              min={0}
                              max={500}
                              required
                              defaultValue={quota.dailyLimit}
                            />
                          </label>
                          <label>
                            Reason
                            <textarea
                              name="note"
                              placeholder={placeholders.reason}
                              required
                              minLength={3}
                              maxLength={240}
                              defaultValue={quota.note ?? ""}
                            />
                          </label>
                        </AdminForm>
                      </AdminDialog>
                      <AdminDialog label="Reset today" title={`Reset today's count for ${name}?`}>
                        <p>Clears today&apos;s UTC prompt usage back to 0.</p>
                        <AdminForm action={manageAiQuota} submit="Reset count">
                          <input type="hidden" name="operation" value="resetToday" />
                          <input type="hidden" name="userId" value={quota.userId} />
                        </AdminForm>
                      </AdminDialog>
                      <AdminDialog label="Remove" title={`Remove override for ${name}?`}>
                        <p>
                          Reverts this student to the global default (
                          {settings.dailyLimit}/day).
                        </p>
                        <AdminForm action={manageAiQuota} submit="Remove override" danger>
                          <input type="hidden" name="operation" value="remove" />
                          <input type="hidden" name="userId" value={quota.userId} />
                        </AdminForm>
                      </AdminDialog>
                    </div>
                  </td>
                </tr>
              ))}
            </AdminTable>
          </section>
        </>
      )}

      {tab === "usage" && (
        <section className="admin-panel">
          <header>
            <h2>Top AI usage · 30 days</h2>
          </header>
          <AdminTable
            headers={[
              "Student",
              "Campus",
              "Today",
              "Smart",
              "Fast",
              "Total",
              "Last prompt",
              "Actions",
            ]}
            empty={
              !topUsers.length
                ? "No UniMe AI prompts recorded in the last 30 days yet."
                : undefined
            }
          >
            {topUsers.map((row) => {
              const effectiveLimit = row.overrideLimit ?? settings.dailyLimit;
              return (
                <tr key={row.userId}>
                  <td>
                    <b>{row.name}</b>
                    <small>{row.email}</small>
                  </td>
                  <td>{row.campus ?? row.customCampus ?? "—"}</td>
                  <td>
                    {row.todayUsed} / {effectiveLimit}
                  </td>
                  <td data-align="end">{number.format(row.smart30d)}</td>
                  <td data-align="end">{number.format(row.fast30d)}</td>
                  <td data-align="end">{number.format(row.prompts30d)}</td>
                  <td>{time.format(new Date(row.lastPromptAt))}</td>
                  <td>
                    <div className="admin-actions">
                      <AdminDialog label="Quota" title={`Set AI quota for ${row.name}`}>
                        <AdminForm action={manageAiQuota} submit="Save override">
                          <input type="hidden" name="operation" value="set" />
                          <input type="hidden" name="userId" value={row.userId} />
                          <label>
                            Daily prompt limit (0–500)
                            <input
                              type="number"
                              name="dailyLimit"
                              placeholder={placeholders.dailyLimit}
                              min={0}
                              max={500}
                              required
                              defaultValue={effectiveLimit}
                            />
                          </label>
                          <label>
                            Reason
                            <textarea
                              name="note"
                              placeholder={placeholders.reason}
                              required
                              minLength={3}
                              maxLength={240}
                            />
                          </label>
                        </AdminForm>
                      </AdminDialog>
                      {row.todayUsed > 0 && (
                        <AdminDialog label="Reset today" title={`Reset today's count for ${row.name}?`}>
                          <p>Clears today&apos;s UTC prompt usage back to 0.</p>
                          <AdminForm action={manageAiQuota} submit="Reset count">
                            <input type="hidden" name="operation" value="resetToday" />
                            <input type="hidden" name="userId" value={row.userId} />
                          </AdminForm>
                        </AdminDialog>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </AdminTable>
        </section>
      )}
    </>
  );
}
