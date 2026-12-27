import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Search, 
  Send, 
  Paperclip, 
  AlertTriangle, 
  Bot, 
  UserCheck, 
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  Check, 
  CheckCheck,
  Calendar, 
  Clock, 
  MessageSquare,
  Sparkles,
  Phone,
  Building2,
  MapPin,
  CheckCircle2,
  PanelRight,
  X,
  FileText,
  Filter,
  Share2,
  Globe,
  Mail,
  ArrowRight
} from 'lucide-react';
import { Lead, SubCategory } from '../../types';
import { ConversationItem, useConversations, handlerOf } from '../../data/conversations';
import { proposedReplyFor } from '../../lib/inboxSafety';
import { useFollowUps, getBucket, formatDue, customCallTitle } from '../../data/followUps';
import { FollowUpModals, AnyFollowUpModal, CallChip } from './followups/FollowUpKit';
import { BRAND_NAME } from '../../config/brand';
import { 
  Button, 
  Badge, 
  SegmentedControl, 
  Avatar, 
  ProgressBar, 
  EmptyState 
} from '../ui';

interface EngageViewProps {
  activeSubCategory: SubCategory;
  leads: Lead[];
  onNavigateSub: (sub: SubCategory) => void;
  onSelectLead?: (lead: Lead) => void;
  onNotify?: (title: string, desc: string, action?: { label: string; onClick: () => void }) => void;
  isFirstRun?: boolean;
  onNavigateSettings?: () => void;
  /** The lead whose conversation to open, when arriving from the Leads page. */
  focusLead?: Lead | null;
  onFocusHandled?: () => void;
}

export type InboxFilterTab = 'needs_you' | 'all' | 'ai_handling' | 'closed';
export type ChannelFilter = 'All' | 'WhatsApp' | 'Instagram' | 'LinkedIn' | 'Website';
export type SortOption = 'newest' | 'oldest_waiting' | 'score';
export type InboxSpecialFilter = 'all' | 'overdue-followups' | 'asked-pricing' | 'ready-to-book' | 'waiting-human';

function getChannelIcon(channel: ConversationItem['channel']) {
  switch (channel) {
    case 'WhatsApp':
      return Phone;
    case 'Instagram':
      return Share2;
    case 'LinkedIn':
      return Building2;
    case 'Website':
    default:
      return Globe;
  }
}

function getMessageDateGroup(timeStr: string): string {
  const lower = timeStr.toLowerCase();
  if (lower.includes('yesterday')) return 'Yesterday';
  if (lower.includes('friday')) return 'Friday';
  if (lower.includes('oct 14') || lower.includes('oct 15')) return 'Oct 14, 2026';
  return 'Today';
}

const STAGES = ['New', 'Contacted', 'Engaged', 'Qualified', 'Proposal', 'Won', 'Lost'];
const TEAM_MEMBERS = ['Rahul — Sales', 'Sarah — Solutions', 'Priya — AE', 'You'];

