import { usePersisted } from '../settings/store';

export type Tone = 'Professional' | 'Friendly' | 'Warm' | 'Direct' | 'Playful' | 'Premium';
export type Formality = 'Casual' | 'Balanced' | 'Formal';
export type Length = 'Short' | 'Medium' | 'Detailed';
export type Emoji = 'None' | 'Light' | 'Often';
export type Scenario = 'first' | 'followup' | 'reminder';

export const TONES: Array<{ id: Tone; hint: string }> = [
  { id: 'Professional', hint: 'Clear and courteous' },
  { id: 'Friendly', hint: 'Upbeat and approachable' },
  { id: 'Warm', hint: 'Caring and personal' },
  { id: 'Direct', hint: 'Short and to the point' },
  { id: 'Playful', hint: 'Light and fun' },
  { id: 'Premium', hint: 'Refined and high-touch' },
];

export const MESSAGE_CHANNELS = ['WhatsApp', 'Email', 'Instagram', 'LinkedIn', 'Facebook'] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];
/** Automated sequences send by WhatsApp or email only. */
export const STEP_CHANNELS = ['WhatsApp', 'Email'] as const;
export type StepChannel = (typeof STEP_CHANNELS)[number];

export interface ChannelPref {
  enabled: boolean;
  replies: boolean;
  followUps: boolean;
  reminders: boolean;
  quietStart: string;
  quietEnd: string;
  dailyLimit: string;
}

export interface SequenceStep { id: string; value: number; unit: 'minutes' | 'hours' | 'days'; channel: StepChannel; goal: string }
export interface Sequence {
  id: string;
  name: string;
  trigger: string;
  anchor: 'after' | 'before';
  enabled: boolean;
  /** 'default' follows the workspace rule in Automation rules. */
  approval: 'auto' | 'ask' | 'default';
  steps: SequenceStep[];
}

export type LogStatus = 'Replied' | 'Delivered' | 'Sent' | 'Skipped' | 'Rejected' | 'Held for off hours';
export interface LogItem { id: string; when: string; lead: string; channel: MessageChannel; kind: string; text: string; status: LogStatus }

export interface AgentConfig {
  on: boolean;
  tone: Tone;
  formality: Formality;
  length: Length;
  emoji: Emoji;
  matchLanguage: boolean;
  signOff: string;
  instructions: string;
  sameChannel: boolean;
  fallbackChannel: MessageChannel | 'None';
  approvalDefault: 'auto' | 'ask';
  workStart: string;
  workEnd: string;
  maxPerWeek: number;
  channels: Record<MessageChannel, ChannelPref>;
  sequences: Sequence[];
  safeguards: Array<{ id: string; label: string; on: boolean }>;
  log: LogItem[];
}

const pref = (enabled: boolean, over: Partial<ChannelPref> = {}): ChannelPref => ({
  enabled, replies: true, followUps: true, reminders: true, quietStart: '21:00', quietEnd: '08:00', dailyLimit: '100', ...over,
});

