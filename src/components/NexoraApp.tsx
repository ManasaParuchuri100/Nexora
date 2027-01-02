import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X } from 'lucide-react';
import { transitionPage, isViewTransitioning } from '../lib/pageTransition';
import { useTheme } from '../context/ThemeContext';
import { 
  NavCategory, 
  SubCategory, 
  Lead, 
  Campaign, 
  TrendingTopic, 
  StatMetric, 
  GeneratedAsset, 
  SocialAccount, 
  ScheduledPost,
  SystemNotification 
} from '../types';

import { 
  INITIAL_METRICS, 
  INITIAL_LEADS, 
  INITIAL_TRENDING_TOPICS, 
  INITIAL_CAMPAIGNS, 
  INITIAL_GENERATED_ASSETS, 
  INITIAL_SOCIAL_ACCOUNTS, 
  INITIAL_SCHEDULED_POSTS,
  INITIAL_NOTIFICATIONS 
} from '../data/mockData';

import AppSidebar from './app/AppSidebar';
import AppTopBar from './app/AppTopBar';
import OverviewView from './app/OverviewView';
import EngageView from './app/EngageView';
import LeadsView from './app/LeadsView';
import CreativeLabView from './app/CreativeLabView';
import SocialHubView from './app/SocialHubView';
import { contentTabFor } from './app/ContentTabs';
import { postDate } from '../data/schedule';
import CampaignsView from './app/CampaignsView';
import AgendaView from './app/AgendaView';
import AnalyticsView from './app/AnalyticsView';
import MarketIntelligenceView from './app/MarketIntelligenceView';
import OnboardingView from './app/OnboardingView';
import { AiPauseSwitch, ApprovalsNotice, ChannelHealthNotice } from './app/inbox/InboxAgentControls';
import OnboardingFlow from './OnboardingFlow';
import { getSetupStatus } from '../data/setup';
import SettingsView from './app/SettingsView';
import AssistantView from './app/AssistantView';
import ActionModals from './app/ActionModals';
import CommandPalette from './app/CommandPalette';
import SettingsModal from './app/SettingsModal';
import LeadIntelligenceWorkspace from './app/leads/LeadIntelligenceWorkspace';
import AgentView from './app/AgentView';
import FindCustomersView from './app/FindCustomersView';
import { UserSession } from './AuthModal';
import { BRAND_NAME } from '../config/brand';
import { setGlobalConversations, useConversations } from '../data/conversations';
import { getFollowUpsForLead, deleteFollowUp, restoreFollowUp, FollowUp, runFollowUpAutomation, setLeadZones, startQuoteFollowUps, cancelAiFollowUps } from '../data/followUps';
import { getLeadStage } from '../lib/pipeline';
import { assertDataIntegrity } from '../lib/pipeline';
import MotionEnhancers from './app/MotionEnhancers';
import { usePersisted } from './app/settings/store';

interface NexoraAppProps {
  initialMode?: 'login' | 'signup' | 'forgot';
  onReturnToLanding: () => void;
  currentUser?: UserSession | null;
  onOpenLogin?: () => void;
  initialFirstRun?: boolean;
}

/** Destinations with local tabs reopen on the tab last used in this session. */
const REMEMBER_TABS: NavCategory[] = ['leads', 'content', 'analytics', 'market', 'settings'];

