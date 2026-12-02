import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, Check, ChevronDown, Download, Search, X } from 'lucide-react';
import { NavCategory, StatMetric, SubCategory } from '../../types';
import { AIInsight, BRAND_COLORS, ChannelBrand, ChannelLogo, EmptyState, PageHeader } from '../ui';
import { AnalyticsData, Point, RANGES, RangeId, getAnalytics, toCsv } from '../../data/analyticsDemo';

interface AnalyticsViewProps {
  activeSubCategory: SubCategory;
  onNavigateSub: (sub: SubCategory) => void;
  metrics?: StatMetric[];
  isFirstRun?: boolean;
  onNavigateTo?: (category: NavCategory, sub?: SubCategory) => void;
  onNotify?: (title: string, desc: string) => void;
}

export type AnalyticsTab = 'overview' | 'leads' | 'channels' | 'activity';

const ACTIVITY_LABEL: Record<string, string> = {
  lead: 'New lead',
  ai: 'AI',
  handoff: 'Handoff',
  followup: 'Follow-up',
  call: 'Call',
  campaign: 'Campaign',
};

const ACTIVITY_DOT: Record<string, string> = {
  lead: 'bg-brand',
  ai: 'bg-info',
  handoff: 'bg-warn',
  followup: 'bg-ok',
  call: 'bg-brand',
  campaign: 'bg-ink-3',
};

const CHANNEL_BRAND: Record<string, ChannelBrand> = {
  WhatsApp: 'whatsapp',
  Instagram: 'instagram',
  Website: 'website',
  LinkedIn: 'linkedin',
};

function parseReplySeconds(reply: string): number {
  let secs = 0;
  const minMatch = reply.match(/(\d+)\s*m/);
  const secMatch = reply.match(/(\d+)\s*s/);
  if (minMatch) secs += Number(minMatch[1]) * 60;
  if (secMatch) secs += Number(secMatch[1]);
  return secs;
}

/** Monotone cubic Hermite spline path so charts stay smooth without dipping below zero. */
function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  if (coords.length === 2) {
    return `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)} L${coords[1].x.toFixed(1)},${coords[1].y.toFixed(1)}`;
  }

  const n = coords.length;
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = coords[i + 1].x - coords[i].x;
    slopes.push(dx === 0 ? 0 : (coords[i + 1].y - coords[i].y) / dx);
  }

  const tangents: number[] = [slopes[0]];
  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents.push(0);
    } else {
      tangents.push((slopes[i - 1] + slopes[i]) / 2);
    }
  }
  tangents.push(slopes[n - 2]);

  for (let i = 0; i < n - 1; i++) {
    if (slopes[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / slopes[i];
      const b = tangents[i + 1] / slopes[i];
      const mag = a * a + b * b;
      if (mag > 9) {
        const s = 3 / Math.sqrt(mag);
        tangents[i] = s * a * slopes[i];
        tangents[i + 1] = s * b * slopes[i];
      }
    }
  }

  let d = `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (coords[i + 1].x - coords[i].x) / 3;
    const cp1x = coords[i].x + dx;
    const cp1y = coords[i].y + tangents[i] * dx;
    const cp2x = coords[i + 1].x - dx;
    const cp2y = coords[i + 1].y - tangents[i + 1] * dx;
    d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${coords[i + 1].x.toFixed(1)},${coords[i + 1].y.toFixed(1)}`;
  }
  return d;
}

