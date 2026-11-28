import { PageHeader } from '../ui';
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  Filter,
  FileText,
  TrendingUp,
  User,
  Calendar,
  SlidersHorizontal,
  ArrowUpDown,
  X,
  Check,
  RotateCcw,
  Activity,
  CalendarRange,
  Clock3
} from 'lucide-react';
import { Campaign, CampaignBlueprint, GeneratedAsset, SubCategory } from '../../types';
import CampaignCreationFlow from './CampaignCreationFlow';
import CampaignBlueprintView from './CampaignBlueprintView';
import Pagination from './Pagination';
import { SAMPLE_BLUEPRINT, generateBlueprintFromForm } from '../../data/campaignBlueprintGenerator';
import DateRangeCalendarModal, { DateRangeSelection } from './DateRangeCalendarModal';

export type TimelineFilterOption = 'All' | 'Active' | 'Upcoming' | 'Concluded' | 'Q2' | 'Q3' | 'Custom';
export type ProgressFilterOption = 'All' | 'NotStarted' | 'Early' | 'InProgress' | 'Advanced' | 'Completed';
export type SortOption = 'Default' | 'ProgressDesc' | 'ProgressAsc' | 'StartNewest' | 'StartOldest' | 'EndingSoonest' | 'NameAsc';

interface CampaignsViewProps {
  campaigns: Campaign[];
  activeSubCategory?: SubCategory;
  onAddCampaign: (newCamp: Campaign) => void;
  onUpdateCampaign?: (updatedCamp: Campaign) => void;
  onNavigateToModule?: (category: string, subCategory?: string) => void;
  isFirstRun?: boolean;
  assets?: GeneratedAsset[];
}

function parseCampaignDate(dateStr?: string): Date | null {
  if (!dateStr || dateStr.trim().toLowerCase() === 'ongoing') return null;
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
}

function getCampaignTimelineState(campaign: Campaign): 'active' | 'upcoming' | 'concluded' {
  if (campaign.status === 'Completed' || campaign.progress === 100) {
    return 'concluded';
  }
  if (campaign.status === 'Active') {
    return 'active';
  }
  if (campaign.status === 'Planning' || campaign.status === 'Draft') {
    return 'upcoming';
  }
  
  const now = new Date('2026-06-15');
  const start = parseCampaignDate(campaign.startDate);
  const end = parseCampaignDate(campaign.endDate);
  
  if (start && start > now) return 'upcoming';
  if (end && end < now) return 'concluded';
  return 'active';
}

