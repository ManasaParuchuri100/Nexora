import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarRange, Download } from 'lucide-react';
import { NavCategory, StatMetric, SubCategory } from '../../types';
import { AIInsight, EmptyState, PageHeader } from '../ui';
import RevenueTab from './analytics/RevenueTab';
import { AnalyticsData, INITIAL_VISITS, Point, RANGES, RangeId, UNATTRIBUTED_LEADS, VISIT_CAMPAIGNS, VISIT_OUTCOMES, VisitBooking, VisitOutcome, getAnalytics, rupees, toCsv, visitStats } from '../../data/analyticsDemo';
import { ProgressButton } from '../ui/motion/ProgressButton';

interface AnalyticsViewProps {
  activeSubCategory: SubCategory;
  onNavigateSub: (sub: SubCategory) => void;
  metrics?: StatMetric[];
  isFirstRun?: boolean;
  onNavigateTo?: (category: NavCategory, sub?: SubCategory) => void;
  onNotify?: (title: string, desc: string) => void;
}

export type AnalyticsTab = 'overview' | 'revenue' | 'leads' | 'channels' | 'activity';

const ACTIVITY_LABEL: Record<string, string> = {
  lead: 'New lead',
  ai: 'AI',
  handoff: 'Handoff',
  followup: 'Follow-up',
  call: 'Call',
  campaign: 'Campaign',
};

