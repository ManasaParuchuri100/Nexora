import React, { useState } from 'react';
import { 
  X, 
  Check, 
  Megaphone, 
  UserPlus, 
  Calendar, 
  CheckCircle2,
  ExternalLink,
  Mail,
  Building,
  TrendingUp
} from 'lucide-react';
import { Lead, Campaign, ScheduledPost, MediaAttachment } from '../../types';
import MediaAttachmentPicker from './MediaAttachmentPicker';
import { useTheme } from '../../context/ThemeContext';

interface ActionModalsProps {
  activeModal: 'campaign' | 'content' | 'lead' | 'schedule' | 'lead-details' | null;
  selectedLead: Lead | null;
  onClose: () => void;
  onAddLead: (lead: Lead) => void;
  onAddCampaign: (campaign: Campaign) => void;
  onNotify: (title: string, desc: string) => void;
  onAddScheduledPost?: (post: ScheduledPost) => void;
  campaigns?: Campaign[];
}

export default function ActionModals({
  activeModal,
  selectedLead,
  onClose,
  onAddLead,
  onAddCampaign,
  onNotify,
  onAddScheduledPost,
  campaigns = []
}: ActionModalsProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  // Lead form
  const [leadName, setLeadName] = useState('');
  const [leadCompany, setLeadCompany] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadSource, setLeadSource] = useState<Lead['source']>('Manual');
  const [leadValue, setLeadValue] = useState('');
  const [leadError, setLeadError] = useState('');

  // Campaign form
  const [campaignName, setCampaignName] = useState('');
  const [campaignChannel, setCampaignChannel] = useState('LinkedIn + X');
  const [campaignBudget, setCampaignBudget] = useState('$2,500');

  // Content form
  const [contentPrompt, setContentPrompt] = useState('');
  const [contentType, setContentType] = useState('Social Broadcast');

  // Schedule form with Multi-Platform selection
  const [schedulePlatforms, setSchedulePlatforms] = useState<string[]>(['LinkedIn', 'X (Twitter)']);
  const [scheduleTitle, setScheduleTitle] = useState('');
  const [scheduleTime, setScheduleTime] = useState('Tomorrow, 9:00 AM');
  const [scheduleText, setScheduleText] = useState('');
  const [scheduleAttachments, setScheduleAttachments] = useState<MediaAttachment[]>([]);
  const [scheduleCampaignId, setScheduleCampaignId] = useState('');

  const toggleModalSchedulePlatform = (platform: string) => {
    setSchedulePlatforms(prev => 
      prev.includes(platform)
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
  };

  if (!activeModal) return null;

  const handleCreateLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim()) return;
    if (!leadPhone.trim() && !leadEmail.trim()) {
      setLeadError('Add a phone number or an email so the lead can be reached.');
      return;
    }

    // Only what the person typed is saved. Nothing is invented: no placeholder company, value or score.
    const newLead: Lead = {
      id: `lead-${Date.now()}`,
      name: leadName.trim(),
      company: leadCompany.trim(),
      email: leadEmail.trim() || undefined,
      phone: leadPhone.trim() || undefined,
      source: leadSource,
      status: 'New',
      value: leadValue.trim(),
      lastActivity: 'Just added, Manual entry',
      score: 0
    };

    onAddLead(newLead);
    onNotify('Lead added', `${leadName} was added to your leads.`);
    setLeadName(''); setLeadCompany(''); setLeadEmail(''); setLeadPhone(''); setLeadValue(''); setLeadSource('Manual'); setLeadError('');
    onClose();
  };

  const handleCreateCampaignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignName.trim()) return;

    const newCampaign: Campaign = {
      id: `camp-${Date.now()}`,
      name: campaignName.trim(),
      objective: `Drive targeted conversions across ${campaignChannel}`,
      channel: campaignChannel,
      status: 'Draft',
      impressions: '0',
      leads: 0,
      conversion: '0.0%',
      budget: campaignBudget,
      startDate: 'Today',
      endDate: '30 Days',
      progress: 5,
      owner: 'You'
    };

    onAddCampaign(newCampaign);
    onNotify('Campaign draft created', `"${campaignName}" was saved as a draft. Review it before it goes live.`);
    onClose();
  };

  const handleGenerateContentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNotify('Asset Synthesized', `New ${contentType} drafted and saved to Creative Lab archives.`);
    onClose();
  };

  const handleSchedulePostSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (schedulePlatforms.length === 0) return;
    if (!scheduleText.trim()) return;

    const newPost: ScheduledPost = {
      id: `post-${Date.now()}`,
      title: scheduleTitle.trim() || scheduleText.slice(0, 50) || 'Scheduled Broadcast',
      content: scheduleText.trim(),
      platforms: [...schedulePlatforms],
      scheduledTime: scheduleTime.trim() || 'Tomorrow, 9:00 AM',
      status: 'Queued',
      tags: ['#broadcast'],
      campaignId: scheduleCampaignId || undefined,
      mediaCount: scheduleAttachments.length,
      mediaAttachments: [...scheduleAttachments],
      author: 'You',
      createdAt: 'Just now'
    };

    onAddScheduledPost?.(newPost);
    onNotify('Broadcast Scheduled', `Queued for distribution to ${schedulePlatforms.join(', ')} at ${newPost.scheduledTime}.`);
    setScheduleText('');
    setScheduleTitle('');
    setScheduleAttachments([]);
    setScheduleCampaignId('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div 
        className={`relative w-full max-w-lg rounded-2xl p-6 sm:p-8 shadow-2xl animate-scaleUp max-h-[92svh] overflow-y-auto border transition-colors ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-surface border-line text-ink'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Close Button */}
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-6 right-6 p-1.5 rounded-lg transition-colors cursor-pointer ${
            isLight
              ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
              : 'text-ink-3 hover:text-ink hover:bg-slate-800'
          }`}
          aria-label="Close modal"
        >
          <X className="w-5 h-5" strokeWidth={1.5} />
        </button>

        {/* 1. Modal: Add Lead */}
        {activeModal === 'lead' && (
          <form onSubmit={handleCreateLeadSubmit} className="space-y-6">
            <div>
              <span className="text-[12px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400 block mb-1">
                PIPELINE REGISTRATION
              </span>
              <h3 className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                isLight ? 'text-slate-900' : 'text-ink'
              }`}>
                Add Inbound Lead
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className={`block text-[12px] font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-slate-600' : 'text-ink-2'
                }`}>
                  Contact Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Maya Lin"
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs focus:outline-none focus:border-teal-600 transition-colors ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white'
                      : 'bg-surface-raised border-line text-ink'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-[12px] font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-slate-600' : 'text-ink-2'
                }`}>
                  Company (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Forma Spatial Concepts"
                  value={leadCompany}
                  onChange={(e) => setLeadCompany(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs focus:outline-none focus:border-teal-600 transition-colors ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white'
                      : 'bg-surface-raised border-line text-ink'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`block text-[12px] font-semibold uppercase tracking-wider mb-1.5 ${isLight ? 'text-slate-600' : 'text-ink-2'}`}>Phone</label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={leadPhone}
                    onChange={(e) => { setLeadPhone(e.target.value); setLeadError(''); }}
                    className={`w-full px-3 py-2 rounded-lg border text-xs focus:outline-none focus:border-teal-600 transition-colors ${isLight ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white' : 'bg-surface-raised border-line text-ink'}`}
                  />
                </div>
                <div>
                  <label className={`block text-[12px] font-semibold uppercase tracking-wider mb-1.5 ${isLight ? 'text-slate-600' : 'text-ink-2'}`}>Email</label>
                  <input
                    type="email"
                    placeholder="name@company.com"
                    value={leadEmail}
                    onChange={(e) => { setLeadEmail(e.target.value); setLeadError(''); }}
                    className={`w-full px-3 py-2 rounded-lg border text-xs focus:outline-none focus:border-teal-600 transition-colors ${isLight ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white' : 'bg-surface-raised border-line text-ink'}`}
                  />
                </div>
              </div>
              {leadError && <p className="text-[13px] text-danger m-0" role="alert">{leadError}</p>}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`block text-[12px] font-semibold uppercase tracking-wider mb-1.5 ${
                    isLight ? 'text-slate-600' : 'text-ink-2'
                  }`}>
                    Source
                  </label>
                  <select
                    value={leadSource}
                    onChange={(e) => setLeadSource(e.target.value as any)}
                    className={`w-full px-2.5 py-2 rounded-lg border text-xs focus:outline-none focus:border-teal-600 transition-colors cursor-pointer ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white'
                        : 'bg-surface-raised border-line text-ink'
                    }`}
                  >
                    <option value="Manual">Manual or unknown</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Instagram">Instagram</option>
                    <option value="Website">Website</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="Referral">Referral</option>
                  </select>
                </div>

                <div>
                  <label className={`block text-[12px] font-semibold uppercase tracking-wider mb-1.5 ${
                    isLight ? 'text-slate-600' : 'text-ink-2'
                  }`}>
                    Estimated value (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ₹2,50,000"
                    value={leadValue}
                    onChange={(e) => setLeadValue(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs focus:outline-none focus:border-teal-600 transition-colors ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white'
                        : 'bg-surface-raised border-line text-ink'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className={`pt-4 border-t flex items-center justify-end space-x-3 ${
              isLight ? 'border-slate-200' : 'border-line-subtle'
            }`}>
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                  isLight ? 'text-slate-500 hover:text-slate-800' : 'text-ink-2 hover:text-ink'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-teal-600 hover:bg-teal-700 text-ink px-5 py-2.5 rounded-lg font-semibold text-xs transition-colors cursor-pointer shadow-xs"
              >
                Register Lead
              </button>
            </div>
          </form>
        )}

        {/* 2. Modal: Create Campaign */}
        {activeModal === 'campaign' && (
          <form onSubmit={handleCreateCampaignSubmit} className="space-y-6">
            <div>
              <span className="text-[11px] uppercase tracking-widest-plus text-ink-2 block mb-1">
                DISTRIBUTION SETUP
              </span>
              <h3 className="font-display font-semibold text-2xl sm:text-3xl font-normal text-ink">
                Create Campaign
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] uppercase tracking-widest text-ink-2 mb-1.5 font-medium">
                  Campaign Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kyoto Spatial Architectural Narrative"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full bg-surface-raised border border-line text-ink px-3 py-2 rounded-[8px] focus:outline-none focus:border-line-strong"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-ink-2 mb-1.5 font-medium">
                    Broadcast Channels
                  </label>
                  <input
                    type="text"
                    value={campaignChannel}
                    onChange={(e) => setCampaignChannel(e.target.value)}
                    className="w-full bg-surface-raised border border-line text-ink px-3 py-2 rounded-[8px] focus:outline-none focus:border-line-strong"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-ink-2 mb-1.5 font-medium">
                    Allocated Budget
                  </label>
                  <input
                    type="text"
                    value={campaignBudget}
                    onChange={(e) => setCampaignBudget(e.target.value)}
                    className="w-full bg-surface-raised border border-line text-ink px-3 py-2 rounded-[8px] focus:outline-none focus:border-line-strong"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-line-subtle flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs uppercase tracking-widest text-ink-2 hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-brand text-on-brand px-6 py-2.5 rounded-[8px] font-semibold uppercase tracking-widest text-xs hover:bg-brand-hover transition-colors cursor-pointer"
              >
                Launch Cadence
              </button>
            </div>
          </form>
        )}

        {/* 3. Modal: Generate Content */}
        {activeModal === 'content' && (
          <form onSubmit={handleGenerateContentSubmit} className="space-y-6">
            <div>
              <span className="text-[11px] uppercase tracking-widest-plus text-ink-2 block mb-1">
                RAPID SYNTHESIS
              </span>
              <h3 className="font-display font-semibold text-2xl sm:text-3xl font-normal text-ink">
                Generate Content
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] uppercase tracking-widest text-ink-2 mb-1.5 font-medium">
                  Format
                </label>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value)}
                  className="w-full bg-surface-raised border border-line text-ink px-2.5 py-2 rounded-[8px] focus:outline-none focus:border-line-strong"
                >
                  <option value="Social Broadcast">Social Broadcast (X & LinkedIn)</option>
                  <option value="Direct Outreach Email">Direct Outreach Email</option>
                  <option value="Editorial Brief">Editorial Brief / Essay</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-widest text-ink-2 mb-1.5 font-medium">
                  Topic or Key Thesis
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Announce our upcoming digital residency. Highlight the balance between zero latency and aesthetic calm."
                  value={contentPrompt}
                  onChange={(e) => setContentPrompt(e.target.value)}
                  className="w-full bg-surface-raised border border-line text-ink p-3 rounded-[8px] focus:outline-none focus:border-line-strong resize-none font-normal"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-line-subtle flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs uppercase tracking-widest text-ink-2 hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-brand text-on-brand px-6 py-2.5 rounded-[8px] font-semibold uppercase tracking-widest text-xs hover:bg-brand-hover transition-colors cursor-pointer"
              >
                Generate & Save
              </button>
            </div>
          </form>
        )}

        {/* 4. Modal: Schedule Post */}
        {activeModal === 'schedule' && (
          <form onSubmit={handleSchedulePostSubmit} className="space-y-6">
            <div>
              <span className="text-[11px] uppercase tracking-widest-plus text-ink-2 block mb-1">
                QUEUE DISPATCH
              </span>
              <h3 className="font-display font-semibold text-2xl sm:text-3xl font-normal text-ink">
                Schedule Post
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              {/* Multi-Platform Selection */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] uppercase tracking-widest text-ink-2 font-medium">
                    Destination Platforms ({schedulePlatforms.length} selected)
                  </label>
                  <div className="flex items-center space-x-2 text-[11px] ">
                    <button
                      type="button"
                      onClick={() => setSchedulePlatforms(['LinkedIn', 'X (Twitter)', 'Substack', 'Instagram', 'Threads'])}
                      className="text-ink-2 hover:text-ink underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSchedulePlatforms([])}
                      className="text-ink-3 hover:text-ink underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {['LinkedIn', 'X (Twitter)', 'Substack', 'Instagram', 'Threads'].map(p => {
                    const isSelected = schedulePlatforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => toggleModalSchedulePlatform(p)}
                        className={`text-xs uppercase tracking-wider px-3 py-1.5 border rounded-[8px] transition-colors cursor-pointer flex items-center space-x-1.5  ${
                          isSelected 
                            ? 'text-ink border-line-strong bg-surface-hover' 
                            : 'text-ink-3 border-line hover:text-ink'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 text-ok" />}
                        <span>{p}</span>
                      </button>
                    );
                  })}
                </div>
                {schedulePlatforms.length === 0 && (
                  <p className="text-[11px] text-warn mt-1 ">
                    Select at least one destination platform.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-ink-2 mb-1.5 font-medium">
                    Broadcast Topic / Title
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Atelier Architecture Insights"
                    value={scheduleTitle}
                    onChange={(e) => setScheduleTitle(e.target.value)}
                    className="w-full bg-surface-raised border border-line text-ink px-3 py-2 rounded-[8px] focus:outline-none focus:border-line-strong"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-ink-2 mb-1.5 font-medium">
                    Dispatch Slot
                  </label>
                  <input
                    type="text"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="w-full bg-surface-raised border border-line text-ink px-3 py-2 rounded-[8px] focus:outline-none focus:border-line-strong"
                  />
                </div>
              </div>

              {campaigns.length > 0 && (
                <div>
                  <label htmlFor="schedule-campaign" className="block text-[11px] uppercase tracking-widest text-ink-2 mb-1.5 font-medium">
                    Campaign (optional)
                  </label>
                  <select
                    id="schedule-campaign"
                    value={scheduleCampaignId}
                    onChange={(e) => setScheduleCampaignId(e.target.value)}
                    className="w-full bg-surface-raised border border-line text-ink px-3 py-2 rounded-[8px] focus:outline-none focus:border-line-strong"
                  >
                    <option value="">None</option>
                    {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] uppercase tracking-widest text-ink-2 mb-1.5 font-medium">
                  Message Content
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Type post copy or paste from Creative Lab..."
                  value={scheduleText}
                  onChange={(e) => setScheduleText(e.target.value)}
                  className="w-full bg-surface-raised border border-line text-ink p-3 rounded-[8px] focus:outline-none focus:border-line-strong resize-none font-normal"
                />
              </div>

              {/* Media Attachment Picker */}
              <div className="pt-2 border-t border-line-subtle">
                <MediaAttachmentPicker
                  attachments={scheduleAttachments}
                  onChange={setScheduleAttachments}
                  compact={true}
                  label="Attach Media Assets (Optional)"
                  helperText="Attach images, slides, or documents to be released with this broadcast."
                />
              </div>
            </div>

            <div className="pt-4 border-t border-line-subtle flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs uppercase tracking-widest text-ink-2 hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={schedulePlatforms.length === 0 || !scheduleText.trim()}
                className="bg-brand text-on-brand px-6 py-2.5 rounded-[8px] font-semibold uppercase tracking-widest text-xs hover:bg-brand-hover transition-colors cursor-pointer disabled:opacity-40"
              >
                Schedule Release
              </button>
            </div>
          </form>
        )}

        {/* 5. Modal: Lead Details viewer */}
        {activeModal === 'lead-details' && selectedLead && (
          <div className="space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[12px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400 block mb-1">
                  LEAD PROFILE, SCORE {selectedLead.score}/100
                </span>
                <h3 className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                  isLight ? 'text-slate-900' : 'text-ink'
                }`}>
                  {selectedLead.name}
                </h3>
                <p className={`text-xs mt-0.5 ${
                  isLight ? 'text-slate-500' : 'text-ink-2'
                }`}>
                  {selectedLead.company}
                </p>
              </div>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-md border ${
                isLight ? 'bg-slate-100 border-slate-200 text-slate-800' : 'border-line-strong text-ink'
              }`}>
                {selectedLead.status}
              </span>
            </div>

            <div className={`grid grid-cols-2 gap-4 p-4 rounded-xl border text-xs ${
              isLight ? 'bg-slate-50 border-slate-200/90' : 'bg-surface-raised border-line'
            }`}>
              <div>
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${
                  isLight ? 'text-slate-500' : 'text-ink-3'
                }`}>
                  Channel
                </p>
                <p className={`font-semibold mt-0.5 ${isLight ? 'text-slate-900' : 'text-ink'}`}>
                  {selectedLead.source}
                </p>
              </div>
              <div>
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${
                  isLight ? 'text-slate-500' : 'text-ink-3'
                }`}>
                  Retainer Value
                </p>
                <p className={`font-semibold mt-0.5 ${isLight ? 'text-slate-900' : 'text-ink'}`}>
                  {selectedLead.value}
                </p>
              </div>
              <div className="col-span-2">
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${
                  isLight ? 'text-slate-500' : 'text-ink-3'
                }`}>
                  Email
                </p>
                <p className={`font-medium mt-0.5 ${isLight ? 'text-slate-800' : 'text-ink'}`}>
                  {selectedLead.email}
                </p>
              </div>
              <div className="col-span-2">
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${
                  isLight ? 'text-slate-500' : 'text-ink-3'
                }`}>
                  Last Activity
                </p>
                <p className={`mt-0.5 ${isLight ? 'text-slate-600' : 'text-ink-2'}`}>
                  {selectedLead.lastActivity}
                </p>
              </div>
            </div>

            <div className={`flex items-center justify-end space-x-3 pt-4 border-t ${
              isLight ? 'border-slate-200' : 'border-line-subtle'
            }`}>
              <button
                type="button"
                onClick={() => {
                  onNotify('Response Queued', `AI draft prepared for ${selectedLead.name}.`);
                  onClose();
                }}
                className="bg-teal-600 hover:bg-teal-700 text-ink px-5 py-2.5 rounded-lg font-semibold text-xs transition-colors cursor-pointer shadow-xs"
              >
                Send Personalized Reply
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
