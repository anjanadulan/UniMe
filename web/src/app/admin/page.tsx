import { Activity, Building2, ClipboardCheck, MessageSquare, RefreshCw, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { AdminHeading } from "@/components/admin/AdminData";
import { AcademicCharts, ActivationCharts, ChatPulseChart, SignupChart, UniversityChart } from "@/components/admin/AnalyticsCharts";
import { loadAnalytics } from "@/lib/admin/analytics";
import { requireAdminContext } from "@/lib/auth/admin";

export const metadata = { title: "Overview" };

const number = new Intl.NumberFormat("en-LK");
const time = new Intl.DateTimeFormat("en-LK", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" });

export default async function AdminOverview() {
  await requireAdminContext();
  const {
    stats, queue, chat, campuses, faculties, degrees, cohorts, skills, signups,
    messages, rooms, activation, prechecks, audit, asOf,
  } = await loadAnalytics();
  const method = (type: string) => activation.filter((row) => row.verified && row.method === type)
    .reduce((total, row) => total + row.total, 0);
  const kpis = [
    { title: "Total users", value: stats.users, detail: `+${number.format(stats.newer7)} in 7 days · +${number.format(stats.newer30)} in 30 days`, icon: Users, href: "/admin/users" },
    { title: "Verified students", value: stats.verified, detail: `${stats.users ? Math.round(stats.verified * 100 / stats.users) : 0}% of users · ${method("google_uni_domain")} Google · ${method("student_id_card")} ID card`, icon: ShieldCheck, href: "/admin/users?verification=verified" },
    { title: "Pending verifications", value: queue.pending, detail: queue.pending ? "Open the review queue" : "The queue is clear", icon: ClipboardCheck, href: "/admin/verifications" },
    { title: "Universities reached", value: campuses.filter((row) => row.kind !== "Other" && row.total > 0).length, detail: `${number.format(campuses.find((row) => row.id === "custom")?.total ?? 0)} users with unmatched campuses`, icon: Building2, href: "/admin/universities" },
    { title: "Onboarded users", value: stats.onboarded, detail: `${number.format(stats.providers)} can offer services`, icon: Activity, href: "/admin/users?provider=yes" },
    { title: "Chat messages · 7 days", value: chat.weekly, detail: `${number.format(chat.rooms)} active rooms · ${number.format(chat.total)} total messages`, icon: MessageSquare, href: "/admin/chat" },
  ];
  return (
    <>
      <AdminHeading title="Overview" description="Student growth, verification, and campus activity.">
        <a href="/admin" className="admin-button"><RefreshCw size={15} aria-hidden />Refresh metrics</a>
      </AdminHeading>
      <div className="admin-kpis">
        {kpis.map(({ title, icon: Icon, value, detail, href }) => (
          <Link className="admin-panel admin-kpi" key={title} href={href}>
            <div className="admin-kpi-heading"><h2>{title}</h2><Icon size={17} aria-hidden /></div>
            <strong>{number.format(value)}</strong><p>{detail}</p>
          </Link>
        ))}
      </div>
      <div className="admin-grid">
        <SignupChart signups={signups} asOf={asOf} />
        <section className="admin-panel">
          <header><h2>Latest audit activity</h2><Link className="admin-button" href="/admin/moderation">View log</Link></header>
          {audit.length ? (
            <ol className="admin-feed">
              {audit.map(({ event, actor, target }) => (
                <li key={event.id}>
                  <b>{event.action.replaceAll("_", " ")}</b>
                  <small>{actor}{actor !== target ? ` · ${target}` : ""} · {time.format(event.createdAt)}</small>
                  <small>{event.reason}</small>
                </li>
              ))}
            </ol>
          ) : <p>No moderation actions recorded.</p>}
        </section>
      </div>
      <UniversityChart campuses={campuses} />
      <AcademicCharts faculties={faculties} degrees={degrees} cohorts={cohorts} skills={skills} />
      <ActivationCharts activation={activation} stats={stats} prechecks={prechecks} />
      <ChatPulseChart messages={messages} rooms={rooms} asOf={asOf} />
    </>
  );
}
