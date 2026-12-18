import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  GitCompare,
  Minus,
  ShieldCheck,
} from 'lucide-react';

function StatusPill({ status }) {
  const styles = {
    Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    High: 'bg-rose-50 text-rose-700 border-rose-200',
    Low: 'bg-amber-50 text-amber-700 border-amber-200',
    Review: 'bg-sky-50 text-sky-700 border-sky-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
        styles[status] || styles.Review
      }`}
    >
      {status}
    </span>
  );
}

function getMarkerPositionPercent(metric) {
  if (metric.refLow === null || metric.refHigh === null || metric.refHigh <= metric.refLow) {
    return null;
  }
  const span = metric.refHigh - metric.refLow;
  const minBound = metric.refLow - span * 0.35;
  const maxBound = metric.refHigh + span * 0.35;
  const total = maxBound - minBound;
  if (total <= 0) return null;

  const pct = ((metric.value - minBound) / total) * 100;
  const lowPct = ((metric.refLow - minBound) / total) * 100;
  const highPct = ((metric.refHigh - minBound) / total) * 100;

  return {
    markerPct: Math.max(4, Math.min(96, pct)),
    lowPct,
    highPct,
  };
}

export function ReportMetricsChart({
  metrics = [],
  comparisons = [],
  onSelectHistoricalDoc,
}) {
  const [selectedMetricKey, setSelectedMetricKey] = useState(null);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const summaryCounts = useMemo(() => {
    const counts = { Normal: 0, High: 0, Low: 0, Review: 0 };
    for (const m of metrics) {
      if (m.status in counts) counts[m.status] += 1;
      else counts.Review += 1;
    }
    return counts;
  }, [metrics]);

  const activeComparison = useMemo(() => {
    if (comparisons.length === 0) return null;
    if (selectedMetricKey) {
      const found = comparisons.find((c) => c.metricKey === selectedMetricKey);
      if (found) return found;
    }
    return comparisons[0];
  }, [comparisons, selectedMetricKey]);

  // SVG chart coordinates for active comparison
  const trendGeometry = useMemo(() => {
    if (!activeComparison || activeComparison.points.length < 2) return null;
    const pts = activeComparison.points;
    const width = 520;
    const height = 165;
    const padX = 36;
    const padY = 24;

    const values = pts.map((p) => p.value);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const valSpan = maxVal - minVal || Math.max(1, Math.abs(maxVal) * 0.2);
    const yMin = minVal - valSpan * 0.18;
    const yMax = maxVal + valSpan * 0.18;

    const plotted = pts.map((p, idx) => {
      const x =
        pts.length === 1
          ? width / 2
          : padX + (idx / (pts.length - 1)) * (width - padX * 2);
      const y =
        height - padY - ((p.value - yMin) / (yMax - yMin)) * (height - padY * 2);
      return { ...p, x, y, idx };
    });

    const linePath = plotted
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L ${plotted[plotted.length - 1].x.toFixed(1)} ${
      height - padY
    } L ${plotted[0].x.toFixed(1)} ${height - padY} Z`;

    return { width, height, padY, plotted, linePath, areaPath };
  }, [activeComparison]);

  const maxObservedValue = useMemo(() => {
    if (metrics.length === 0) return 1;
    return Math.max(1, ...metrics.map((m) => Math.abs(m.value)));
  }, [metrics]);

  return (
    <div className="space-y-5">
      {/* Interactive Numerical Metrics Card */}
      <div className="glass rounded-3xl p-5 sm:p-6 border border-cyan-100/90 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0284c7] to-[#06b6d4] text-white shadow-md shadow-cyan-500/20">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--navy)]">
                Visual Lab Indicators
              </h3>
              <p className="text-xs text-[var(--muted-foreground)]">
                Plotted strictly from numerical values extracted from this report
              </p>
            </div>
          </div>

          {metrics.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-bold text-emerald-700">
                Normal: {summaryCounts.Normal}
              </span>
              <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 font-bold text-rose-700">
                High: {summaryCounts.High}
              </span>
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-bold text-amber-700">
                Low: {summaryCounts.Low}
              </span>
              {summaryCounts.Review > 0 ? (
                <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 font-bold text-sky-700">
                  Review: {summaryCounts.Review}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        {metrics.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-sky-200 bg-sky-50/50 p-5 text-center">
            <Activity className="mx-auto h-7 w-7 text-sky-500" />
            <p className="mt-2 text-sm font-bold text-[var(--navy)]">
              No numeric test rows extracted yet
            </p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
              Upload a digital lab PDF or paste structured test lines (such as Hemoglobin, Glucose, or Cholesterol values) in the report notes box to see interactive charts here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Normal vs Abnormal Proportions Bar */}
            <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-3">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1.5">
                <span>Distribution across {metrics.length} measured metrics</span>
                <span>
                  {summaryCounts.Normal} Normal / {summaryCounts.High + summaryCounts.Low} Out-of-Range
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200/80">
                {summaryCounts.Normal > 0 ? (
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${(summaryCounts.Normal / metrics.length) * 100}%` }}
                    title={`Normal: ${summaryCounts.Normal}`}
                  />
                ) : null}
                {summaryCounts.High > 0 ? (
                  <div
                    className="h-full bg-rose-500 transition-all"
                    style={{ width: `${(summaryCounts.High / metrics.length) * 100}%` }}
                    title={`High: ${summaryCounts.High}`}
                  />
                ) : null}
                {summaryCounts.Low > 0 ? (
                  <div
                    className="h-full bg-amber-500 transition-all"
                    style={{ width: `${(summaryCounts.Low / metrics.length) * 100}%` }}
                    title={`Low: ${summaryCounts.Low}`}
                  />
                ) : null}
                {summaryCounts.Review > 0 ? (
                  <div
                    className="h-full bg-sky-400 transition-all"
                    style={{ width: `${(summaryCounts.Review / metrics.length) * 100}%` }}
                    title={`Review: ${summaryCounts.Review}`}
                  />
                ) : null}
              </div>
            </div>

            {/* Individual interactive metric bars */}
            <div className="grid gap-3 md:grid-cols-2">
              {metrics.map((metric) => {
                const pos = getMarkerPositionPercent(metric);
                const fallbackWidthPct = Math.max(
                  8,
                  Math.min(100, Math.round((Math.abs(metric.value) / maxObservedValue) * 100))
                );
                const markerColor =
                  metric.status === 'High'
                    ? 'bg-rose-500 ring-rose-200'
                    : metric.status === 'Low'
                      ? 'bg-amber-500 ring-amber-200'
                      : metric.status === 'Normal'
                        ? 'bg-emerald-500 ring-emerald-200'
                        : 'bg-sky-500 ring-sky-200';

                return (
                  <div
                    key={metric.key}
                    className="rounded-2xl border border-slate-200/80 bg-white/85 p-3.5 hover:border-cyan-300 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--navy)]" title={metric.name}>
                          {metric.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Ref: {metric.referenceRange}
                        </p>
                      </div>
                      <StatusPill status={metric.status} />
                    </div>

                    <div className="mt-2.5 flex items-baseline gap-1.5">
                      <span className="text-lg font-extrabold text-sky-900">
                        {metric.displayValue}
                      </span>
                      {metric.unit !== '-' ? (
                        <span className="text-xs font-semibold text-slate-500">
                          {metric.unit}
                        </span>
                      ) : null}
                    </div>

                    {pos ? (
                      <div className="mt-2.5">
                        <div className="relative h-3 w-full rounded-full bg-slate-100 border border-slate-200/70">
                          <div
                            className="absolute top-0 bottom-0 rounded-full bg-emerald-200/80"
                            style={{
                              left: `${pos.lowPct}%`,
                              width: `${Math.max(6, pos.highPct - pos.lowPct)}%`,
                            }}
                            title={`Report reference zone: ${metric.referenceRange}`}
                          />
                          <div
                            className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 shadow-sm ${markerColor}`}
                            style={{ left: `${pos.markerPct}%` }}
                            title={`${metric.name}: ${metric.displayValue} ${metric.unit !== '-' ? metric.unit : ''}`}
                          />
                        </div>
                        <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-400">
                          <span>Low ({metric.refLow})</span>
                          <span>Normal Zone</span>
                          <span>High ({metric.refHigh})</span>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2.5">
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-500"
                            style={{ width: `${fallbackWidthPct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[10px] text-slate-400">
                          Full numeric range not provided in source text
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Previous Report Comparison Card */}
      <div className="glass rounded-3xl p-5 sm:p-6 border border-cyan-100/90 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#06b6d4] to-[#0284c7] text-white shadow-md shadow-sky-500/20">
              <GitCompare className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--navy)]">
                Previous Report Comparison
              </h3>
              <p className="text-xs text-[var(--muted-foreground)]">
                Tracks matching test measurements across your dated medical reports
              </p>
            </div>
          </div>

          {comparisons.length > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 border border-cyan-200 px-3 py-1 text-xs font-bold text-sky-800">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-600" />
              {comparisons.length} comparable metric{comparisons.length > 1 ? 's' : ''}
            </span>
          ) : null}
        </div>

        {!activeComparison || !trendGeometry ? (
          <div className="rounded-2xl border border-dashed border-cyan-200 bg-cyan-50/40 p-4 text-xs text-slate-600">
            Comparison becomes available automatically when at least two uploaded reports share matching extracted test names (for example, two dated Hemoglobin or Lipid results).
          </div>
        ) : (
          <div className="space-y-4">
            {/* Metric selector pills */}
            <div className="flex flex-wrap gap-2">
              {comparisons.map((comp) => {
                const isSelected = comp.metricKey === activeComparison.metricKey;
                return (
                  <button
                    key={comp.metricKey}
                    type="button"
                    onClick={() => {
                      setSelectedMetricKey(comp.metricKey);
                      setHoveredIdx(null);
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#0284c7] to-[#06b6d4] text-white shadow-md shadow-cyan-500/20'
                        : 'bg-white border border-slate-200 text-slate-600 hover:border-cyan-300'
                    }`}
                  >
                    {comp.label} ({comp.points.length})
                  </button>
                );
              })}
            </div>

            {/* Summary delta cards */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-2xl bg-white/90 border border-slate-200/80 p-3">
                <p className="text-[11px] font-semibold text-slate-500">Previous</p>
                <p className="mt-1 text-base sm:text-lg font-extrabold text-[var(--navy)]">
                  {activeComparison.previousValue}{' '}
                  <span className="text-xs font-medium text-slate-500">
                    {activeComparison.unit !== '-' ? activeComparison.unit : ''}
                  </span>
                </p>
              </div>
              <div className="rounded-2xl bg-white/90 border border-cyan-200 p-3">
                <p className="text-[11px] font-semibold text-sky-700">Latest</p>
                <p className="mt-1 text-base sm:text-lg font-extrabold text-sky-900">
                  {activeComparison.latestValue}{' '}
                  <span className="text-xs font-medium text-slate-500">
                    {activeComparison.unit !== '-' ? activeComparison.unit : ''}
                  </span>
                </p>
              </div>
              <div className="rounded-2xl bg-white/90 border border-slate-200/80 p-3">
                <p className="text-[11px] font-semibold text-slate-500">Change</p>
                <p className="mt-1 inline-flex items-center gap-1 text-base sm:text-lg font-extrabold text-[var(--navy)]">
                  {activeComparison.delta > 0 ? (
                    <ArrowUpRight className="h-4 w-4 text-sky-600" />
                  ) : activeComparison.delta < 0 ? (
                    <ArrowDownRight className="h-4 w-4 text-cyan-600" />
                  ) : (
                    <Minus className="h-4 w-4 text-slate-400" />
                  )}
                  {activeComparison.delta > 0 ? `+${activeComparison.delta}` : activeComparison.delta}
                  {activeComparison.deltaPct !== null ? (
                    <span className="text-[11px] font-semibold text-slate-500">
                      ({activeComparison.deltaPct > 0 ? `+${activeComparison.deltaPct}` : activeComparison.deltaPct}%)
                    </span>
                  ) : null}
                </p>
              </div>
            </div>

            {/* Interactive SVG Trend Chart */}
            <div className="rounded-2xl bg-gradient-to-b from-sky-50/70 to-white border border-sky-100 p-3 sm:p-4">
              <svg
                viewBox={`0 0 ${trendGeometry.width} ${trendGeometry.height}`}
                className="w-full h-44 overflow-visible"
                role="img"
                aria-label={`${activeComparison.label} trend across reports`}
              >
                <defs>
                  <linearGradient id="reportTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                <path d={trendGeometry.areaPath} fill="url(#reportTrendFill)" />
                <path
                  d={trendGeometry.linePath}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {trendGeometry.plotted.map((pt) => {
                  const isActive = hoveredIdx === pt.idx || pt.isCurrent;
                  return (
                    <g
                      key={pt.docId}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(pt.idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onClick={() => onSelectHistoricalDoc?.(pt.docId)}
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 7 : 5}
                        fill={pt.isCurrent ? '#06b6d4' : '#ffffff'}
                        stroke="#0284c7"
                        strokeWidth="2.5"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 12}
                        textAnchor="middle"
                        className="fill-slate-800 text-[11px] font-bold"
                      >
                        {pt.value}
                      </text>
                      <text
                        x={pt.x}
                        y={trendGeometry.height - 4}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px] font-medium"
                      >
                        {pt.formattedDate}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
