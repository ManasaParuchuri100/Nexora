import React, { useState, useMemo } from 'react';
import { 
  Users, 
  CheckCircle2, 
  Clock, 
  Trophy, 
  AlertTriangle, 
  Sparkles, 
  Calendar as CalendarIcon, 
  ArrowRight, 
  X, 
  Phone, 
  Globe, 
  Building2, 
  Share2, 
  CreditCard,
  Check,
  MessageSquare,
  FileText,
  UserCheck,
  Megaphone,
  UserX,
  Target,
  TrendingUp,
} from 'lucide-react';
import { StatMetric, Lead, Campaign, TrendingTopic, NavCategory, SubCategory } from '../../types';
import { useInboxCounts, getTopPricingConversation } from '../../data/conversations';
import { useFollowUpCounts, useFollowUps, useNow, getUpcomingCalls, formatDue, customCallTitle } from '../../data/followUps';
import { FollowUpModals, AnyFollowUpModal, CallChip, NxModal } from './followups/FollowUpKit';
import { BRAND_NAME } from '../../config/brand';
import DateRangeCalendarModal, { DateRangeSelection } from './DateRangeCalendarModal';
import { 
  Button, 
  Card, 
  CardHeader, 
  Badge, 
  SegmentedControl, 
  StatCard, 
  ProgressBar, 
  EmptyState, 
  PageHeader,
  ChannelLogo,
  BRAND_COLORS,
  ChannelBrand
} from '../ui';

interface OverviewViewProps {
  metrics: StatMetric[];
  leads: Lead[];
  campaigns: Campaign[];
  trendingTopics: TrendingTopic[];
  onNavigate: (category: NavCategory, subCategory?: SubCategory) => void;
  onSelectLead: (lead: Lead) => void;
  onTriggerQuickAction?: (action: 'campaign' | 'content' | 'lead' | 'schedule') => void;
  isFirstRun?: boolean;
  userName?: string;
  onNotify?: (title: string, desc: string, action?: { label: string; onClick: () => void }) => void;
}

interface ActivityItem {
  id: string;
  timestamp: number;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  description: string;
  relativeTime: string;
  score?: number;
  category: NavCategory;
  subCategory?: SubCategory;
}

function formatDateISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const getDefaultCustomRange = (): DateRangeSelection => {
  const now = new Date();
  const past5Weeks = new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000);
  return {
    startDate: formatDateISO(past5Weeks),
    endDate: formatDateISO(now),
    sortBasis: 'newest'
  };
};

function getDayGroup(timestamp: number): string {
  const d = new Date(timestamp);
  const now = new Date();
  
  if (d.toDateString() === now.toDateString()) return 'Today';
  
  const yesterday = new Date(now.getTime() - 86400 * 1000);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  
  return d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
}

const JOURNEY: Array<{ title: string; body: string; cta: string; icon: React.ComponentType<{ className?: string }>; go: [NavCategory, SubCategory] }> = [
  { title: 'Find customers', body: 'Review recommended companies, approve personalised outreach and engage decision-makers.', cta: 'Review prospects', icon: Target, go: ['prospecting', 'default'] },
  { title: 'Engage & qualify', body: 'Respond to enquiries and interested replies. Confirm requirements and schedule follow-ups.', cta: 'Open Inbox', icon: MessageSquare, go: ['inbox', 'inbox'] },
  { title: 'Win & measure', body: 'Manage deals, record won contracts and track recurring revenue.', cta: 'View leads', icon: Sparkles, go: ['leads', 'all-leads'] },
  { title: 'Market intelligence', body: 'Research competitors, improve SEO and AI visibility, and act on growth recommendations.', cta: 'Review growth plan', icon: TrendingUp, go: ['market', 'recommendations'] },
];

