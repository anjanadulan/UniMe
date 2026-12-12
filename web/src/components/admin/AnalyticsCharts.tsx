"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { EChartsOption } from "echarts";
import Chart, { type PlotTheme } from "./Chart";
import { AdminTable } from "./AdminData";
import type { loadAnalytics } from "@/lib/admin/analytics";
import { placeholders } from "@/lib/placeholders";

type Overview = Awaited<ReturnType<typeof loadAnalytics>>;
type Breakdown = { label: string; total: number };
type Day = { day: string; total: number };
const number = new Intl.NumberFormat("en-LK");
const axis = (theme: PlotTheme) => ({ axisLabel: { color: theme.muted }, axisLine: { lineStyle: { color: theme.border } }, splitLine: { lineStyle: { color: theme.border } } });
const legend = (theme: PlotTheme) => ({ textStyle: { color: theme.text }, type: "scroll" as const, bottom: 0, selectedMode: true });
const zoom = (theme: PlotTheme) => ({
  type: "slider" as const, xAxisIndex: 0, realtime: true, filterMode: "none" as const, height: 16, brushSelect: true, bottom: 27,
  borderColor: theme.border, backgroundColor: theme.panel, fillerColor: theme.colors[0] + "24",
  handleStyle: { color: theme.panel, borderColor: theme.colors[0] }, textStyle: { color: theme.muted },
  dataBackground: { lineStyle: { color: theme.muted }, areaStyle: { color: theme.border } },
  selectedDataBackground: { lineStyle: { color: theme.colors[0] }, areaStyle: { color: theme.colors[0], opacity: .1 } },
});

const verificationMethods: Record<string, string> = {
  google_uni_domain: "Google campus email", student_id_card: "Student ID card", moderator_vouch: "Admin vouch",
  unknown: "Method not recorded",
};

function ChartPanel({ title, children, controls, full = false }: { title: string; children: ReactNode; controls?: ReactNode; full?: boolean }) {
  return <section className={`admin-panel${full ? " admin-chart-wide" : ""}`}>
    <header><h2>{title}</h2>{controls && <div className="admin-actions">{controls}</div>}</header>
    {children}
  </section>;
}

function Toggle({ active, children, click }: { active: boolean; children: ReactNode; click: () => void }) {
  return <button type="button" className="admin-button" aria-pressed={active} onClick={click}>{children}</button>;
}

function NumberTable({ rows, keyTitle = "Category", valueTitle = "Count" }: { rows: Breakdown[]; keyTitle?: string; valueTitle?: string }) {
  if (!rows.length) return null;
  return <details className="admin-chart-data">
    <summary>View data</summary>
    <AdminTable headers={[keyTitle, valueTitle]}>{rows.map(({ label, total }, index) => <tr key={index}><td>{label}</td><td data-align="end">{number.format(total)}</td></tr>)}</AdminTable>
  </details>;
}

export function UniversityChart({ campuses }: Pick<Overview, "campuses">) {
  const router = useRouter();
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [table, setTable] = useState(false);
  const matching = campuses.filter((campus) => (!kind || campus.kind === kind) &&
    `${campus.name} ${campus.short}`.toLowerCase().includes(search.trim().toLowerCase()));
  const top = matching.slice().sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)).slice(0, 12);
  return <ChartPanel title="Users by university" full controls={<>
    <div className="admin-segments"><Toggle click={() => setTable(false)} active={!table}>Top 12 chart</Toggle><Toggle click={() => setTable(true)} active={table}>All universities</Toggle></div>
    <a className="admin-button" href="/api/admin/export?type=universities">Export CSV</a>
  </>}>
    <div className="admin-chart-filters">
      <label>Search universities<input value={search} placeholder={placeholders.universitySearch} onChange={(event) => setSearch(event.target.value)} /></label>
      <label>Sector<select value={kind} onChange={(event) => setKind(event.target.value)}>
        <option value="">All sectors</option><option>State</option><option>Private</option><option>Unclassified</option><option>Other</option>
      </select></label>
    </div>
    {!table && <>
      <Chart label="Stacked chart of verified, pending, and unverified users by university" count={top.some((row) => row.total > 0) ? top.length : 0}
        onPoint={(index) => { if (top[index]) router.push(top[index].href); }}
        options={(theme) => ({
          grid: { left: "4%", right: 20, top: 18, bottom: 70, containLabel: true },
          tooltip: { trigger: "axis", renderMode: "richText", confine: true, backgroundColor: theme.panel, textStyle: { color: theme.text } },
          legend: legend(theme), xAxis: { ...axis(theme), type: "category", data: top.map((row) => row.short), axisLabel: { ...axis(theme).axisLabel, rotate: 25, width: 82, overflow: "truncate" } },
          yAxis: { ...axis(theme), type: "value", minInterval: 1 },
          dataZoom: [zoom(theme)],
          series: (["verified", "pending", "unverified"] as const).map((status) => ({
            type: "bar", name: status[0].toUpperCase() + status.slice(1), stack: "users", cursor: "pointer",
            data: top.map((row) => row[status]),
            ...(status === "pending" && { itemStyle: { decal: { symbol: "rect", dashArrayX: [1, 0], dashArrayY: [2, 4], rotation: -Math.PI / 4 } } }),
          })),
        })} />
      <details className="admin-chart-data"><summary>View chart data and campus links</summary><UniversityTable rows={top} /></details>
    </>}
    {table && <UniversityTable rows={matching} />}
  </ChartPanel>;
}