export default function CampaignsView({
  campaigns,
  activeSubCategory,
  onAddCampaign,
  onUpdateCampaign,
  onNavigateToModule,
  isFirstRun = false,
  assets = []
}: CampaignsViewProps) {

  // Navigation mode within Campaigns: 'landing' | 'create' | 'blueprint'
  const [viewMode, setViewMode] = useState<'landing' | 'create' | 'blueprint'>('landing');
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);

  // Status Filter
  const [statusFilter, setStatusFilter] = useState<'All' | 'Draft' | 'Planning' | 'Active' | 'Completed'>('All');
  
  // Timeline Filter
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilterOption>('All');
  const [isCustomDateOpen, setIsCustomDateOpen] = useState(false);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
  const [customStartDate, setCustomStartDate] = useState('2026-05-01');
  const [customEndDate, setCustomEndDate] = useState('2026-08-31');
  const [pendingStartDate, setPendingStartDate] = useState('2026-05-01');
  const [pendingEndDate, setPendingEndDate] = useState('2026-08-31');

  // Progress Filter
  const [progressFilter, setProgressFilter] = useState<ProgressFilterOption>('All');
  const [minProgress, setMinProgress] = useState<number>(0);

  // Search & Sorting
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('Default');

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(5);

  // Sync with activeSubCategory from sidebar if provided
  useEffect(() => {
    if (activeSubCategory === 'create-campaign') {
      setViewMode('create');
    } else if (activeSubCategory === 'campaign-performance') {
      setViewMode('landing');
      setStatusFilter('Active');
    } else if (activeSubCategory === 'campaigns-list' || activeSubCategory === 'campaigns-overview') {
      setViewMode('landing');
    }
  }, [activeSubCategory]);

  const handleOpenCreate = () => {
    setViewMode('create');
  };

  const handleBlueprintGenerated = (newCampaign: Campaign, blueprint: CampaignBlueprint) => {
    onAddCampaign(newCampaign);
    setSelectedCampaign(newCampaign);
    setViewMode('blueprint');
  };

  const handleSelectCampaignForBlueprint = (campaign: Campaign) => {
    let campaignWithBp = campaign;
    if (!campaign.blueprint) {
      campaignWithBp = {
        ...campaign,
        blueprint: generateBlueprintFromForm({
          name: campaign.name,
          type: 'Product Launch',
          description: campaign.objective,
          primaryGoal: campaign.objective,
          measurableGoals: ['Acquire qualified accounts', 'Achieve >60% conversion velocity'],
          ageRange: '25–45',
          location: 'Global',
          industry: 'Technology & SaaS',
          interests: 'Growth, Automation, Minimal Operations',
          occupation: 'Founders, Product Leaders',
          audienceType: 'Decision Makers',
          audienceDescription: 'Discerning operators looking for calm execution.',
          budgetType: 'total',
          budgetAmount: campaign.budget.replace(/[^0-9]/g, '') || '3,000',
          resources: ['Website', 'Email list', 'Design assets', 'Sales team'],
          startDate: campaign.startDate,
          endDate: campaign.endDate || '2026-07-31',
          milestones: ['Campaign kickoff', 'Mid-flight review', 'Final synthesis'],
          channels: campaign.channel.split(',').map(c => c.trim()),
          autoRecommendChannels: false,
          brandVoice: 'Premium',
          visualStyle: 'Minimal',
          additionalInstructions: 'Refined editorial tone and high-contrast execution.'
        })
      };
    }
    setSelectedCampaign(campaignWithBp);
    setViewMode('blueprint');
  };

  const handleStartCampaign = () => {
    if (selectedCampaign) {
      const updated: Campaign = {
        ...selectedCampaign,
        status: 'Active',
        progress: selectedCampaign.progress < 20 ? 25 : selectedCampaign.progress
      };
      setSelectedCampaign(updated);
      onUpdateCampaign?.(updated);
    }
  };

  // Reset all applied filters
  const handleResetFilters = () => {
    setStatusFilter('All');
    setTimelineFilter('All');
    setProgressFilter('All');
    setMinProgress(0);
    setSearch('');
    setSortBy('Default');
    setIsCustomDateOpen(false);
    setCurrentPage(1);
  };

  // Reset to page 1 whenever any filter or search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, timelineFilter, progressFilter, minProgress, search, sortBy, customStartDate, customEndDate]);

  // Check if any non-default filter is currently active
  const isAnyFilterActive = 
    statusFilter !== 'All' || 
    timelineFilter !== 'All' || 
    progressFilter !== 'All' || 
    minProgress > 0 || 
    search.trim() !== '' ||
    sortBy !== 'Default';

  // Memoized Filtered and Sorted Campaigns
  const filteredCampaigns = useMemo(() => {
    return campaigns.filter(c => {
      // 1. Status Filter
      if (statusFilter !== 'All' && c.status !== statusFilter) {
        return false;
      }

      // 2. Search Filter
      if (search.trim()) {
        const query = search.toLowerCase();
        const matchesSearch = 
          c.name.toLowerCase().includes(query) || 
          c.objective.toLowerCase().includes(query) ||
          c.owner.toLowerCase().includes(query) ||
          c.channel.toLowerCase().includes(query);
        if (!matchesSearch) return false;
      }

      // 3. Timeline Filter
      const timelineState = getCampaignTimelineState(c);
      const parsedStart = parseCampaignDate(c.startDate);
      const parsedEnd = parseCampaignDate(c.endDate);

      if (timelineFilter === 'Active' && timelineState !== 'active') {
        return false;
      }
      if (timelineFilter === 'Upcoming' && timelineState !== 'upcoming') {
        return false;
      }
      if (timelineFilter === 'Concluded' && timelineState !== 'concluded') {
        return false;
      }
      if (timelineFilter === 'Q2') {
        // Q2 2026: Apr 01 to Jun 30, 2026
        const qStart = new Date('2026-04-01');
        const qEnd = new Date('2026-06-30');
        const overlaps = (!parsedStart || parsedStart <= qEnd) && (!parsedEnd || parsedEnd >= qStart);
        if (!overlaps) return false;
      }
      if (timelineFilter === 'Q3') {
        // Q3 2026: Jul 01 to Sep 30, 2026
        const qStart = new Date('2026-07-01');
        const qEnd = new Date('2026-09-30');
        const overlaps = (!parsedStart || parsedStart <= qEnd) && (!parsedEnd || parsedEnd >= qStart);
        if (!overlaps) return false;
      }
      if (timelineFilter === 'Custom') {
        const fStart = new Date(customStartDate);
        const fEnd = new Date(customEndDate);
        const overlaps = (!parsedStart || parsedStart <= fEnd) && (!parsedEnd || parsedEnd >= fStart);
        if (!overlaps) return false;
      }

      // 4. Progress Filter (Bracket)
      if (progressFilter === 'NotStarted' && c.progress !== 0) {
        return false;
      }
      if (progressFilter === 'Early' && (c.progress <= 0 || c.progress > 25)) {
        return false;
      }
      if (progressFilter === 'InProgress' && (c.progress < 26 || c.progress > 74)) {
        return false;
      }
      if (progressFilter === 'Advanced' && (c.progress < 75 || c.progress > 99)) {
        return false;
      }
      if (progressFilter === 'Completed' && c.progress !== 100) {
        return false;
      }

      // 5. Min Progress Threshold
      if (minProgress > 0 && c.progress < minProgress) {
        return false;
      }

      return true;
    }).sort((a, b) => {
      // Sorting
      switch (sortBy) {
        case 'ProgressDesc':
          return b.progress - a.progress;
        case 'ProgressAsc':
          return a.progress - b.progress;
        case 'StartNewest': {
          const tA = parseCampaignDate(a.startDate)?.getTime() || 0;
          const tB = parseCampaignDate(b.startDate)?.getTime() || 0;
          return tB - tA;
        }
        case 'StartOldest': {
          const tA = parseCampaignDate(a.startDate)?.getTime() || 0;
          const tB = parseCampaignDate(b.startDate)?.getTime() || 0;
          return tA - tB;
        }
        case 'EndingSoonest': {
          const tA = parseCampaignDate(a.endDate)?.getTime() || 9999999999999;
          const tB = parseCampaignDate(b.endDate)?.getTime() || 9999999999999;
          return tA - tB;
        }
        case 'NameAsc':
          return a.name.localeCompare(b.name);
        case 'Default':
        default:
          return 0;
      }
    });
  }, [campaigns, statusFilter, search, timelineFilter, customStartDate, customEndDate, progressFilter, minProgress, sortBy]);

  // Paginated campaigns slice for table display
  const paginatedCampaigns = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredCampaigns.slice(startIndex, startIndex + pageSize);
  }, [filteredCampaigns, currentPage, pageSize]);

  // Statistics counters for the current dataset
  const stats = useMemo(() => {
    const total = campaigns.length;
    const active = campaigns.filter(c => getCampaignTimelineState(c) === 'active').length;
    const upcoming = campaigns.filter(c => getCampaignTimelineState(c) === 'upcoming').length;
    const concluded = campaigns.filter(c => getCampaignTimelineState(c) === 'concluded').length;
    const avgProgress = total > 0 ? Math.round(campaigns.reduce((acc, c) => acc + c.progress, 0) / total) : 0;
    return { total, active, upcoming, concluded, avgProgress };
  }, [campaigns]);

  // Table header sort handlers
  const handleToggleSortTimeline = () => {
    if (sortBy === 'StartNewest') setSortBy('StartOldest');
    else if (sortBy === 'StartOldest') setSortBy('EndingSoonest');
    else if (sortBy === 'EndingSoonest') setSortBy('Default');
    else setSortBy('StartNewest');
  };

  const handleToggleSortProgress = () => {
    if (sortBy === 'ProgressDesc') setSortBy('ProgressAsc');
    else if (sortBy === 'ProgressAsc') setSortBy('Default');
    else setSortBy('ProgressDesc');
  };

  const handleToggleSortName = () => {
    if (sortBy === 'NameAsc') setSortBy('Default');
    else setSortBy('NameAsc');
  };

  /* =========================================================================
     VIEW ROUTE: CREATE NEW CAMPAIGN
     ========================================================================= */
  if (viewMode === 'create') {
    return (
      <CampaignCreationFlow
        onBack={() => setViewMode('landing')}
        onBlueprintGenerated={handleBlueprintGenerated}
      />
    );
  }

  /* =========================================================================
     VIEW ROUTE: AI CAMPAIGN BLUEPRINT
     ========================================================================= */
  if (viewMode === 'blueprint' && selectedCampaign?.blueprint) {
    return (
      <div className="nx-campaigns">
      <CampaignBlueprintView
        blueprint={selectedCampaign.blueprint}
        campaign={selectedCampaign}
        linkedAssets={assets.filter(a => a.campaign === selectedCampaign.name)}
        onBack={() => setViewMode('landing')}
        onEdit={() => setViewMode('create')}
        onRegenerate={() => {
          if (selectedCampaign?.blueprint) {
            handleSelectCampaignForBlueprint(selectedCampaign);
          }
        }}
        onStartCampaign={handleStartCampaign}
        onNavigateToModule={onNavigateToModule}
      />
      </div>
    );
  }

  /* =========================================================================
     VIEW ROUTE: 1. CAMPAIGNS LANDING VIEW
     ========================================================================= */
  return (
    <div className="nx-campaigns space-y-[18px] animate-fadeIn text-ink">
      {/* 1. Header */}
      <PageHeader
        compact
        title="Campaigns"
        subtitle="Plan, create, approve and measure connected marketing activity."
        actions={
          <button type="button" className="nx-btn primary" onClick={handleOpenCreate}>
            <Plus className="w-4 h-4" /> New campaign
          </button>
        }
      />

      {!isFirstRun && (
        <div className="nx-grid nx-thirds">
          {[
            {
              label: 'Active campaigns',
              value: campaigns.filter(c => c.status === 'Active').length,
              delta: `${campaigns.filter(c => c.status === 'Scheduled' || c.status === 'Planning').length} planned next`,
              tab: 'Active' as const,
              tone: 'ok',
            },
            {
              label: 'Draft campaigns',
              value: campaigns.filter(c => c.status === 'Draft').length,
              delta: 'Waiting for review and approval',
              tab: 'Draft' as const,
              tone: 'warn',
            },
            {
              label: 'Leads generated',
              value: campaigns.reduce((sum, c) => sum + (c.leads || 0), 0),
              delta: 'Across attributed campaigns',
              tab: 'All' as const,
              openLeads: true,
              tone: 'brand',
            },
          ].map(m => (
            <button
              key={m.label}
              type="button"
              data-tone={m.tone}
              onClick={() => ('openLeads' in m && m.openLeads ? onNavigateToModule?.('leads', 'all-leads') : setStatusFilter(m.tab))}
              className="nx-panel nx-metric min-h-[121px]! rounded-[10px]!"
            >
              <div className="nx-label">{m.label}</div>
              <div className="nx-number tabular-nums">{m.value}</div>
              <div className="nx-delta">{m.delta}</div>
            </button>
          ))}
        </div>
      )}

      {/* First-Run Empty State (Image 6 spec) */}
      {isFirstRun && (
        <div className="p-8 sm:p-12 rounded-[8px] bg-surface-raised border border-emerald-500/40 text-center space-y-4 max-w-xl mx-auto my-6 animate-fadeIn shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-ok/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-ok">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display font-semibold text-xl sm:text-2xl font-light text-ink">
              No campaigns yet.
            </h3>
            <p className="text-xs text-ink-2 font-light max-w-md mx-auto leading-relaxed">
              Launch strategic automated outreach and multichannel campaign initiatives.
            </p>
          </div>
          <div>
            <button
              type="button"
              id="campaigns-new-campaign-btn"
              onClick={handleOpenCreate}
              className="px-6 py-2.5 bg-brand text-on-brand hover:bg-brand-hover text-xs  font-bold uppercase tracking-wider rounded-[8px] transition-colors inline-flex items-center space-x-2 cursor-pointer shadow-md"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>New campaign → /campaigns/new</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Status tabs and search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line-subtle">
        <div className="flex items-center gap-6 overflow-x-auto" role="tablist" aria-label="Campaign status">
          {(['All', 'Active', 'Planning', 'Draft', 'Completed'] as const).map(tab => {
            const count = tab === 'All' 
              ? campaigns.length 
              : campaigns.filter(c => c.status === tab).length;
            const isSelected = statusFilter === tab;

            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setStatusFilter(tab)}
                className={`min-h-0! p-0! py-3! bg-transparent! border-0! rounded-none! border-b-2! text-[13px] transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  isSelected ? 'border-b-brand! text-ink font-semibold' : 'border-b-transparent! text-ink-3 font-medium hover:text-ink'
                }`}
              >
                <span>{tab}</span>
                <span className="text-xs tabular-nums font-normal text-ink-3">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative pb-2 sm:pb-0">
          <input
            type="text"
            aria-label="Search campaigns"
            placeholder="Search campaigns"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="text-[13px] px-2.5 py-2 pl-9 pr-7 rounded-none! border-0! bg-transparent! text-ink placeholder:text-ink-3 focus:outline-none w-full sm:w-64"
          />
          <Search className="w-4 h-4 text-ink-3 absolute left-2.5 top-[11px] pointer-events-none" />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-1 top-2 min-h-0! p-1 text-ink-3 hover:text-ink cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Streamlined Filter & Controls Toolbar */}
      <div className="space-y-3">
        {/* Main Controls Row */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs">
          {/* Left: Filter Selectors */}
          <div className="flex items-center flex-wrap gap-2.5">
            {/* Timeline Filter Select & Direct Custom Button */}
            <div className="flex items-center gap-1">
              <CalendarRange className="w-4 h-4 text-ink-3" />
              <select
                value={timelineFilter}
                onChange={(e) => {
                  const val = e.target.value as TimelineFilterOption;
                  setTimelineFilter(val);
                  if (val === 'Custom') {
                    setIsCalendarModalOpen(true);
                    setIsCustomDateOpen(true);
                  } else {
                    setIsCustomDateOpen(false);
                  }
                }}
                className="bg-transparent! w-auto! text-ink-2 hover:text-ink text-[13px] font-medium pl-1 pr-2 py-1.5 min-h-0! h-8 rounded-lg! border-0! focus:outline-none cursor-pointer transition-colors"
              >
                <option value="All">Any timeline</option>
                <option value="Active">Active Now</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Concluded">Concluded</option>
                <option value="Q2">Q2 2026 (Apr–Jun)</option>
                <option value="Q3">Q3 2026 (Jul–Sep)</option>
                <option value="Custom">Custom Date Range...</option>
              </select>
            </div>

            {/* Progress Filter Select */}
            <div className="flex items-center gap-1">
              <Activity className="w-4 h-4 text-ink-3" />
              <select
                value={progressFilter}
                onChange={(e) => setProgressFilter(e.target.value as ProgressFilterOption)}
                className="bg-transparent! w-auto! text-ink-2 hover:text-ink text-[13px] font-medium pl-1 pr-2 py-1.5 min-h-0! h-8 rounded-lg! border-0! focus:outline-none cursor-pointer transition-colors"
              >
                <option value="All">Any progress</option>
                <option value="NotStarted">0% (Draft)</option>
                <option value="Early">1–25% (Early Stage)</option>
                <option value="InProgress">26–74% (In Flight)</option>
                <option value="Advanced">75–99% (Advanced)</option>
                <option value="Completed">100% (Completed)</option>
              </select>
            </div>

            {/* Reset All Quick Action */}
            {isAnyFilterActive && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-[13px] flex items-center gap-1.5 px-2 py-1.5 min-h-0! h-8 text-brand hover:underline cursor-pointer"
                title="Reset all filters to default"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>

          {/* Right: Sort & Live Count */}
          <div className="flex items-center flex-wrap gap-3 shrink-0">
            {/* Sort Select */}
            <div className="flex items-center gap-1">
              <ArrowUpDown className="w-4 h-4 text-ink-3" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-transparent! w-auto! text-ink-2 hover:text-ink text-[13px] font-medium pl-1 pr-2 py-1.5 min-h-0! h-8 rounded-lg! border-0! focus:outline-none cursor-pointer transition-colors"
              >
                <option value="Default">Default order</option>
                <option value="ProgressDesc">Progress, high to low</option>
                <option value="ProgressAsc">Progress, low to high</option>
                <option value="StartNewest">Newest first</option>
                <option value="StartOldest">Oldest first</option>
                <option value="EndingSoonest">Ending soonest</option>
                <option value="NameAsc">Name A–Z</option>
              </select>
            </div>

            {/* Campaign Counters */}
            <div className="text-[13px] text-ink-3">
              <span className="text-ink font-medium tabular-nums">{filteredCampaigns.length}</span> of {campaigns.length}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Campaigns Table */}
      <div className="border-t border-line-subtle -mx-3 overflow-x-auto">
        {/* Table Header with interactive sort triggers */}
        <div className="min-w-[860px] grid grid-cols-12 gap-4 px-3 py-3.5 text-[11px] uppercase tracking-[0.06em] font-medium text-ink-3 border-b border-line-subtle">
          <div 
            onClick={handleToggleSortName}
            className="col-span-4 flex items-center gap-1.5 cursor-pointer hover:text-ink transition-colors select-none"
          >
            <span>Campaign</span>
            {sortBy === 'NameAsc' && <span className="text-brand">↑</span>}
          </div>

          <div className="col-span-2">Status</div>

          <div 
            onClick={handleToggleSortTimeline}
            className="col-span-2 flex items-center gap-1.5 cursor-pointer hover:text-ink transition-colors select-none"
          >
            <span>Timeline</span>
            {sortBy === 'StartNewest' && <span className="text-brand">↓</span>}
            {sortBy === 'StartOldest' && <span className="text-brand">↑</span>}
            {sortBy === 'EndingSoonest' && <span className="text-brand">→</span>}
            {sortBy !== 'StartNewest' && sortBy !== 'StartOldest' && sortBy !== 'EndingSoonest' && (
              <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
            )}
          </div>

          <div 
            onClick={handleToggleSortProgress}
            className="col-span-2 flex items-center gap-1.5 cursor-pointer hover:text-ink transition-colors select-none"
          >
            <span>Progress</span>
            {sortBy === 'ProgressDesc' && <span className="text-brand">↓</span>}
            {sortBy === 'ProgressAsc' && <span className="text-brand">↑</span>}
            {sortBy !== 'ProgressDesc' && sortBy !== 'ProgressAsc' && (
              <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
            )}
          </div>

          <div className="col-span-2 text-right">Owner</div>
        </div>

        {/* Campaign Rows */}
        {filteredCampaigns.length === 0 ? (
          <div className="py-16 text-center text-xs font-light space-y-3">
            <div className={`font-display font-semibold text-lg ${'text-ink'}`}>No campaigns match the current criteria</div>
            <p className={`max-w-md mx-auto text-[12px]  ${'text-ink-3'}`}>
              Try adjusting your timeline window, progress threshold, or status filter to reveal campaigns.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className={`mt-2 inline-flex items-center space-x-1.5 px-4 py-2 border text-xs  uppercase tracking-wider rounded-[8px] transition-colors cursor-pointer ${
                'border-line text-ink hover:bg-surface-hover'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset All Filters</span>
            </button>
          </div>
        ) : (
          paginatedCampaigns.map(campaign => {
            const timelineState = getCampaignTimelineState(campaign);
            
            // Progress stage label
            let progressStage = 'Kickoff';
            if (campaign.progress === 100) progressStage = 'Complete';
            else if (campaign.progress >= 75) progressStage = 'Advanced';
            else if (campaign.progress >= 26) progressStage = 'In Flight';
            else if (campaign.progress > 0) progressStage = 'Early';

            const stateText = timelineState === 'active' ? 'Active now' : timelineState === 'upcoming' ? 'Upcoming' : 'Concluded';
            const stateTone = timelineState === 'active' ? 'text-ok' : timelineState === 'upcoming' ? 'text-info' : 'text-ink-3';
            const statusDot = campaign.status === 'Active' ? 'bg-ok' : campaign.status === 'Planning' || campaign.status === 'Scheduled' ? 'bg-brand' : campaign.status === 'Draft' ? 'bg-warn' : 'bg-ink-3';

            return (
              <div 
                key={campaign.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectCampaignForBlueprint(campaign)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSelectCampaignForBlueprint(campaign); }}
                className="min-w-[860px] grid grid-cols-12 gap-4 px-3 py-5 items-center border-b border-line-subtle transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none group cursor-pointer"
              >
                {/* Campaign */}
                <div className="col-span-4 min-w-0">
                  <h4 className="text-[14px] font-semibold text-ink m-0 truncate">{campaign.name}</h4>
                  <p className="text-[13px] text-ink-3 mt-1 mb-0 truncate">
                    {campaign.objective}
                  </p>
                  <span className="text-[12px] text-ink-3 block mt-1 truncate">{campaign.channel}</span>
                </div>

                {/* Status */}
                <div className="col-span-2">
                  <span className="inline-flex items-center gap-2 text-[13px] text-ink-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${statusDot}`} />
                    {campaign.status}
                  </span>
                </div>

                {/* Timeline */}
                <div className="col-span-2 text-[13px]">
                  <div className="text-ink">{campaign.startDate}</div>
                  <div className="text-[12px] mt-1 text-ink-3">
                    to {campaign.endDate || 'Ongoing'} · <span className={stateTone}>{stateText}</span>
                  </div>
                </div>

                {/* Progress */}
                <div className="col-span-2 pr-4">
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-1 bg-surface-raised overflow-hidden rounded-full">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${campaign.progress === 100 ? 'bg-ok' : campaign.progress >= 25 ? 'bg-brand' : 'bg-ink-3'}`}
                        style={{ width: `${campaign.progress}%` }}
                      />
                    </div>
                    <span className="text-[13px] font-semibold text-ink tabular-nums w-9 text-right">{campaign.progress}%</span>
                  </div>
                  <span className="text-[12px] text-ink-3 block mt-1">{progressStage}</span>
                </div>

                {/* Owner */}
                <div className="col-span-2 text-right text-[13px] text-ink-2 relative">
                  <span className="block truncate group-hover:opacity-0 transition-opacity">{campaign.owner}</span>
                  <ArrowRight className="w-4 h-4 text-brand absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
                </div>
              </div>
            );
          })
        )}

        {/* Pagination Footer */}
        {filteredCampaigns.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalItems={filteredCampaigns.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[3, 5, 10, 20]}
            itemName="campaigns"
          />
        )}
      </div>

      {/* Date Range & Sort Calendar Popover Dropdown */}
      <DateRangeCalendarModal
        isOpen={isCalendarModalOpen}
        anchorId="campaigns-custom-btn"
        title="Decide Campaign Timeline & Sorting"
        subtitle="Click on the calendar to pick start and end dates. Campaigns will be filtered and sorted on that basis."
        initialStartDate={customStartDate}
        initialEndDate={customEndDate}
        initialSortBasis={
          sortBy === 'StartOldest' ? 'oldest' :
          sortBy === 'NameAsc' ? 'alphabetical' :
          sortBy === 'ProgressDesc' ? 'priority' : 'newest'
        }
        onClose={() => setIsCalendarModalOpen(false)}
        onApply={(selection) => {
          setCustomStartDate(selection.startDate);
          setCustomEndDate(selection.endDate);
          setPendingStartDate(selection.startDate);
          setPendingEndDate(selection.endDate);
          setTimelineFilter('Custom');
          if (selection.sortBasis === 'oldest') {
            setSortBy('StartOldest');
          } else if (selection.sortBasis === 'alphabetical') {
            setSortBy('NameAsc');
          } else if (selection.sortBasis === 'priority' || selection.sortBasis === 'value') {
            setSortBy('ProgressDesc');
          } else {
            setSortBy('StartNewest');
          }
          setIsCalendarModalOpen(false);
          setIsCustomDateOpen(false);
        }}
      />
    </div>
  );
}
