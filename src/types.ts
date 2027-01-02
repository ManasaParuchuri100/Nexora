export interface NavItem {
  label: string;
  href: string;
}

export interface FeatureItem {
  number: string;
  title: string;
  description: string;
  subtext: string;
  iconName: 'sparkles' | 'calendar' | 'layers';
}

export interface StepItem {
  number: string;
  title: string;
  description: string;
  detail: string;
}

// Navigation structure for authenticated Tecavy Marketing OS
export type NavCategory = 
  | 'overview'
  | 'agenda'
  | 'onboarding'
  | 'prospecting'
  | 'inbox'
  | 'engage' // backwards-compatible alias for inbox
  | 'leads'
  | 'agent'
  | 'content'
  | 'campaigns'
  | 'analytics'
  | 'market'
  | 'settings'
  // Backwards-compatible aliases
  | 'insights'
  | 'creative-lab'
  | 'social-hub'
  | 'assistant';

export type SubCategory = 
  | 'unattended'
  | 'revenue'
  | 'activity'
  // 1. Overview subcategories
  | 'dashboard'
  // 2. Inbox subcategories
  | 'views'
  | 'conversation'
  | 'inbox'
  | 'conversations'
  | 'human-handoff'
  | 'waiting-human'
  | 'overdue-followups'
  | 'asked-pricing'
  | 'pricing'
  | 'ready-to-book'
  | 'book-call'
  // 3. Leads subcategories
  | 'leads-list'
  | 'lead-page'
  | 'lead-details'
  | 'all-leads'
  | 'pipeline'
  | 'follow-ups'
  // 4. Content subcategories
  | 'create'
  | 'schedule'
  | 'library'
  | 'ai-content'
  | 'social-posts'
  | 'content-library'
  // 5. Campaigns subcategories
  | 'campaign-list'
  | 'new-campaign'
  | 'campaign-page'
  | 'campaigns-list'
  | 'create-campaign'
  | 'campaign-performance'
  // 6. Analytics subcategories
  | 'overview'
  | 'leads'
  | 'channels'
  | 'activity-log'
  | 'analytics-overview'
  | 'lead-analytics'
  | 'channel-performance'
  // 7. Settings subcategories
  | 'business'
  | 'ai-knowledge'
  | 'automation'
  | 'team'
  | 'billing'
  | 'notifications'
  | 'business-profile'
  | 'ai-automation'
  | 'team-access'
  // Legacy & general subcategories
  | 'live-leads'
  | 'stats'
  | 'trending-topics'
  | 'quick-actions'
  | 'campaigns-overview'
  | 'generated-assets'
  | 'connect'
  | 'ai-guided-creation'
  | 'manual-scheduling'
  | 'calendar'
  | 'recommendations'
  | 'competitors'
  | 'trends'
  | 'sources'
  | 'lead-automation'
  | 'generated-responses'
  | 'default';

export type LeadStage = 'New' | 'Engaged' | 'Qualified' | 'Contacted' | 'Proposal' | 'Won' | 'Lost' | 'Negotiation' | 'Offer sent' | 'Deal closed';
export type LeadOwner = 'AI' | 'Human';
export type LeadTag = 'New lead' | 'Returning' | 'Priority' | 'Follow-up';
export type LeadTemperature = 'HOT' | 'WARM' | 'COLD';
export type LeadHandlingMode = 'AI' | 'HUMAN';

export interface LeadAssignee {
  name: string;
  role: string;
  avatar?: string;
}

export interface LeadMessage {
  id: string;
  sender: 'customer' | 'ai' | 'human' | 'agent';
  senderName: string;
  text: string;
  time: string;
  at?: string;
  channel?: string;
}

export interface LeadTimelineEvent {
  id: string;
  time: string;
  at?: string;
  title: string;
  description?: string;
  type: 'message' | 'ai_action' | 'qualification' | 'assignment' | 'status_change' | 'follow_up' | 'handoff' | 'campaign';
}