function UniversityTable({ rows }: { rows: Overview["campuses"] }) {
  return <AdminTable headers={["University", "Sector", "Verified", "Pending", "Unverified", "Total"]} empty={!rows.length ? "No universities match." : undefined}>
    {rows.map((row) => <tr key={row.id}><td><Link href={row.href}>{row.name}</Link></td><td>{row.kind}</td>
      <td data-align="end">{row.verified}</td><td data-align="end">{row.pending}</td><td data-align="end">{row.unverified}</td><td data-align="end">{row.total}</td></tr>)}
  </AdminTable>;
}

function pieOptions(rows: Breakdown[], theme: PlotTheme): EChartsOption {
  return {
    legend: legend(theme),
    series: [{ type: "pie", radius: ["43%", "69%"], center: ["50%", "46%"], avoidLabelOverlap: true,
      label: { color: theme.text, formatter: "{d}%", overflow: "truncate" }, labelLine: { length: 8, length2: 7 },
      data: rows.map(({ label, total }) => ({ name: label, value: total })),
      itemStyle: { borderColor: theme.panel, borderWidth: 2 },
    }],
  };
}

function barOptions(rows: Breakdown[], theme: PlotTheme, horizontal = false): EChartsOption {
  const values = { ...axis(theme), type: "value" as const, minInterval: 1 };
  const labels = { ...axis(theme), type: "category" as const, data: rows.map((row) => row.label),
    axisLabel: { ...axis(theme).axisLabel, width: horizontal ? 104 : 65, overflow: "truncate" as const } };
  return {
    grid: { containLabel: true, left: 10, right: 18, top: 16, bottom: 15 },
    xAxis: horizontal ? values : labels, yAxis: horizontal ? { ...labels, inverse: true } : values,
    series: [{ type: "bar", data: rows.map((row) => row.total), barMaxWidth: 36 }],
  };
}

function RankedChart({ title, rows, horizontal = true }: { title: string; rows: Breakdown[]; horizontal?: boolean }) {
  return <ChartPanel title={title}>
    <Chart label={title} count={rows.length} options={(theme) => barOptions(rows, theme, horizontal)} />
    <NumberTable rows={rows} />
  </ChartPanel>;
}

export function AcademicCharts({ faculties, degrees, cohorts, skills }: Pick<Overview, "faculties" | "degrees" | "cohorts" | "skills">) {
  const [facultyView, setFacultyView] = useState<"pie" | "bar">("pie");
  return <div className="admin-grid">
    <ChartPanel title="Users by faculty" controls={<>
      <Toggle active={facultyView === "pie"} click={() => setFacultyView("pie")}>Donut</Toggle>
      <Toggle active={facultyView === "bar"} click={() => setFacultyView("bar")}>Bar</Toggle>
      <a className="admin-button" href="/api/admin/export?type=fields">Faculty & degree CSV</a>
    </>}>
      <Chart label="Users by faculty" count={faculties.length} options={(theme) => facultyView === "pie" ? pieOptions(faculties, theme) : barOptions(faculties.slice(0, 12), theme, true)} />
      <NumberTable rows={faculties} keyTitle="Faculty" />
    </ChartPanel>
    <RankedChart title="Top degree programs" rows={degrees.filter((row) => row.label !== "Unspecified").slice(0, 12)} />
    <RankedChart title="Top student skills" rows={skills} />
    <RankedChart title="Intake year" rows={cohorts} horizontal={false} />
  </div>;
}