export default function OverviewView({
  leads,
  onNavigate,
  onSelectLead,
  onTriggerQuickAction,
  isFirstRun = false,
  userName = 'Alex',
  onNotify
}: OverviewViewProps) {
  const inboxCounts = useInboxCounts();
  const followUpCounts = useFollowUpCounts();
  const allFollowUps = useFollowUps();
  const callNow = useNow(30000);
  const leadById = useMemo(() => new Map(leads.map(l => [l.id, l])), [leads]);
  const upcomingCalls = getUpcomingCalls(allFollowUps, callNow).filter(c => leadById.has(c.leadId)).slice(0, 4);
  const [fuModal, setFuModal] = useState<AnyFollowUpModal>(null);
  const topPricing = getTopPricingConversation();

  // Date filters: Today, 7 days, 30 days, Custom
  const [datePreset, setDatePreset] = useState<'today' | '7d' | '30d' | 'custom'>('7d');
  const [showRecommendation, setShowRecommendation] = useState(true);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isRangeMenuOpen, setIsRangeMenuOpen] = useState(false);
  const [showSourceInfo, setShowSourceInfo] = useState(false);
  const [customRange, setCustomRange] = useState<DateRangeSelection>(getDefaultCustomRange);

  // First name greeting
  const firstName = userName ? userName.trim().split(/\s+/)[0] : 'there';
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return `Good morning, ${firstName}`;
    if (hour < 17) return `Good afternoon, ${firstName}`;
    return `Good evening, ${firstName}`;
  };

  // Header Subtitle derived from inbox counts
  const subtitle = inboxCounts.needsYou > 0
    ? `${inboxCounts.needsYou} conversation${inboxCounts.needsYou === 1 ? '' : 's'} need you today.`
    : "You're all caught up.";

  const handleApplyCalendarSelection = (selection: DateRangeSelection) => {
    setCustomRange(selection);
    setDatePreset('custom');
  };

  // Demo activities relative to Date.now()
  const demoActivities = useMemo<ActivityItem[]>(() => {
    const now = Date.now();
    return [
      {
        id: 'act-1',
        timestamp: now - 3 * 60 * 1000,
        icon: UserCheck,
        iconBg: 'bg-ok-soft text-ok',
        description: 'New WhatsApp lead · Rahul Sharma',
        relativeTime: '3m ago',
        score: 92,
        category: 'leads',
        subCategory: 'all-leads'
      },
      {
        id: 'act-2',
        timestamp: now - 18 * 60 * 1000,
        icon: Sparkles,
        iconBg: 'bg-brand-soft text-brand',
        description: 'Qualified as Hot · Aster Labs',
        relativeTime: '18m ago',
        score: 92,
        category: 'leads',
        subCategory: 'all-leads'
      },
      {
        id: 'act-3',
        timestamp: now - 42 * 60 * 1000,
        icon: MessageSquare,
        iconBg: 'bg-warn-soft text-warn',
        description: 'Handoff requested · John Carter · Instagram',
        relativeTime: '42m ago',
        category: 'inbox',
        subCategory: 'inbox'
      },
      {
        id: 'act-4',
        timestamp: now - 3 * 3600 * 1000,
        icon: CalendarIcon,
        iconBg: 'bg-info-soft text-info',
        description: 'Demo call scheduled · Marcus Vance',
        relativeTime: '3h ago',
        score: 87,
        category: 'leads',
        subCategory: 'pipeline'
      },
      {
        id: 'act-5',
        timestamp: now - 22 * 3600 * 1000,
        icon: FileText,
        iconBg: 'bg-brand-soft text-brand',
        description: 'Proposal Dispatched · Meridian Health · ₹6.5L',
        relativeTime: 'Yesterday',
        score: 88,
        category: 'leads',
        subCategory: 'pipeline'
      },
      {
        id: 'act-6',
        timestamp: now - 28 * 3600 * 1000,
        icon: MessageSquare,
        iconBg: 'bg-danger-soft text-danger',
        description: 'Low-intent inquiry disqualified · Inactive profile',
        relativeTime: 'Yesterday',
        category: 'inbox',
        subCategory: 'inbox'
      },
      {
        id: 'act-7',
        timestamp: now - 3 * 86400 * 1000,
        icon: Megaphone,
        iconBg: 'bg-brand-soft text-brand',
        description: 'Multichannel campaign launched · Autumn Studio Push',
        relativeTime: '3d ago',
        category: 'campaigns',
        subCategory: 'campaign-list'
      },
      {
        id: 'act-8',
        timestamp: now - 5 * 86400 * 1000,
        icon: CheckCircle2,
        iconBg: 'bg-ok-soft text-ok',
        description: 'Deal Closed & Won · Apex Architectures (₹4.8L)',
        relativeTime: '5d ago',
        score: 100,
        category: 'leads',
        subCategory: 'pipeline'
      },
      {
        id: 'act-9',
        timestamp: now - 8 * 86400 * 1000,
        icon: AlertTriangle,
        iconBg: 'bg-warn-soft text-warn',
        description: 'Cold lead flagged · Budget below threshold',
        relativeTime: '8d ago',
        score: 35,
        category: 'leads',
        subCategory: 'all-leads'
      },
      {
        id: 'act-10',
        timestamp: now - 14 * 86400 * 1000,
        icon: Phone,
        iconBg: 'bg-info-soft text-info',
        description: 'Discovery Call completed · BlueSky Design Studio',
        relativeTime: '14d ago',
        score: 75,
        category: 'leads',
        subCategory: 'pipeline'
      },
      {
        id: 'act-11',
        timestamp: now - 22 * 86400 * 1000,
        icon: Sparkles,
        iconBg: 'bg-brand-soft text-brand',
        description: 'Instagram ad campaign generated 24 new qualified leads',
        relativeTime: '22d ago',
        category: 'analytics',
        subCategory: 'overview'
      },
      {
        id: 'act-12',
        timestamp: now - 29 * 86400 * 1000,
        icon: CheckCircle2,
        iconBg: 'bg-ok-soft text-ok',
        description: 'Contract signed · UrbanLiving Studio ($18,500)',
        relativeTime: '29d ago',
        score: 95,
        category: 'leads',
        subCategory: 'pipeline'
      }
    ];
  }, []);

  // Filter activities based on datePreset
  const filteredActivities = useMemo(() => {
    const now = Date.now();
    return demoActivities.filter((act) => {
      if (datePreset === 'today') {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        return act.timestamp >= startOfDay.getTime();
      }
      if (datePreset === '7d') {
        return act.timestamp >= now - 7 * 86400 * 1000;
      }
      if (datePreset === '30d') {
        return act.timestamp >= now - 30 * 86400 * 1000;
      }
      if (datePreset === 'custom') {
        const startMs = new Date(`${customRange.startDate}T00:00:00`).getTime();
        const endMs = new Date(`${customRange.endDate}T23:59:59`).getTime();
        return act.timestamp >= startMs && act.timestamp <= endMs;
      }
      return true;
    });
  }, [demoActivities, datePreset, customRange]);

  // Group filtered activities by day
  const groupedActivities = useMemo(() => {
    const map = new Map<string, ActivityItem[]>();
    for (const act of filteredActivities) {
      const group = getDayGroup(act.timestamp);
      const list = map.get(group) || [];
      list.push(act);
      map.set(group, list);
    }
    return Array.from(map.entries()).map(([group, items]) => ({ group, items }));
  }, [filteredActivities]);

  // Dynamic KPI stats scaled by date window
  const stats = useMemo(() => {
    let periodText = 'vs previous 7 days';
    let newCurrent = 28;
    let newPrev = 24;
    let qualCurrent = 11;
    let qualPrev = 9;
    let followCurrent = 7;
    let followPrev = 8;
    let wonCurrent = 4;
    let wonPrev = 3;

    if (datePreset === 'today') {
      periodText = 'vs yesterday';
      newCurrent = 4;
      newPrev = 3;
      qualCurrent = 2;
      qualPrev = 1;
      followCurrent = 2;
      followPrev = 2;
      wonCurrent = 1;
      wonPrev = 0;
    } else if (datePreset === '7d') {
      periodText = 'vs previous 7 days';
      newCurrent = 28;
      newPrev = 24;
      qualCurrent = 11;
      qualPrev = 9;
      followCurrent = 7;
      followPrev = 8;
      wonCurrent = 4;
      wonPrev = 3;
    } else if (datePreset === '30d') {
      periodText = 'vs previous 30 days';
      newCurrent = 114;
      newPrev = 92;
      qualCurrent = 48;
      qualPrev = 40;
      followCurrent = 19;
      followPrev = 22;
      wonCurrent = 16;
      wonPrev = 12;
    } else if (datePreset === 'custom') {
      periodText = 'vs previous period';
      const s = new Date(customRange.startDate).getTime();
      const e = new Date(customRange.endDate).getTime();
      const days = Math.max(1, Math.round((e - s) / (86400 * 1000)) + 1);
      newCurrent = Math.max(2, Math.round(days * 3.7));
      newPrev = Math.max(1, Math.round(days * 3.1));
      qualCurrent = Math.max(1, Math.round(newCurrent * 0.41));
      qualPrev = Math.max(1, Math.round(newPrev * 0.38));
      followCurrent = Math.max(1, Math.round(newCurrent * 0.22));
      followPrev = Math.max(1, Math.round(newPrev * 0.25));
      wonCurrent = Math.max(1, Math.round(newCurrent * 0.14));
      wonPrev = Math.max(1, Math.round(newPrev * 0.12));
    }

    const calcDelta = (curr: number, prev: number) => {
      if (prev === 0) {
        return { value: '100%', trend: 'up' as const };
      }
      const pct = Math.round(((curr - prev) / prev) * 100);
      return {
        value: `${Math.abs(pct)}%`,
        trend: pct >= 0 ? ('up' as const) : ('down' as const)
      };
    };

    const engagedLeads = Math.max(1, Math.round(newCurrent * 0.63));

    return {
      periodText,
      newLeads: newCurrent,
      newDelta: calcDelta(newCurrent, newPrev),
      qualifiedLeads: qualCurrent,
      qualDelta: calcDelta(qualCurrent, qualPrev),
      followUps: followCurrent,
      followDelta: calcDelta(followCurrent, followPrev),
      wonLeads: wonCurrent,
      wonDelta: calcDelta(wonCurrent, wonPrev),
      engagedLeads
    };
  }, [datePreset, customRange]);

  // Leads nobody owns, or that have no next step.
  const unattendedCount = leads.filter(l => !l.archived && (!l.assignee?.name || !allFollowUps.some(t => t.leadId === l.id && !t.completedAt))).length;

  // Needs you rows configuration
  const needsYouRows = [
    {
      id: 'needs-you-row-1',
      show: inboxCounts.needsYou > 0,
      title: `${inboxCounts.needsYou} conversation${inboxCounts.needsYou === 1 ? '' : 's'} need${inboxCounts.needsYou === 1 ? 's' : ''} you`,
      detail: `${inboxCounts.waitingForHuman} waiting for a person · longest wait ${inboxCounts.oldestWaitingMinutes >= 60 ? `${Math.floor(inboxCounts.oldestWaitingMinutes / 60)} h` : `${inboxCounts.oldestWaitingMinutes}m`}`,
      icon: Clock,
      iconBg: 'bg-danger-soft text-danger',
      onClick: () => onNavigate('inbox', 'inbox')
    },
    {
      id: 'needs-you-row-2',
      show: followUpCounts.overdue > 0,
      title: `${followUpCounts.overdue} follow-up${followUpCounts.overdue === 1 ? '' : 's'} overdue`,
      detail: `Oldest is ${followUpCounts.oldestOverdueDays} day${followUpCounts.oldestOverdueDays === 1 ? '' : 's'} overdue`,
      icon: AlertTriangle,
      iconBg: 'bg-warn-soft text-warn',
      onClick: () => onNavigate('leads', 'follow-ups')
    },
    {
      id: 'needs-you-row-3',
      show: inboxCounts.askedForPricing > 0,
      title: `${inboxCounts.askedForPricing} lead${inboxCounts.askedForPricing === 1 ? '' : 's'} asked about pricing`,
      detail: 'Awaiting commercial rate card or custom quote',
      icon: CreditCard,
      iconBg: 'bg-brand-soft text-brand',
      onClick: () => onNavigate('inbox', 'asked-pricing')
    },
    {
      id: 'needs-you-row-4',
      show: inboxCounts.readyToBook > 0,
      title: `${inboxCounts.readyToBook} lead${inboxCounts.readyToBook === 1 ? '' : 's'} ready to book a call`,
      detail: 'High intent prospect requested live demo calendar link',
      icon: CalendarIcon,
      iconBg: 'bg-ok-soft text-ok',
      onClick: () => onNavigate('inbox', 'ready-to-book')
    },
    {
      id: 'needs-you-row-5',
      show: unattendedCount > 0,
      title: `${unattendedCount} lead${unattendedCount === 1 ? '' : 's'} with no owner or no next step`,
      detail: 'Give each an owner and a follow-up so no enquiry is missed',
      icon: UserX,
      iconBg: 'bg-warn-soft text-warn',
      onClick: () => onNavigate('leads', 'unattended')
    }
  ].filter(r => r.show);

  const isSuggestionVisible = Boolean(topPricing && showRecommendation);

  const rangeLabel =
    datePreset === 'today'
      ? 'Today'
      : datePreset === '7d'
      ? 'Last 7 days'
      : datePreset === '30d'
      ? 'Last 30 days'
      : `${customRange.startDate.slice(5)} – ${customRange.endDate.slice(5)}`;

  const contacted = Math.max(stats.wonLeads + 1, Math.round(stats.qualifiedLeads * 0.62));
  const journey: Array<[string, number]> = [
    ['New', stats.newLeads],
    ['Engaged', stats.engagedLeads],
    ['Qualified', stats.qualifiedLeads],
    ['Contacted', contacted],
    ['Won', stats.wonLeads],
  ];

  // Where enquiries came from (acquisition source), split so the parts add up to the new leads shown above
  const ORIGIN_SHARES: Array<[string, number]> = [
    ['Paid acquisition', 0.46],
    ['Organic search', 0.24],
    ['Organic social', 0.12],
    ['Referral', 0.08],
    ['Direct / unknown', 0.10],
  ];
  const origins = (() => {
    const raw = ORIGIN_SHARES.map(([, w]) => w * stats.newLeads);
    const counts = raw.map(Math.floor);
    let rest = stats.newLeads - counts.reduce((a, b) => a + b, 0);
    raw.map((r, i) => ({ i, f: r - Math.floor(r) })).sort((a, b) => b.f - a.f).forEach(({ i }) => { if (rest > 0) { counts[i]++; rest--; } });
    return ORIGIN_SHARES.map(([name], i) => ({ name, count: counts[i] }));
  })();
  const maxOrigin = Math.max(1, ...origins.map(o => o.count));

  // Capture method (how the enquiry reached you), shown in the explainer
  const captureMethods: Array<{ brand: ChannelBrand; name: string; share: number; qualified: number }> = [
    { brand: 'whatsapp', name: 'WhatsApp', share: 48, qualified: 43 },
    { brand: 'instagram', name: 'Instagram', share: 31, qualified: 30 },
    { brand: 'website', name: 'Website form', share: 14, qualified: 22 },
    { brand: 'linkedin', name: 'LinkedIn', share: 7, qualified: 45 },
  ];

  const deltaText = (d: { value: string; trend: 'up' | 'down' }) =>
    `${d.trend === 'up' ? '↑' : '↓'} ${d.value} ${stats.periodText}`;

  const metricCards = [
    {
      id: 'metric-new-leads',
      label: 'New leads',
      value: stats.newLeads,
      delta: deltaText(stats.newDelta),
      tone: stats.newDelta.trend === 'up' ? '' : 'down',
      onClick: () => onNavigate('leads', 'all-leads'),
    },
    {
      id: 'metric-qualified',
      label: 'Newly qualified',
      value: stats.qualifiedLeads,
      delta: deltaText(stats.qualDelta),
      tone: stats.qualDelta.trend === 'up' ? '' : 'down',
      onClick: () => onNavigate('leads', 'pipeline'),
    },
    {
      id: 'metric-won',
      label: 'Won deals',
      value: stats.wonLeads,
      delta: deltaText(stats.wonDelta),
      tone: stats.wonDelta.trend === 'up' ? '' : 'down',
      onClick: () => onNavigate('analytics', 'overview'),
    },
    {
      id: 'metric-follow-ups',
      label: 'Follow-ups due',
      value: followUpCounts.open,
      delta: followUpCounts.overdue > 0 ? `${followUpCounts.overdue} overdue` : 'All on track',
      tone: followUpCounts.overdue > 0 ? 'down' : '',
      onClick: () => onNavigate('leads', 'follow-ups'),
    },
  ];

  const rowActionLabels = ['Review conversations', 'Review follow-ups', 'Review pricing requests', 'Book the call', 'Review unattended leads'];
  const rowTone = (iconBg: string) =>
    iconBg.includes('danger') ? 'red' : iconBg.includes('warn') ? 'amber' : iconBg.includes('ok') ? 'green' : '';


  return (
    <div className="select-text text-ink animate-fadeIn">

      {/* Page header */}
      <PageHeader
        eyebrow="Workspace / Overview"
        title={`${getGreeting()}.`}
        subtitle="A clear view of what needs attention and what is driving growth."
        actions={
          <div className="flex items-center gap-[9px]">
            {!isFirstRun && <span className="nx-demo">Demo data</span>}
          </div>
        }
      />

      {isFirstRun ? (
        /* First-run: setup checklist */
        <section className="nx-panel nx-pad max-w-[860px]">
          <div className="nx-sectionhead">
            <div>
              <h2>Get started with {BRAND_NAME}</h2>
              <p>Three quick steps to a useful, controlled Engagement Agent.</p>
            </div>
          </div>
          {[
            ['1', 'Connect a channel', 'Link WhatsApp or Instagram to capture enquiries.', 'Connect channel', true, () => onNavigate('settings', 'channels')],
            ['2', 'Add your first lead', 'Import or create a prospect to verify qualification.', 'Add lead', false, () => (onTriggerQuickAction ? onTriggerQuickAction('lead') : onNavigate('leads', 'all-leads'))],
            ['3', 'Invite a teammate', 'Collaborate on hot leads and handoffs in the inbox.', 'Invite teammate', false, () => onNavigate('settings', 'team')],
          ].map(([n, title, desc, cta, primary, go]) => (
            <div key={n as string} className="nx-row">
              <div className="nx-alerticon font-bold">{n as string}</div>
              <div className="flex-1 min-w-0">
                <strong>{title as string}</strong>
                <p>{desc as string}</p>
              </div>
              <button type="button" className={`nx-btn sm ${primary ? 'primary' : ''}`} onClick={go as () => void}>
                {cta as string} →
              </button>
            </div>
          ))}
        </section>
      ) : (
        <div className="grid gap-[17px]">

          {/* Value statement and the four steps of the customer journey */}
          <section aria-label="How Nexora works" className="grid gap-[14px]">
            <div className="rounded-[14px] px-7 py-6 text-white flex flex-wrap items-center justify-between gap-4" style={{ background: 'linear-gradient(120deg, #0a1930 0%, #0f2a45 60%, #0c3b4d 100%)' }}>
              <div>
                <h2 className="m-0 text-[26px] leading-[1.2] font-semibold tracking-[-0.02em] !text-white" style={{ color: "#fff" }}>Find customers. Engage every lead. Grow your business.</h2>
                <p className="m-0 mt-2 text-[14px] text-white/75">AI agents connect customer acquisition, lead engagement, campaigns and market intelligence in one marketing OS.</p>
              </div>
              <span className="text-[12px] text-white/80 border border-white/25 rounded-[8px] px-3 py-1.5">Demo workspace</span>
            </div>
            <div className="grid gap-[14px] sm:grid-cols-2 lg:grid-cols-4">
              {JOURNEY.map(j => {
                const Icon = j.icon;
                return (
                  <button key={j.title} type="button" onClick={() => onNavigate(j.go[0], j.go[1])}
                    className="nx-panel p-5 text-left flex flex-col min-h-[190px] hover:border-line-strong transition-colors cursor-pointer">
                    <span className="w-9 h-9 rounded-[9px] bg-brand-soft text-brand grid place-items-center"><Icon className="w-[18px] h-[18px]" /></span>
                    <span className="text-[16px] font-semibold text-ink mt-4">{j.title}</span>
                    <span className="text-[13px] text-ink-2 leading-[1.55] mt-1.5">{j.body}</span>
                    <span className="mt-auto pt-4 text-[13px] font-semibold text-brand">{j.cta} →</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Needs your attention */}
          <section className="nx-panel nx-pad">
            <div className="nx-sectionhead">
              <div>
                <h2>Needs your attention</h2>
                <p>Resolve urgent work before reviewing performance.</p>
              </div>
            </div>
            {needsYouRows.length > 0 ? (
              <div className="border-t border-line">
                {needsYouRows.map((row, i) => {
                  const Icon = row.icon;
                  return (
                    <div key={row.id} id={row.id} className="nx-row">
                      <div className={`nx-alerticon ${rowTone(row.iconBg)}`}>
                        <Icon className="w-4 h-4" strokeWidth={2} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <strong>{row.title}</strong>
                        <p className="truncate">{row.detail}</p>
                      </div>
                      <button
                        type="button"
                        className={`nx-btn sm ${i === 0 ? 'primary' : ''}`}
                        onClick={row.onClick}
                      >
                        {rowActionLabels[Number(row.id.slice(-1)) - 1] || 'Review'} →
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="nx-row border-t border-line">
                <div className="nx-alerticon green"><Check className="w-4 h-4" /></div>
                <div className="flex-1">
                  <strong>You're all caught up</strong>
                  <p>No conversations currently need a person.</p>
                </div>
              </div>
            )}
          </section>

          {/* Recommendation */}
          {isSuggestionVisible && topPricing && (
            <div className="nx-insight">
              <div className="nx-spark"><Sparkles className="w-[18px] h-[18px]" /></div>
              <div className="flex-1 min-w-0">
                <span className="eyebrow">{BRAND_NAME} recommends · Needs approval</span>
                <h3>
                  {topPricing.company} asked about pricing and wants to start in {topPricing.qualification?.timeline || '30 days'}
                </h3>
                <p>
                  Next step: {topPricing.nextAction || 'Schedule a discovery call'}. Review the lead and draft before sending anything.
                </p>
                <div className="flex gap-[9px] mt-[13px] flex-wrap">
                  <button
                    type="button"
                    className="nx-btn sm primary"
                    onClick={() => {
                      const match = leads.find(l => l.company.toLowerCase().includes(topPricing.company.toLowerCase()) || l.id === topPricing.leadReferenceId) || leads[0];
                      if (match) onSelectLead(match);
                    }}
                  >
                    Review lead →
                  </button>
                  <button type="button" className="nx-btn sm" onClick={() => onNavigate('inbox', 'asked-pricing')}>
                    Open conversation
                  </button>
                  <button type="button" className="nx-btn sm ghost" onClick={() => setShowRecommendation(false)}>
                    Not now
                  </button>
                </div>
              </div>
              <span className="hidden sm:inline text-[13px] font-semibold text-brand whitespace-nowrap">High intent · 92</span>
            </div>
          )}

          {/* Metrics */}
          <div className="mt-2 mb-[-4px] flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-semibold text-ink m-0">Marketing outcomes</h2>
              <p className="text-[13px] text-ink-3 mt-1 mb-0">{rangeLabel}, compared with the previous period. Green is up, red needs attention.</p>
            </div>
          <div className="relative flex items-center gap-[9px]">
            <button
              type="button"
              id="custom-date-btn"
              className="nx-btn"
              onClick={() => setIsRangeMenuOpen(v => !v)}
              aria-haspopup="menu"
              aria-expanded={isRangeMenuOpen}
            >
              {rangeLabel} ▾
            </button>
            {isRangeMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-48 bg-surface border border-line rounded-[10px] shadow-pop py-1.5 z-40 animate-fadeIn"
              >
                {([
                  ['today', 'Today'],
                  ['7d', 'Last 7 days'],
                  ['30d', 'Last 30 days'],
                  ['custom', 'Custom range…'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsRangeMenuOpen(false);
                      if (id === 'custom') {
                        setDatePreset('custom');
                        setIsCalendarOpen(true);
                      } else {
                        setDatePreset(id);
                        setIsCalendarOpen(false);
                      }
                    }}
                    className={`w-full min-h-0! rounded-none! text-left px-3.5 py-2 text-[14px] hover:bg-surface-hover cursor-pointer ${
                      datePreset === id ? 'text-brand font-bold' : 'text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          </div>
          <div className="nx-grid nx-metrics">
            {metricCards.map(m => (
              <button key={m.id} id={m.id} type="button" onClick={m.onClick} className="nx-panel nx-metric min-h-[121px]! rounded-[10px]!">
                <div className="nx-label">{m.label}</div>
                <div className="nx-number tabular-nums">{m.value}</div>
                <div className={`nx-delta ${m.tone}`}>{m.delta}</div>
              </button>
            ))}
          </div>

          {/* Lead journey + channels */}
          <div className="nx-grid grid-cols-1 lg:grid-cols-2">
            <section className="nx-panel nx-pad">
              <div className="nx-sectionhead">
                <div>
                  <h2>Lead journey</h2>
                  <p>Click a stage to explore its leads.</p>
                </div>
              </div>
              <div className="nx-funnel">
                {journey.map(([name, value]) => (
                  <div
                    key={name}
                    className="nx-funnelrow"
                    role="button"
                    tabIndex={0}
                    onClick={() => onNavigate('leads', 'pipeline')}
                    onKeyDown={e => { if (e.key === 'Enter') onNavigate('leads', 'pipeline'); }}
                  >
                    <span>{name}</span>
                    <div className="nx-track">
                      <div className="nx-fill" style={{ width: `${Math.max(4, Math.round((value / stats.newLeads) * 100))}%` }} />
                    </div>
                    <b className="tabular-nums">{value}</b>
                  </div>
                ))}
              </div>
            </section>

            <section className="nx-panel nx-pad flex flex-col">
              <div className="nx-sectionhead">
                <div>
                  <h2>Acquisition sources</h2>
                  <p>Source and capture cannot be counted as separate leads.</p>
                </div>
              </div>
              <p className="text-[12px] text-ink-3 m-0 mb-3">Acquisition source: for example, a paid ad may result in a website form or a WhatsApp message.</p>
              <div className="grid gap-[2px]">
                {origins.map(o => (
                  <button
                    key={o.name}
                    type="button"
                    onClick={() => onNavigate('leads', 'all-leads')}
                    className="grid grid-cols-[130px_minmax(0,1fr)_36px] items-center gap-4 py-[7px] bg-transparent border-0 text-left cursor-pointer min-h-0! group"
                    aria-label={`${o.name}: ${o.count} enquiries`}
                  >
                    <span className="text-[14px] text-ink group-hover:text-brand transition-colors truncate">{o.name}</span>
                    <span className="h-[8px] rounded-full bg-surface-raised overflow-hidden" aria-hidden="true">
                      <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(3, Math.round((o.count / maxOrigin) * 100))}%` }} />
                    </span>
                    <b className="tabular-nums text-right text-[14px] text-ink font-semibold">{o.count}</b>
                  </button>
                ))}
              </div>
              <div className="mt-auto pt-4 border-t border-line mt-4">
                <button type="button" className="nx-link" onClick={() => setShowSourceInfo(true)}>Source versus capture method →</button>
              </div>
            </section>
          </div>

          {/* Upcoming calls (whole team) + next best actions */}
          <div className="nx-grid grid-cols-1 lg:grid-cols-2">
            <section className="nx-panel nx-pad">
              <div className="nx-sectionhead">
                <div>
                  <h2>Upcoming calls</h2>
                  <p>Every scheduled call across the team.</p>
                </div>
                <button type="button" className="nx-btn sm" onClick={() => setFuModal({ type: 'call' })}>
                  + Schedule a call
                </button>
              </div>
              {upcomingCalls.length === 0 ? (
                <div className="nx-callout">
                  <span>No calls scheduled. Book one from a lead, the Inbox or here.</span>
                </div>
              ) : (
                <div className="border-t border-line">
                  {upcomingCalls.map(call => {
                    const l = leadById.get(call.leadId)!;
                    return (
                      <div key={call.id} className="nx-row">
                        <div className="nx-alerticon">
                          <span className="font-display font-extrabold text-[12px] leading-tight text-center">
                            {new Date(call.dueAt).toLocaleDateString('en-US', { month: 'short' })}
                            <br />
                            {new Date(call.dueAt).getDate()}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <button type="button" className="nx-inline-link text-[14px]" onClick={() => onSelectLead(l)}>
                            {l.name} · {l.company}
                          </button>
                          {customCallTitle(call) && <p className="text-ink! font-semibold">{customCallTitle(call)}</p>}
                          <p>{formatDue(call, callNow)} · Host: {call.owner}</p>
                          <div className="mt-1.5"><CallChip task={call} onNotify={onNotify} /></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <button type="button" className="nx-link mt-1 text-[13px]" onClick={() => onNavigate('leads', 'follow-ups')}>
                Open follow-ups →
              </button>
            </section>

            <section className="nx-panel nx-pad">
              <div className="nx-sectionhead">
                <div>
                  <h2>Recommended actions</h2>
                  <p>Recommended tasks, not automatic changes.</p>
                </div>
              </div>
              <div className="border-t border-line">
                <div className="nx-actioncard">
                  <span className="eyebrow">Lead recovery</span>
                  <h3>Reconnect with dormant leads</h3>
                  <p>{Math.max(3, Math.round(stats.newLeads / 2))} previous enquiries may be ready for a follow-up.</p>
                  <button type="button" className="nx-link" onClick={() => onNavigate('leads', 'follow-ups')}>Review opportunity →</button>
                </div>
                <div className="nx-actioncard">
                  <span className="eyebrow">Pricing</span>
                  <h3>Answer pricing questions</h3>
                  <p>{inboxCounts.askedForPricing} lead{inboxCounts.askedForPricing === 1 ? '' : 's'} asked about pricing and are waiting for a quote.</p>
                  <button type="button" className="nx-link" onClick={() => onNavigate('inbox', 'asked-pricing')}>Open conversations →</button>
                </div>
                <div className="nx-actioncard">
                  <span className="eyebrow">Campaigns</span>
                  <h3>Plan your next campaign</h3>
                  <p>Turn this week's qualified demand into a re-engagement campaign.</p>
                  <button type="button" className="nx-link" onClick={() => onNavigate('campaigns', 'campaign-list')}>Open campaigns →</button>
                </div>
              </div>
            </section>
          </div>
          <FollowUpModals modal={fuModal} leads={leads} onClose={() => setFuModal(null)} setModal={setFuModal} onNotify={onNotify} />
        </div>
      )}

      {showSourceInfo && (
        <NxModal
          title="Source versus capture method"
          subtitle="Two different questions about the same enquiry. Count each enquiry once."
          onClose={() => setShowSourceInfo(false)}
          width={600}
          footer={<button type="button" className="nx-btn primary" onClick={() => setShowSourceInfo(false)}>Done</button>}
        >
          <div className="grid gap-3 sm:grid-cols-2 mb-4">
            <div className="rounded-[10px] border border-line p-4">
              <div className="text-[12px] font-semibold text-brand mb-1">Acquisition source</div>
              <p className="text-[13px] text-ink-2 m-0 leading-[1.55]">Where the person came from: a paid ad, a search result, a social post, a referral.</p>
            </div>
            <div className="rounded-[10px] border border-line p-4">
              <div className="text-[12px] font-semibold text-brand mb-1">Capture method</div>
              <p className="text-[13px] text-ink-2 m-0 leading-[1.55]">How they reached you: a WhatsApp message, a website form, an Instagram message, a call.</p>
            </div>
          </div>
          <p className="text-[13px] text-ink-2 leading-[1.55] mt-0">One enquiry has one of each. A paid ad (source) can end as a WhatsApp message (capture). If you count both, the same person is counted twice.</p>
          <div className="eyebrow mb-1">Capture method, this period</div>
          <div className="border-t border-line">
            {captureMethods.map(c => (
              <div key={c.brand} className="flex items-center gap-3 py-2.5 border-b border-line text-[13px]">
                <span className="nx-channel-logo" style={{ color: BRAND_COLORS[c.brand], backgroundColor: `${BRAND_COLORS[c.brand]}14` }}>
                  <ChannelLogo brand={c.brand} className="w-[16px] h-[16px]" />
                </span>
                <span className="flex-1 text-ink font-medium">{c.name}</span>
                <span className="text-ink-2 tabular-nums">{Math.max(1, Math.round((stats.newLeads * c.share) / 100))} enquiries</span>
                <span className="text-ink-3 tabular-nums w-[96px] text-right">{c.qualified}% qualified</span>
              </div>
            ))}
          </div>
        </NxModal>
      )}

      {/* Custom date range popover */}
      <DateRangeCalendarModal
        isOpen={isCalendarOpen}
        anchorId="custom-date-btn"
        initialStartDate={customRange.startDate}
        initialEndDate={customRange.endDate}
        initialSortBasis={customRange.sortBasis}
        onClose={() => setIsCalendarOpen(false)}
        onApply={handleApplyCalendarSelection}
      />
    </div>
  );
}