export default function NexoraApp({
  onReturnToLanding,
  currentUser,
  onOpenLogin,
  initialFirstRun = false
}: NexoraAppProps) {
  // Navigation State (Overview is the top-level default)
  const [activeCategory, setActiveCategory] = useState<NavCategory>('overview');
  const [activeSubCategory, setActiveSubCategory] = useState<SubCategory>('default');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isFirstRun, setIsFirstRun] = useState(initialFirstRun);

  // Application Data States
  const [metrics, setMetrics] = useState<StatMetric[]>(INITIAL_METRICS);
  const [leads, setLeads] = useState<Lead[]>(INITIAL_LEADS);
  // Everything except the Leads page itself works with live (not archived) leads.
  const liveLeads = useMemo(() => leads.filter(l => !l.archived), [leads]);
  // Follow-ups are scheduled in each lead's own time zone, so the engine needs to know them.
  useMemo(() => setLeadZones(leads), [leads]);
  const [trendingTopics, setTrendingTopics] = useState<TrendingTopic[]>(INITIAL_TRENDING_TOPICS);
  // Campaigns, content and scheduled posts are saved in this browser, so they survive a reload.
  const isList = (v: unknown) => Array.isArray(v);
  const [campaigns, setCampaigns] = usePersisted<Campaign[]>('nexora_campaigns_v1', INITIAL_CAMPAIGNS, isList);
  const [savedAssets, setAssets] = usePersisted<GeneratedAsset[]>('nexora_assets_v1', INITIAL_GENERATED_ASSETS, isList);
  const [accounts, setAccounts] = useState<SocialAccount[]>(INITIAL_SOCIAL_ACCOUNTS);
  const [scheduledPosts, setScheduledPosts] = usePersisted<ScheduledPost[]>('nexora_posts_v1', INITIAL_SCHEDULED_POSTS, isList);
  // Content points at its campaign by ID. The name shown is looked up here, so a rename shows everywhere.
  const assets = useMemo(
    () => savedAssets.map(a => {
      const name = a.campaignId ? campaigns.find(c => c.id === a.campaignId)?.name : undefined;
      return a.campaign === name ? a : { ...a, campaign: name };
    }),
    [savedAssets, campaigns],
  );
  // Opens the content creator with this campaign chosen, when arriving from a campaign's page.
  const [presetCampaignId, setPresetCampaignId] = useState<string | undefined>(undefined);
  // The Active Campaigns figure follows the real list instead of a counter that resets on reload.
  const baseCampaignCount = INITIAL_CAMPAIGNS.length;
  const metricsView = useMemo(
    () => metrics.map(m => (m.id === 'campaigns' ? { ...m, value: String(Math.max(0, (parseInt(m.value) || 0) + campaigns.length - baseCampaignCount)) } : m)),
    [metrics, campaigns.length, baseCampaignCount],
  );
  const [notifications, setNotifications] = useState<SystemNotification[]>(INITIAL_NOTIFICATIONS);

  // Interactive Modals State
  const [activeModal, setActiveModal] = useState<'campaign' | 'content' | 'lead' | 'schedule' | 'lead-details' | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDemoWorkspace, setIsDemoWorkspace] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Toast Notification with optional undo action
  const [toastMessage, setToastMessage] = useState<{
    title: string;
    desc: string;
    action?: { label: string; onClick: () => void };
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (
    title: string,
    desc: string,
    action?: { label: string; onClick: () => void },
    duration = 4000
  ) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage({ title, desc, action });
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, duration);
  };

  // Live conversations store for cross-tab sync and integrity checks
  const [conversations] = useConversations();

  useEffect(() => {
    if (import.meta.env.DEV) {
      assertDataIntegrity(leads, conversations);
    }
  }, []);

  // Keyboard shortcut for command palette (⌘K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Sync browser URL with view state (Rule 1: Every page has a URL)
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.replace(/^\//, '');
      const parts = path.split('/');
      const cat = (parts[0] === 'setup' ? 'onboarding' : parts[0] || 'overview') as NavCategory;
      const sub = (parts[1] || (cat === 'overview' ? 'overview' : 'default')) as SubCategory;
      setActiveCategory(cat);
      setActiveSubCategory(sub);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Opening a page by its address (for example /analytics) lands on that page.
  useEffect(() => {
    const parts = window.location.pathname.replace(/^\//, '').split('/');
    const known = ['overview', 'agenda', 'prospecting', 'find-customers', 'inbox', 'leads', 'campaigns', 'content', 'agent', 'market', 'analytics', 'settings', 'setup'];
    if (!parts[0] || !known.includes(parts[0])) return;
    handleSelectNav((parts[0] === 'setup' ? 'onboarding' : parts[0] === 'find-customers' ? 'prospecting' : parts[0]) as NavCategory, (parts[1] || undefined) as SubCategory | undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sidebar: 232px, or a 72px rail. Narrow desktops and tablets start collapsed until a choice is saved.
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('nexora_sidebar_collapsed');
      if (saved === '1' || saved === '0') return saved === '1';
    } catch { /* storage unavailable */ }
    return typeof window !== 'undefined' && window.innerWidth < 1024;
  });
  const toggleSidebar = () =>
    setSidebarCollapsed(prev => {
      try { localStorage.setItem('nexora_sidebar_collapsed', prev ? '0' : '1'); } catch { /* storage unavailable */ }
      return !prev;
    });
  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const workspaceBase = currentUser?.workspace || `${BRAND_NAME} Workspace`;
  const [workspaceChoice, setWorkspaceChoice] = useState<string | null>(null);
  const currentWorkspaceName = workspaceChoice ?? workspaceBase;
  const toggleDemoWorkspace = (val: boolean) => {
    setIsDemoWorkspace(val);
    showToast(val ? 'Demo Workspace Active' : 'Live Workspace', val ? 'Showing simulated sample data.' : 'Switched to live production workspace.');
  };
  // Recomputed on every render, so the sidebar badge follows changes made in Settings or onboarding.
  const setupProgress = getSetupStatus(isFirstRun);
  const lastTab = useRef<Partial<Record<NavCategory, SubCategory>>>({});
  // A move to another section plays the page transition. A move between tabs of the same section does not: the tab glide covers it.
  const handleSelectNav = (category: NavCategory, subCategory?: SubCategory) => {
    if (category !== activeCategory) transitionPage(() => selectNavNow(category, subCategory));
    else selectNavNow(category, subCategory);
  };
  const selectNavNow = (category: NavCategory, subCategory?: SubCategory) => {
    if (activeModal === 'lead-details') setActiveModal(null);

    // Normalization for routes
    let targetCategory: NavCategory = category;
    let targetSub: SubCategory | undefined = subCategory;

    if (category === 'engage') {
      targetCategory = 'inbox';
    } else if (category === 'insights') {
      targetCategory = 'overview';
      targetSub = 'dashboard';
    } else if (category === 'creative-lab') {
      targetCategory = 'content';
      targetSub = subCategory === 'generated-assets' ? 'library' : 'create';
    } else if (category === 'social-hub') {
      targetCategory = 'content';
      targetSub = 'schedule';
    }

    // Default subcategory per main tab. Destinations with local tabs reopen on the last tab used.
    const resolvedSub: SubCategory = targetSub || (REMEMBER_TABS.includes(targetCategory) ? lastTab.current[targetCategory] : undefined) || (
      targetCategory === 'overview'
        ? 'overview'
        : targetCategory === 'inbox'
        ? 'inbox'
        : targetCategory === 'leads'
        ? 'all-leads'
        : targetCategory === 'agent'
        ? 'default'
        : targetCategory === 'content'
        ? 'create'
        : targetCategory === 'campaigns'
        ? 'campaign-list'
        : targetCategory === 'analytics'
        ? 'overview'
        : targetCategory === 'market'
        ? 'recommendations'
        : targetCategory === 'settings'
        ? 'business'
        : 'default'
    );

    // If navigating to lead drawer / page, ensure a lead is selected
    if (resolvedSub === 'lead-page' || resolvedSub === 'lead-details') {
      if (!selectedLead && leads.length > 0) {
        setSelectedLead(leads[0]);
      }
    } else if (targetCategory !== 'leads') {
      setSelectedLead(null);
    }

    if (REMEMBER_TABS.includes(targetCategory) && resolvedSub !== 'lead-page' && resolvedSub !== 'lead-details') {
      lastTab.current[targetCategory] = resolvedSub;
    }
    setActiveCategory(targetCategory);
    setActiveSubCategory(resolvedSub);

    // Sync browser URL history (Rule 1) with safe sandboxed iframe fallback
    try {
      // /onboarding is the standalone sign-up route, so the in-app Onboarding page uses /setup.
      const newPath = `/${targetCategory === 'onboarding' ? 'setup' : targetCategory}${resolvedSub && resolvedSub !== 'default' && resolvedSub !== targetCategory && resolvedSub !== 'overview' ? `/${resolvedSub}` : ''}`;
      if (window.location.pathname !== newPath) {
        window.history.pushState(null, '', newPath);
      }
    } catch {
      // Sandboxed iframes may block history.pushState; state update still succeeds
    }

    try {
      window.scrollTo({ top: 0, behavior: isViewTransitioning() ? 'instant' : 'smooth' });
    } catch {
      // Ignore scroll errors in headless/iframe test runners
    }
  };

  const handleUpdateLead = (updatedLead: Lead) => {
    // Stage changes drive the agent: a quote going out starts the quote follow-ups, and a closed deal stops the chasing.
    const before = leads.find(l => l.id === updatedLead.id);
    if (before) {
      const from = getLeadStage(before);
      const to = getLeadStage(updatedLead);
      if (from !== to) {
        if (to === 'Proposal') {
          const started = startQuoteFollowUps(updatedLead);
          if (started.length) showToast('Quote follow-ups scheduled', `${updatedLead.name}: ${started.length} follow-ups planned, the first on ${new Date(started[0].dueAt).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}.`);
        } else if (to === 'Won' || to === 'Lost') {
          cancelAiFollowUps(updatedLead.id, to === 'Won' ? 'The deal was won, so this follow-up was cancelled.' : 'The lead was marked lost, so this follow-up was cancelled.');
        }
      }
    }
    setLeads(prev => {
      if (!prev.some(l => l.id === updatedLead.id)) {
        return [updatedLead, ...prev];
      }
      return prev.map(l => l.id === updatedLead.id ? updatedLead : l);
    });
  };

  const handleTriggerQuickAction = (action: 'campaign' | 'content' | 'lead' | 'schedule') => {
    setActiveModal(action);
  };

  const handleSelectLead = (lead: Lead) => {
    setLeads(prev => {
      if (!prev.some(l => l.id === lead.id)) {
        return [lead, ...prev];
      }
      return prev;
    });
    setSelectedLead(lead);
    setActiveModal('lead-details');
  };

  // Archive, not delete: the lead, its conversations and its follow-ups all stay and can be restored.
  const handleArchiveLeads = (ids: string[]) => {
    if (!ids.length) return;
    setLeads(prev => prev.map(l => (ids.includes(l.id) ? { ...l, archived: true } : l)));
    showToast(
      'Archived',
      `${ids.length} lead${ids.length > 1 ? 's' : ''} archived. Conversations and follow-ups are kept.`,
      {
        label: 'Undo',
        onClick: () => {
          setLeads(prev => prev.map(l => (ids.includes(l.id) ? { ...l, archived: false } : l)));
          showToast('Restored', `Restored ${ids.length} lead${ids.length > 1 ? 's' : ''}.`);
        }
      },
      8000
    );
  };

  const handleRestoreLeads = (ids: string[]) => {
    if (!ids.length) return;
    setLeads(prev => prev.map(l => (ids.includes(l.id) ? { ...l, archived: false } : l)));
    showToast('Restored', `Restored ${ids.length} lead${ids.length > 1 ? 's' : ''}.`);
  };

  // Permanent removal is only offered from the Archived view.
  const handlePurgeLeads = (ids: string[]) => {
    if (!ids.length) return;
    const deletedLeadsList = leads.filter(l => ids.includes(l.id));
    const deletedConvosList = conversations.filter(c => ids.includes(c.id) || (c.leadReferenceId && ids.includes(c.leadReferenceId)));
    const deletedTasksList = ids.flatMap(id => getFollowUpsForLead(id));
    setLeads(prev => prev.filter(l => !ids.includes(l.id)));
    setGlobalConversations(prev => prev.filter(c => !ids.includes(c.id) && (!c.leadReferenceId || !ids.includes(c.leadReferenceId))));
    ids.forEach(id => { getFollowUpsForLead(id).forEach(task => deleteFollowUp(task.id)); });
    showToast(
      'Deleted permanently',
      `Removed ${ids.length} lead${ids.length > 1 ? 's' : ''}.`,
      {
        label: 'Undo',
        onClick: () => {
          setLeads(prev => [...deletedLeadsList, ...prev]);
          setGlobalConversations(prev => [...deletedConvosList, ...prev]);
          deletedTasksList.forEach(t => restoreFollowUp(t));
          showToast('Restored', `Restored ${ids.length} lead${ids.length > 1 ? 's' : ''}.`);
        }
      },
      8000
    );
  };

  const [inboxFocusLead, setInboxFocusLead] = useState<Lead | null>(null);
  const handleNavigateInbox = (lead: Lead) => {
    setInboxFocusLead(lead);
    handleSelectNav('inbox', 'inbox');
  };

  const handleAddLead = (newLead: Lead) => {
    setLeads([newLead, ...leads]);
    setMetrics(metrics.map(m => m.id === 'leads' ? { ...m, value: (parseInt(m.value) + 1).toString() } : m));
    showToast('Lead Created', `Added ${newLead.name} (${newLead.company}) to pipeline.`);
  };

  const handleAddCampaign = (newCamp: Campaign) => {
    setCampaigns([newCamp, ...campaigns]);
    showToast('Campaign Launched', `"${newCamp.name}" has been created.`);
  };

  const handleDeleteCampaign = (id: string) => {
    const index = campaigns.findIndex(c => c.id === id);
    if (index < 0) return;
    const camp = campaigns[index];
    const assetIds = savedAssets.filter(a => a.campaignId === id).map(a => a.id);
    const postIds = scheduledPosts.filter(p => p.campaignId === id).map(p => p.id);
    setCampaigns(prev => prev.filter(c => c.id !== id));
    // The content stays. It just stops pointing at a campaign that no longer exists.
    setAssets(prev => prev.map(a => (a.campaignId === id ? { ...a, campaignId: undefined } : a)));
    setScheduledPosts(prev => prev.map(p => (p.campaignId === id ? { ...p, campaignId: undefined } : p)));
    const kept = assetIds.length + postIds.length;
    showToast(
      'Campaign deleted',
      kept ? `"${camp.name}" was deleted. Its ${kept} content item${kept > 1 ? 's were' : ' was'} kept and unlinked.` : `"${camp.name}" was deleted.`,
      {
        label: 'Undo',
        onClick: () => {
          setCampaigns(prev => (prev.some(c => c.id === id) ? prev : [...prev.slice(0, index), camp, ...prev.slice(index)]));
          setAssets(prev => prev.map(a => (assetIds.includes(a.id) ? { ...a, campaignId: id } : a)));
          setScheduledPosts(prev => prev.map(p => (postIds.includes(p.id) ? { ...p, campaignId: id } : p)));
        },
      },
      8000,
    );
  };

  const handleAddAsset = (newAsset: GeneratedAsset) => {
    setAssets([newAsset, ...savedAssets]);
    showToast('Asset Saved', `"${newAsset.title}" added to your content library.`);
  };

  const handleAddScheduledPost = (newPost: ScheduledPost) => {
    const at = newPost.scheduledAt ? undefined : postDate(newPost);
    setScheduledPosts(prev => [at ? { ...newPost, scheduledAt: at.toISOString() } : newPost, ...prev]);
    showToast('Broadcast Scheduled', `Queued for release across ${newPost.platforms.join(', ')} at ${newPost.scheduledTime}.`);
  };

  const handleDeleteScheduledPost = (id: string) => {
    setScheduledPosts(prev => prev.filter(p => p.id !== id));
    showToast('Broadcast Removed', 'The scheduled broadcast has been canceled and removed from the calendar.');
  };

  const handleUpdateScheduledPost = (updated: ScheduledPost) => {
    setScheduledPosts(prev => prev.map(p => p.id === updated.id ? updated : p));
  };

  // Follow-up engine tick: sends approved AI follow-ups that have fallen due
  // (skipping human-handled leads) and chains the next attempt.
  const leadsRef = useRef(leads);
  leadsRef.current = leads;
  useEffect(() => {
    const tick = () => {
      const sent = runFollowUpAutomation(id => {
        const l = leadsRef.current.find(x => x.id === id);
        if (!l) return undefined;
        const temp = l.temperatureOverride || l.temperature || (l.score >= 80 ? 'HOT' : l.score >= 50 ? 'WARM' : 'COLD');
        return {
          handlingMode: l.handlingMode,
          temperature: temp,
          firstName: l.name.replace(/^(Dr\.|Mr\.|Ms\.|Mrs\.)\s+/i, '').split(/\s+/)[0],
        };
      });
      if (sent.length) {
        showToast(
          'Engagement Agent sent follow-ups',
          sent.length === 1
            ? `"${sent[0].title}" was sent. The next attempt is scheduled if there's no reply.`
            : `${sent.length} approved follow-ups were sent. Next attempts are scheduled if there's no reply.`
        );
      }
    };
    const first = setTimeout(tick, 1500);
    const timer = setInterval(tick, 30000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { theme } = useTheme();
  const isLight = theme === 'light';
  const isInbox = activeCategory === 'inbox' || activeCategory === 'engage';

  return (
    <div className={`bg-canvas text-ink font-sans relative ${
      isInbox ? 'h-svh overflow-hidden flex flex-col' : 'min-h-svh'
    }`}>
      <MotionEnhancers />
      {/* Fixed Left Sidebar Navigation (10-item spec) */}
      <AppSidebar
        activeCategory={activeCategory}
        activeSubCategory={activeSubCategory}
        onSelectNav={handleSelectNav}
        onLogout={onReturnToLanding}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        isDemoWorkspace={isDemoWorkspace}
        onOpenHelp={() => setIsHelpOpen(true)}
        userName={currentUser?.name || 'Alex'}
        userRole={currentUser?.role || 'Owner'}
        workspaceName={currentWorkspaceName}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={toggleSidebar}
        setupProgress={setupProgress}
      />

      {/* Main Workspace Frame */}
      {(() => {
        return (
          <div className={`${sidebarCollapsed ? 'md:pl-[72px]' : 'md:pl-[248px]'} flex flex-col ${isInbox ? 'h-full flex-1 min-h-0 overflow-hidden' : 'min-h-svh'}`}>
            {/* Top Navigation Bar with Dynamic Breadcrumb */}
            <AppTopBar
              workspaceName={currentWorkspaceName}
              workspaceBaseName={workspaceBase}
              onSelectWorkspace={name => { setWorkspaceChoice(name); showToast('Workspace switched', `Now viewing ${name}.`); }}
              isDemoWorkspace={isDemoWorkspace}
              onToggleDemoWorkspace={toggleDemoWorkspace}
              activeCategory={activeCategory}
              activeSubCategory={activeSubCategory}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onLogout={onReturnToLanding}
              onOpenQuickSearch={() => setIsSearchOpen(true)}
              onSelectNav={handleSelectNav}
              onOpenProfileDrawer={() => setIsProfileOpen(true)}
              onOpenLogin={onOpenLogin}
              currentUser={currentUser}
              currentRecordTitle={selectedLead ? selectedLead.company || selectedLead.name : undefined}
              onTriggerNew={(type) => {
                if (type === 'lead') setActiveModal('lead');
                else if (type === 'post') setActiveModal('schedule');
                else if (type === 'content') handleSelectNav('content', 'create');
                else if (type === 'campaign') handleSelectNav('campaigns', 'create-campaign');
              }}
            />

            {/* Dynamic Main Workspace Content (Constant navigation & page views) */}
            <main className={`flex-1 w-full flex flex-col relative ${isInbox ? 'min-h-0 overflow-hidden' : 'min-h-[calc(100svh-65px)]'}`}>
              
              <div className={
                isInbox
                  ? "max-w-[1430px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-5 pb-4 lg:pb-5 flex-1 min-h-0 flex flex-col overflow-y-auto"
                  : "max-w-[1430px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 lg:pt-6 pb-24"
              }>
            {/* 1. OVERVIEW */}
            {activeCategory === 'overview' && (
              <OverviewView
                metrics={metricsView}
                leads={liveLeads}
                campaigns={campaigns}
                trendingTopics={trendingTopics}
                onNavigate={handleSelectNav}
                onSelectLead={handleSelectLead}
                onTriggerQuickAction={handleTriggerQuickAction}
                isFirstRun={isFirstRun}
                userName={currentUser?.name}
                onNotify={showToast}
              />
            )}

            {/* 2. INBOX (Views, Conversation) */}
            {(activeCategory === 'inbox' || activeCategory === 'engage') && (
              <>
              <div className="shrink-0 flex items-center justify-between gap-4 mb-3">
                <div className="min-w-0 flex items-baseline gap-3 flex-wrap">
                  <h1 className="text-[22px] leading-[1.25] font-semibold tracking-[-0.02em] text-ink m-0">Inbox</h1>
                  <p className="text-[13px] text-ink-3 m-0 hidden sm:block">One conversation, one lead record, one clear owner.</p>
                </div>
                <div className="flex items-center gap-4">
                  <AiPauseSwitch onNotify={showToast} />
                  <button type="button" className="nx-btn sm" onClick={() => handleSelectNav('settings', 'channels')}>
                    Manage channels
                  </button>
                </div>
              </div>
              <ChannelHealthNotice onReconnect={() => handleSelectNav('settings', 'channels')} />
              <ApprovalsNotice onReview={() => handleSelectNav('agent', 'activity')} />
              <EngageView
                activeSubCategory={activeSubCategory}
                leads={liveLeads}
                onNavigateSub={(sub) => handleSelectNav('inbox', sub)}
                onSelectLead={handleSelectLead}
                onNotify={showToast}
                isFirstRun={isFirstRun}
                onNavigateSettings={() => handleSelectNav('settings', 'channels')}
                focusLead={inboxFocusLead}
                onFocusHandled={() => setInboxFocusLead(null)}
              />
              </>
            )}

            {/* 3. LEADS (All Leads table, Pipeline board, Follow-ups) */}
            {activeCategory === 'leads' && (
              <LeadsView
                activeSubCategory={activeSubCategory}
                leads={leads}
                selectedLead={selectedLead}
                onNavigateSub={(sub) => handleSelectNav('leads', sub)}
                onSelectLead={handleSelectLead}
                onAddLeadModal={() => setActiveModal('lead')}
                onUpdateLead={handleUpdateLead}
                onDeleteLeads={handleArchiveLeads}
                onRestoreLeads={handleRestoreLeads}
                onPurgeLeads={handlePurgeLeads}
                onNavigateInbox={handleNavigateInbox}
                onNavigateTo={handleSelectNav}
                onNotify={showToast}
                isFirstRun={isFirstRun}
              />
            )}

            {activeCategory === 'agenda' && (
              <AgendaView leads={liveLeads} scheduledPosts={scheduledPosts} campaigns={campaigns} onNavigate={handleSelectNav} />
            )}

            {activeCategory === 'prospecting' && <FindCustomersView onNavigate={handleSelectNav} onNotify={showToast} />}

            {/* Engagement Agent */}
            {activeCategory === 'agent' && (
              <AgentView onNavigate={handleSelectNav} onNotify={showToast} initialTab={activeSubCategory} leads={liveLeads} />
            )}

            {/* 4. CONTENT (Create, Schedule, Library) */}
            {activeCategory === 'content' && (
              <>
                {(activeSubCategory === 'create' || activeSubCategory === 'ai-content') && (
                  <CreativeLabView
                    activeSubCategory="create"
                    assets={assets}
                    onNavigateSub={(sub) => handleSelectNav('content', sub)}
                    onGenerateSuccess={handleAddAsset}
                    campaigns={campaigns}
                    onSchedulePost={handleAddScheduledPost}
                    presetCampaignId={presetCampaignId}
                    onPresetCampaignUsed={() => setPresetCampaignId(undefined)}
                    onUpdateAsset={(id, patch) => setAssets(prev => prev.map(a => (a.id === id ? { ...a, ...patch } : a)))}
                  />
                )}

                {contentTabFor(activeSubCategory) === 'schedule' && (
                  <SocialHubView
                    activeSubCategory="calendar"
                    accounts={accounts}
                    scheduledPosts={scheduledPosts}
                    onNavigateSub={(sub) => handleSelectNav('content', sub)}
                    campaigns={campaigns}
                    onSchedulePostSuccess={() => showToast('Broadcast Queued', 'Queued for release.')}
                    onAddScheduledPost={handleAddScheduledPost}
                    onDeleteScheduledPost={handleDeleteScheduledPost}
                    onUpdateScheduledPost={handleUpdateScheduledPost}
                    isFirstRun={isFirstRun}
                    libraryCount={assets.length}
                  />
                )}

                {(activeSubCategory === 'library' || activeSubCategory === 'content-library' || activeSubCategory === 'generated-assets') && (
                  <CreativeLabView
                    activeSubCategory="generated-assets"
                    assets={assets}
                    onNavigateSub={(sub) => handleSelectNav('content', sub)}
                    onGenerateSuccess={handleAddAsset}
                    campaigns={campaigns}
                    onSchedulePost={handleAddScheduledPost}
                    presetCampaignId={presetCampaignId}
                    onPresetCampaignUsed={() => setPresetCampaignId(undefined)}
                    onUpdateAsset={(id, patch) => setAssets(prev => prev.map(a => (a.id === id ? { ...a, ...patch } : a)))}
                  />
                )}
              </>
            )}

            {/* 5. CAMPAIGNS (Campaigns, Create Campaign, Campaign Performance) */}
            {activeCategory === 'campaigns' && (
              <CampaignsView
                campaigns={campaigns}
                activeSubCategory={activeSubCategory}
                onAddCampaign={handleAddCampaign}
                onUpdateCampaign={(updated) => {
                  setCampaigns(campaigns.map(c => c.id === updated.id ? updated : c));
                }}
                onNavigateToModule={(cat, sub) => handleSelectNav(cat as NavCategory, (sub as SubCategory) || 'overview')}
                isFirstRun={isFirstRun}
                assets={assets}
                scheduledPosts={scheduledPosts}
                onCreateContentFor={(campaignId) => { setPresetCampaignId(campaignId); handleSelectNav('content', 'create'); }}
                onDeleteCampaign={handleDeleteCampaign}
              />
            )}

            {/* 6. ANALYTICS (Overview, Lead Analytics, Channel Performance) */}
            {activeCategory === 'analytics' && (
              <AnalyticsView
                activeSubCategory={activeSubCategory}
                onNavigateSub={(sub) => handleSelectNav('analytics', sub)}
                metrics={metricsView}
                isFirstRun={isFirstRun}
                onNavigateTo={handleSelectNav}
                onNotify={showToast}
                leads={liveLeads}
              />
            )}

            {activeCategory === 'onboarding' && (
              <OnboardingView
                isFirstRun={isFirstRun}
                onNavigateTo={handleSelectNav}
                onStartSetup={() => setIsSetupOpen(true)}
                onNotify={showToast}
              />
            )}

            {activeCategory === 'market' && (
              <MarketIntelligenceView
                activeSubCategory={activeSubCategory}
                onNavigateSub={(sub) => handleSelectNav('market', sub)}
                onNavigateTo={handleSelectNav}
                onNotify={showToast}
                isFirstRun={isFirstRun}
              />
            )}

            {/* 7. SETTINGS (Business Profile, Channels, AI & Automation, Team & Access) */}
            {activeCategory === 'settings' && (
              <SettingsView
                activeSubCategory={activeSubCategory}
                onNavigateSub={(sub) => handleSelectNav('settings', sub)}
                onNotify={showToast}
              />
            )}

            {/* Legacy Assistant View if selected */}
            {activeCategory === 'assistant' && (
              <AssistantView
                metrics={metricsView}
                leads={leads}
                campaigns={campaigns}
                onTriggerQuickAction={handleTriggerQuickAction}
              />
            )}

            {!isInbox && (
              <div className="nx-footerhint flex items-center gap-2 flex-wrap">
                <span>{`TECAVY ${BRAND_NAME.toUpperCase()}`}, {isFirstRun ? 'First-run workspace' : 'Sample workspace data'}</span>
                {import.meta.env.DEV && (
                  <>
                    <button
                      type="button"
                      id="toggle-first-run-mode-btn"
                      onClick={() => {
                        const nextState = !isFirstRun;
                        setIsFirstRun(nextState);
                        showToast(
                          nextState ? 'First-run mode' : 'Demo mode',
                          nextState ? 'Displaying initial empty state views.' : 'Loaded sample leads, metrics, and conversations.'
                        );
                      }}
                      className="min-h-0! underline underline-offset-2 hover:text-brand cursor-pointer"
                    >
                      {isFirstRun ? 'Show demo data' : 'View empty states'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Lead Intelligence Workspace Drawer (Slide-over keeps main view & navigation constant!) */}
          {selectedLead && (
            <LeadIntelligenceWorkspace
              key={selectedLead.id}
              lead={selectedLead}
              onClose={() => {
                setSelectedLead(null);
                if (activeModal === 'lead-details') setActiveModal(null);
              }}
              onUpdateLead={(updated) => {
                handleUpdateLead(updated);
                setSelectedLead(updated);
              }}
              onNavigate={(category, sub) => {
                setSelectedLead(null);
                handleSelectNav(category, sub);
              }}
              onNotify={showToast}
            />
          )}
        </main>
      </div>
        );
      })()}

      {/* Interactive Action Modals */}
      <ActionModals
        activeModal={activeModal === 'lead-details' ? null : activeModal}
        selectedLead={selectedLead}
        onClose={() => { setActiveModal(null); setSelectedLead(null); }}
        onAddLead={handleAddLead}
        onAddCampaign={handleAddCampaign}
        onNotify={showToast}
        onAddScheduledPost={handleAddScheduledPost}
        campaigns={campaigns}
      />

      {/* Command Palette (Quick Search ⌘K) */}
      {isSetupOpen && (
        <OnboardingFlow
          isOpen
          mode="setup"
          prefillSample={!isFirstRun}
          userName={currentUser?.name}
          userEmail={currentUser?.email}
          onClose={() => setIsSetupOpen(false)}
          onOpenLogin={() => setIsSetupOpen(false)}
          onComplete={() => {
            setIsSetupOpen(false);
            showToast('Setup saved', 'Nexora is active. You can change any answer later in Settings.');
          }}
        />
      )}

      <CommandPalette
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectNav={handleSelectNav}
        onTriggerQuickAction={handleTriggerQuickAction}
      />

      {/* Workspace Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onNotify={showToast}
      />

      {/* Help Panel Drawer */}
      {isHelpOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end animate-fadeIn">
          <div className="fixed inset-0 bg-overlay backdrop-blur-[2px] animate-fadeIn" onClick={() => setIsHelpOpen(false)} />
          <div className="relative w-full max-w-[500px] bg-surface border-l border-line h-full p-7 shadow-modal z-10 flex flex-col justify-between text-ink animate-fadeIn">
            <div className="space-y-6">
              <div className="flex items-start justify-between">
                <div>
                  <div className="eyebrow">Support</div>
                  <h2 className="text-[22px] font-extrabold tracking-tight mt-1.5">Help & documentation</h2>
                </div>
                <button type="button" onClick={() => setIsHelpOpen(false)} aria-label="Close help" className="w-9 h-9 min-h-9! grid place-items-center rounded-[8px]! border border-line text-ink-2 hover:bg-surface-hover cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="divide-y divide-line">
                {[
                  [`${BRAND_NAME} architecture`, 'Learn how WhatsApp qualifiers and human escalation work together in one loop.'],
                  ['Keyboard shortcuts', 'Press ⌘K for search, L for a new lead, P for a post, C for content, M for a campaign.'],
                  ['Support', 'Email support@tecavy.io, WhatsApp +91 98201 44820'],
                ].map(([title, desc]) => (
                  <div key={title} className="py-4 first:pt-0">
                    <h3 className="text-[14px] font-bold text-ink">{title}</h3>
                    <p className="text-xs text-ink-3 mt-1 leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsHelpOpen(false)}
              className="w-full h-10 min-h-10! rounded-[8px]! border border-line bg-surface text-ink-2 font-semibold hover:bg-surface-hover cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Profile Drawer */}
      {isProfileOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end animate-fadeIn">
          <div className="fixed inset-0 bg-overlay backdrop-blur-[2px] animate-fadeIn" onClick={() => setIsProfileOpen(false)} />
          <div className="relative w-full max-w-[500px] bg-surface border-l border-line h-full p-7 shadow-modal z-10 flex flex-col justify-between text-ink animate-fadeIn">
            <div className="space-y-6">
              <div className="flex items-start justify-between">
                <div>
                  <div className="eyebrow">Account</div>
                  <h2 className="text-[22px] font-extrabold tracking-tight mt-1.5">Your profile</h2>
                </div>
                <button type="button" onClick={() => setIsProfileOpen(false)} aria-label="Close profile" className="w-9 h-9 min-h-9! grid place-items-center rounded-[8px]! border border-line text-ink-2 hover:bg-surface-hover cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-[12px] font-bold text-ink-3 block mb-1.5">Name</label>
                  <input type="text" defaultValue="Aryan Mehta" className="w-full px-3 py-2.5 text-ink" />
                </div>
                <div>
                  <label className="text-[12px] font-bold text-ink-3 block mb-1.5">Email</label>
                  <input type="email" defaultValue="you@acme.com" className="w-full px-3 py-2.5 text-ink" />
                </div>
                <div className="flex items-center justify-between py-3 border-t border-line">
                  <span className="text-xs text-ink-3">Role</span>
                  <span className="text-xs font-bold text-ink">Workspace owner</span>
                </div>
                <div className="flex items-center justify-between py-3 border-t border-line">
                  <span className="text-xs text-ink-3">Notifications</span>
                  <span className="text-xs font-bold text-ink">Instant alerts for human handoffs</span>
                </div>
              </div>
            </div>
            <div className="flex gap-2.5 justify-end">
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="h-10 min-h-10! px-4 rounded-[8px]! border border-line bg-surface text-ink-2 font-semibold hover:bg-surface-hover cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen(false);
                  showToast('Profile saved', 'Account details updated successfully.');
                }}
                className="h-10 min-h-10! px-4 rounded-[8px]! bg-brand text-on-brand font-semibold hover:bg-brand-hover cursor-pointer"
              >
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating System Toast (positioned top-right to avoid covering bottom-right action buttons) */}
      {toastMessage && (
        <div className="nx-toast fixed top-5 right-5 sm:right-6 z-[80] shadow-pop px-[18px] py-3.5 max-w-sm animate-fadeIn rounded-[10px] flex items-start justify-between gap-3" role="status">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold mb-0.5 nx-toast-title">
              {toastMessage.title}
            </p>
            <p className="text-xs leading-relaxed nx-toast-desc">
              {toastMessage.desc}
            </p>
            {toastMessage.action && (
              <button
                type="button"
                onClick={() => {
                  toastMessage.action?.onClick();
                  if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
                  setToastMessage(null);
                }}
                className="mt-2 min-h-0! text-xs font-semibold nx-toast-action hover:underline cursor-pointer"
              >
                {toastMessage.action.label}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
              setToastMessage(null);
            }}
            className="min-h-0! nx-toast-desc hover:opacity-100 opacity-70 transition-opacity cursor-pointer p-0.5 shrink-0"
            title="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