function daily(rows: Day[], end: string, days: number | null, cumulative = false): Breakdown[] {
  const dayMs = 86400000;
  const endMs = Date.parse(end + "T00:00:00Z");
  const start = days ? endMs - (days - 1) * dayMs : rows.length ? Date.parse(rows[0].day + "T00:00:00Z") : endMs;
  const byDay = new Map(rows.map((entry) => [entry.day, entry.total]));
  const result: Breakdown[] = [];
  let total = 0;
  for (let stamp = start; stamp <= endMs; stamp += dayMs) {
    const label = new Date(stamp).toISOString().slice(0, 10);
    const current = byDay.get(label) ?? 0;
    total += current;
    result.push({ label, total: cumulative ? total : current });
  }
  return result;
}

function trendOptions(rows: Breakdown[], t: PlotTheme, name: string, area: boolean): EChartsOption {
  return {
    grid: { containLabel: true, left: 12, right: 14, top: 20, bottom: 63 },
    legend: legend(t),
    xAxis: { ...axis(t), type: "category", boundaryGap: false, data: rows.map((row) => row.label),
      axisLabel: { ...axis(t).axisLabel, formatter: (value: string) => value.slice(5) } },
    yAxis: { ...axis(t), type: "value", minInterval: 1 },
    tooltip: { trigger: "axis", renderMode: "richText", confine: true, backgroundColor: t.panel, textStyle: { color: t.text } },
    dataZoom: [zoom(t)],
    series: [{
      type: "line", name, data: rows.map((row) => row.total), showSymbol: rows.length < 32,
      lineStyle: { width: 2.5 }, ...(area && { areaStyle: { opacity: .16 } }),
    }],
  };
}

function weekly(rows: Breakdown[], cumulative: boolean): Breakdown[] {
  const weeks = new Map<string, number>();
  for (const row of rows) {
    const day = new Date(row.label + "T00:00:00Z");
    day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
    const monday = day.toISOString().slice(0, 10);
    weeks.set(monday, cumulative ? row.total : (weeks.get(monday) ?? 0) + row.total);
  }
  return Array.from(weeks, ([label, total]) => ({ label, total }));
}

export function SignupChart({ signups, asOf }: Pick<Overview, "signups" | "asOf">) {
  const [window, setWindow] = useState<number | null>(30);
  const [cumulative, setCumulative] = useState(false);
  const [byWeek, setByWeek] = useState(false);
  const days = daily(signups, asOf, window, cumulative);
  const points = byWeek ? weekly(days, cumulative) : days;
  return <ChartPanel title="User signups" controls={<div className="admin-segments">
    {[7, 30, 90, null].map((day) => <Toggle key={day ?? "all"} active={window === day} click={() => setWindow(day)}>{day ? `${day}d` : "All time"}</Toggle>)}
    <Toggle active={!cumulative && !byWeek} click={() => { setCumulative(false); setByWeek(false); }}>Daily</Toggle>
    <Toggle active={!cumulative && byWeek} click={() => { setCumulative(false); setByWeek(true); }}>Weekly</Toggle>
    <Toggle active={cumulative} click={() => setCumulative(true)}>Cumulative</Toggle>
  </div>}>
    <Chart label={`${cumulative ? "Cumulative" : byWeek ? "Weekly" : "Daily"} signups in the selected date range`} count={signups.length} options={(theme) => trendOptions(points, theme, "Signups", true)} />
    <NumberTable rows={signups.length ? points : []} keyTitle={byWeek ? "Week starting" : "Date"} valueTitle="Signups" />
  </ChartPanel>;
}

