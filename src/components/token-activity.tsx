"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

import type { AiUsage } from "@/lib/ai-usage";
import { cn } from "@/lib/utils";

type View = "daily" | "weekly" | "cumulative";
type Tip = { x: number; y: number; title: string; total: number; bySource?: Record<string, number> };

const VIEWS: { id: View; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "cumulative", label: "Cumulative" },
];

const LEVEL_CLASSES = ["bg-usage-0", "bg-usage-1", "bg-usage-2", "bg-usage-3", "bg-usage-4"];
const SOURCE_CLASSES = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const formatTokens = (n: number) => compact.format(n);
const dayLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const formatDate = (date: string) => dayLabel.format(new Date(`${date}T00:00:00Z`));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
// Chart geometry shared by the SVG views: one 16px slot per week, like the dot grid.
const SLOT = 16;
const CHART_HEIGHT = 112;

export function TokenActivity({ data }: { data: AiUsage }) {
  const [view, setView] = useState<View>("daily");
  const [tip, setTip] = useState<Tip | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const { stats, weeks, months, cumulative, sources } = data;

  // On narrow screens the chart scrolls sideways; start at the most recent weeks.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [view]);
  const width = weeks.length * SLOT;
  const sourceTotal = sources.reduce((sum, source) => sum + source.total, 0);
  const colorOf = (id: string) => SOURCE_CLASSES[sources.findIndex((s) => s.id === id) % SOURCE_CLASSES.length];

  const showTip = (event: MouseEvent<Element>, value: Omit<Tip, "x" | "y">) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setTip({ ...value, x: rect.left + rect.width / 2, y: rect.top });
  };
  const hideTip = () => setTip(null);

  const statItems = [
    { label: "Lifetime tokens", value: formatTokens(stats.lifetime) },
    { label: "Peak day", value: stats.peak ? formatTokens(stats.peak.total) : "—", hint: stats.peak && formatDate(stats.peak.date) },
    { label: "Active days", value: String(stats.activeDays) },
    { label: "Longest streak", value: plural(stats.longestStreak, "day") },
    { label: "Current streak", value: plural(stats.currentStreak, "day") },
  ];

  const weekly = weeks.map((column) => ({
    start: column[0].date,
    total: column.reduce((sum, cell) => sum + cell.total, 0),
    bySource: column.reduce<Record<string, number>>((acc, cell) => {
      for (const [id, n] of Object.entries(cell.bySource)) acc[id] = (acc[id] ?? 0) + n;
      return acc;
    }, {}),
  }));
  const weeklyMax = Math.max(1, ...weekly.map((w) => w.total));
  const cumulativeMax = Math.max(1, cumulative.at(-1)?.total ?? 0);
  const step = width / (weeks.length * 7);
  const points = cumulative.map((p, i) => [i * step + step / 2, CHART_HEIGHT - (p.total / cumulativeMax) * (CHART_HEIGHT - 4)]);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const area = points.length ? `${line}L${points.at(-1)![0].toFixed(1)},${CHART_HEIGHT}L${points[0][0].toFixed(1)},${CHART_HEIGHT}Z` : "";

  const onCumulativeMove = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const index = Math.min(cumulative.length - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * width / step)));
    const point = cumulative[index];
    if (!point) return hideTip();
    const [x, y] = points[index];
    setTip({
      x: rect.left + (x / width) * rect.width,
      y: rect.top + (y / CHART_HEIGHT) * rect.height,
      title: formatDate(point.date),
      total: point.total,
    });
  };

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-2 gap-y-5 rounded-2xl border py-5 sm:grid-cols-5 sm:divide-x sm:divide-border">
        {statItems.map((item, i) => (
          <div key={item.label} className={cn("px-4 text-center", i === statItems.length - 1 && "col-span-2 sm:col-span-1")}>
            <dd className="text-lg font-medium tabular-nums" title={item.hint ?? undefined}>
              {item.value}
            </dd>
            <dt className="text-sm text-muted-foreground">{item.label}</dt>
          </div>
        ))}
      </dl>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-medium">Token activity</h3>
          <div className="inline-flex rounded-lg bg-muted p-[3px] text-[13px]" role="tablist" aria-label="Token activity view">
            {VIEWS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={view === id}
                onClick={() => setView(id)}
                className={cn(
                  "rounded-md px-3 py-1 transition-colors",
                  view === id
                    ? "bg-background font-medium text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div ref={scroller} className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" onScroll={hideTip}>
          <div className="min-w-[640px]">
            {view === "daily" && (
              <div
                className="grid grid-flow-col grid-rows-7 gap-1"
                style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}
                role="img"
                aria-label={`Daily AI token usage for the past year: ${formatTokens(stats.lifetime)} tokens over ${plural(stats.activeDays, "active day")}.`}
                onMouseLeave={hideTip}
              >
                {weeks.flat().map((cell) => (
                  <div
                    key={cell.date}
                    className={cn("aspect-square rounded-full", cell.future ? "invisible" : LEVEL_CLASSES[cell.level])}
                    onMouseEnter={(e) =>
                      !cell.future && showTip(e, { title: formatDate(cell.date), total: cell.total, bySource: cell.bySource })
                    }
                  />
                ))}
              </div>
            )}

            {view === "weekly" && (
              <svg viewBox={`0 0 ${width} ${CHART_HEIGHT}`} className="h-28 w-full" preserveAspectRatio="none" onMouseLeave={hideTip}>
                {weekly.map((week, i) => {
                  const h = week.total ? Math.max(2, (week.total / weeklyMax) * CHART_HEIGHT) : 0;
                  return (
                    <g key={week.start}>
                      <rect
                        x={i * SLOT}
                        y={0}
                        width={SLOT}
                        height={CHART_HEIGHT}
                        fill="transparent"
                        onMouseEnter={(e) => showTip(e, { title: `Week of ${formatDate(week.start)}`, total: week.total, bySource: week.bySource })}
                      />
                      <rect x={i * SLOT + 2} y={CHART_HEIGHT - h} width={SLOT - 4} height={h} rx={2} className="pointer-events-none fill-usage-3" />
                    </g>
                  );
                })}
              </svg>
            )}

            {view === "cumulative" && (
              <svg
                viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
                className="h-28 w-full"
                preserveAspectRatio="none"
                onMouseMove={onCumulativeMove}
                onMouseLeave={hideTip}
              >
                <path d={area} className="fill-usage-1" opacity={0.5} />
                <path d={line} className="stroke-usage-3" fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              </svg>
            )}

            <div className="relative mt-2 h-5 text-xs text-muted-foreground sm:text-sm">
              {months.map((m) => (
                <span key={`${m.label}-${m.column}`} className="absolute" style={{ left: `${(m.column / weeks.length) * 100}%` }}>
                  {m.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {sourceTotal > 0 && (
          <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted">
            {sources
              .filter((source) => source.total > 0)
              .map((source) => (
                <span
                  key={source.id}
                  className={colorOf(source.id)}
                  style={{ width: `${(source.total / sourceTotal) * 100}%`, minWidth: 3 }}
                />
              ))}
          </div>
        )}
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
          {sources.map((source) => (
            <li key={source.id} className="flex items-center gap-2">
              <span className={cn("size-2.5 rounded-full", colorOf(source.id))} />
              {source.label}
              <span className="tabular-nums text-foreground">{formatTokens(source.total)}</span>
            </li>
          ))}
        </ul>
      </div>

      {tip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
          style={{ left: tip.x, top: tip.y - 8 }}
        >
          <div className="font-medium">{tip.title}</div>
          <div className="tabular-nums text-muted-foreground">{tip.total ? `${tip.total.toLocaleString("en")} tokens` : "No usage"}</div>
          {tip.bySource &&
            Object.entries(tip.bySource)
              .sort((a, b) => b[1] - a[1])
              .map(([id, n]) => (
                <div key={id} className="mt-1 flex items-center gap-2 tabular-nums">
                  <span className={cn("size-2 rounded-full", colorOf(id))} />
                  <span>{sources.find((s) => s.id === id)?.label ?? id}</span>
                  <span className="ml-auto pl-3">{formatTokens(n)}</span>
                </div>
              ))}
        </div>
      )}
    </div>
  );
}