/* ---------------------------------------------------------------- */
/*  Premium Charts                                                   */
/* ---------------------------------------------------------------- */
function LineChart({ current, previous }: { current: Point[]; previous: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const gradId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setW(Math.max(320, Math.round(el.clientWidth)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = 236;
  const pad = { l: 38, r: 18, t: 16, b: 30 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const max = Math.max(1, ...current.map(p => p.value), ...previous.map(p => p.value));
  const niceMax = Math.ceil(max / 4) * 4 || 4;

  const x = (i: number) => pad.l + (current.length === 1 ? plotW / 2 : (i / (current.length - 1)) * plotW);
  const y = (v: number) => pad.t + (1 - v / niceMax) * plotH;

  const curCoords = current.map((p, i) => ({ x: x(i), y: y(p.value) }));
  const prevCoords = previous.map((p, i) => ({ x: x(i), y: y(p.value) }));

  const curPath = buildSmoothPath(curCoords);
  const prevPath = buildSmoothPath(prevCoords);
  const baselineY = H - pad.b;
  const areaPath =
    curCoords.length > 0
      ? `${curPath} L${curCoords[curCoords.length - 1].x.toFixed(1)},${baselineY} L${curCoords[0].x.toFixed(1)},${baselineY} Z`
      : '';

  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => Math.round(t * niceMax));
  const step = Math.max(1, Math.ceil(current.length / (W < 520 ? 5 : 8)));

  const hp = hover !== null ? current[hover] : null;
  const prevVal = hover !== null ? previous[hover]?.value : undefined;
  const pointDelta =
    hp && prevVal !== undefined && prevVal > 0
      ? Math.round(((hp.value - prevVal) / prevVal) * 100)
      : null;

  const hoverX = hover !== null ? x(hover) : 0;
  const tooltipLeftPct = W > 0 ? (hoverX / W) * 100 : 50;
  const flipLeft = tooltipLeftPct > 68;

  return (
    <div className="relative select-none" ref={box}>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="block overflow-visible"
        role="img"
        aria-label="Leads over time, this period against the previous period"
        onMouseLeave={() => setHover(null)}
        onMouseMove={e => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const rel = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((rel - pad.l) / plotW) * (current.length - 1));
          setHover(Math.min(current.length - 1, Math.max(0, i)));
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.20" />
            <stop offset="75%" stopColor="var(--primary)" stopOpacity="0.04" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((t, idx) => (
          <g key={t}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--border)"
              strokeWidth="1"
              strokeDasharray={idx === 0 ? undefined : '2 4'}
              strokeOpacity={idx === 0 ? 1 : 0.75}
            />
            <text
              x={pad.l - 10}
              y={y(t) + 3.5}
              textAnchor="end"
              fontSize="11"
              fill="var(--text-muted)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {t}
            </text>
          </g>
        ))}

        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={prevPath}
          fill="none"
          stroke="var(--text-muted)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          strokeOpacity="0.65"
          strokeLinecap="round"
        />
        <path
          d={curPath}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {current.map(
          (p, i) =>
            (current.length - 1 - i) % step === 0 && (
              <text
                key={i}
                x={x(i)}
                y={H - 8}
                textAnchor="middle"
                fontSize="11"
                fill="var(--text-muted)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {p.label}
              </text>
            )
        )}

        {hover === null && curCoords.length > 0 && (
          <circle
            cx={curCoords[curCoords.length - 1].x}
            cy={curCoords[curCoords.length - 1].y}
            r="3.5"
            fill="var(--primary)"
            stroke="var(--surface)"
            strokeWidth="2"
          />
        )}

        {hover !== null && (
          <g>
            <line
              x1={hoverX}
              x2={hoverX}
              y1={pad.t}
              y2={baselineY}
              stroke="var(--border-strong)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            {prevCoords[hover] && (
              <circle
                cx={prevCoords[hover].x}
                cy={prevCoords[hover].y}
                r="4"
                fill="var(--text-muted)"
                stroke="var(--surface)"
                strokeWidth="2"
              />
            )}
            <circle
              cx={curCoords[hover].x}
              cy={curCoords[hover].y}
              r="7"
              fill="var(--primary)"
              fillOpacity="0.16"
            />
            <circle
              cx={curCoords[hover].x}
              cy={curCoords[hover].y}
              r="4.5"
              fill="var(--primary)"
              stroke="var(--surface)"
              strokeWidth="2"
            />
          </g>
        )}
      </svg>

      {hp && hover !== null && (
        <div
          className="absolute top-2 z-20 pointer-events-none bg-surface border border-line rounded-[10px] px-3 py-2 shadow-pop text-[12px] min-w-[164px]"
          style={{
            left: flipLeft ? undefined : `calc(${Math.min(tooltipLeftPct, 82)}% + 12px)`,
            right: flipLeft ? `calc(${Math.max(100 - tooltipLeftPct, 10)}% + 12px)` : undefined,
          }}
        >
          <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-line-subtle">
            <span className="font-semibold text-ink">{hp.label}</span>
            {pointDelta !== null && (
              <span className={`font-semibold tabular-nums ${pointDelta >= 0 ? 'text-ok' : 'text-danger'}`}>
                {pointDelta >= 0 ? `+${pointDelta}%` : `${pointDelta}%`}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-4 py-0.5">
            <span className="inline-flex items-center gap-1.5 text-ink-2">
              <span className="w-2 h-2 rounded-full bg-brand" />
              This period
            </span>
            <span className="font-semibold text-ink tabular-nums">{hp.value}</span>
          </div>
          <div className="flex items-center justify-between gap-4 py-0.5">
            <span className="inline-flex items-center gap-1.5 text-ink-3">
              <span className="w-2 h-2 rounded-full bg-ink-3/60" />
              Previous
            </span>
            <span className="font-medium text-ink-2 tabular-nums">{prevVal ?? '—'}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/** Interactive SVG Donut Chart for Lead Sources */
function SourceDonutChart({
  sources,
}: {
  sources: AnalyticsData['sources'];
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const total = sources.reduce((sum, s) => sum + s.leads, 0);

  const size = 164;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Rich, vibrant editorial palette (sage-emerald, fjord blue, terracotta-coral, warm honey-gold)
  const sourceTones = [
    { color: '#34A87B', opacity: 1 }, // Vibrant sage
    { color: '#4A8FE7', opacity: 1 }, // Crisp fjord blue
    { color: '#D96B5E', opacity: 1 }, // Warm terracotta coral
    { color: '#D9A043', opacity: 1 }, // Rich warm amber-gold
  ];

  const sortedSources = [...sources].sort((a, b) => b.leads - a.leads);

  let offsetAcc = 0;
  const segments = sortedSources.map((s, idx) => {
    const frac = total > 0 ? s.leads / total : 0;
    const len = frac * circumference;
    const gap = sortedSources.length > 1 ? 3 : 0;
    const dashLen = Math.max(0, len - gap);
    const tone = sourceTones[idx] ?? sourceTones[sourceTones.length - 1];
    const seg = {
      ...s,
      frac,
      pct: total > 0 ? Math.round(frac * 100) : 0,
      color: tone.color,
      baseOpacity: tone.opacity,
      dashArray: `${dashLen} ${circumference - dashLen}`,
      dashOffset: -offsetAcc,
    };
    offsetAcc += len;
    return seg;
  });

  const activeSeg = segments.find(s => s.name === hovered);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 pt-1">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label="Lead share by source">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--surface-raised)"
            strokeWidth={strokeWidth}
          />
          {segments.map(seg => {
            const isDim = hovered !== null && hovered !== seg.name;
            const isHot = hovered === seg.name;
            return (
              <circle
                key={seg.name}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isHot ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
                className="transition-all duration-150 cursor-pointer"
                style={{ opacity: isDim ? 0.25 : isHot ? 1 : seg.baseOpacity }}
                onMouseEnter={() => setHovered(seg.name)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          <span className="text-[22px] font-bold tracking-tight text-ink tabular-nums leading-none">
            {activeSeg ? `${activeSeg.pct}%` : total}
          </span>
          <span className="text-[11px] text-ink-3 mt-1 truncate max-w-[96px]">
            {activeSeg ? activeSeg.name : 'Total leads'}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full divide-y divide-line-subtle">
        {segments.map(seg => {
          const brand = CHANNEL_BRAND[seg.name] || 'website';
          const isHot = hovered === seg.name;
          return (
            <div
              key={seg.name}
              onMouseEnter={() => setHovered(seg.name)}
              onMouseLeave={() => setHovered(null)}
              className={`flex items-center justify-between gap-3 py-2.5 px-2 -mx-2 rounded-lg transition-colors cursor-default ${
                isHot ? 'bg-surface-hover' : ''
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color, opacity: isHot ? 1 : seg.baseOpacity }}
                />
                <span className="text-[13px] font-medium text-ink truncate inline-flex items-center gap-1.5">
                  <ChannelLogo brand={brand} className="w-3.5 h-3.5 text-ink-3 opacity-80" />
                  {seg.name}
                </span>
              </div>
              <div className="flex items-center gap-4 shrink-0 text-[13px] tabular-nums">
                <span className="text-ink-3">{seg.pct}%</span>
                <span className="font-semibold text-ink w-8 text-right">{seg.leads}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** SVG Column Chart for Median Time in Stage */
function StageVelocityChart({ stages }: { stages: AnalyticsData['timeInStage'] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(460);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setW(Math.max(280, Math.round(el.clientWidth)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = 205;
  const pad = { l: 34, r: 12, t: 22, b: 30 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const maxVal = Math.max(1, ...stages.map(s => s.days));
  const niceMax = Math.ceil(maxVal / 3) * 3 || 9;
  const slowestVal = Math.max(...stages.map(s => s.days));
  const ticks = [0, 0.333, 0.666, 1].map(f => Math.round(f * niceMax));
  const colW = plotW / Math.max(1, stages.length);
  const barW = Math.min(44, Math.max(22, colW * 0.48));

  return (
    <div ref={box} className="relative select-none pt-1">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block overflow-visible" role="img" aria-label="Median days spent in each stage">
        {ticks.map((t, idx) => {
          const yPos = pad.t + (1 - t / niceMax) * plotH;
          return (
            <g key={t}>
              <line
                x1={pad.l}
                x2={W - pad.r}
                y1={yPos}
                y2={yPos}
                stroke="var(--border)"
                strokeWidth="1"
                strokeDasharray={idx === 0 ? undefined : '2 4'}
                strokeOpacity={idx === 0 ? 1 : 0.7}
              />
              <text
                x={pad.l - 8}
                y={yPos + 3.5}
                textAnchor="end"
                fontSize="11"
                fill="var(--text-muted)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {t}d
              </text>
            </g>
          );
        })}

        {stages.map((s, i) => {
          const cx = pad.l + colW * i + colW / 2;
          const barH = Math.max(4, (s.days / niceMax) * plotH);
          const bx = cx - barW / 2;
          const by = pad.t + plotH - barH;
          const isBottleneck = s.days === slowestVal;
          const isHovered = hovered === i;
          const isDim = hovered !== null && hovered !== i;
          const fill = isBottleneck ? '#D97B48' : '#4A8FE7';
          const baseOpacity = isBottleneck ? 0.96 : 0.84;

          return (
            <g
              key={s.stage}
              className="cursor-pointer"
              style={{ opacity: isDim ? 0.45 : 1, transition: 'opacity 150ms ease' }}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            >
              <rect
                x={bx - 4}
                y={pad.t}
                width={barW + 8}
                height={plotH}
                fill="transparent"
              />
              <rect
                x={bx}
                y={by}
                width={barW}
                height={barH}
                rx={6}
                fill={fill}
                fillOpacity={isHovered ? 1 : baseOpacity}
              />
              <text
                x={cx}
                y={by - 7}
                textAnchor="middle"
                fontSize="11"
                fontWeight={isBottleneck || isHovered ? '700' : '600'}
                fill={isBottleneck || isHovered ? 'var(--text-primary)' : 'var(--text-secondary)'}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {s.days}d
              </text>
              <text
                x={cx}
                y={H - 8}
                textAnchor="middle"
                fontSize="11"
                fontWeight={isHovered || isBottleneck ? '600' : '400'}
                fill={isHovered || isBottleneck ? 'var(--text-primary)' : 'var(--text-muted)'}
              >
                {s.stage}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Panel({
  title,
  sub,
  right,
  children,
  className = '',
}: {
  title: string;
  sub?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`nx-panel nx-pad ${className}`}>
      <div className="nx-sectionhead items-start">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </div>
      {children}
    </section>
  );
}

/* ---------------------------------------------------------------- */
/*  Tabs                                                             */
/* ---------------------------------------------------------------- */
function Overview({ d, onGo }: { d: AnalyticsData; onGo: (cat: NavCategory, sub?: SubCategory) => void }) {
  const total = d.current.reduce((a, p) => a + p.value, 0);
  const prevTotal = d.previous.reduce((a, p) => a + p.value, 0);
  const totalDelta = prevTotal ? Math.round(((total - prevTotal) / prevTotal) * 1000) / 10 : 0;

  const best = [...d.sources].sort((a, b) => b.conv - a.conv)[0];
  const top = [...d.sources].sort((a, b) => b.leads - a.leads)[0];
  const drop = d.funnel
    .slice(1)
    .map((f, i) => ({ from: d.funnel[i].stage, to: f.stage, lost: d.funnel[i].count - f.count }))
    .sort((a, b) => b.lost - a.lost)[0];

  const peak = d.current.reduce((bestP, p) => (p.value > bestP.value ? p : bestP), d.current[0]);
  const avg = d.current.length ? Math.round((total / d.current.length) * 10) / 10 : 0;
  const bucketUnit = d.range.days === 1 ? 'hr' : d.range.days > 31 ? 'wk' : 'day';

  const click: Record<string, (() => void) | undefined> = {
    leads: () => onGo('leads', 'all-leads'),
    qualified: () => onGo('leads', 'all-leads'),
    won: () => onGo('leads', 'all-leads'),
    ai: () => onGo('inbox', 'inbox'),
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {d.kpis.map(k => {
          const action = click[k.id];
          const Tag = (action ? 'button' : 'div') as 'button' | 'div';
          return (
            <Tag
              key={k.id}
              type={action ? 'button' : undefined}
              onClick={action}
              className={`nx-panel nx-metric min-h-[121px]! rounded-[10px]! text-left group ${action ? 'cursor-pointer' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="nx-label">{k.label}</span>
                {action && (
                  <ArrowUpRight className="w-3.5 h-3.5 text-ink-3 opacity-0 group-hover:opacity-100 group-hover:text-brand transition-opacity" />
                )}
              </div>
              <div className="nx-number tabular-nums">{k.value}</div>
              <div className={`nx-delta tabular-nums ${k.delta < 0 ? 'down' : ''}`}>
                {k.delta >= 0 ? '↑' : '↓'} {Math.abs(k.delta)}% <span className="text-ink-3 font-normal">vs previous</span>
              </div>
            </Tag>
          );
        })}
      </div>

      {/* Hero Trend Graph */}
      <Panel
        title="Leads over time"
        sub={`${total} leads captured · ${prevTotal} in previous period`}
        right={
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-ink-3">
            <span className="inline-flex items-center gap-2">
              <span className="w-3.5 h-[2.5px] bg-brand rounded-full" />
              This period
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3.5 border-t-2 border-dashed border-ink-3/70" />
              Previous period
            </span>
            <span className={`font-semibold tabular-nums ${totalDelta >= 0 ? 'text-ok' : 'text-danger'}`}>
              {totalDelta >= 0 ? '↑' : '↓'} {Math.abs(totalDelta)}%
            </span>
          </div>
        }
      >
        <LineChart current={d.current} previous={d.previous} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-3 mt-2 border-t border-line-subtle text-[12px] text-ink-3">
          <span>
            Peak: <strong className="text-ink font-semibold tabular-nums">{peak?.value ?? 0}</strong> ({peak?.label})
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Average: <strong className="text-ink font-semibold tabular-nums">{avg}</strong> / {bucketUnit}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Difference: <strong className={`font-semibold tabular-nums ${total - prevTotal >= 0 ? 'text-ok' : 'text-danger'}`}>
              {total - prevTotal >= 0 ? `+${total - prevTotal}` : total - prevTotal}
            </strong> leads
          </span>
        </div>
      </Panel>

      {/* Funnel Conversion & Speed/Response */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel
          className="lg:col-span-7"
          title="Funnel conversion"
          sub="Share of new leads reaching each pipeline stage."
          right={
            <button type="button" className="nx-link text-[12px]" onClick={() => onGo('leads', 'pipeline')}>
              Open pipeline →
            </button>
          }
        >
          <div className="divide-y divide-line-subtle">
            {d.funnel.map((f, idx) => {
              const prevCount = idx > 0 ? d.funnel[idx - 1].count : f.count;
              const stepPct = prevCount > 0 ? Math.round((f.count / prevCount) * 100) : 0;
              const isWon = f.stage === 'Won';
              return (
                <button
                  key={f.stage}
                  type="button"
                  onClick={() => onGo('leads', 'pipeline')}
                  className="w-full min-h-0! bg-transparent border-0 rounded-none! py-3 px-2 -mx-2 grid grid-cols-[96px_minmax(0,1fr)_96px] items-center gap-4 text-left hover:bg-surface-hover transition-colors cursor-pointer group"
                >
                  <div className="min-w-0">
                    <span className="text-[13px] font-medium text-ink group-hover:text-brand transition-colors block truncate">
                      {f.stage}
                    </span>
                    {idx > 0 && (
                      <span className="text-[11px] text-ink-3 tabular-nums block">{stepPct}% from prev</span>
                    )}
                  </div>
                  <div className="h-[9px] rounded-full bg-surface-raised overflow-hidden" aria-hidden="true">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${isWon ? 'bg-ok' : 'bg-brand'}`}
                      style={{
                        width: `${Math.max(3, f.rate)}%`,
                        opacity: isWon ? 1 : Math.max(0.45, 1 - idx * 0.1),
                      }}
                    />
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="text-[13px] font-semibold text-ink">{f.count}</span>
                    <span className="text-[12px] text-ink-3 ml-1.5">{f.rate}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </Panel>

        <Panel className="lg:col-span-5 flex flex-col" title="Speed and response" sub="How quickly enquiries receive a reply.">
          <div className="grid grid-cols-2 gap-4 pb-5 border-b border-line-subtle">
            <div>
              <div className="text-[12px] text-ink-3">Median first reply</div>
              <div className="text-[26px] font-bold tracking-tight text-ok tabular-nums mt-1 leading-none">
                {d.speed.firstReply}
              </div>
              <div className="text-[11px] text-ink-3 mt-1.5">Across all channels</div>
            </div>
            <div className="pl-4 border-l border-line-subtle">
              <div className="text-[12px] text-ink-3">Handled by AI</div>
              <div className="text-[26px] font-bold tracking-tight text-brand tabular-nums mt-1 leading-none">
                {d.speed.aiShare}%
              </div>
              <div className="text-[11px] text-ink-3 mt-1.5">Without escalation</div>
            </div>
          </div>

          <div className="py-4 border-b border-line-subtle">
            <div className="flex items-center justify-between text-[12px] mb-2">
              <span className="text-ink-2 font-medium">Resolution split</span>
              <span className="text-ink-3 tabular-nums">
                {d.speed.aiShare}% AI · {100 - d.speed.aiShare}% Team
              </span>
            </div>
            <div className="h-[8px] rounded-full bg-surface-raised overflow-hidden flex gap-0.5" aria-hidden="true">
              <div className="h-full bg-brand rounded-l-full" style={{ width: `${d.speed.aiShare}%` }} />
              <div className="h-full bg-ink-3/35 rounded-r-full flex-1" />
            </div>
          </div>

          <div className="divide-y divide-line-subtle">
            <div className="flex items-center justify-between py-3 text-[13px]">
              <span className="text-ink-2">Handoffs to a person</span>
              <strong className="text-ink tabular-nums font-semibold">{d.speed.handoffs}</strong>
            </div>
            <div className="flex items-center justify-between py-3 text-[13px]">
              <span className="text-ink-2">Median human reply</span>
              <strong className="text-warn tabular-nums font-semibold">{d.speed.humanReply}</strong>
            </div>
          </div>

          <div className="mt-auto pt-3 border-t border-line-subtle">
            <button type="button" className="nx-link text-[13px]" onClick={() => onGo('inbox', 'waiting-human')}>
              Review handoffs →
            </button>
          </div>
        </Panel>
      </div>

      <AIInsight
        observation={`${top.name} brings the most leads (${top.leads}), and ${best.name} converts best (${best.conv}%). The biggest funnel drop is ${drop.from} to ${drop.to}.`}
        recommendation={`Reply faster on ${top.name} and review how leads are handled between ${drop.from} and ${drop.to}.`}
        evidence={`Based on ${total} leads in ${d.range.label.toLowerCase()} (${prevTotal} in the previous period)`}
        freshness="Sample workspace data"
        action={{ label: 'Open leads', onClick: () => onGo('leads', 'all-leads') }}
      />
    </div>
  );
}

function LeadsTab({ d, onGo }: { d: AnalyticsData; onGo: (cat: NavCategory, sub?: SubCategory) => void }) {
  const maxCamp = Math.max(1, ...d.campaigns.map(c => c.leads));
  const biggestLoss = [...d.lost].sort((a, b) => b.count - a.count)[0];
  const lostTotal = d.lost.reduce((a, l) => a + l.count, 0);
  const sortedLost = [...d.lost].sort((a, b) => b.count - a.count);
  const lostTones = [
    { color: '#D96B5E', opacity: 0.96 }, // Warm terracotta coral
    { color: '#D9A043', opacity: 0.96 }, // Rich amber-gold
    { color: '#9B6BB3', opacity: 0.96 }, // Soft plum violet
    { color: '#34A87B', opacity: 0.96 }, // Vibrant sage
    { color: '#4A8FE7', opacity: 0.96 }, // Crisp fjord blue
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Leads by source" sub="Distribution of new enquiries across capture channels.">
          <SourceDonutChart sources={d.sources} />
        </Panel>

        <Panel
          title="Leads by campaign"
          sub="Total leads versus qualified leads per campaign."
          right={
            <div className="flex items-center gap-3 text-[11px] text-ink-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#34A87B]/30" />
                Total
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#34A87B]" />
                Qualified
              </span>
            </div>
          }
        >
          <div className="divide-y divide-line-subtle">
            {d.campaigns.map(c => {
              const isUntracked = c.name === 'No campaign';
              const totalPct = (c.leads / maxCamp) * 100;
              const qualPct = c.leads > 0 ? (c.qualified / c.leads) * 100 : 0;
              return (
                <div key={c.name} className="py-3">
                  <div className="flex items-baseline justify-between gap-3 mb-2">
                    <span className={`text-[13px] font-medium truncate ${isUntracked ? 'text-ink-3 italic' : 'text-ink'}`}>
                      {c.name}
                    </span>
                    <span className="text-[12px] text-ink-3 tabular-nums shrink-0">
                      <strong className="text-ink font-semibold">{c.leads}</strong> leads · {c.qualified} qual.
                    </span>
                  </div>
                  <div className="h-[8px] rounded-full bg-surface-raised overflow-hidden" aria-hidden="true">
                    <div
                      className={`h-full rounded-full relative overflow-hidden ${isUntracked ? 'bg-[#D9A043]/28' : 'bg-[#34A87B]/28'}`}
                      style={{ width: `${Math.max(4, totalPct)}%` }}
                    >
                      <div
                        className={`h-full rounded-full ${isUntracked ? 'bg-[#D9A043]' : 'bg-[#34A87B]'}`}
                        style={{ width: `${qualPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel title="Time in stage" sub="Median days leads spend before moving forward.">
          <StageVelocityChart stages={d.timeInStage} />
        </Panel>

        <Panel title="Lost reasons" sub={`Breakdown of ${lostTotal} deals closed as lost.`}>
          <div className="h-2.5 rounded-full overflow-hidden flex gap-0.5 mb-4 bg-surface-raised" aria-hidden="true">
            {sortedLost.map((l, idx) => {
              const pct = lostTotal > 0 ? (l.count / lostTotal) * 100 : 0;
              const tone = lostTones[idx] ?? lostTones[lostTones.length - 1];
              return (
                <div
                  key={l.reason}
                  style={{
                    width: `${pct}%`,
                    backgroundColor: tone.color,
                    opacity: tone.opacity,
                  }}
                  title={`${l.reason}: ${l.count}`}
                />
              );
            })}
          </div>
          <div className="divide-y divide-line-subtle">
            {sortedLost.map((l, idx) => {
              const pct = lostTotal > 0 ? Math.round((l.count / lostTotal) * 100) : 0;
              const tone = lostTones[idx] ?? lostTones[lostTones.length - 1];
              return (
                <div key={l.reason} className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
                  <span className="inline-flex items-center gap-2.5 text-ink min-w-0 truncate">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: tone.color, opacity: tone.opacity }}
                    />
                    <span className="truncate">{l.reason}</span>
                  </span>
                  <span className="tabular-nums shrink-0 flex items-center gap-4">
                    <span className="text-ink-3 text-[12px]">{pct}%</span>
                    <strong className="text-ink font-semibold w-7 text-right">{l.count}</strong>
                  </span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <AIInsight
        observation={`${biggestLoss.reason} is the top reason for lost leads (${biggestLoss.count} of ${lostTotal}).`}
        recommendation={
          biggestLoss.reason === 'Price'
            ? 'Share a clear price range earlier in the conversation and review the pricing answers in AI knowledge.'
            : 'Review the follow-up cadence for these leads.'
        }
        evidence={`${lostTotal} lost leads in ${d.range.label.toLowerCase()}`}
        freshness="Sample workspace data"
        action={{ label: 'Review follow-ups', onClick: () => onGo('leads', 'follow-ups') }}
      />
    </div>
  );
}

type ChannelSortCol = 'name' | 'conversations' | 'leads' | 'qualified' | 'won' | 'conv' | 'reply';

function ChannelsTab({ d }: { d: AnalyticsData }) {
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<ChannelSortCol>('leads');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const best = [...d.sources].sort((a, b) => b.conv - a.conv)[0];
  const most = [...d.sources].sort((a, b) => b.leads - a.leads)[0];
  const mostQual = [...d.sources].sort((a, b) => b.qualified - a.qualified)[0];

  const handleSort = (col: ChannelSortCol) => {
    if (sortCol === col) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir(col === 'name' || col === 'reply' ? 'asc' : 'desc');
    }
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q ? d.sources.filter(s => s.name.toLowerCase().includes(q)) : d.sources;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortCol === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortCol === 'reply') cmp = parseReplySeconds(a.reply) - parseReplySeconds(b.reply);
      else cmp = a[sortCol] - b[sortCol];
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [d.sources, search, sortCol, sortDir]);

  const totals = useMemo(() => {
    const conversations = rows.reduce((sum, r) => sum + r.conversations, 0);
    const leads = rows.reduce((sum, r) => sum + r.leads, 0);
    const qualified = rows.reduce((sum, r) => sum + r.qualified, 0);
    const won = rows.reduce((sum, r) => sum + r.won, 0);
    const conv = leads > 0 ? Math.round((won / leads) * 1000) / 10 : 0;
    return { conversations, leads, qualified, won, conv };
  }, [rows]);

  const renderSortIcon = (col: ChannelSortCol) => {
    if (sortCol !== col) return <ArrowUpDown className="w-3 h-3 opacity-35" />;
    return sortDir === 'asc' ? <ArrowUp className="w-3 h-3 text-brand" /> : <ArrowDown className="w-3 h-3 text-brand" />;
  };

  const ariaSort = (col: ChannelSortCol): 'ascending' | 'descending' | 'none' =>
    sortCol === col ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none';

  return (
    <div className="space-y-4">
      <AIInsight
        observation={`${mostQual.name} brings the most qualified leads (${mostQual.qualified}); ${best.name} converts best at ${best.conv}%.`}
        recommendation={`Keep investing in ${most.name} and test what ${best.name} does differently.`}
        evidence={`${d.sources.reduce((a, s) => a + s.leads, 0)} leads across ${d.sources.length} channels`}
        freshness="Sample workspace data"
      />

      {/* Search & count bar matching LeadsView */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="relative">
          <input
            type="text"
            aria-label="Search channels"
            placeholder="Search channels..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="text-[13px] px-2.5 py-2 pl-9 pr-7 rounded-none! border-0! border-b! border-b-line-subtle! bg-transparent! text-ink placeholder-ink-3 focus:outline-none focus:border-b-brand! w-56 sm:w-72 transition-all"
          />
          <Search className="w-4 h-4 text-ink-3 absolute left-3 top-[11px] pointer-events-none" />
          {search && (
            <button
              type="button"
              aria-label="Clear channel search"
              onClick={() => setSearch('')}
              className="absolute right-1.5 top-2.5 min-h-0! p-0.5 text-ink-3 hover:text-ink cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <span className="text-[13px] text-ink-3 tabular-nums">
          <strong className="text-ink font-medium">{rows.length}</strong> of {d.sources.length} channels
        </span>
      </div>

      {/* Hairline table matching LeadsView */}
      <div className="border-t border-line-subtle bg-transparent -mx-3">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-canvas! border-b border-line-subtle z-10 text-ink-3 uppercase text-[11px] font-medium tracking-[0.06em]">
              <tr className="bg-canvas!">
                <th scope="col" aria-sort={ariaSort('name')} className="py-[18px] pl-3 pr-6">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-ink cursor-pointer font-medium uppercase text-[11px]"
                  >
                    <span>Channel</span>
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th scope="col" aria-sort={ariaSort('conversations')} className="px-6 py-[18px] text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('conversations')}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-ink cursor-pointer font-medium uppercase text-[11px] ml-auto"
                  >
                    <span>Conversations</span>
                    {renderSortIcon('conversations')}
                  </button>
                </th>
                <th scope="col" aria-sort={ariaSort('leads')} className="px-6 py-[18px] text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('leads')}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-ink cursor-pointer font-medium uppercase text-[11px] ml-auto"
                  >
                    <span>Leads</span>
                    {renderSortIcon('leads')}
                  </button>
                </th>
                <th scope="col" aria-sort={ariaSort('qualified')} className="px-6 py-[18px] text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('qualified')}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-ink cursor-pointer font-medium uppercase text-[11px] ml-auto"
                  >
                    <span>Qualified</span>
                    {renderSortIcon('qualified')}
                  </button>
                </th>
                <th scope="col" aria-sort={ariaSort('won')} className="px-6 py-[18px] text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('won')}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-ink cursor-pointer font-medium uppercase text-[11px] ml-auto"
                  >
                    <span>Won</span>
                    {renderSortIcon('won')}
                  </button>
                </th>
                <th scope="col" aria-sort={ariaSort('conv')} className="px-6 py-[18px] text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('conv')}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-ink cursor-pointer font-medium uppercase text-[11px] ml-auto"
                  >
                    <span>Conv. %</span>
                    {renderSortIcon('conv')}
                  </button>
                </th>
                <th scope="col" aria-sort={ariaSort('reply')} className="py-[18px] pl-6 pr-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('reply')}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-ink cursor-pointer font-medium uppercase text-[11px] ml-auto"
                  >
                    <span>Avg first reply</span>
                    {renderSortIcon('reply')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-6 text-center text-[13px] text-ink-3">
                    No channels match "{search}".
                  </td>
                </tr>
              ) : (
                <>
                  {rows.map(s => {
                    const brand = CHANNEL_BRAND[s.name] || 'website';
                    const qualRate = s.leads > 0 ? Math.round((s.qualified / s.leads) * 100) : 0;
                    const note =
                      s.name === best.name
                        ? 'Highest conversion'
                        : s.name === most.name
                        ? 'Top volume'
                        : `${qualRate}% qualified`;

                    return (
                      <tr key={s.name} className="hover:bg-surface-hover transition-colors">
                        <td className="py-[18px] pl-3 pr-6">
                          <div className="flex items-center gap-3">
                            <span
                              className="nx-channel-logo shrink-0"
                              style={{ color: BRAND_COLORS[brand], backgroundColor: `${BRAND_COLORS[brand]}14` }}
                            >
                              <ChannelLogo brand={brand} className="w-[16px] h-[16px]" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-[14px] font-semibold text-ink leading-tight">{s.name}</div>
                              <div className="text-[12px] text-ink-3 mt-1">{note}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-[18px] text-right tabular-nums text-[13px] text-ink-2">{s.conversations}</td>
                        <td className="px-6 py-[18px] text-right tabular-nums text-[14px] font-semibold text-ink">{s.leads}</td>
                        <td className="px-6 py-[18px] text-right tabular-nums text-[13px] text-brand font-medium">
                          {s.qualified}
                          <span className="text-ink-3 font-normal ml-1.5 text-[12px]">({qualRate}%)</span>
                        </td>
                        <td className="px-6 py-[18px] text-right tabular-nums text-[13px] text-ink">{s.won}</td>
                        <td className="px-6 py-[18px] text-right tabular-nums">
                          <div className="inline-flex items-center justify-end gap-2.5">
                            <span className="w-12 h-1.5 rounded-full bg-surface-raised overflow-hidden hidden sm:inline-block" aria-hidden="true">
                              <span className="block h-full rounded-full bg-ok" style={{ width: `${Math.min(100, s.conv * 6)}%` }} />
                            </span>
                            <span className="text-[13px] font-semibold text-ok w-11 text-right">{s.conv}%</span>
                          </div>
                        </td>
                        <td className="py-[18px] pl-6 pr-3 text-right tabular-nums text-[13px] text-ink-2">{s.reply}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-surface-raised/45 font-semibold text-ink">
                    <td className="py-[16px] pl-3 pr-6 text-[13px] text-ink-2">Total / Average</td>
                    <td className="px-6 py-[16px] text-right tabular-nums text-[13px]">{totals.conversations}</td>
                    <td className="px-6 py-[16px] text-right tabular-nums text-[14px]">{totals.leads}</td>
                    <td className="px-6 py-[16px] text-right tabular-nums text-[13px] text-brand">{totals.qualified}</td>
                    <td className="px-6 py-[16px] text-right tabular-nums text-[13px]">{totals.won}</td>
                    <td className="px-6 py-[16px] text-right tabular-nums text-[13px] text-ok">{totals.conv}%</td>
                    <td className="py-[16px] pl-6 pr-3 text-right tabular-nums text-[13px] text-ink-3">{d.speed.firstReply}</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ActivityTab({ d, onGo }: { d: AnalyticsData; onGo: (cat: NavCategory, sub?: SubCategory) => void }) {
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');

  const types = ['All', ...Array.from(new Set(d.activity.map(a => a.type)))];
  const counts = useMemo(() => {
    const map: Record<string, number> = { All: d.activity.length };
    d.activity.forEach(a => {
      map[a.type] = (map[a.type] || 0) + 1;
    });
    return map;
  }, [d.activity]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return d.activity.filter(a => {
      if (filter !== 'All' && a.type !== filter) return false;
      if (q && !a.text.toLowerCase().includes(q) && !(ACTIVITY_LABEL[a.type] || a.type).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [d.activity, filter, search]);

  return (
    <div className="space-y-4">
      {/* Clean filter tabs & search matching LeadsView */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-5 overflow-x-auto scrollbar-none" role="group" aria-label="Filter activity">
          {types.map(t => {
            const active = filter === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(t)}
                className={`min-h-0! p-0! py-1.5! bg-transparent! border-0! rounded-none! border-b-2! text-[13px] cursor-pointer transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                  active
                    ? 'border-b-brand! text-ink font-semibold'
                    : 'border-b-transparent! text-ink-3 font-medium hover:text-ink'
                }`}
              >
                <span>{t === 'All' ? 'All' : ACTIVITY_LABEL[t] || t}</span>
                <span className="text-xs tabular-nums font-normal text-ink-3">{counts[t] || 0}</span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <input
            type="text"
            aria-label="Search activity"
            placeholder="Search activity..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="text-[13px] px-2.5 py-2 pl-9 pr-7 rounded-none! border-0! border-b! border-b-line-subtle! bg-transparent! text-ink placeholder-ink-3 focus:outline-none focus:border-b-brand! w-full sm:w-64 transition-all"
          />
          <Search className="w-4 h-4 text-ink-3 absolute left-3 top-[11px] pointer-events-none" />
          {search && (
            <button
              type="button"
              aria-label="Clear activity search"
              onClick={() => setSearch('')}
              className="absolute right-1.5 top-2.5 min-h-0! p-0.5 text-ink-3 hover:text-ink cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Hairline table matching LeadsView */}
      <div className="border-t border-line-subtle bg-transparent -mx-3">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-canvas! border-b border-line-subtle z-10 text-ink-3 uppercase text-[11px] font-medium tracking-[0.06em]">
              <tr className="bg-canvas!">
                <th scope="col" className="py-[18px] pl-3 pr-6 w-28">When</th>
                <th scope="col" className="px-6 py-[18px] w-36">Type</th>
                <th scope="col" className="px-6 py-[18px]">Activity</th>
                <th scope="col" className="py-[18px] pl-6 pr-3 w-28 text-right">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 px-6 text-center text-[13px] text-ink-3">
                    No activity matches your filter.
                  </td>
                </tr>
              ) : (
                rows.map(a => (
                  <tr
                    key={a.id}
                    tabIndex={0}
                    role="row"
                    onClick={() => onGo(a.go.category as NavCategory, a.go.sub as SubCategory)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') onGo(a.go.category as NavCategory, a.go.sub as SubCategory);
                    }}
                    className="group cursor-pointer hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none transition-colors"
                  >
                    <td className="py-[18px] pl-3 pr-6 text-[13px] text-ink-3 tabular-nums whitespace-nowrap">
                      {a.when}
                    </td>
                    <td className="px-6 py-[18px] whitespace-nowrap">
                      <span className="inline-flex items-center gap-2 text-[13px] text-ink-2">
                        <span className={`w-1.5 h-1.5 rounded-full ${ACTIVITY_DOT[a.type] || 'bg-ink-3'}`} />
                        {ACTIVITY_LABEL[a.type] || a.type}
                      </span>
                    </td>
                    <td className="px-6 py-[18px] text-[14px] font-medium text-ink">
                      {a.text}
                    </td>
                    <td className="py-[18px] pl-6 pr-3 text-right whitespace-nowrap">
                      <span className="text-[13px] font-semibold text-brand opacity-75 group-hover:opacity-100 group-hover:underline">
                        Open →
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */

export default function AnalyticsView({
  activeSubCategory,
  onNavigateSub,
  isFirstRun = false,
  onNavigateTo,
  onNotify,
}: AnalyticsViewProps) {
  const initialTab: AnalyticsTab =
    activeSubCategory === 'leads' || activeSubCategory === 'lead-analytics' ? 'leads' :
    activeSubCategory === 'channels' || activeSubCategory === 'channel-performance' ? 'channels' :
    activeSubCategory === 'activity-log' || activeSubCategory === 'stats' ? 'activity' : 'overview';

  const [tab, setTab] = useState<AnalyticsTab>(initialTab);
  const [rangeId, setRangeId] = useState<RangeId>('30d');
  const [rangeOpen, setRangeOpen] = useState(false);
  const rangeMenuRef = useRef<HTMLDivElement>(null);

  const data = useMemo(() => getAnalytics(rangeId), [rangeId]);
  const activeRange = RANGES.find(r => r.id === rangeId) ?? RANGES[2];
  const go = (cat: NavCategory, sub?: SubCategory) => onNavigateTo?.(cat, sub);

  useEffect(() => {
    if (!rangeOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (rangeMenuRef.current && !rangeMenuRef.current.contains(e.target as Node)) {
        setRangeOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRangeOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [rangeOpen]);

  const exportCsv = () => {
    const { name, rows } = toCsv(data, tab);
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = rows.map(r => r.map(esc).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Export ready', `${name}.csv was downloaded.`);
  };

  const tabs: Array<{ id: AnalyticsTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'leads', label: 'Leads' },
    { id: 'channels', label: 'Channels', count: isFirstRun ? undefined : data.sources.length },
    { id: 'activity', label: 'Activity', count: isFirstRun ? undefined : data.activity.length },
  ];

  return (
    <div className="space-y-[18px] pb-12 animate-fadeIn text-ink select-text">
      <PageHeader
        compact
        title="Analytics"
        subtitle="See what is producing leads and where they are in the funnel."
        actions={
          <div className="flex items-center gap-2.5">
            <div className="relative" ref={rangeMenuRef}>
              <button
                type="button"
                className="nx-btn"
                onClick={() => setRangeOpen(v => !v)}
                aria-haspopup="menu"
                aria-expanded={rangeOpen}
              >
                <span>{activeRange.label}</span>
                <ChevronDown className="w-3.5 h-3.5 text-ink-3" />
              </button>
              {rangeOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-44 bg-surface border border-line rounded-[10px] shadow-pop py-1.5 z-40 animate-fadeIn"
                >
                  {RANGES.map(r => (
                    <button
                      key={r.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setRangeId(r.id);
                        setRangeOpen(false);
                      }}
                      className={`w-full min-h-0! rounded-none! text-left px-3.5 py-2 text-[13px] hover:bg-surface-hover cursor-pointer flex items-center justify-between ${
                        rangeId === r.id ? 'text-brand font-semibold' : 'text-ink'
                      }`}
                    >
                      <span>{r.label}</span>
                      {rangeId === r.id && <Check className="w-3.5 h-3.5 text-brand" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="button" onClick={exportCsv} disabled={isFirstRun} className="nx-btn">
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        }
      />

      {/* Underline tabs matching ContentTabs & CampaignsView */}
      <div className="flex items-center gap-7 border-b border-line-subtle overflow-x-auto" role="tablist" aria-label="Analytics sections">
        {tabs.map(t => {
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`analytics-tab-${t.id}`}
              aria-selected={on}
              aria-controls={`analytics-panel-${t.id}`}
              onClick={() => {
                setTab(t.id);
                onNavigateSub(t.id === 'activity' ? 'activity-log' : t.id);
              }}
              className={`min-h-0! p-0! py-3! bg-transparent! border-0! rounded-none! border-b-2! text-[14px] cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                on ? 'border-b-brand! text-ink font-semibold' : 'border-b-transparent! text-ink-3 font-medium hover:text-ink'
              }`}
            >
              <span>{t.label}</span>
              {t.count !== undefined && <span className="text-xs tabular-nums font-normal text-ink-3">{t.count}</span>}
            </button>
          );
        })}
      </div>

      {isFirstRun ? (
        <EmptyState
          title="No analytics yet"
          description="Numbers appear here once leads start coming in from your connected channels."
          action={
            <button type="button" className="nx-btn primary" onClick={() => go('settings', 'channels' as SubCategory)}>
              Connect a channel
            </button>
          }
        />
      ) : (
        <div role="tabpanel" id={`analytics-panel-${tab}`} aria-labelledby={`analytics-tab-${tab}`}>
          {tab === 'overview' && <Overview d={data} onGo={go} />}
          {tab === 'leads' && <LeadsTab d={data} onGo={go} />}
          {tab === 'channels' && <ChannelsTab d={data} />}
          {tab === 'activity' && <ActivityTab d={data} onGo={go} />}
        </div>
      )}
    </div>
  );
}
