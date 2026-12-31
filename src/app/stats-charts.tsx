"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StatsData } from "@/lib/stats/queries";

// Variabilele temei: SVG-ul Recharts le citește și pe tema închisă.
const BLUE = "var(--c-accent)";
const SOFT = "var(--c-chart-soft)";
const GREEN = "var(--c-green)";
const GRID = "var(--c-line-2)";
const AXIS = "var(--c-muted)";

const money = new Intl.NumberFormat("ro-MD", { maximumFractionDigits: 0 });

function fmt(value: number) {
  return `${money.format(Math.round(value))} lei`;
}

function ChartCard({
  title,
  legend,
  children,
}: {
  title: string;
  legend?: { label: string; color: string }[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden crm-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--c-line) px-4 py-2.5">
        <h2 className="text-sm font-semibold text-(--c-ink)">{title}</h2>
        {legend && legend.length > 0 ? (
          <div className="flex items-center gap-3 text-xs text-(--c-muted)">
            {legend.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-xs" style={{ backgroundColor: item.color }} aria-hidden="true" />
                {item.label}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <div className="px-2 py-3 sm:px-3">{children}</div>
    </div>
  );
}

// ponytail: default recharts tooltip is enough; light restyle only.
const tooltipStyle = {
  borderRadius: 10,
  border: "1px solid var(--c-line)",
  backgroundColor: "var(--c-surface)",
  color: "var(--c-ink)",
  fontSize: 12,
} as const;

function shortMonthLabel(label: string) {
  const parts = label.trim().split(/\s+/);
  if (parts.length < 2) return label;
  const month = parts[0].slice(0, 3);
  const year = parts[parts.length - 1].slice(-2);
  return `${month}. ${year}`;
}

/** Venit (bare) + Profit (linie) pe zile — cronologic vechi→nou. */
export function DailyChart({
  rows,
  canModify,
}: {
  rows: StatsData["daily"];
  canModify: boolean;
}) {
  if (rows.length === 0) return null;

  const data = [...rows]
    .reverse()
    .map((row) => ({
      name: row.label.slice(0, 5), // "18.06"
      fullLabel: row.label,
      Venit: Math.round(row.revenueLei),
      Profit: Math.round(row.profitLei),
    }));

  return (
    <ChartCard
      title="Venit net pe zile (ultimele 14 cu mișcare)"
      legend={
        canModify
          ? [
              { label: "Venit", color: BLUE },
              { label: "Profit", color: GREEN },
            ]
          : undefined
      }
    >
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: AXIS }} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis
            tick={{ fontSize: 11, fill: AXIS }}
            tickLine={false}
            axisLine={false}
            width={56}
            tickFormatter={(v: number) => money.format(v)}
          />
          <Tooltip
            formatter={(v) => fmt(Number(v))}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel ?? ""}
            contentStyle={tooltipStyle}
          />
          <Bar dataKey="Venit" fill={BLUE} radius={[4, 4, 0, 0]} maxBarSize={34} />
          {canModify ? (
            <Line
              dataKey="Profit"
              type="monotone"
              stroke={GREEN}
              strokeWidth={2}
              dot={{ r: 2.5 }}
              activeDot={{ r: 4 }}
            />
          ) : null}
        </ComposedChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** Venit (bare) + Profit (linie) pe luni — trend anual. */
export function MonthlyChart({
  rows,
  canModify,
}: {
  rows: StatsData["monthly"];
  canModify: boolean;
}) {
  if (rows.length === 0) return null;

  const data = [...rows].reverse().map((row) => ({
    name: shortMonthLabel(row.label),
    fullLabel: row.label,
    Venit: Math.round(row.revenueLei),
    Profit: Math.round(row.profitLei),
  }));

  return (
    <ChartCard
      title="Venit net pe luni (ultimele 12)"
      legend={
        canModify
          ? [
              { label: "Venit", color: SOFT },
              { label: "Profit", color: GREEN },
            ]
          : undefined
      }
    >
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 10, fill: AXIS }} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis
            tick={{ fontSize: 11, fill: AXIS }}
            tickLine={false}
            axisLine={false}
            width={60}
            tickFormatter={(v: number) => money.format(v)}
          />
          <Tooltip
            formatter={(v) => fmt(Number(v))}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel ?? ""}
            contentStyle={tooltipStyle}
          />
          <Bar dataKey="Venit" fill={SOFT} radius={[4, 4, 0, 0]} maxBarSize={40} />
          {canModify ? (
            <Line
              dataKey="Profit"
              type="monotone"
              stroke={GREEN}
              strokeWidth={2}
              dot={{ r: 2.5 }}
              activeDot={{ r: 4 }}
            />
          ) : null}
        </ComposedChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** Top produse — bare orizontale după cantitate. */
export function TopProductsChart({ rows }: { rows: StatsData["topProducts"] }) {
  if (rows.length === 0) return null;

  const data = rows.map((p) => ({
    name: p.label.length > 24 ? `${p.label.slice(0, 24)}…` : p.label,
    fullLabel: p.label,
    Cantitate: p.quantity,
  }));

  return (
    <ChartCard title="Top produse vândute (30 zile)">
      <ResponsiveContainer width="100%" height={Math.max(data.length * 34, 120)}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: AXIS }} tickLine={false} axisLine={{ stroke: GRID }} allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="name"
            tick={{ fontSize: 11, fill: AXIS }}
            tickLine={false}
            axisLine={false}
            width={160}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(v) => `${Number(v)} buc.`}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel ?? ""}
          />
          <Bar dataKey="Cantitate" radius={[0, 4, 4, 0]} maxBarSize={22}>
            {data.map((_, i) => (
              <Cell key={i} fill={i === 0 ? BLUE : SOFT} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
