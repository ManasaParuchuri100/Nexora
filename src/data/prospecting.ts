export interface Prospect {
  id: string;
  name: string;
  city: string;
  size: string;
  signal: string;
  signalDetail: string;
  source: string;
  fit: number;
  role: string;
  channel: string;
  channelWhy: string;
}

export const PROSPECTS: Prospect[] = [
  { id: 'asterline', name: 'Asterline Properties', city: 'Dubai, UAE', size: '51–200 staff', signal: 'Hiring leasing consultants', signalDetail: 'Recent hiring points to growing inbound enquiry volume.', source: 'Careers page · 2 days ago', fit: 92, role: 'Sales Director', channel: 'Business email', channelWhy: 'A relevant sample business role and reserved example work address support an email-first approach.' },
  { id: 'harbour', name: 'Harbour Vale Realty', city: 'Dubai, UAE', size: '11–50 staff', signal: 'New development launch', signalDetail: 'A launch brings a burst of enquiries that are hard to answer quickly.', source: 'Company website · 5 days ago', fit: 88, role: 'Head of Marketing', channel: 'LinkedIn', channelWhy: 'A professional-role match. Prepare a manual connection task; personal DMs are never automated.' },
  { id: 'crescent', name: 'Crescent Oak Homes', city: 'Dubai, UAE', size: '51–200 staff', signal: 'Expanding into new area', signalDetail: 'A new area means a new audience and a new enquiry stream.', source: 'Public business listing · 1 week ago', fit: 79, role: 'Managing Director', channel: 'Business email', channelWhy: 'A reserved example work address is available for the role.' },
];

export interface OutreachDraft {
  id: string;
  company: string;
  contact: string;
  role: string;
  channel: string;
  text: string;
}

export const CHANNEL_OPTIONS: Array<{ id: string; note: string }> = [
  { id: 'Business email', note: 'Website enquiry — Manual task' },
  { id: 'LinkedIn', note: 'Recommended' },
  { id: 'WhatsApp', note: 'Eligibility check' },
  { id: 'Meta · Messenger / Instagram', note: 'Eligibility check' },
  { id: 'X (Twitter)', note: 'Manual task' },
];

export const INITIAL_DRAFTS: OutreachDraft[] = [
  { id: 'd1', company: 'Meridian Key Estates', contact: 'Omar Cedar', role: 'Marketing Head', channel: 'LinkedIn', text: 'Hi Omar, I noticed Meridian Key is growing its listings. Teams like yours often lose enquiries in the first hour. Nexora replies instantly, qualifies each lead and books viewings. Would a 15-minute walkthrough be useful?' },
  { id: 'd2', company: 'Noura Crest Brokerage', contact: 'Layla Haddad', role: 'Sales Director', channel: 'Business email', text: 'Hi Layla,\n\nBrokerages that answer within a minute win far more viewings. Nexora answers enquiries, qualifies them and books the visit, and your team reviews anything important.\n\nWould a short call next week suit you?' },
];

export const EXCLUDED_SEED = [{ id: 'x1', name: 'Pearlpoint Realty', state: 'Dismissed' as const }];