export const DEFAULT_AGENT: AgentConfig = {
  on: true,
  tone: 'Friendly',
  formality: 'Balanced',
  length: 'Medium',
  emoji: 'Light',
  matchLanguage: true,
  signOff: 'Maya from Acme Studio',
  instructions: 'Always mention we reply within a business day.\nNever promise a discount. Hand pricing exceptions to the team.',
  sameChannel: true,
  fallbackChannel: 'Email',
  approvalDefault: 'ask',
  workStart: '09:00',
  workEnd: '19:00',
  maxPerWeek: 3,
  channels: {
    WhatsApp: pref(true),
    Email: pref(true, { reminders: false }),
    Instagram: pref(true, { followUps: false, reminders: false }),
    LinkedIn: pref(false),
    Facebook: pref(false),
  },
  sequences: [
    {
      id: 'seq-silent', name: 'Re-engage inactive leads', trigger: 'Lead has not replied', anchor: 'after', enabled: true, approval: 'default',
      steps: [
        { id: 's1', value: 1, unit: 'days', channel: 'WhatsApp', goal: 'Check-in' },
        { id: 's2', value: 3, unit: 'days', channel: 'Email', goal: 'Share pricing and examples' },
        { id: 's3', value: 7, unit: 'days', channel: 'WhatsApp', goal: 'Final follow-up' },
      ],
    },
    {
      id: 'seq-quote', name: 'Quote follow-up', trigger: 'Lead moves to Proposal (quote sent)', anchor: 'after', enabled: true, approval: 'default',
      steps: [
        { id: 'q1', value: 2, unit: 'days', channel: 'Email', goal: 'Invite questions' },
        { id: 'q2', value: 5, unit: 'days', channel: 'WhatsApp', goal: 'Offer a call' },
      ],
    },
    {
      id: 'seq-call', name: 'Call reminders', trigger: 'Call scheduled', anchor: 'before', enabled: true, approval: 'auto',
      steps: [
        { id: 'c1', value: 1, unit: 'days', channel: 'WhatsApp', goal: 'Confirm call time' },
        { id: 'c2', value: 1, unit: 'hours', channel: 'WhatsApp', goal: 'Share joining link' },
      ],
    },
  ],
  safeguards: [
    { id: 'faq', label: 'AI can answer approved FAQs', on: true },
    { id: 'qualify', label: 'AI can qualify leads', on: true },
    { id: 'followup', label: 'AI can send follow-ups without asking', on: false },
    { id: 'publish', label: 'AI can publish marketing posts', on: false },
    { id: 'budget', label: 'AI can change advertising budgets', on: false },
  ],
  log: [
    { id: 'l1', when: '10:42', lead: 'Rahul Sharma', channel: 'WhatsApp', kind: 'Reply', text: 'Thanks for reaching out! I can share pricing for the enterprise plan. Could you tell me your team size?', status: 'Replied' },
    { id: 'l2', when: '10:20', lead: 'Kavita Chawla', channel: 'Instagram', kind: 'Reply', text: 'Hi Kavita, yes, we ship across India. Delivery takes 4 to 6 days.', status: 'Delivered' },
    { id: 'l3', when: '09:55', lead: 'Neha Gupta', channel: 'Email', kind: 'Follow-up', text: 'Hi Neha, sharing the commercial pricing sheet we discussed. Let me know if you would like a walkthrough.', status: 'Delivered' },
    { id: 'l4', when: '09:30', lead: 'Aarav Singhania', channel: 'WhatsApp', kind: 'Follow-up', text: 'Hi Aarav, checking in on the proposal. Any questions I can help with?', status: 'Replied' },
    { id: 'l5', when: 'Yesterday', lead: 'Julian Montgomery', channel: 'Email', kind: 'Follow-up', text: 'Hi Julian, a quick note to see if you had a chance to review our offer.', status: 'Sent' },
    { id: 'l6', when: 'Yesterday', lead: 'Aysha Hayes', channel: 'WhatsApp', kind: 'Follow-up', text: 'Hi Aysha, we noticed you were interested in our studio plan. Would a short call help?', status: 'Held for off hours' },
    { id: 'l7', when: 'Yesterday', lead: 'Vikram Mehta', channel: 'WhatsApp', kind: 'Reminder', text: 'Hi Vikram, a reminder about our call today at 4 PM.', status: 'Delivered' },
    { id: 'l8', when: 'Mon', lead: 'Priya Menon', channel: 'Email', kind: 'Follow-up', text: 'Hi Priya, final check-in on your enquiry. We are happy to help whenever you are ready.', status: 'Skipped' },
  ],
};

/** Whether a sequence's messages wait for approval, after applying the workspace rule. */
export function effectiveApproval(cfg: Pick<AgentConfig, 'approvalDefault'>, seq?: Pick<Sequence, 'approval'>): 'auto' | 'ask' {
  return !seq || seq.approval === 'default' ? cfg.approvalDefault : seq.approval;
}

/** The saved agent settings, read outside React so the follow-up engine follows what the person chose. */
export function readAgentConfig(): AgentConfig {
  try {
    const raw = localStorage.getItem('nexora_agent_v3');
    const saved: unknown = raw ? JSON.parse(raw) : null;
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      const s = saved as Partial<AgentConfig>;
      return {
        ...DEFAULT_AGENT,
        ...s,
        sequences: Array.isArray(s.sequences) ? s.sequences : DEFAULT_AGENT.sequences,
      };
    }
  } catch { /* storage unavailable */ }
  return DEFAULT_AGENT;
}

export function useAgent() {
  return usePersisted<AgentConfig>('nexora_agent_v3', DEFAULT_AGENT);
}

/** Channels as connected in Settings. Read-only here. */
export interface SettingsChannel { name: string; handle: string; status: 'Connected' | 'Setup Required' | 'Disconnected' }
export const SETTINGS_CHANNEL_DEFAULTS: SettingsChannel[] = [
  { name: 'WhatsApp', handle: '+91 98201 44820', status: 'Connected' },
  { name: 'Instagram', handle: '@acmestudio', status: 'Connected' },
  { name: 'Facebook', handle: 'Not connected', status: 'Disconnected' },
  { name: 'LinkedIn', handle: 'Not connected', status: 'Disconnected' },
  { name: 'Email', handle: 'hello@acme.com', status: 'Setup Required' },
];
export function useConnectedChannels() {
  const [list] = usePersisted<SettingsChannel[]>('nexora_channels_v1', SETTINGS_CHANNEL_DEFAULTS);
  return (name: string): SettingsChannel => list.find(c => c.name === name) ?? { name, handle: 'Not connected', status: 'Disconnected' };
}