export interface LeadFollowUp {
  id: string;
  title: string;
  dueTime: string;
  dueAt?: string;
  kind?: 'call' | 'email' | 'message' | 'task';
  completedAt?: string;
  isCompleted: boolean;
  type: 'upcoming' | 'previous';
}

export interface CampaignAttribution {
  campaignName: string;
  adName?: string;
  firstTouch?: string;
  lastTouch?: string;
  leadsGenerated?: number;
  status?: string;
}

export type LeadStatus = 'New' | 'Contacted' | 'Qualified' | 'Proposal' | 'Converted' | 'Engaged' | 'Won' | 'Lost';

export interface Lead {
  id: string;
  name: string;
  company: string;
  email?: string;
  source: 'Organic Search' | 'LinkedIn' | 'Referral' | 'X (Twitter)' | 'Newsletter' | 'Product Hunt' | 'Instagram' | 'Website' | 'WhatsApp' | 'Campaign' | 'Manual';
  status: LeadStatus;
  value: string;
  lastActivity: string;
  score: number;
  stage?: LeadStage;
  tag?: LeadTag;
  description?: string;
  assignee?: LeadAssignee;
  /** Archived leads are hidden from every list and can be restored. */
  archived?: boolean;
  /** IANA time zone, such as Europe/Paris. Follow-ups go out inside this lead's working day. Guessed from location when empty. */
  timezone?: string;
  date?: string;
  attachmentsCount?: number;
  messagesCount?: number;
  isPriority?: boolean;
  phone?: string;
  title?: string;
  location?: string;
  requirement?: string;
  productInterested?: string;
  budget?: string;
  timeline?: string;
  decisionMaker?: boolean;
  preferredChannel?: string;
  companySize?: string;
  temperature?: LeadTemperature;
  temperatureOverride?: LeadTemperature;
  intentLevel?: string;
  purchaseReadiness?: string;
  aiConfidence?: string | number;
  aiRecommendation?: string;
  qualificationChecks?: string[];
  conversationSummary?: string;
  messages?: LeadMessage[];
  timelineEvents?: LeadTimelineEvent[];
  followUps?: LeadFollowUp[];
  internalNotes?: string[];
  tags?: string[];
  handlingMode?: LeadHandlingMode;
  humanAttentionRequired?: boolean;
  campaignAttribution?: CampaignAttribution;
  amount?: number;
  createdAt?: string;
  lastActivityAt?: string;
  lostReason?: string;
}

export type LeadRecord = Lead;

export interface TrendingTopic {
  id: string;
  name: string;
  category: string;
  growth: string;
  isPositive: boolean;
  volume: string;
  relevantCampaign: string;
}

export interface StatMetric {
  id: string;
  value: string;
  label: string;
  change: string;
  isPositive: boolean;
  timeframe: string;
}

export interface Campaign {
  id: string;
  name: string;
  objective: string;
  channel: string;
  status: 'Draft' | 'Planning' | 'Active' | 'Completed' | 'Scheduled';
  impressions: string;
  leads: number;
  conversion: string;
  budget: string;
  startDate: string;
  endDate: string;
  progress: number;
  owner: string;
  blueprint?: CampaignBlueprint;
}

export interface RoadmapPhase {
  id: string;
  name: 'DISCOVERY' | 'STRATEGY' | 'CONTENT CREATION' | 'PRE-LAUNCH' | 'LAUNCH' | 'OPTIMIZATION' | 'ANALYSIS';
  objective: string;
  tasks: string[];
  deliverables: string[];
  suggestedTimeline: string;
  responsible: string;
}

export interface ContentPlanItem {
  id: string;
  contentType: string;
  platform: string;
  purpose: string;
  timing: string;
  cta: string;
}

export interface RiskRecommendation {
  id: string;
  risk: string;
  recommendation: string;
  severity: 'High' | 'Medium' | 'Low';
}

export interface CampaignKPI {
  id: string;
  name: string;
  target: string;
  current: string;
  unit?: string;
}