/* ---------------------------------------------------------------- */
/*  Charts                                                           */
/* ---------------------------------------------------------------- */
function LineChart({ current, previous, height = 190 }: { current: Point[]; previous: Point[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  // Draw at the measured width of the panel so the chart keeps a steady height and readable text.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setW(Math.max(320, Math.round(el.clientWidth)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = height;
  const pad = { l: 34, r: 28, t: 10, b: 24 };
  const max = Math.max(1, ...current.map(p => p.value), ...previous.map(p => p.value));
  const niceMax = Math.ceil(max / 4) * 4 || 4;
  const x = (i: number) => pad.l + (current.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (current.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / niceMax) * (H - pad.t - pad.b);
  const path = (pts: Point[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${path(current)} L${x(current.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => Math.round(t * niceMax));
  const step = Math.max(1, Math.ceil(current.length / 8));
  const hp = hover !== null ? current[hover] : null;

  return (
    <div className="relative" ref={box}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block" role="img" aria-label="Leads over time, this period against the previous period"
        onMouseLeave={() => setHover(null)}
        onMouseMove={e => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const rel = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((rel - pad.l) / (W - pad.l - pad.r)) * (current.length - 1));
          setHover(Math.min(current.length - 1, Math.max(0, i)));
        }}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth="1" />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="var(--text-muted)">{t}</text>
          </g>
        ))}
        <path d={area} fill="var(--accent-subtle)" />
        <path d={path(previous)} fill="none" stroke="var(--text-muted)" strokeWidth="1.5" strokeDasharray="4 4" />
        <path d={path(current)} fill="none" stroke="var(--primary)" strokeWidth="2.2" strokeLinejoin="round" />
        {current.map((p, i) => (current.length - 1 - i) % step === 0 && (
          <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="var(--text-muted)">{p.label}</text>
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--border-strong)" />
            <circle cx={x(hover)} cy={y(current[hover].value)} r="4" fill="var(--primary)" />
          </g>
        )}
      </svg>
      {hp && hover !== null && (
        <div className="absolute top-1 right-2 text-[12px] bg-surface border border-line rounded-[8px] px-2.5 py-1.5 shadow-pop pointer-events-none">
          <div className="font-bold text-ink">{hp.label}</div>
          <div className="text-brand">This period: {hp.value}</div>
          <div className="text-ink-3">Previous: {previous[hover]?.value ?? '—'}</div>
        </div>
      )}
    </div>
  );
}

function BarRow({ label, value, max, suffix = '', tone = 'brand', color: custom, note }: { key?: React.Key; label: string; value: number; max: number; suffix?: string; tone?: 'brand' | 'warn' | 'danger'; color?: string; note?: string }) {
  const color = tone === 'warn' ? 'bg-warn' : tone === 'danger' ? 'bg-danger' : 'bg-brand';
  return (
    <div className="flex items-center gap-3 py-[7px] text-[13px]">
      <span className="w-[130px] shrink-0 text-ink-2 truncate">{label}</span>
      <div className="flex-1 h-[7px] rounded-full bg-surface-raised overflow-hidden" aria-hidden="true">
        <div className={`h-full rounded-full ${custom ? '' : color}`} style={{ width: `${max ? (value / max) * 100 : 0}%`, background: custom }} />
      </div>
      <span className="w-[56px] text-right font-semibold text-ink tabular-nums">{value}{suffix}</span>
      {note && <span className="w-[52px] text-right text-[12px] text-ink-3 tabular-nums">{note}</span>}
    </div>
  );
}

const SERIES = ['#0891B2', '#6366F1', '#EC4899', '#F59E0B', '#64748B'];

function Sparkline({ values, down = false }: { values: number[]; down?: boolean }) {
  const W = 84, H = 28;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const x = (i: number) => (values.length === 1 ? W / 2 : (i / (values.length - 1)) * W);
  const y = (v: number) => H - 3 - ((v - min) / (max - min || 1)) * (H - 6);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className="shrink-0">
      <path d={d} fill="none" stroke={down ? 'var(--error)' : 'var(--primary)'} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Ring({ pct, size = 92 }: { pct: number; size?: number }) {
  const r = (size - 12) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${pct}% of goal`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-raised)" strokeWidth="8" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--primary)" strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${(pct / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize="18" fontWeight="700" fill="var(--text-primary)">{pct}%</text>
    </svg>
  );
}

function Change({ value, suffix = '%' }: { value: number; suffix?: string }) {
  const down = value < 0;
  return <span className={`font-semibold tabular-nums ${down ? 'text-danger' : 'text-ok'}`}>{down ? '↓' : '↑'} {Math.abs(value)}{suffix}</span>;
}

function HoursChart({ hours }: { hours: Array<{ hour: number; count: number }> }) {
  const max = Math.max(...hours.map(h => h.count), 1);
  const peak = hours.reduce((a, h) => (h.count > a.count ? h : a), hours[0]);
  const fmt = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? 'am' : 'pm'}`;
  return (
    <div>
      <div className="flex items-end gap-[3px] h-[120px]" role="img" aria-label={`Conversations by hour. Busiest at ${fmt(peak.hour)}.`}>
        {hours.map(h => (
          <div key={h.hour} className="flex-1 flex flex-col justify-end h-full" title={`${fmt(h.hour)}: ${h.count} conversations`}>
            <div className={`rounded-t-[3px] ${h.hour === peak.hour ? 'bg-brand' : 'bg-brand/30'}`} style={{ height: `${Math.max(3, (h.count / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-ink-3 mt-2 tabular-nums">
        {[0, 6, 12, 18, 23].map(h => <span key={h}>{fmt(h)}</span>)}
      </div>
      <p className="text-[13px] text-ink-3 mt-3 mb-0">Busiest at <strong className="text-ink">{fmt(peak.hour)}</strong>. Keep a person available then.</p>
    </div>
  );
}

function Panel({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="nx-panel nx-pad">
      <div className="nx-sectionhead"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div></div>
      {children}
    </section>
  );
}

/* ---------------------------------------------------------------- */
/*  Tabs                                                             */
/* ---------------------------------------------------------------- */
type Go = (cat: NavCategory, sub?: SubCategory) => void;

function Overview({ d, onGo, visits }: { d: AnalyticsData; onGo: Go; visits: VisitBooking[] }) {
  const vs = visitStats(visits);
  const total = d.summary.total;
  const prevTotal = d.summary.prevTotal;
  const best = [...d.sources].sort((a, b) => b.conv - a.conv)[0];
  const top = [...d.sources].sort((a, b) => b.leads - a.leads)[0];
  const drop = d.funnel.slice(1).map((f, i) => ({ from: d.funnel[i].stage, to: f.stage, lost: d.funnel[i].count - f.count, pct: f.dropOff })).sort((a, b) => b.lost - a.lost)[0];
  const click: Record<string, (() => void) | undefined> = {
    leads: () => onGo('leads', 'all-leads'),
    qualified: () => onGo('leads', 'all-leads'),
    won: () => onGo('leads', 'all-leads'),
    ai: () => onGo('inbox', 'inbox'),
  };
  const maxSrc = Math.max(...d.sources.map(s => s.leads));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[16px]">
      {/* Headline numbers */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {d.kpis.map(k => {
          const action = click[k.id];
          const Tag: any = action ? 'button' : 'div';
          return (
            <Tag key={k.id} type={action ? 'button' : undefined} onClick={action} className={`nx-panel nx-metric relative text-left ${action ? 'cursor-pointer' : ''}`}>
              <div className="nx-label">{k.label}</div>
              <div className="absolute top-5 right-5 opacity-90"><Sparkline values={k.spark} down={k.delta < 0} /></div>
              <div className="nx-number">{k.value}</div>
              <div className={`nx-delta ${k.delta < 0 ? 'down' : ''}`}>
                {k.delta >= 0 ? '↑' : '↓'} {Math.abs(k.delta)}% <span className="text-ink-3 font-normal">vs previous</span>
              </div>
            </Tag>
          );
        })}
      </div>

      {/* Key ratios */}
      <section className="nx-panel" aria-label="Key ratios">
        <dl className="m-0 grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 divide-x divide-line-subtle [&>div]:px-6 [&>div]:py-5">
          {[
            { l: 'Qualification rate', v: `${d.ratios.qualifyRate}%`, n: 'of new leads become qualified' },
            { l: 'Win rate', v: `${d.ratios.winRate}%`, n: 'of qualified leads are won' },
            { l: 'Average deal value', v: d.ratios.avgDeal, n: 'across won deals' },
            { l: 'Open pipeline', v: d.ratios.pipeline, n: 'in contacted and proposal stages' },
            { l: 'Sales cycle', v: `${d.ratios.cycleDays} days`, n: 'from first message to won' },
            { l: 'Visit attendance', v: vs.attendance === null ? '—' : `${vs.attendance}%`, n: `${vs.attended} of ${vs.attended + vs.missed} visits attended, ${rupees(vs.perAttended)} per visit` },
          ].map(r => (
            <div key={r.l} className="min-w-0">
              <dt className="text-[12px] text-ink-3">{r.l}</dt>
              <dd className="m-0 mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-ink tabular-nums">{r.v}</dd>
              <p className="m-0 mt-1 text-[12px] text-ink-3">{r.n}</p>
            </div>
          ))}
        </dl>
      </section>

      <AIInsight
        observation={`${top.name} brings the most leads (${top.leads}), and ${best.name} converts best (${best.conv}%). The biggest funnel drop is ${drop.from} to ${drop.to} (${drop.pct}% lost).`}
        recommendation={`Reply faster on ${top.name} and review how leads are handled between ${drop.from} and ${drop.to}.`}
        evidence={`Based on ${total} leads in ${d.range.label.toLowerCase()} (${prevTotal} in the previous period)`}
        freshness="Sample workspace data"
        action={{ label: 'Open leads', onClick: () => onGo('leads', 'all-leads') }}
      />

      {/* Trend + goal */}
      <div className="grid gap-[16px] lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <Panel title="Leads over time" sub={`${total} leads, ${Math.abs(total - prevTotal)} ${total >= prevTotal ? 'more' : 'fewer'} than ${d.summary.comparedWith}`}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-ink-3 mb-3">
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-[3px] bg-brand rounded" />This period</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 border-t-2 border-dashed border-ink-3" />Previous period</span>
            <span className="ml-auto tabular-nums">Average <strong className="text-ink">{d.summary.avgPerDay}</strong> a day, Best <strong className="text-ink">{d.summary.bestLabel}</strong> ({d.summary.bestValue})</span>
          </div>
          <LineChart current={d.current} previous={d.previous} height={262} />
        </Panel>

        <Panel title="Goal and lead quality" sub="Progress for this period and how warm the leads are.">
          <div className="flex items-center gap-5 mb-5">
            <Ring pct={d.goal.pct} />
            <div className="min-w-0">
              <p className="m-0 text-[13px] text-ink-3">{d.goal.label}</p>
              <p className="m-0 mt-1 text-[22px] font-semibold tracking-[-0.02em] text-ink tabular-nums">{d.goal.current} <span className="text-[14px] font-normal text-ink-3">of {d.goal.target}</span></p>
            </div>
          </div>
          <div className="nx-split" />
          <p className="text-[12px] text-ink-3 m-0 mb-2">Lead temperature</p>
          <div className="flex h-2 rounded-full overflow-hidden mb-3" aria-hidden="true">
            {d.temperature.map((t, i) => <span key={t.label} style={{ width: `${t.pct}%`, background: ['var(--primary)', 'var(--text-muted)', 'var(--text-disabled)'][i] }} />)}
          </div>
          {d.temperature.map((t, i) => (
            <div key={t.label} className="flex items-center justify-between text-[13px] py-1">
              <span className="inline-flex items-center gap-2 text-ink-2"><span className="w-2 h-2 rounded-full" style={{ background: ['var(--primary)', 'var(--text-muted)', 'var(--text-disabled)'][i] }} />{t.label}</span>
              <span className="tabular-nums text-ink"><strong>{t.count}</strong><span className="text-ink-3">, {t.pct}%</span></span>
            </div>
          ))}
        </Panel>
      </div>

      {/* Funnel + speed */}
      <div className="grid gap-[16px] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Funnel conversion" sub="How many new leads reach each stage, and where they drop out.">
          <div className="grid grid-cols-[84px_minmax(0,1fr)_40px_46px_52px] sm:grid-cols-[110px_minmax(0,1fr)_44px_52px_60px] items-center gap-x-2 sm:gap-x-3 text-[12px] uppercase tracking-[0.06em] font-medium text-ink-3 pb-2 border-b border-line-subtle">
            <span>Stage</span><span /><span className="text-right">Leads</span><span className="text-right">Rate</span><span className="text-right">Lost</span>
          </div>
          {d.funnel.map((f, i) => (
            <div key={f.stage} className="grid grid-cols-[84px_minmax(0,1fr)_40px_46px_52px] sm:grid-cols-[110px_minmax(0,1fr)_44px_52px_60px] items-center gap-x-2 sm:gap-x-3 py-[9px] text-[13px] border-b border-line-subtle last:border-0">
              <span className="text-ink-2">{f.stage}</span>
              <div className="h-[8px] rounded-full bg-surface-raised overflow-hidden" aria-hidden="true">
                <div className="h-full rounded-full" style={{ width: `${f.rate}%`, background: f.stage === 'Won' ? 'var(--success)' : 'var(--primary)', opacity: f.stage === 'Won' ? 1 : 1 - i * 0.12 }} />
              </div>
              <span className="text-right font-semibold text-ink tabular-nums">{f.count}</span>
              <span className="text-right text-ink-2 tabular-nums">{f.rate}%</span>
              <span className={`text-right tabular-nums ${i > 0 && f.dropOff >= 35 ? 'text-danger font-medium' : 'text-ink-3'}`}>{i === 0 ? '—' : `−${f.dropOff}%`}</span>
            </div>
          ))}
        </Panel>

        <Panel title="Speed and response" sub="How quickly customers get an answer.">
          <div className="nx-kv"><span>Median first reply</span><strong className="text-ok">{d.speed.firstReply}</strong></div>
          <div className="nx-kv"><span>Median human reply</span><strong className="text-warn">{d.speed.humanReply}</strong></div>
          <div className="nx-kv"><span>Handoffs to a person</span><strong className="text-ink">{d.speed.handoffs}</strong></div>
          <div className="nx-kv"><span>Handled by AI</span><strong className="text-ink">{d.speed.aiShare}%</strong></div>
          <div className="nx-split" />
          <BarRow label="Within 1 minute" value={d.sla.withinMinute} max={100} suffix="%" />
          <BarRow label="Within 5 minutes" value={d.sla.withinFiveMinutes} max={100} suffix="%" />
          <button type="button" className="nx-btn sm mt-4" onClick={() => onGo('inbox', 'waiting-human')}>Review handoffs</button>
        </Panel>
      </div>

      {/* Sources + hours */}
      <div className="grid gap-[16px] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Leads by source" sub="Share of leads and revenue from each source.">
          {d.sources.map((s, i) => <BarRow key={s.name} label={s.name} value={s.leads} max={maxSrc} color={SERIES[i % SERIES.length]} note={`${s.share}%`} />)}
          <div className="nx-split" />
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-ink-3">
            {d.sources.map(s => <span key={s.name}>{s.name} <strong className="text-ink tabular-nums">{inrShort(s.revenue)}</strong></span>)}
          </div>
        </Panel>
        <Panel title="Busiest hours" sub="When conversations arrive across the day.">
          <HoursChart hours={d.hours} />
        </Panel>
      </div>
    </div>
  );
}

function VisitOutcomes({ visits, setVisits, onGo }: { visits: VisitBooking[]; setVisits: (v: VisitBooking[]) => void; onGo: Go }) {
  const [campaign, setCampaign] = useState<string | null>(null);
  const [view, setView] = useState<'all' | 'attended' | 'missed'>('all');
  const rows = visits.filter(v => (!campaign || v.campaign === campaign) && (view === 'all' || (view === 'missed' ? v.outcome === 'No-show' : v.outcome === 'Attended' || v.outcome === 'Won')));
  const missed = visitStats(visits, campaign ?? undefined).missed;
  const setOutcome = (id: string, outcome: VisitOutcome) => setVisits(visits.map(v => (v.id === id ? { ...v, outcome } : v)));

  return (
    <Panel title="Visit outcomes" sub="Booked visits by campaign. Change an outcome and attendance and cost per attended visit update.">
      <div className="grid gap-4 md:grid-cols-2 mb-5">
        {VISIT_CAMPAIGNS.map((c, i) => {
          const st = visitStats(visits, c);
          const on = campaign === c;
          return (
            <button
              key={c}
              type="button"
              aria-pressed={on}
              onClick={() => setCampaign(on ? null : c)}
              className={`text-left rounded-[10px]! border p-5 cursor-pointer transition-colors ${on ? 'border-brand bg-brand-soft' : 'border-line-subtle bg-surface hover:bg-surface-hover'}`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-ink"><span className="w-2.5 h-2.5 rounded-full" style={{ background: SERIES[i % SERIES.length] }} />{c}</span>
                <span className="text-[12px] text-ink-3">{on ? 'Filtering' : 'Select to filter'}</span>
              </div>
              <p className="m-0 mt-3 text-[28px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
                {st.attendance === null ? '—' : `${st.attendance}%`} <span className="text-[13px] font-normal text-ink-3">attendance</span>
              </p>
              <div className="h-[6px] rounded-full bg-surface-raised overflow-hidden my-3" aria-hidden="true">
                <div className="h-full rounded-full bg-brand" style={{ width: `${st.attendance ?? 0}%` }} />
              </div>
              <p className="m-0 text-[13px] text-ink-2">{st.booked} booked, {st.attended} attended, {st.missed} missed, {st.won} won{st.upcoming ? `, ${st.upcoming} upcoming` : ''}</p>
              <div className="nx-split" />
              <div className="nx-kv"><span>Spend</span><strong className="text-ink">{rupees(st.spend)}</strong></div>
              <div className="nx-kv"><span>Cost per lead</span><strong className="text-ink">{rupees(st.perLead)}</strong></div>
              <div className="nx-kv"><span>Cost per attended visit</span><strong className="text-ink">{rupees(st.perAttended)}</strong></div>
              <div className="nx-kv"><span>Cost per customer</span><strong className="text-ink">{rupees(st.perCustomer)}</strong></div>
            </button>
          );
        })}
      </div>

      <p className="text-[13px] text-ink-2 mt-0 mb-4">
        A lead costs less than a visit that happened. Cost per lead is {rupees(visitStats(visits, campaign ?? undefined).perLead)} and cost per attended visit is {rupees(visitStats(visits, campaign ?? undefined).perAttended)}.
        {' '}{UNATTRIBUTED_LEADS} leads have no campaign and are not counted above, so they stay visible here.
        {' '}Select a campaign to see the {visitStats(visits, campaign ?? undefined).attended} attended records behind its figure.
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line-subtle" role="tablist" aria-label="Visit list">
        {([['all', 'All bookings'], ['attended', `Attended (${visitStats(visits, campaign ?? undefined).attended})`], ['missed', `Review missed visits (${missed})`]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}
            className={`min-h-0! p-0! py-2.5! bg-transparent! border-0! rounded-none! border-b-2! text-[13px] cursor-pointer ${view === id ? 'border-b-brand! text-ink font-semibold' : 'border-b-transparent! text-ink-3 font-medium hover:text-ink'}`}>
            {label}
          </button>
        ))}
        <button type="button" className="min-h-0! p-0! bg-transparent! border-0! text-[13px] text-brand font-medium hover:underline cursor-pointer ml-auto" onClick={() => { setVisits(INITIAL_VISITS); setCampaign(null); setView('all'); }}>
          Reset example
        </button>
      </div>

      {rows.map(v => (
        <div key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5 border-b border-line-subtle last:border-0">
          <div className="flex-1 min-w-[180px]">
            <button type="button" className="min-h-0! p-0! bg-transparent! border-0! text-[14px] font-semibold text-brand hover:underline cursor-pointer" onClick={() => onGo('leads', 'all-leads')}>{v.lead} ↗</button>
            <p className="m-0 text-[12px] text-ink-3">{v.campaign}</p>
          </div>
          <select value={v.outcome} onChange={e => setOutcome(v.id, e.target.value as VisitOutcome)} aria-label={`Outcome for ${v.lead}`} className="w-auto">
            {VISIT_OUTCOMES.map(o => <option key={o}>{o}</option>)}
          </select>
          <button type="button" className="nx-btn sm" onClick={() => onGo('inbox', 'inbox')}>Open chat</button>
        </div>
      ))}
      {rows.length === 0 && <p className="text-[13px] text-ink-3 py-6 text-center m-0">No missed visits. Everyone who booked came.</p>}
      <p className="text-[12px] text-ink-3 mt-3 mb-0">Attendance leaves out upcoming bookings, and Won includes attendance. Spend is a sample of {rupees(visitStats(visits, VISIT_CAMPAIGNS[0]).spend)} per campaign. These examples stay separate from the totals above, and changes last until you reload.</p>
    </Panel>
  );
}

const inrShort = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : `₹${n.toLocaleString('en-IN')}`);

function LeadsTab({ d, onGo, visits, setVisits }: { d: AnalyticsData; onGo: Go; visits: VisitBooking[]; setVisits: (v: VisitBooking[]) => void }) {
  const maxTime = Math.max(...d.timeInStage.map(t => t.days));
  const biggestLoss = [...d.lost].sort((a, b) => b.count - a.count)[0];
  const lostTotal = d.lost.reduce((a, l) => a + l.count, 0);
  const maxLost = Math.max(...d.lost.map(l => l.count));
  const slowest = [...d.timeInStage].sort((a, b) => b.days - a.days)[0];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[16px]">
      <AIInsight
        observation={`${biggestLoss.reason} is the top reason for lost leads (${biggestLoss.count} of ${lostTotal}), and leads wait longest in ${slowest.stage} (${slowest.days} days).`}
        recommendation={biggestLoss.reason === 'Price' ? 'Share a clear price range earlier in the conversation and review the pricing answers in AI knowledge.' : 'Review the follow-up cadence for these leads.'}
        evidence={`${lostTotal} lost leads in ${d.range.label.toLowerCase()}`}
        freshness="Sample workspace data"
        action={{ label: 'Review follow-ups', onClick: () => onGo('leads', 'follow-ups') }}
      />

      <section className="nx-panel overflow-x-auto">
        <div className="nx-pad pb-0"><div className="nx-sectionhead"><div><h2>Campaign results</h2><p>Leads linked to a campaign. Leads without tracking show as “No campaign”.</p></div></div></div>
        <table className="w-full min-w-[640px] [&_th]:px-6 [&_td]:px-6 [&_th:first-child]:text-left">
          <thead>
            <tr><th>Campaign</th><th className="text-right">Leads</th><th className="text-right">Qualified</th><th className="text-right">Won</th><th className="text-right">Conv. %</th><th className="text-right">Revenue</th></tr>
          </thead>
          <tbody>
            {d.campaigns.map(c => (
              <tr key={c.name}>
                <td className={`font-medium ${c.name === 'No campaign' ? 'text-warn' : 'text-ink'}`}>{c.name}</td>
                <td className="text-right tabular-nums font-semibold text-ink">{c.leads}</td>
                <td className="text-right tabular-nums">{c.qualified}</td>
                <td className="text-right tabular-nums">{c.won}</td>
                <td className="text-right tabular-nums text-ok">{c.conv}%</td>
                <td className="text-right tabular-nums text-ink">{inrShort(c.revenue)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-line">
              <td className="font-semibold text-ink">Total</td>
              <td className="text-right tabular-nums font-semibold text-ink">{d.campaigns.reduce((a, c) => a + c.leads, 0)}</td>
              <td className="text-right tabular-nums font-semibold">{d.campaigns.reduce((a, c) => a + c.qualified, 0)}</td>
              <td className="text-right tabular-nums font-semibold">{d.campaigns.reduce((a, c) => a + c.won, 0)}</td>
              <td />
              <td className="text-right tabular-nums font-semibold text-ink">{inrShort(d.campaigns.reduce((a, c) => a + c.revenue, 0))}</td>
            </tr>
          </tfoot>
        </table>
      </section>

 <VisitOutcomes visits={visits} setVisits={setVisits} onGo={onGo} />

      <div className="nx-grid nx-two">
        <Panel title="Lead temperature" sub="How warm the leads in this period are.">
          {d.temperature.map((t, i) => (
            <BarRow key={t.label} label={t.label} value={t.count} max={Math.max(...d.temperature.map(x => x.count))} color={['var(--primary)', 'var(--text-muted)', 'var(--text-disabled)'][i]} note={`${t.pct}%`} />
          ))}
        </Panel>
        <Panel title="Time in stage" sub="Median days a lead stays in each stage.">
          {d.timeInStage.map(t => <BarRow key={t.stage} label={t.stage} value={t.days} max={maxTime} suffix="d" tone={t.stage === slowest.stage ? 'warn' : 'brand'} />)}
        </Panel>
        <Panel title="Lost reasons" sub={`Why ${lostTotal} leads were closed as lost.`}>
          {d.lost.map(l => <BarRow key={l.reason} label={l.reason} value={l.count} max={maxLost} tone="danger" note={`${Math.round((l.count / lostTotal) * 100)}%`} />)}
        </Panel>
        <Panel title="By source" sub="Where leads come from.">
          {d.sources.map((s, i) => <BarRow key={s.name} label={s.name} value={s.leads} max={Math.max(...d.sources.map(x => x.leads))} color={SERIES[i % SERIES.length]} note={`${s.share}%`} />)}
        </Panel>
      </div>
    </div>
  );
}

function ChannelsTab({ d }: { d: AnalyticsData }) {
  const best = [...d.sources].sort((a, b) => b.conv - a.conv)[0];
  const most = [...d.sources].sort((a, b) => b.leads - a.leads)[0];
  const totals = d.sources.reduce((a, s) => ({ conversations: a.conversations + s.conversations, leads: a.leads + s.leads, qualified: a.qualified + s.qualified, won: a.won + s.won, revenue: a.revenue + s.revenue }), { conversations: 0, leads: 0, qualified: 0, won: 0, revenue: 0 });
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[16px]">
      <AIInsight
        observation={`${most.name} brings the most leads (${most.leads}); ${best.name} converts best at ${best.conv}%.`}
        recommendation={`Keep investing in ${most.name} and test what ${best.name} does differently.`}
        evidence={`${totals.leads} leads across ${d.sources.length} channels`}
        freshness="Sample workspace data"
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {d.sources.map((s, i) => (
          <div key={s.name} className="nx-panel nx-pad">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-ink"><span className="w-2.5 h-2.5 rounded-full" style={{ background: SERIES[i % SERIES.length] }} />{s.name}</span>
              <span className="text-[12px]"><Change value={s.trend} /></span>
            </div>
            <p className="m-0 mt-3 text-[26px] font-semibold tracking-[-0.02em] text-ink tabular-nums">{s.leads} <span className="text-[13px] font-normal text-ink-3">leads, {s.share}%</span></p>
            <div className="nx-split" />
            <div className="nx-kv"><span>Conversion</span><strong className="text-ok">{s.conv}%</strong></div>
            <div className="nx-kv"><span>First reply</span><strong className="text-ink">{s.reply}</strong></div>
            <div className="nx-kv"><span>Revenue</span><strong className="text-ink">{inrShort(s.revenue)}</strong></div>
          </div>
        ))}
      </div>

      <section className="nx-panel overflow-x-auto">
        <table className="w-full min-w-[720px] [&_th]:px-5 [&_td]:px-5 [&_th:first-child]:text-left">
          <thead>
            <tr><th>Channel</th><th className="text-right">Conversations</th><th className="text-right">Leads</th><th className="text-right">Share</th><th className="text-right">Qualified</th><th className="text-right">Won</th><th className="text-right">Conv. %</th><th className="text-right">Revenue</th><th className="text-right">Avg first reply</th></tr>
          </thead>
          <tbody>
            {d.sources.map(s => (
              <tr key={s.name}>
                <td className="font-semibold text-ink">{s.name}</td>
                <td className="text-right tabular-nums">{s.conversations}</td>
                <td className="text-right tabular-nums font-semibold text-ink">{s.leads}</td>
                <td className="text-right tabular-nums">{s.share}%</td>
                <td className="text-right tabular-nums text-brand">{s.qualified}</td>
                <td className="text-right tabular-nums">{s.won}</td>
                <td className="text-right tabular-nums text-ok">{s.conv}%</td>
                <td className="text-right tabular-nums text-ink">{inrShort(s.revenue)}</td>
                <td className="text-right tabular-nums">{s.reply}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-line">
              <td className="font-semibold text-ink">Total</td>
              <td className="text-right tabular-nums font-semibold">{totals.conversations}</td>
              <td className="text-right tabular-nums font-semibold text-ink">{totals.leads}</td>
              <td className="text-right tabular-nums">100%</td>
              <td className="text-right tabular-nums font-semibold">{totals.qualified}</td>
              <td className="text-right tabular-nums font-semibold">{totals.won}</td>
              <td />
              <td className="text-right tabular-nums font-semibold text-ink">{inrShort(totals.revenue)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </section>

      <Panel title="Busiest hours" sub="When conversations arrive across all channels.">
        <HoursChart hours={d.hours} />
      </Panel>
    </div>
  );
}

function ActivityTab({ d, onGo }: { d: AnalyticsData; onGo: Go }) {
  const [filter, setFilter] = useState('All');
  const types = ['All', ...Array.from(new Set(d.activity.map(a => a.type)))];
  const rows = d.activity.filter(a => filter === 'All' || a.type === filter);
  const count = (t: string) => (t === 'All' ? d.activity.length : d.activity.filter(a => a.type === t).length);
  return (
    <section className="nx-panel nx-pad">
      <div className="nx-sectionhead"><div><h2>Activity log</h2><p>What your team and the AI did, newest first.</p></div></div>
      <div className="flex flex-wrap items-center gap-6 border-b border-line-subtle mb-1" role="tablist" aria-label="Filter activity">
        {types.map(t => (
          <button key={t} type="button" role="tab" aria-selected={filter === t} onClick={() => setFilter(t)}
            className={`min-h-0! p-0! py-2.5! bg-transparent! border-0! rounded-none! border-b-2! text-[13px] cursor-pointer transition-colors flex items-center gap-1.5 ${filter === t ? 'border-b-brand! text-ink font-semibold' : 'border-b-transparent! text-ink-3 font-medium hover:text-ink'}`}>
            {t === 'All' ? 'All' : ACTIVITY_LABEL[t] || t}
            <span className="text-xs tabular-nums font-normal text-ink-3">{count(t)}</span>
          </button>
        ))}
      </div>
      <div>
        {rows.map(a => (
          <div key={a.id} className="nx-row">
            <span className="text-[12px] text-ink-3 w-[70px] shrink-0 tabular-nums">{a.when}</span>
            <span className="text-[12px] font-medium text-ink-2 w-[78px] shrink-0">{ACTIVITY_LABEL[a.type] || a.type}</span>
            <div className="flex-1 min-w-0 text-[14px] text-ink">{a.text}</div>
            <button type="button" className="nx-inline-link shrink-0" onClick={() => onGo(a.go.category as NavCategory, a.go.sub as SubCategory)}>Open</button>
          </div>
        ))}
        {rows.length === 0 && <p className="text-[13px] text-ink-3 py-6 text-center m-0">No activity of this type.</p>}
      </div>
    </section>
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
    activeSubCategory === ('revenue' as SubCategory) ? 'revenue' :
    activeSubCategory === 'leads' || activeSubCategory === 'lead-analytics' ? 'leads' :
    activeSubCategory === 'channels' || activeSubCategory === 'channel-performance' ? 'channels' :
    activeSubCategory === 'activity-log' || activeSubCategory === 'stats' ? 'activity' : 'overview';

  const [tab, setTab] = useState<AnalyticsTab>(initialTab);
  const [rangeId, setRangeId] = useState<RangeId>('30d');
  // Visit outcomes the person can change. Kept here so the Overview ratio follows the Leads tab.
  const [visits, setVisits] = useState<VisitBooking[]>(INITIAL_VISITS);
  const data = useMemo(() => getAnalytics(rangeId), [rangeId]);
  const go: Go = (cat, sub) => onNavigateTo?.(cat, sub);

  const exportCsv = () => {
    const { name, rows } = toCsv(data, tab === 'revenue' ? 'overview' : tab);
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

  const TABS: Array<{ id: AnalyticsTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'revenue', label: 'Revenue' },
    { id: 'leads', label: 'Leads' },
    { id: 'channels', label: 'Channels' },
    { id: 'activity', label: 'Activity' },
  ];

  return (
    <div className="space-y-[18px] pb-12 animate-fadeIn text-ink select-text">
      <PageHeader
        compact
        title="Analytics"
        subtitle="See what is producing leads and where they are in the funnel."
        actions={
          <>
            <label className="inline-flex items-center gap-1.5 text-[13px] text-ink-3">
              <CalendarRange className="w-4 h-4" />
              <select value={rangeId} onChange={e => setRangeId(e.target.value as RangeId)} aria-label="Date range" className="bg-transparent! border-0! w-auto! text-ink font-medium text-[13px] min-h-0! h-8 pl-1 pr-2 cursor-pointer">
                {RANGES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </label>
            <ProgressButton className="ghost" disabled={isFirstRun} doneLabel="Exported" durationMs={900} onRun={exportCsv}>
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </ProgressButton>
          </>
        }
      />

      <div className="flex items-center justify-between gap-4 border-b border-line-subtle">
        <div className="flex items-center gap-7" role="tablist" aria-label="Analytics sections">
          {TABS.map(t => {
            const on = tab === t.id;
            return (
              <button key={t.id} type="button" role="tab" id={`analytics-tab-${t.id}`} aria-selected={on} aria-controls={`analytics-panel-${t.id}`}
                onClick={() => { setTab(t.id); onNavigateSub(t.id === 'activity' ? 'activity-log' : t.id); }}
                className={`min-h-0! p-0! py-3! bg-transparent! border-0! rounded-none! border-b-2! text-[14px] cursor-pointer transition-colors ${on ? 'border-b-brand! text-ink font-semibold' : 'border-b-transparent! text-ink-3 font-medium hover:text-ink'}`}>
                {t.label}
              </button>
            );
          })}
        </div>
        {!isFirstRun && <span className="hidden md:block text-[12px] text-ink-3 pb-2">{data.range.label}, compared with {data.summary.comparedWith}</span>}
      </div>

      {isFirstRun ? (
        <EmptyState
          title="No analytics yet"
          description="Numbers appear here once leads start coming in from your connected channels."
          action={<button type="button" className="nx-btn primary" onClick={() => go('settings', 'channels' as SubCategory)}>Connect a channel</button>}
        />
      ) : (
        <div role="tabpanel" id={`analytics-panel-${tab}`} aria-labelledby={`analytics-tab-${tab}`}>
          {tab === 'overview' && <Overview d={data} onGo={go} visits={visits} />}
          {tab === 'revenue' && <RevenueTab />}
          {tab === 'leads' && <LeadsTab d={data} onGo={go} visits={visits} setVisits={setVisits} />}
          {tab === 'channels' && <ChannelsTab d={data} />}
          {tab === 'activity' && <ActivityTab d={data} onGo={go} />}
        </div>
      )}
    </div>
  );
}