/* ---------------------------------------------------------------- */
/*  Sample message, built from the settings                           */
/* ---------------------------------------------------------------- */
const LEAD = 'Rahul';

const BODIES: Record<Scenario, Record<Tone, string[]>> = {
  first: {
    Professional: ['Thank you for contacting Acme Studio.', 'I can help with pricing, timelines and booking a call.'],
    Friendly: ['Thanks for reaching out to Acme Studio!', "I'd be happy to help with pricing, timelines or booking a call."],
    Warm: ["It's lovely to hear from you.", "I'm here to help with anything you need, from pricing to booking a call."],
    Direct: ['Thanks for your message.', 'I can share pricing and timelines, or book a call. Which would you like?'],
    Playful: ['Great to hear from you!', "Pricing, timelines or a quick call? Pick your favourite and I'll sort it."],
    Premium: ['Thank you for your interest in Acme Studio.', 'It would be a pleasure to walk you through our offering and arrange a private consultation.'],
  },
  followup: {
    Professional: ['I am following up on the pricing sheet we shared.', 'Please let me know if you have any questions.'],
    Friendly: ["Just checking in on the pricing sheet I sent over.", "Happy to answer any questions or set up a quick call."],
    Warm: ["I wanted to check in and see how you're getting on with the pricing sheet.", "If anything is unclear, I'd love to help."],
    Direct: ['Did you get a chance to review the pricing sheet?', 'Reply with any questions and I will answer today.'],
    Playful: ["Popping back in about that pricing sheet!", "Any questions? I'm one message away."],
    Premium: ['I trust you have had the opportunity to review the proposal.', 'I would be glad to arrange a walkthrough at your convenience.'],
  },
  reminder: {
    Professional: ['This is a reminder of our call tomorrow at 11:30 AM.', 'The joining link is below.'],
    Friendly: ['A quick reminder that we have a call tomorrow at 11:30 AM.', "Here's the joining link whenever you need it."],
    Warm: ["I'm looking forward to speaking with you tomorrow at 11:30 AM.", 'The joining link is below.'],
    Direct: ['Call tomorrow, 11:30 AM.', 'Joining link below.'],
    Playful: ["Our call is tomorrow at 11:30 AM. See you there!", "Here's the link so you're all set."],
    Premium: ['We look forward to speaking with you tomorrow at 11:30 AM.', 'The private joining link is below for your convenience.'],
  },
};

const EXTRA: Record<Scenario, string> = {
  first: 'If it helps, I can also send our pricing sheet and a few recent examples.',
  followup: 'I can also share a short summary of what is included, if that is easier to review.',
  reminder: 'If you need to move the time, just reply here and I will rearrange it.',
};

export function composePreview(cfg: Pick<AgentConfig, 'tone' | 'formality' | 'length' | 'emoji' | 'signOff'>, channel: MessageChannel, scenario: Scenario): string {
  const greeting = cfg.formality === 'Formal' ? `Dear ${LEAD},` : cfg.formality === 'Casual' ? `Hey ${LEAD}!` : `Hi ${LEAD},`;
  const [lead, rest] = BODIES[scenario][cfg.tone];
  let body = cfg.length === 'Short' ? lead : `${lead} ${rest}`;
  if (cfg.length === 'Detailed') body += `\n\n${EXTRA[scenario]}`;
  const icon = scenario === 'first' ? '👋' : scenario === 'followup' ? '🙂' : '📅';
  let hello = greeting;
  if (cfg.emoji === 'Often') { hello = `${greeting} ${icon}`; body += ' ✅'; }
  else if (cfg.emoji === 'Light') body += ` ${icon}`;
  if (channel === 'Email') {
    const subject = scenario === 'first' ? 'Your enquiry with Acme Studio' : scenario === 'followup' ? 'Following up on your pricing' : 'Our call tomorrow';
    const close = cfg.formality === 'Formal' ? 'Yours sincerely' : 'Best regards';
    return `Subject: ${subject}\n\n${hello}\n\n${body}\n\n${close},\n${cfg.signOff}`;
  }
  return `${hello}\n${body}`;
}

export const GOALS = ['Check-in', 'Share pricing and examples', 'Invite questions', 'Offer a call', 'Final follow-up', 'Confirm call time', 'Share joining link'];