export interface CampaignBlueprint {
  id: string;
  campaignId: string;
  campaignName: string;
  createdAt: string;
  // A. Campaign Overview
  overview: {
    offer?: string;
    objective: string;
    targetAudience: string;
    timeline: string;
    budget: string;
    primaryChannels: string[];
    successMetrics: string[];
  };
  // B. Campaign Strategy
  strategy: {
    coreObjective: string;
    positioning: string;
    audienceStrategy: string;
    keyMessage: string;
    campaignAngle: string;
    recommendedApproach: string;
  };
  // C. Campaign Roadmap
  roadmap: RoadmapPhase[];
  // D. Execution Blueprint
  execution: {
    strategy: string[];
    creative: string[];
    social: string[];
    leadGeneration: string[];
    launch: string[];
    optimization: string[];
  };
  // E. Content Plan
  contentPlan: ContentPlanItem[];
  // F. Social Media Plan
  socialPlan: {
    postingFrequency: string;
    contentThemes: string[];
    postIdeas: string[];
    bestFormats: string[];
    ctas: string[];
    engagementStrategy: string;
  };
  // G. Lead Strategy
  leadStrategy: {
    captureStrategy: string;
    qualification: string;
    followUp: string;
    responseStrategy: string;
    automationOpportunities: string[];
  };
  // H. KPIs & Success Metrics
  kpis: CampaignKPI[];
  // I. Risks & Recommendations
  risks: RiskRecommendation[];
  // J. Next Steps
  nextSteps: {
    number: string;
    title: string;
    description: string;
    actionKey: string;
  }[];
}

export type CategoryType = 
  | 'Email Copy' 
  | 'Social Post' 
  | 'Headline Set' 
  | 'Thought Leadership'
  | 'Hero Brief' 
  | 'Product Render' 
  | 'Brand Specimen' 
  | 'Ad Script' 
  | 'Product Demo' 
  | 'Brand Film';

export interface GeneratedAsset {
  id: string;
  title: string;
  type: CategoryType;
  platform: string;
  preview: string;
  createdAt: string;
  tags: string[];
  imageUrl?: string;
  /** ID of the campaign this content belongs to, when linked. The link follows the ID, so renaming a campaign keeps it. */
  campaignId?: string;
  /** Name of that campaign, filled in for display. Not saved. */
  campaign?: string;
  status?: 'Draft' | 'Awaiting approval' | 'Approved' | 'Scheduled' | 'Published';
  /** Full text of the content. Older items only have the shorter preview. */
  content?: string;
  /** Where and when it is scheduled to publish, once scheduled. */
  scheduledFor?: { channel: string; at: string };
  /** Current version number. Starts at 1 and goes up each time the text is edited. */
  version?: number;
  /** Earlier versions of the text, oldest first. */
  versions?: Array<{ version: number; at: string; text: string }>;
}

export interface SocialAccount {
  id: string;
  platform: 'X (Twitter)' | 'LinkedIn' | 'Instagram' | 'Substack' | 'Meta';
  handle: string;
  status: 'Connected' | 'Re-auth Required' | 'Disconnected';
  followers: string;
  engagement: string;
  lastSync: string;
}

export interface MediaAttachment {
  id: string;
  name: string;
  type: 'image' | 'video' | 'document';
  url: string;
  size?: string;
}

export interface ScheduledPost {
  id: string;
  title: string;
  content: string;
  platforms: string[]; // Destination platforms to upload to
  scheduledTime: string;
  /** Exact publish time (ISO 8601). The calendar reads and moves this. */
  scheduledAt?: string;
  status: 'Queued' | 'Scheduled' | 'Approved' | 'Draft Review' | 'Dispatched';
  tags?: string[];
  /** ID of the campaign this post belongs to, when linked. */
  campaignId?: string;
  /** Library item this post was scheduled from, when it came from the Creative Lab. */
  assetId?: string;
  mediaCount?: number;
  mediaAttachments?: MediaAttachment[];
  author?: string;
  createdAt?: string;
}

export interface AssistantMessage {
  id: string;
  sender: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestedActions?: string[];
}

export interface SystemNotification {
  id: string;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  type: 'lead' | 'campaign' | 'system' | 'social';
}

