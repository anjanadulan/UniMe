"use client";

import { useState } from "react";
import Chart, { type PlotTheme } from "@/components/admin/Chart";
import { AdminTable } from "@/components/admin/AdminData";

export type DailyAiUsagePoint = {
  day: string;
  smart: number;
  fast: number;
  total: number;
  users: number;
};

const number = new Intl.NumberFormat("en-LK");
const axis = (theme: PlotTheme) => ({
  axisLabel: { color: theme.muted },
  axisLine: { lineStyle: { color: theme.border } },
  splitLine: { lineStyle: { color: theme.border } },
});
const legend = (theme: PlotTheme) => ({
  textStyle: { color: theme.text },
  type: "scroll" as const,
  bottom: 0,
  selectedMode: true,
});

function buildSeries(rows: DailyAiUsagePoint[], endDay: string, days: number) {
  const dayMs = 86400000;
  const endMs = Date.parse(endDay + "T00:00:00Z");
  const startMs = endMs - (days - 1) * dayMs;
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const result: DailyAiUsagePoint[] = [];
  for (let ts = startMs; ts <= endMs; ts += dayMs) {
    const day = new Date(ts).toISOString().slice(0, 10);
    result.push(
      byDay.get(day) ?? { day, smart: 0, fast: 0, total: 0, users: 0 }
    );
  }
  return result;
}

export default function AiCharts({
  daily,
  asOfUtc,
  smartTotal,
  fastTotal,
}: {
  daily: DailyAiUsagePoint[];
  asOfUtc: string;
  smartTotal: number;
  fastTotal: number;
}) {
  const [windowDays, setWindowDays] = useState(14);
  const points = buildSeries(daily, asOfUtc, windowDays);
  const hasVolume = points.some((p) => p.total > 0);
  const modeRows = [
    { label: "Smart mode", total: smartTotal },
    { label: "Fast mode", total: fastTotal },
  ].filter((row) => row.total > 0);

  return (
    <div className="admin-grid">
      <section className="admin-panel">
        <header>
          <h2>Daily AI prompts (UTC)</h2>
          <div className="admin-segments">
            {[14, 30].map((d) => (
              <button
                key={d}
                type="button"
                className="admin-button"
                aria-pressed={windowDays === d}
                onClick={() => setWindowDays(d)}
              >
                {d}d
              </button>
            ))}
          </div>
        </header>
        <Chart
          label="Stacked bar chart of daily Smart and Fast AI prompts"
          count={hasVolume ? points.length : 0}
          options={(theme) => ({
            grid: { containLabel: true, left: 12, right: 16, top: 18, bottom: 42 },
            tooltip: {
              trigger: "axis",
              renderMode: "richText",
              confine: true,
              backgroundColor: theme.panel,
              borderColor: theme.border,
              textStyle: { color: theme.text },
            },
            legend: legend(theme),
            xAxis: {
              ...axis(theme),
              type: "category",
              data: points.map((p) => p.day.slice(5)),
            },
            yAxis: { ...axis(theme), type: "value", minInterval: 1 },
            series: [
              {
                type: "bar",
                name: "Smart",
                stack: "prompts",
                data: points.map((p) => p.smart),
                barMaxWidth: 28,
              },
              {
                type: "bar",
                name: "Fast",
                stack: "prompts",
                data: points.map((p) => p.fast),
                barMaxWidth: 28,
              },
            ],
          })}
        />
        {hasVolume && (
          <details className="admin-chart-data">
            <summary>View daily prompt data</summary>
            <AdminTable headers={["Date (UTC)", "Users", "Smart", "Fast", "Total"]}>
              {points
                .slice()
                .reverse()
                .filter((p) => p.total > 0)
                .map((p) => (
                  <tr key={p.day}>
                    <td>{p.day}</td>
                    <td data-align="end">{number.format(p.users)}</td>
                    <td data-align="end">{number.format(p.smart)}</td>
                    <td data-align="end">{number.format(p.fast)}</td>
                    <td data-align="end">{number.format(p.total)}</td>
                  </tr>
                ))}
            </AdminTable>
          </details>
        )}
      </section>

      <section className="admin-panel">
        <header>
          <h2>Model mode split · 30 days</h2>
        </header>
        <Chart
          label="Donut chart of Smart versus Fast UniMe AI prompts over 30 days"
          count={modeRows.length}
          options={(theme) => ({
            legend: legend(theme),
            series: [
              {
                type: "pie",
                radius: ["44%", "70%"],
                center: ["50%", "46%"],
                avoidLabelOverlap: true,
                label: { color: theme.text, formatter: "{d}%" },
                itemStyle: { borderColor: theme.panel, borderWidth: 2 },
                data: modeRows.map((row) => ({
                  name: row.label,
                  value: row.total,
                })),
              },
            ],
          })}
        />
        {modeRows.length > 0 && (
          <details className="admin-chart-data">
            <summary>View mode breakdown</summary>
            <AdminTable headers={["Mode", "Count"]}>
              {modeRows.map((row) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td data-align="end">{number.format(row.total)}</td>
                </tr>
              ))}
            </AdminTable>
          </details>
        )}
      </section>
    </div>
  );
}