export default function EngageView({
  activeSubCategory,
  leads,
  onNavigateSub,
  onSelectLead,
  onNotify,
  isFirstRun = false,
  onNavigateSettings,
  focusLead,
  onFocusHandled
}: EngageViewProps) {
  const [conversations, setConversations] = useConversations();
  const followUps = useFollowUps();

  const overdueLeadIds = useMemo(() => {
    const set = new Set<string>();
    const now = new Date();
    for (const t of followUps) {
      if (getBucket(t, now) === 'overdue') {
        set.add(t.leadId);
      }
    }
    return set;
  }, [followUps]);

  // Special intent filter state synced with activeSubCategory from Overview
  const [specialFilter, setSpecialFilter] = useState<InboxSpecialFilter>(() => {
    if (activeSubCategory === 'overdue-followups' || activeSubCategory === 'follow-ups') return 'overdue-followups';
    if (activeSubCategory === 'asked-pricing' || activeSubCategory === 'pricing') return 'asked-pricing';
    if (activeSubCategory === 'ready-to-book' || activeSubCategory === 'book-call') return 'ready-to-book';
    if (activeSubCategory === 'waiting-human' || activeSubCategory === 'human-handoff') return 'waiting-human';
    return 'all';
  });

  // Filter tabs
  const [activeTab, setActiveTab] = useState<InboxFilterTab>('needs_you');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('All');
  const [showFilterPopover, setShowFilterPopover] = useState(false);
  const filterPopoverRef = useRef<HTMLDivElement>(null);

  // Selected conversation
  const [selectedConvoId, setSelectedConvoId] = useState<string>('convo-rahul');
  const [showLeadPanel, setShowLeadPanel] = useState(() => typeof window === 'undefined' || window.innerWidth >= 1536);

  // Composer states
  const [replyInput, setReplyInput] = useState('');
  const [composerMode, setComposerMode] = useState<'reply' | 'note'>('reply');
  // The composer can fold down to one line so short screens keep room for the conversation.
  const [bannerOpen, setBannerOpen] = useState(() => typeof window === 'undefined' || window.innerHeight >= 760);
  const [composerOpen, setComposerOpen] = useState(() => typeof window === 'undefined' || window.innerHeight >= 760);
  const [attachedFiles, setAttachedFiles] = useState<Array<{ name: string; size: string }>>([]);

  // Menus
  const [showAssignMenu, setShowAssignMenu] = useState(false);
  const [showSnoozeMenu, setShowSnoozeMenu] = useState(false);

  // Mobile initial view MUST be 'list', not 'chat'
  const [mobileView, setMobileView] = useState<'list' | 'chat' | 'details'>('list');

  // Close filter popover on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(event.target as Node)) {
        setShowFilterPopover(false);
      }
    }
    if (showFilterPopover) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showFilterPopover]);

  // Sync specialFilter whenever activeSubCategory changes
  useEffect(() => {
    if (activeSubCategory === 'overdue-followups' || activeSubCategory === 'follow-ups') {
      setSpecialFilter('overdue-followups');
    } else if (activeSubCategory === 'asked-pricing' || activeSubCategory === 'pricing') {
      setSpecialFilter('asked-pricing');
    } else if (activeSubCategory === 'ready-to-book' || activeSubCategory === 'book-call') {
      setSpecialFilter('ready-to-book');
    } else if (activeSubCategory === 'waiting-human' || activeSubCategory === 'human-handoff') {
      setSpecialFilter('waiting-human');
    }
  }, [activeSubCategory]);

  // Tab counts
  const tabCounts = useMemo(() => {
    const active = conversations.filter(c => c.status !== 'closed');
    return {
      needs_you: active.filter(c => c.status === 'needs_you').length,
      all: active.length,
      ai_handling: conversations.filter(c => c.status === 'ai_handling').length,
      closed: conversations.filter(c => c.status === 'closed').length
    };
  }, [conversations]);

  // Filtered & Sorted conversations
  const filteredConversations = useMemo(() => {
    return conversations.filter(c => {
      // 1. Tab filter
      if (activeTab === 'needs_you') {
        if (c.status !== 'needs_you') return false;
      } else if (activeTab === 'ai_handling') {
        if (c.status !== 'ai_handling') return false;
      } else if (activeTab === 'closed') {
        if (c.status !== 'closed') return false;
      } else if (activeTab === 'all') {
        if (c.status === 'closed') return false;
      }

      // 2. Special filter from Overview
      if (specialFilter === 'overdue-followups') {
        if (!c.leadReferenceId || !overdueLeadIds.has(c.leadReferenceId)) return false;
      }
      if (specialFilter === 'asked-pricing' && !c.askedForPricing) return false;
      if (specialFilter === 'ready-to-book' && !c.readyToBookCall) return false;
      if (specialFilter === 'waiting-human' && !c.waitingForHuman) return false;

      // 3. Channel filter
      if (channelFilter !== 'All' && c.channel !== channelFilter) return false;

      // 4. Assignee filter
      if (assigneeFilter !== 'All' && !c.assignedTo.toLowerCase().includes(assigneeFilter.toLowerCase())) return false;

      // 5. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = c.name.toLowerCase().includes(q);
        const matchCompany = c.company.toLowerCase().includes(q);
        const matchSnippet = c.snippet.toLowerCase().includes(q);
        const matchMsg = c.messages.some(m => m.text.toLowerCase().includes(q));
        if (!matchName && !matchCompany && !matchSnippet && !matchMsg) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'oldest_waiting') {
        const tA = a.timestampRaw || 0;
        const tB = b.timestampRaw || 0;
        return tA - tB;
      }
      if (sortBy === 'score') {
        return b.score - a.score;
      }
      const tA = a.timestampRaw || 0;
      const tB = b.timestampRaw || 0;
      return tB - tA;
    });
  }, [conversations, activeTab, specialFilter, channelFilter, assigneeFilter, searchQuery, sortBy, overdueLeadIds]);

  // Active selected conversation
  const currentConvo = useMemo(() => {
    return conversations.find(c => c.id === selectedConvoId) || filteredConversations[0] || conversations[0];
  }, [conversations, selectedConvoId, filteredConversations]);

  // When selected conversation changes
  const handleSelectConversation = (id: string) => {
    setSelectedConvoId(id);
    setConversations(prev => prev.map(c => c.id === id ? { ...c, unread: false } : c));
    setMobileView('chat');
  };

  // Arriving from a lead: open that lead's own conversation, not whichever thread is first.
  useEffect(() => {
    if (!focusLead) return;
    const norm = (v?: string) => (v ?? '').trim().toLowerCase();
    const match = conversations.find(c => c.leadReferenceId === focusLead.id)
      || conversations.find(c => norm(c.name) === norm(focusLead.name) && norm(c.company) === norm(focusLead.company))
      || conversations.find(c => norm(c.name) === norm(focusLead.name));
    if (match) {
      setActiveTab('all');
      setSpecialFilter('all');
      setChannelFilter('All');
      setSearchQuery('');
      handleSelectConversation(match.id);
    } else {
      onNotify?.('No conversation yet', `${focusLead.name || focusLead.company} has not messaged you on a connected channel.`);
    }
    onFocusHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusLead]);

  // Reply handler: logic fix sets status to 'waiting_on_customer', clears waitingForHuman and askedForPricing
  const handleSendMessage = () => {
    const trimmed = replyInput.trim();
    if (!trimmed && attachedFiles.length === 0) return;
    if (currentConvo?.optedOut && composerMode === 'reply') {
      onNotify?.('Message blocked', `${currentConvo.name} opted out. Add an internal note instead.`);
      return;
    }

    const textToSend = trimmed || (attachedFiles.length > 0 ? `Sent attachment: ${attachedFiles.map(f => f.name).join(', ')}` : '');
    const isNote = composerMode === 'note';

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== currentConvo?.id) return c;
        const message = {
          id: `m-${Date.now()}`,
          sender: 'agent' as const,
          senderName: 'You',
          text: textToSend,
          time: 'Just now',
          ...(isNote ? { note: true } : {})
        };
        // An internal note never reaches the customer and never changes who is in control.
        if (isNote) return { ...c, messages: [...c.messages, message] };
        // A real reply means a person is now talking: AI pauses until it is handed back.
        return {
          ...c,
          status: 'waiting_on_customer',
          humanControl: true,
          waitingForHuman: false,
          askedForPricing: false,
          snippet: textToSend,
          unread: false,
          messages: [...c.messages, message]
        };
      })
    );

    setReplyInput('');
    setAttachedFiles([]);
    if (onNotify) {
      if (isNote) onNotify('Note saved', 'Internal note added. The customer cannot see it.');
      else if (currentConvo && handlerOf(currentConvo) !== 'human') onNotify('Reply sent', `AI is now paused on this conversation. Use "Hand back to AI" when you are done.`);
      else onNotify('Reply sent', `Message sent to ${currentConvo?.name || 'customer'}.`);
    }
  };

  // Attachment helpers
  const handleAttachFile = () => {
    if (attachedFiles.some(f => f.name === 'Commercial_Pricing_Sheet.pdf')) {
      setAttachedFiles(prev => [...prev, { name: 'Technical_Specifications.pdf', size: '850 KB' }]);
    } else {
      setAttachedFiles(prev => [...prev, { name: 'Commercial_Pricing_Sheet.pdf', size: '1.2 MB' }]);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Suggestion chip: Pricing Deck inserts clean sentence and adds file chip preview
  const handleInsertPricingDeck = () => {
    setReplyInput("I've attached our commercial pricing sheet and enterprise tier breakdown for your review.");
    setAttachedFiles([{ name: 'Commercial_Pricing_Sheet.pdf', size: '1.2 MB' }]);
  };

  const handleInsertBookCall = () => {
    setReplyInput("Let's schedule a 20-minute discovery call to walk through your requirements. What time works best for you this week?");
  };

  const handleInsertProposal = () => {
    setReplyInput("I've prepared a tailored studio proposal based on your specifications.");
    setAttachedFiles([{ name: 'Studio_Proposal_Overview.pdf', size: '2.4 MB' }]);
  };

  // Actions
  const handleTakeover = () => {
    setConversations(prev => prev.map(c => {
      if (c.id !== currentConvo?.id) return c;
      const last = c.messages.filter(m => !m.note).slice(-1)[0];
      return {
        ...c,
        humanControl: true,
        assignedTo: 'You',
        // If the customer spoke last you still owe a reply; otherwise you are waiting on them.
        status: last?.sender === 'customer' ? 'needs_you' : 'waiting_on_customer'
      };
    }));
    if (onNotify) onNotify('You are in control', 'AI is paused on this conversation. Reply below, or hand it back to AI when you are done.');
  };

  const handleResumeAI = () => {
    setConversations(prev => prev.map(c => c.id === currentConvo?.id ? {
      ...c,
      status: 'ai_handling',
      humanControl: false,
      aiAlert: undefined,
      waitingForHuman: false,
      askedForPricing: false
    } : c));
    if (onNotify) onNotify('Handed back to AI', `${BRAND_NAME} AI is replying to this customer again.`);
  };

  const handleMarkResolved = () => {
    setConversations(prev => prev.map(c => c.id === currentConvo?.id ? {
      ...c,
      status: 'closed',
      waitingForHuman: false,
      askedForPricing: false
    } : c));
    if (onNotify) onNotify('Resolved', 'Conversation marked as resolved and moved to Closed.');
  };

  const handleAssign = (member: string) => {
    setConversations(prev => prev.map(c => c.id === currentConvo?.id ? { ...c, assignedTo: member } : c));
    setShowAssignMenu(false);
    if (onNotify) onNotify('Assigned', `Assigned to ${member}. Assigning does not change who replies: AI stays as it is until someone takes over.`);
  };

  const handleSnooze = (period: string) => {
    setShowSnoozeMenu(false);
    if (onNotify) onNotify('Snoozed', `Conversation snoozed until ${period}.`);
  };

  const handleStageChange = (newStage: string) => {
    setConversations(prev => prev.map(c => c.id === currentConvo?.id ? { ...c, stage: newStage } : c));
    if (onNotify) onNotify('Stage Updated', `Pipeline stage moved to ${newStage}.`);
  };

  // Lead linked to the open conversation (same matching rules as "Lead profile")
  const linkedLead = useMemo(() => {
    if (!currentConvo) return undefined;
    let match = currentConvo.leadReferenceId ? leads.find(l => l.id === currentConvo.leadReferenceId) : undefined;
    if (!match && (currentConvo as any).email) {
      const e = String((currentConvo as any).email).trim().toLowerCase();
      match = leads.find(l => l.email && l.email.trim().toLowerCase() === e);
    }
    if (!match && currentConvo.name && currentConvo.company) {
      const n = currentConvo.name.trim().toLowerCase();
      const c = currentConvo.company.trim().toLowerCase();
      match = leads.find(l => l.name.trim().toLowerCase() === n && l.company.trim().toLowerCase() === c);
    }
    return match;
  }, [currentConvo, leads]);
  const [fuModal, setFuModal] = useState<AnyFollowUpModal>(null);
  const linkedCall = linkedLead
    ? followUps
        .filter(f => f.leadId === linkedLead.id && f.purpose === 'meeting' && !f.completedAt)
        .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())[0]
    : undefined;
  const linkedNext = linkedLead
    ? followUps
        .filter(f => f.leadId === linkedLead.id && !f.completedAt && f.purpose !== 'meeting')
        .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())[0]
    : undefined;
  const openScheduler = (kind: 'call' | 'new') => {
    if (!linkedLead) {
      // Save the lead first by opening its profile; scheduling is available there.
      handleOpenLead();
      return;
    }
    if (kind === 'call') setFuModal(linkedCall ? { type: 'call', editing: linkedCall } : { type: 'call', leadId: linkedLead.id });
    else setFuModal({ type: 'new', leadId: linkedLead.id });
  };

  const handleOpenLead = () => {
    if (!currentConvo || !onSelectLead) return;

    // 1. Match by leadReferenceId === lead.id
    let match = currentConvo.leadReferenceId
      ? leads.find(l => l.id === currentConvo.leadReferenceId)
      : undefined;

    // 2. Exact email match (if conversation has an email)
    if (!match && (currentConvo as any).email) {
      const convoEmail = String((currentConvo as any).email).trim().toLowerCase();
      match = leads.find(l => l.email && l.email.trim().toLowerCase() === convoEmail);
    }

    // 3. BOTH name and company matching (case-insensitive). Never match on company alone.
    if (!match && currentConvo.name && currentConvo.company) {
      const cName = currentConvo.name.trim().toLowerCase();
      const cComp = currentConvo.company.trim().toLowerCase();
      match = leads.find(l =>
        l.name.trim().toLowerCase() === cName &&
        l.company.trim().toLowerCase() === cComp
      );
    }

    if (match) {
      onSelectLead(match);
      return;
    }

    // If nothing matches, build a lead from only the fields the conversation really has
    // (name, company, location, channel as source, score, temperature, stage, qualification budget/timeline/decisionMaker, assignedTo).
    // Leave email, phone and title undefined. Do not invent them.
    const builtLead: Lead = {
      id: currentConvo.leadReferenceId || `lead-${currentConvo.id}`,
      name: currentConvo.name,
      company: currentConvo.company,
      location: currentConvo.location || undefined,
      source: (currentConvo.channel as any) || 'Direct',
      score: currentConvo.score ?? 50,
      temperature: currentConvo.temperature,
      stage: (currentConvo.stage as any) || 'New',
      status: (currentConvo.stage as any) || 'New',
      value: currentConvo.qualification?.budget || '₹0',
      lastActivity: currentConvo.time || 'Just now',
      budget: currentConvo.qualification?.budget,
      timeline: currentConvo.qualification?.timeline,
      decisionMaker: currentConvo.qualification?.decisionMaker,
      assignee: currentConvo.assignedTo ? {
        name: currentConvo.assignedTo,
        role: 'Sales Representative'
      } : undefined,
      email: undefined,
      phone: undefined,
      title: undefined
    };

    onSelectLead(builtLead);
  };

  // Qualification verified count
  const verifiedCount = useMemo(() => {
    if (!currentConvo) return 0;
    let count = 0;
    if (currentConvo.qualification.requirement) count++;
    if (currentConvo.qualification.budget && currentConvo.qualification.budget !== 'Unspecified') count++;
    if (currentConvo.qualification.timeline && currentConvo.qualification.timeline !== 'Unknown') count++;
    if (currentConvo.qualification.decisionMaker) count++;
    return count;
  }, [currentConvo]);

  // First-run empty state
  if (isFirstRun) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-canvas">
        <EmptyState
          icon={<MessageSquare className="w-8 h-8 text-brand" />}
          title="No active conversations"
          description="Connect a channel to begin receiving WhatsApp, Instagram, or Website leads."
          action={
            <Button variant="primary" size="sm" onClick={onNavigateSettings}>
              Connect channel
            </Button>
          }
        />
      </div>
    );
  }

  const specialFilterLabel = 
    specialFilter === 'waiting-human' ? 'Waiting for human' :
    specialFilter === 'overdue-followups' ? 'Overdue follow-ups' :
    specialFilter === 'asked-pricing' ? 'Asked for pricing' :
    specialFilter === 'ready-to-book' ? 'Ready to book a call' : '';

  return (
    <div className="flex-1 min-h-[560px] flex flex-row gap-[16px] text-ink select-text relative">
      
      {/* =========================================================================
          PANEL 1: CONVERSATION LIST (LEFT)
          ========================================================================= */}
      <div className={`nx-panel w-full md:w-[296px] xl:w-[316px] shrink-0 overflow-hidden flex flex-col h-full ${
        mobileView === 'list' ? 'flex' : 'hidden md:flex'
      }`}>
        
        {/* Top Header: Tabs */}
        <div className="p-[18px] border-b border-line space-y-3">
          <div className="flex items-center gap-0 flex-nowrap -mx-1">
            {[
              { id: 'needs_you', label: 'Needs you', count: tabCounts.needs_you },
              { id: 'all', label: 'All', count: tabCounts.all },
              { id: 'ai_handling', label: 'AI', count: tabCounts.ai_handling },
              { id: 'closed', label: 'Resolved', count: tabCounts.closed }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as InboxFilterTab);
                  setSpecialFilter('all');
                }}
                className={`min-h-0! rounded-[6px]! py-2 px-2 flex items-center gap-1 transition-colors cursor-pointer text-[13px] font-bold focus-visible:outline-none ${
                  activeTab === tab.id && specialFilter === 'all'
                    ? 'bg-brand-soft text-brand'
                    : 'bg-transparent text-ink-3 hover:text-ink'
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span className="text-[11px] tabular-nums font-bold opacity-80">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Search bar + filter popover button */}
          <div className="flex items-center gap-1.5 relative">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-ink-3 absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                type="text"
                aria-label="Search conversations"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg bg-surface border border-line-subtle text-ink placeholder:text-ink-3 focus-visible:outline-none focus:border-brand"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-2 text-ink-3 hover:text-ink cursor-pointer p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              aria-label="Filter conversations"
              onClick={() => setShowFilterPopover(prev => !prev)}
              className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                channelFilter !== 'All' || assigneeFilter !== 'All' || sortBy !== 'newest'
                  ? 'bg-brand-soft border-brand text-brand font-semibold'
                  : 'bg-surface border-line-subtle text-ink-2 hover:bg-surface-hover'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
            </button>

            {/* Filter Popover */}
            {showFilterPopover && (
              <div 
                ref={filterPopoverRef}
                className="absolute right-0 top-full mt-1.5 w-64 p-3 bg-surface border border-line rounded-xl shadow-pop z-50 text-xs space-y-3 animate-fadeIn"
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-line-subtle">
                  <span className="font-semibold text-ink">Filters & Sorting</span>
                  <button 
                    type="button" 
                    onClick={() => {
                      setChannelFilter('All');
                      setAssigneeFilter('All');
                      setSortBy('newest');
                    }}
                    className="text-xs text-brand hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                </div>

                {/* Channel Filter */}
                <div className="space-y-1">
                  <label className="text-ink-3 font-medium block">Channel</label>
                  <select
                    value={channelFilter}
                    onChange={e => setChannelFilter(e.target.value as ChannelFilter)}
                    className="w-full bg-surface border border-line-subtle rounded-md px-2 py-1 text-xs text-ink cursor-pointer"
                  >
                    {['All', 'WhatsApp', 'Instagram', 'LinkedIn', 'Website'].map(ch => (
                      <option key={ch} value={ch}>{ch}</option>
                    ))}
                  </select>
                </div>

                {/* Assignee Filter */}
                <div className="space-y-1">
                  <label className="text-ink-3 font-medium block">Assignee</label>
                  <select
                    value={assigneeFilter}
                    onChange={e => setAssigneeFilter(e.target.value)}
                    className="w-full bg-surface border border-line-subtle rounded-md px-2 py-1 text-xs text-ink cursor-pointer"
                  >
                    <option value="All">All assignees</option>
                    {TEAM_MEMBERS.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                {/* Sort Option */}
                <div className="space-y-1">
                  <label className="text-ink-3 font-medium block">Sort by</label>
                  <select
                    value={sortBy}
                    onChange={e => setSortBy(e.target.value as SortOption)}
                    className="w-full bg-surface border border-line-subtle rounded-md px-2 py-1 text-xs text-ink cursor-pointer"
                  >
                    <option value="newest">Newest message</option>
                    <option value="oldest_waiting">Oldest waiting</option>
                    <option value="score">Lead score (High to low)</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Removable Filter Chip for Overview-driven filters */}
        {specialFilter !== 'all' && (
          <div className="px-3 pt-2">
            <div className="flex items-center justify-between px-3 py-1.5 bg-brand-soft text-brand text-xs rounded-lg border border-line-subtle">
              <span className="truncate">Filtered: {specialFilterLabel}</span>
              <button
                type="button"
                aria-label="Clear filter"
                onClick={() => setSpecialFilter('all')}
                className="hover:opacity-70 cursor-pointer shrink-0 ml-1.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Conversation List Rows */}
        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length > 0 ? (
            filteredConversations.map((convo) => {
              const isSelected = convo.id === currentConvo?.id;
              const ChannelIcon = getChannelIcon(convo.channel);
              const lastMsg = convo.messages[convo.messages.length - 1];
              const handler = handlerOf(convo);
              const tagLabel = handler === 'ai' ? 'AI' : handler === 'human' ? 'You' : handler === 'paused' ? 'AI paused' : null;

              const statusTitle = convo.status === 'needs_you' 
                ? 'Needs human attention' 
                : convo.status === 'ai_handling' 
                ? 'Handled by AI' 
                : convo.status === 'waiting_on_customer'
                ? 'Waiting on customer reply'
                : 'Resolved';

              return (
                <button
                  key={convo.id}
                  type="button"
                  onClick={() => handleSelectConversation(convo.id)}
                  className={`w-full min-h-0! rounded-none! py-[18px] pr-[18px] text-left transition-colors cursor-pointer border-b border-line flex flex-col gap-[9px] focus-visible:outline-none ${
                    isSelected
                      ? 'bg-brand-soft border-l-[3px] border-l-brand pl-[16px]'
                      : 'bg-surface hover:bg-surface-hover pl-[18px] border-l-0'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      
                      {/* Avatar with Channel Icon Badge */}
                      <div className="relative shrink-0">
                        <Avatar name={convo.name} size="md" />
                        <div 
                          className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-surface border border-line-subtle flex items-center justify-center text-ink-3 shadow-2xs"
                          title={convo.channel}
                        >
                          <ChannelIcon className="w-2.5 h-2.5" />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[14px] truncate font-bold text-ink`}>
                            {convo.name}
                          </span>
                          {convo.unread && (
                            <span className="w-2 h-2 rounded-full bg-brand shrink-0" title="Unread" />
                          )}
                        </div>
                        <span className="text-[11px] text-ink-3 truncate block">
                          {convo.company}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] text-ink-3 tabular-nums">
                        {convo.time}
                      </span>
                      <span className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${convo.status === 'needs_you' ? 'text-danger' : 'text-ink-3'}`} title={statusTitle}>
                        <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${
                          convo.status === 'needs_you' ? 'bg-danger' : convo.status === 'ai_handling' ? 'bg-info' : convo.status === 'waiting_on_customer' ? 'bg-brand' : 'bg-line-strong'
                        }`} />
                        {convo.status === 'needs_you' ? 'Needs you' : convo.status === 'ai_handling' ? 'AI' : convo.status === 'waiting_on_customer' ? 'Waiting' : 'Resolved'}
                      </span>
                    </div>
                  </div>

                  {/* One-line snippet at text-sm */}
                  <p className="text-[12px] text-ink-3 truncate leading-snug m-0">
                    {convo.snippet}
                  </p>

                  {/* Bottom tags & Rose waiting chip */}
                  <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                    {convo.waitingForHuman && (
                      <Badge tone="danger" size="sm">
                        Waiting {convo.time || '18m'}
                      </Badge>
                    )}
                    {tagLabel && (
                      <Badge tone={tagLabel === 'AI' ? 'info' : tagLabel === 'AI paused' ? 'warning' : 'neutral'} size="sm">
                        {tagLabel}
                      </Badge>
                    )}
                    {convo.askedForPricing && (
                      <Badge tone="brand" size="sm">
                        Pricing
                      </Badge>
                    )}
                  </div>
                </button>
              );
            })
          ) : (
            <div className="py-12 px-4 text-center">
              <EmptyState
                icon={<MessageSquare className="w-6 h-6 text-ink-3" />}
                title="No conversations found"
                description="Try clearing your search query or adjusting your filters."
                action={
                  searchQuery || channelFilter !== 'All' ? (
                    <Button 
                      variant="secondary" 
                      size="sm" 
                      onClick={() => {
                        setSearchQuery('');
                        setChannelFilter('All');
                        setSpecialFilter('all');
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : null
                }
              />
            </div>
          )}
        </div>

      </div>

      {/* =========================================================================
          PANEL 2: CONVERSATION WORKSPACE (CENTRE)
          ========================================================================= */}
      <div className={`nx-panel flex-1 min-w-0 overflow-hidden flex flex-col h-full ${
        mobileView === 'chat' ? 'flex' : 'hidden md:flex'
      }`}>
        {currentConvo ? (
          <>
            {/* Conversation Header */}
            <div className="px-5 py-3 border-b border-line flex items-center justify-between gap-3 shrink-0 bg-surface">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* Mobile back button */}
                <button
                  type="button"
                  aria-label="Back to conversations"
                  onClick={() => setMobileView('list')}
                  className="md:hidden p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-surface-hover cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[14px] font-bold text-ink truncate min-w-[96px]">
                      {currentConvo.name}
                    </span>
                    <span className="nx-tag teal hidden 2xl:inline-flex">{currentConvo.stage}</span>
                    {currentConvo.optedOut && <span className="nx-tag red">Opted out</span>}
                    <span className={`nx-tag hidden 2xl:inline-flex ${currentConvo.score >= 90 ? 'green' : currentConvo.score >= 80 ? 'amber' : 'red'}`}>
                      Score {currentConvo.score}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-ink-3 mt-[5px] whitespace-nowrap">
                    <span className="truncate">{currentConvo.company}</span>
                    <span>·</span>
                    {(() => {
                      const Icon = getChannelIcon(currentConvo.channel);
                      return (
                        <span className="flex items-center gap-1">
                          <Icon className="w-3.5 h-3.5" />
                          <span>{currentConvo.channel}</span>
                        </span>
                      );
                    })()}
                    <span>·</span>
                    <span className="hidden 2xl:inline truncate">Assigned: {currentConvo.assignedTo}</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1.5 shrink-0 relative">
                {/* Assign Dropdown */}
                <div className="relative">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setShowAssignMenu(prev => !prev);
                      setShowSnoozeMenu(false);
                    }}
                    leadingIcon={<UserCheck className="w-3.5 h-3.5" />}
                  >
                    <span className="hidden 2xl:inline">Assign</span>
                  </Button>

                  {showAssignMenu && (
                    <div className="absolute right-0 top-full mt-1 w-44 bg-surface border border-line rounded-xl shadow-pop py-1 z-50 text-xs animate-fadeIn">
                      <div className="px-3 py-1 font-semibold text-ink-3 uppercase text-xs tracking-wider">
                        Assign to
                      </div>
                      {TEAM_MEMBERS.map(member => (
                        <button
                          key={member}
                          type="button"
                          onClick={() => handleAssign(member)}
                          className="w-full px-3 py-1.5 text-left text-ink hover:bg-surface-hover transition-colors flex items-center justify-between cursor-pointer"
                        >
                          <span className="truncate">{member}</span>
                          {currentConvo.assignedTo === member && (
                            <Check className="w-3.5 h-3.5 text-brand" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Snooze Dropdown */}
                <div className="relative">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setShowSnoozeMenu(prev => !prev);
                      setShowAssignMenu(false);
                    }}
                    leadingIcon={<Clock className="w-3.5 h-3.5" />}
                  >
                    <span className="hidden 2xl:inline">Snooze</span>
                  </Button>

                  {showSnoozeMenu && (
                    <div className="absolute right-0 top-full mt-1 w-44 bg-surface border border-line rounded-xl shadow-pop py-1 z-50 text-xs animate-fadeIn">
                      <div className="px-3 py-1 font-semibold text-ink-3 uppercase text-xs tracking-wider">
                        Snooze conversation
                      </div>
                      {[
                        { id: 'today', label: 'Later today (4h)' },
                        { id: 'tomorrow', label: 'Tomorrow (9 AM)' },
                        { id: 'next_week', label: 'Next week (Mon)' }
                      ].map(sn => (
                        <button
                          key={sn.id}
                          type="button"
                          onClick={() => handleSnooze(sn.label)}
                          className="w-full px-3 py-1.5 text-left text-ink hover:bg-surface-hover transition-colors cursor-pointer"
                        >
                          {sn.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mark Resolved */}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleMarkResolved}
                  leadingIcon={<CheckCircle2 className="w-3.5 h-3.5 text-ok" />}
                >
                  <span className="hidden 2xl:inline">Resolve</span>
                </Button>

                {/* Toggle details panel */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (window.innerWidth < 768) {
                      setMobileView('details');
                    } else {
                      setShowLeadPanel(prev => !prev);
                    }
                  }}
                  aria-label={showLeadPanel ? 'Hide details' : 'Show details'}
                >
                  <PanelRight className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Who is replying: one banner, three clear states */}
            {(() => {
              const handler = handlerOf(currentConvo);
              if (handler === 'paused') {
                return (
                  <div className="nx-handoff px-5 py-2 text-[12px] animate-fadeIn shrink-0">
                    <div className="flex items-center justify-between gap-3">
                      <b>AI paused · a person is needed</b>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!bannerOpen && (
                          <Button variant="primary" size="sm" onClick={handleTakeover}>
                            Take over
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => setBannerOpen(o => !o)}
                          aria-expanded={bannerOpen}
                          aria-label={bannerOpen ? 'Collapse details' : 'Expand details'}
                          title={bannerOpen ? 'Collapse' : 'Expand'}
                          className="min-h-0! p-1 rounded-lg text-ink-3 hover:text-ink cursor-pointer"
                        >
                          {bannerOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    {bannerOpen && (
                      <>
                        <div className="mt-1">
                          {currentConvo.aiAlert?.reason || 'The customer needs a person before this thread can continue.'} Nobody is replying yet. Assigned to {currentConvo.assignedTo}.
                        </div>
                        {(() => {
                          const pr = proposedReplyFor(currentConvo);
                          return (
                            <div className="mt-2 rounded-lg bg-surface border border-line-subtle p-3 text-ink">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">Proposed reply · not sent</div>
                              <p className="m-0 mt-1 text-[13px] leading-[1.6] whitespace-pre-wrap">{pr.text}</p>
                              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-3">
                                <span>Source: {pr.source.title} · updated {pr.source.updated}</span>
                                {pr.source.stale && <span className="text-warn font-medium">Out of date, so a person must review it</span>}
                                <span>Approved by: nobody yet</span>
                              </div>
                              <Button className="mt-2" variant="secondary" size="sm" onClick={() => { setReplyInput(pr.text); setComposerMode('reply'); setComposerOpen(true); }}>
                                Use this reply
                              </Button>
                            </div>
                          );
                        })()}
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <Button variant="primary" size="sm" onClick={handleTakeover}>
                            Take over
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => setShowAssignMenu(true)}>
                            Assign
                          </Button>
                          <Button variant="ghost" size="sm" onClick={handleResumeAI}>
                            Let AI continue
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              }
              if (handler === 'ai') {
                return (
                  <div className="nx-handoff px-5 py-2 text-[12px] animate-fadeIn shrink-0 flex items-center justify-between gap-3 flex-wrap">
                    <div><b>AI is replying</b> to this customer automatically. Sending a reply or taking over pauses it.</div>
                    <Button variant="secondary" size="sm" onClick={handleTakeover}>Take over</Button>
                  </div>
                );
              }
              if (handler === 'human') {
                return (
                  <div className="nx-handoff px-5 py-2 text-[12px] animate-fadeIn shrink-0 flex items-center justify-between gap-3 flex-wrap">
                    <div><b>You are in control</b> · AI is paused here and will not reply until you hand it back.</div>
                    <Button variant="secondary" size="sm" onClick={handleResumeAI}>Hand back to AI</Button>
                  </div>
                );
              }
              return null;
            })()}

            {/* Messages Stream */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 nx-messages">
              {currentConvo.messages.map((m, index) => {
                const prevMsg = currentConvo.messages[index - 1];
                const currentDay = getMessageDateGroup(m.time);
                const prevDay = prevMsg ? getMessageDateGroup(prevMsg.time) : null;
                const showSeparator = !prevDay || currentDay !== prevDay;

                const isAgent = m.sender === 'agent';
                const isAI = m.sender === 'ai';

                return (
                  <React.Fragment key={m.id}>
                    {showSeparator && (
                      <div className="flex items-center justify-center my-3">
                        <span className="text-[11px] text-ink-3">
                          {currentDay}
                        </span>
                      </div>
                    )}

                    <div className={`flex gap-3 ${isAgent ? 'justify-end' : 'justify-start'}`}>
                      {!isAgent && (
                        <div className="shrink-0 mt-0.5">
                          {isAI ? (
                            <div className="w-7 h-7 rounded-lg bg-brand-soft text-brand flex items-center justify-center">
                              <Bot className="w-4 h-4" />
                            </div>
                          ) : (
                            <Avatar name={m.senderName || currentConvo.name} size="sm" />
                          )}
                        </div>
                      )}

                      <div className={`space-y-1 max-w-[80%] ${isAgent ? 'items-end' : 'items-start'}`}>
                        <div className={`nx-bubble ${isAgent || isAI ? 'mine' : ''} ${m.note ? 'border border-dashed border-warn/60 bg-warn/10! text-ink!' : ''}`}>
                          {m.note && <b className="block text-[11px] uppercase tracking-wider text-warn mb-1">Internal note · not sent</b>}
                          <p className="whitespace-pre-wrap m-0 leading-[1.6]">{m.text}</p>
                          <small>
                            {isAI ? `✧ ${BRAND_NAME} AI` : m.senderName} · {m.time}
                          </small>
                        </div>

                        {/* Delivery ticks on your messages */}
                        {isAgent && !m.note && (
                          <div className="flex items-center justify-end gap-1 px-1 text-xs text-ink-3">
                            <span>Delivered</span>
                            <CheckCheck className="w-3.5 h-3.5 text-brand" />
                          </div>
                        )}
                      </div>

                      {isAgent && (
                        <div className="shrink-0 mt-0.5">
                          <Avatar name="You" size="sm" />
                        </div>
                      )}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>

            {/* Composer */}
            {currentConvo.optedOut && (
              <div className="px-5 py-2 text-[12px] bg-danger-soft text-danger shrink-0" role="status">
                {currentConvo.name} opted out of messages. Replies and follow-ups are blocked. You can still add internal notes.
              </div>
            )}
            <div className="px-4 py-3 border-t border-line-subtle bg-surface space-y-2 shrink-0">
              {!composerOpen ? (
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  aria-expanded={false}
                  className="w-full min-h-0! flex items-center justify-between gap-3 rounded-xl border border-line bg-surface hover:bg-surface-hover px-3 py-2.5 text-left cursor-pointer text-[13px] text-ink-3"
                >
                  <span className="truncate">
                    {replyInput.trim() ? `Draft: ${replyInput.trim()}` : `Reply to ${currentConvo.name}…`}
                  </span>
                  <ChevronUp className="w-4 h-4 shrink-0" />
                </button>
              ) : (
              <>
              {/* Context-Aware Suggestion Chips Toolbar */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs no-scrollbar">
                <span className="text-[12px] text-ink-3 shrink-0 font-bold">
                  Insert
                </span>
                
                {/* Pricing Deck chip: inserts clean sentence + file chip preview */}
                <button
                  type="button"
                  onClick={handleInsertPricingDeck}
                  className="px-2.5 py-1 rounded-lg border border-line-subtle bg-surface hover:bg-surface-hover text-ink transition-colors cursor-pointer shrink-0 font-medium flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5 text-brand" />
                  <span>Pricing Sheet</span>
                </button>

                <button
                  type="button"
                  onClick={handleInsertBookCall}
                  className="px-2.5 py-1 rounded-lg border border-line-subtle bg-surface hover:bg-surface-hover text-ink transition-colors cursor-pointer shrink-0 font-medium flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-ok" />
                  <span>Book Call</span>
                </button>

                <button
                  type="button"
                  onClick={handleInsertProposal}
                  className="px-2.5 py-1 rounded-lg border border-line-subtle bg-surface hover:bg-surface-hover text-ink transition-colors cursor-pointer shrink-0 font-medium flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-brand" />
                  <span>Proposal Overview</span>
                </button>

                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  aria-label="Collapse composer"
                  title="Collapse composer"
                  className="ml-auto min-h-0! p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-surface-hover cursor-pointer shrink-0"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              {/* Attached file chips preview */}
              {attachedFiles.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  {attachedFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-raised border border-line-subtle text-xs text-ink"
                    >
                      <FileText className="w-3.5 h-3.5 text-brand" />
                      <span className="font-medium truncate max-w-[160px]">{file.name}</span>
                      <span className="text-ink-3">({file.size})</span>
                      <button
                        type="button"
                        aria-label="Remove attachment"
                        onClick={() => removeAttachment(idx)}
                        className="text-ink-3 hover:text-danger cursor-pointer ml-1"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Textarea Input Container */}
              <div className={`border border-line rounded-xl overflow-hidden focus-within:border-brand transition-colors ${
                composerMode === 'note' ? 'bg-surface-raised' : 'bg-surface'
              }`}>
                <textarea
                  rows={2}
                  aria-label={composerMode === 'note' ? 'Internal note message' : 'Message reply'}
                  value={replyInput}
                  onChange={e => setReplyInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={
                    composerMode === 'note'
                      ? 'Add internal note (only visible to team members)...'
                      : `Type a message to ${currentConvo.name} (Enter to send, Shift+Enter for new line)...`
                  }
                  className="w-full p-3 text-sm bg-transparent text-ink placeholder:text-ink-3 resize-none focus-visible:outline-none"
                />

                <div className="px-3 py-2 border-t border-line-subtle flex items-center justify-between gap-3 bg-surface">
                  <div className="flex items-center gap-2">
                    {/* Reply / Internal Note toggle */}
                    <SegmentedControl
                      options={[
                        { id: 'reply', label: 'Reply' },
                        { id: 'note', label: 'Note' }
                      ]}
                      value={composerMode}
                      onChange={val => setComposerMode(val as 'reply' | 'note')}
                      size="sm"
                    />

                    {/* Attach button */}
                    <button
                      type="button"
                      aria-label="Attach file"
                      onClick={handleAttachFile}
                      className="p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-surface-hover cursor-pointer transition-colors"
                      title="Attach file"
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>

                    <span className="text-xs text-ink-3 hidden sm:inline">
                      {composerMode === 'note' ? 'Internal note · customer cannot see it' : handlerOf(currentConvo) === 'human' ? `Replying via ${currentConvo.channel}` : `Replying via ${currentConvo.channel} · pauses AI`}
                    </span>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSendMessage}
                    disabled={(!replyInput.trim() && attachedFiles.length === 0) || (currentConvo.optedOut === true && composerMode === 'reply')}
                    leadingIcon={<Send className="w-3.5 h-3.5" />}
                  >
                    Send
                  </Button>
                </div>
              </div>
              </>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-6">
            <EmptyState
              title="No conversation selected"
              description="Choose a conversation from the left panel to review messages and draft replies."
            />
          </div>
        )}
      </div>

      {/* =========================================================================
          PANEL 3: PROSPECT DETAILS (RIGHT)
          ========================================================================= */}
      {showLeadPanel && currentConvo && (
        <div className={`nx-panel w-full md:w-[300px] shrink-0 flex flex-col h-full overflow-y-auto md:max-2xl:absolute md:max-2xl:right-0 md:max-2xl:top-0 md:max-2xl:z-20 md:max-2xl:shadow-pop ${
          mobileView === 'details' ? 'flex' : 'hidden md:flex'
        }`}>
          
          {/* Header */}
          <div className="p-[18px] border-b border-line-subtle flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Back to conversation"
                onClick={() => setMobileView('chat')}
                className="lg:hidden p-1 rounded-lg text-ink-3 hover:text-ink hover:bg-surface-hover cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h3 className="font-display font-semibold text-[16px] tracking-[-0.3px] text-ink">Lead intelligence</h3>
            </div>
            <button
              type="button"
              aria-label="Close details"
              onClick={() => {
                if (window.innerWidth < 1024) setMobileView('chat');
                else setShowLeadPanel(false);
              }}
              className="p-1 rounded-lg text-ink-3 hover:text-ink hover:bg-surface-hover cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-[22px] space-y-6 text-xs">
            
            {/* 1. Contact Info */}
            <div className="space-y-2.5">
              <span className="font-semibold text-ink-3 uppercase text-xs tracking-wider block">
                Contact
              </span>
              
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-ink">
                  <Phone className="w-3.5 h-3.5 text-ink-3 shrink-0" />
                  <span className="truncate">+91 98201 44820</span>
                </div>
                <div className="flex items-center gap-2 text-ink">
                  <Mail className="w-3.5 h-3.5 text-ink-3 shrink-0" />
                  <span className="truncate">{currentConvo.name.toLowerCase().replace(/\s+/g, '.')}@example.com</span>
                </div>
                <div className="flex items-center gap-2 text-ink">
                  <MapPin className="w-3.5 h-3.5 text-ink-3 shrink-0" />
                  <span className="truncate">{currentConvo.location}</span>
                </div>
              </div>
            </div>

            {/* 2. Pipeline Stage Selector */}
            <div className="space-y-1.5 pt-3 border-t border-line-subtle">
              <label className="font-semibold text-ink-3 uppercase text-xs tracking-wider block">
                Stage
              </label>
              <select
                value={currentConvo.stage}
                onChange={e => handleStageChange(e.target.value)}
                className="w-full bg-surface border border-line rounded-lg px-2.5 py-1.5 text-xs text-ink font-medium cursor-pointer focus-visible:outline-none focus:border-brand"
              >
                {STAGES.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* 3. Deal Summary */}
            <div className="space-y-2.5 pt-3 border-t border-line-subtle">
              <span className="font-semibold text-ink-3 uppercase text-xs tracking-wider block">
                Deal
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-0.5">
                  <span className="text-xs text-ink-3">Budget</span>
                  <p className="text-sm font-semibold text-ink">{currentConvo.qualification.budget}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-xs text-ink-3">Timeline</span>
                  <p className="text-sm font-semibold text-ink">{currentConvo.qualification.timeline}</p>
                </div>
              </div>
            </div>

            {/* 4. Qualification Checklist with "n of 4 verified" progress */}
            <div className="space-y-2.5 pt-3 border-t border-line-subtle">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink-3 uppercase text-xs tracking-wider">
                  Qualification
                </span>
                <span className="text-xs font-medium text-ink-2">
                  {verifiedCount} of 4 verified
                </span>
              </div>

              <ProgressBar 
                value={(verifiedCount / 4) * 100} 
                size="sm" 
                tone={verifiedCount >= 3 ? 'ok' : 'brand'} 
              />

              <div className="space-y-2 pt-1 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className={`w-3.5 h-3.5 ${currentConvo.qualification.requirement ? 'text-ok' : 'text-ink-3'}`} />
                  <span className={currentConvo.qualification.requirement ? 'text-ink font-medium' : 'text-ink-3'}>
                    Specific requirement verified
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <CheckCircle2 className={`w-3.5 h-3.5 ${currentConvo.qualification.budget && currentConvo.qualification.budget !== 'Unspecified' ? 'text-ok' : 'text-ink-3'}`} />
                  <span className={currentConvo.qualification.budget ? 'text-ink font-medium' : 'text-ink-3'}>
                    Budget allocated ({currentConvo.qualification.budget})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <CheckCircle2 className={`w-3.5 h-3.5 ${currentConvo.qualification.timeline && currentConvo.qualification.timeline !== 'Unknown' ? 'text-ok' : 'text-ink-3'}`} />
                  <span className={currentConvo.qualification.timeline ? 'text-ink font-medium' : 'text-ink-3'}>
                    Target timeline stated ({currentConvo.qualification.timeline})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <CheckCircle2 className={`w-3.5 h-3.5 ${currentConvo.qualification.decisionMaker ? 'text-ok' : 'text-ink-3'}`} />
                  <span className={currentConvo.qualification.decisionMaker ? 'text-ink font-medium' : 'text-ink-3'}>
                    Key decision maker engaged
                  </span>
                </div>
              </div>
            </div>

            {/* 5. AI "Why this score" list from existing whyPoints field */}
            {currentConvo.whyPoints && currentConvo.whyPoints.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-line-subtle">
                <span className="font-semibold text-ink-3 uppercase text-xs tracking-wider block">
                  Why this score ({currentConvo.score})
                </span>
                <ul className="space-y-1.5 text-xs text-ink-2">
                  {currentConvo.whyPoints.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />
                      <span>{pt.replace(/^\+\s*/, '')}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Contact preference: an opted-out customer is never messaged */}
            <div className="flex items-start justify-between gap-3 pt-4 border-t border-line-subtle">
              <div>
                <span className="font-semibold text-ink-3 uppercase text-xs tracking-wider block">Contact preference</span>
                <p className="m-0 mt-1 text-[12px] text-ink-3">{currentConvo.optedOut ? 'Opted out. Replies and follow-ups are blocked.' : 'Can be messaged.'}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!!currentConvo.optedOut}
                aria-label="Customer opted out of messages"
                className={`nx-toggle ${currentConvo.optedOut ? 'on' : ''}`}
                onClick={() => setConversations(prev => prev.map(c => (c.id === currentConvo.id ? { ...c, optedOut: !c.optedOut } : c)))}
              />
            </div>

            {/* 6. Next action & Lead Profile CTAs */}
            <div className="space-y-2 pt-4 border-t border-line-subtle">
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" size="sm" onClick={handleOpenLead}>
                  Lead profile
                </Button>
                <Button variant="primary" size="sm" onClick={() => openScheduler('new')}>
                  Add
                </Button>
              </div>
              {linkedCall && (
                <Button variant="secondary" size="sm" className="w-full" onClick={() => openScheduler('call')}>
                  Reschedule call
                </Button>
              )}

              {(linkedCall || linkedNext) && (
                <div className="pt-3 space-y-2.5">
                  {linkedCall && (
                    <div className="space-y-1.5">
                      <span className="text-[12px] text-ink-3 block">Upcoming call{customCallTitle(linkedCall) ? ` · ${customCallTitle(linkedCall)}` : ''} · {formatDue(linkedCall)} · Host: {linkedCall.owner}</span>
                      <CallChip task={linkedCall} onNotify={onNotify} />
                    </div>
                  )}
                  {linkedNext && (
                    <span className="text-[12px] text-ink-3 block">
                      Next follow-up: <b className="text-ink">{linkedNext.title}</b> · {formatDue(linkedNext)}
                    </span>
                  )}
                </div>
              )}
              <FollowUpModals
                modal={fuModal}
                leads={leads}
                onClose={() => setFuModal(null)}
                onNotify={onNotify}
                setModal={setFuModal}
              />
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
