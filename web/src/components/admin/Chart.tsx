"use client";

import { useEffect, useRef, useState } from "react";
import * as echarts from "echarts/core";
import type { EChartsOption } from "echarts";
import { BarChart, GaugeChart, LineChart, PieChart, SankeyChart } from "echarts/charts";
import { AriaComponent, DataZoomComponent, GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([BarChart, GaugeChart, LineChart, PieChart, SankeyChart, AriaComponent, DataZoomComponent,
  GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

export type PlotTheme = {
  text: string; muted: string; border: string; panel: string; colors: string[];
};

export default function Chart({ label, options, onPoint, count }: {
  label: string;
  options: (theme: PlotTheme) => EChartsOption;
  onPoint?: (index: number) => void;
  count: number;
}) {
  const node = useRef<HTMLDivElement>(null);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    const update = () => setDark(html.dataset.theme === "dark");
    update();
    const observer = new MutationObserver(update);
    observer.observe(html, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!node.current || count === 0) return;
    const element = node.current;
    const css = getComputedStyle(element);
    const color = (name: string) => css.getPropertyValue(`--admin-chart-${name}`).trim();
    const theme = { text: color("text"), muted: color("muted"), border: color("border"), panel: color("panel"),
      colors: ["green", "orange", "blue", "teal", "rose", "gray"].map(color) };
    const chart = echarts.getInstanceByDom(element) ?? echarts.init(element);
    const resize = new ResizeObserver(() => chart.resize());
    resize.observe(element);
    chart.setOption({
      animation: !matchMedia("(prefers-reduced-motion: reduce)").matches,
      color: theme.colors,
      textStyle: { color: theme.text, fontFamily: getComputedStyle(element).fontFamily },
      aria: { enabled: true, label: { description: label } },
      tooltip: { trigger: "item", renderMode: "richText", confine: true, backgroundColor: theme.panel, borderColor: theme.border, textStyle: { color: theme.text } },
      ...options(theme),
    }, { notMerge: true });
    if (onPoint) chart.on("click", "series", ({ dataIndex }) => { if (typeof dataIndex === "number") onPoint(dataIndex); });
    return () => { resize.disconnect(); chart.dispose(); };
  }, [count, dark, label, onPoint, options]);

  return count === 0
    ? <div className="admin-chart-empty">No data for this view.</div>
    : <div className="admin-chart" ref={node} role="img" aria-label={label} />;
}