export function ChatPulseChart({ messages, rooms, asOf }: Pick<Overview, "messages" | "rooms" | "asOf">) {
  const [window, setWindow] = useState(14);
  const points = daily(messages, asOf, window);
  return <ChartPanel title="Campus Chat pulse" controls={<div className="admin-segments">
    {[14, 30].map((day) => <Toggle key={day} active={window === day} click={() => setWindow(day)}>{day}d</Toggle>)}
  </div>}>
    <Chart label="Daily visible chat messages" count={points.some((point) => point.total > 0) ? points.length : 0} options={(theme) => trendOptions(points, theme, "Messages", false)} />
    <NumberTable rows={messages.length ? points : []} keyTitle="Date" valueTitle="Messages" />
    <h3>Most active rooms · 30 days</h3>
    <AdminTable headers={["Room", "Messages"]} empty={!rooms.length ? "No messages in the last 30 days." : undefined}>
      {rooms.map((room) => <tr key={room.id}><td><Link href={`/admin/chat?tab=messages&room=${room.id}`}>{room.label}</Link></td><td data-align="end">{room.total}</td></tr>)}
    </AdminTable>
  </ChartPanel>;
}

export function ActivationCharts({ activation, stats, prechecks }: Pick<Overview, "activation" | "stats" | "prechecks">) {
  const flows = new Map<string, { source: string; target: string; value: number }>();
  const methods = new Map<string, number>();
  for (const row of activation) {
    const method = row.verified ? verificationMethods[row.method ?? "unknown"] ?? verificationMethods.unknown : "Unverified";
    const path = ["Signed up", row.onboarded ? "Onboarded" : "Onboarding incomplete", method];
    if (row.verified) {
      methods.set(method, (methods.get(method) ?? 0) + row.total);
      path.push("Verified", row.provider ? "Can offer services" : "Not offering services");
    }
    path.slice(1).forEach((target, index) => {
      const source = path[index];
      const key = source + "|" + target;
      const existing = flows.get(key);
      if (existing) existing.value += row.total;
      else flows.set(key, { source, target, value: row.total });
    });
  }
  const links = Array.from(flows.values());
  const nodes = Array.from(new Set(links.flatMap((link) => [link.source, link.target])));
  const readiness = [
    { label: "Onboarded", total: stats.onboarded },
    { label: "Verified", total: stats.verified },
    { label: "Can offer services", total: stats.providers },
  ].map((row) => ({ label: row.label, total: stats.users ? Math.round(row.total * 100 / stats.users) : 0 }));
  const methodRows = Array.from(methods, ([label, total]) => ({ label, total }));
  const verdicts = prechecks.map(({ label, total }) => ({ label: label.replaceAll("_", " "), total }));
  return <div className="admin-grid">
    <ChartPanel title="Activation & verification flow" full>
      <Chart label="Student flow through onboarding, verification, and readiness to offer services" count={links.length}
        options={(theme) => ({
          series: [{ type: "sankey", left: 10, right: "29%", top: 22, bottom: 12, data: nodes.map((name) => ({ name })),
            links, label: { color: theme.text, fontSize: 13, width: 112, overflow: "break" },
            nodeWidth: 10, nodeGap: 13, lineStyle: { color: "source", opacity: .35 }, emphasis: { focus: "adjacency" },
          }],
        })} />
      <NumberTable rows={links.map((link) => ({ label: `${link.source} to ${link.target}`, total: link.value }))} keyTitle="Step" valueTitle="Users" />
    </ChartPanel>
    <ChartPanel title="Verification & service readiness">
      <Chart label="Percentage of users onboarded, verified, and able to offer services" count={stats.users}
        options={(theme) => ({ series: readiness.map((row, index) => ({
          type: "gauge", startAngle: 90, endAngle: -270, radius: `${78 - index * 19}%`, pointer: { show: false },
          axisLine: { lineStyle: { width: 10, color: [[1, theme.border]] } },
          progress: { show: true, width: 10, roundCap: true, itemStyle: { color: theme.colors[index] } },
          axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false },
          title: { show: false }, detail: { show: false }, data: [{ name: row.label, value: row.total }],
        })) })} />
      <ul className="admin-chart-readiness">{readiness.map((row, index) => <li key={row.label} data-index={index}>{row.label} <b>{row.total}%</b></li>)}</ul>
    </ChartPanel>
    <ChartPanel title="Verification methods">
      <Chart label="Methods used to verify students" count={methodRows.length} options={(theme) => pieOptions(methodRows, theme)} />
      <NumberTable rows={methodRows} />
    </ChartPanel>
    <ChartPanel title="AI ID precheck recommendations">
      <Chart label="AI student ID precheck recommendations" count={verdicts.length} options={(theme) => pieOptions(verdicts, theme)} />
      <NumberTable rows={verdicts} />
    </ChartPanel>
  </div>;
}
