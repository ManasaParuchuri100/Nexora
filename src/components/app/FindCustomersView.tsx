import React, { useEffect, useMemo, useState } from 'react';
import { Search, ShieldCheck, Target } from 'lucide-react';
import { NavCategory, SubCategory } from '../../types';
import { PageHeader, Tabs } from '../ui';
import { usePersisted } from './settings/store';
import { CHANNEL_OPTIONS, EXCLUDED_SEED, INITIAL_DRAFTS, OutreachDraft, PROSPECTS, Prospect } from '../../data/prospecting';
import { AiIcon } from '../ui/AiIcon';

type Tab = 'recommendations' | 'outreach' | 'activity';

interface Props {
  onNavigate: (category: NavCategory, sub?: SubCategory) => void;
  onNotify?: (title: string, desc: string) => void;
}

/** Company name field for an outreach draft. The change is saved when you leave the field or press Enter,
 *  and the old name inside the message is replaced with the new one. */
function CompanyNameField({ draft, onSave }: { draft: OutreachDraft; onSave: (name: string) => void }) {
  const [value, setValue] = useState(draft.company);
  // Show the saved name again when another draft is chosen.
  useEffect(() => setValue(draft.company), [draft.id, draft.company]);
  const commit = () => {
    const next = value.trim();
    if (!next) { setValue(draft.company); return; }
    if (next !== draft.company) onSave(next);
    setValue(next);
  };
  return (
    <div className="nx-field mt-6!">
      <label htmlFor="outreach-company">Company name</label>
      <input
        id="outreach-company"
        type="text"
        value={value}
        onChange={e => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') setValue(draft.company); }}
        autoComplete="organization"
      />
    </div>
  );
}

const initials = (n: string) => n.split(' ').map(w => w[0]).slice(0, 2).join('');

export default function FindCustomersView({ onNavigate, onNotify }: Props) {
  const [tab, setTab] = useState<Tab>('recommendations');
  const [dismissed, setDismissed] = usePersisted<string[]>('nexora_prospect_dismissed_v1', []);
  const [drafts, setDrafts] = usePersisted<OutreachDraft[]>('nexora_outreach_v1', INITIAL_DRAFTS);
  const [approved, setApproved] = usePersisted<string[]>('nexora_outreach_approved_v1', []);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(PROSPECTS[0].id);
  const [draftId, setDraftId] = useState(INITIAL_DRAFTS[0].id);

  const list = useMemo(() => PROSPECTS.filter(p => !dismissed.includes(p.id) && p.name.toLowerCase().includes(query.toLowerCase())), [dismissed, query]);
  const current: Prospect | undefined = list.find(p => p.id === selected) ?? list[0];
  const queue = drafts.filter(d => !approved.includes(d.id));
  const draft = queue.find(d => d.id === draftId) ?? queue[0];

  const approveProspect = (p: Prospect) => {
    const d: OutreachDraft = { id: `d-${p.id}`, company: p.name, contact: 'Sample contact', role: p.role, channel: p.channel === 'Business email' ? 'Business email' : p.channel, text: `Hi, I noticed ${p.name} is ${p.signal.toLowerCase()}. ${p.signalDetail} Nexora replies to every enquiry instantly, qualifies it and books the next step. Would a short walkthrough help?` };
    setDrafts(prev => (prev.some(x => x.id === d.id) ? prev : [...prev, d]));
    setDismissed(prev => [...prev, p.id]);
    onNotify?.('Outreach prepared', `A draft for ${p.name} is waiting in the Outreach queue. Nothing is sent until you approve it.`);
    setTab('outreach');
    setDraftId(d.id);
  };

  const upDraft = (id: string, patch: Partial<OutreachDraft>) => setDrafts(prev => prev.map(d => (d.id === id ? { ...d, ...patch } : d)));

  return (
    <div className="space-y-[16px] pb-12 animate-fadeIn text-ink">
      <PageHeader
        title="Find customers"
        subtitle="Review recommended companies and let the agent prepare personalised outreach for your approval."
      />

      <section className="nx-panel nx-pad flex flex-wrap items-center gap-4" aria-label="Active research brief">
        <span className="w-10 h-10 rounded-[10px] bg-brand-soft text-brand grid place-items-center shrink-0"><AiIcon className="w-5 h-5" /></span>
        <div className="flex-1 min-w-[220px]">
          <p className="m-0 text-[16px] font-semibold text-ink">UAE property pilot</p>
          <p className="m-0 text-[13px] text-ink-3">Property agencies, United Arab Emirates, 11–200 employees</p>
        </div>
        <button type="button" className="nx-btn" onClick={() => onNavigate('campaigns', 'create-campaign')}>Set up campaign</button>
        <button type="button" className="nx-btn primary" onClick={() => onNotify?.('Sample research run', 'Three sample companies were refreshed. No external data was fetched.')}>Find prospects</button>
      </section>

      <p className="m-0 inline-flex items-center gap-2 text-[13px] text-ink-3"><ShieldCheck className="w-4 h-4 text-ok" aria-hidden="true" />Demo, Sample businesses, profiles and drafts. No external data or messages.</p>

      <Tabs<Tab>
        idPrefix="prospect"
        label="Find customers sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'recommendations', label: `Recommendations ${list.length}` },
          { id: 'outreach', label: `Outreach ${queue.length}` },
          { id: 'activity', label: 'Activity' },
        ]}
      />

      {tab === 'recommendations' && (
        <div className="grid gap-[16px] lg:grid-cols-[minmax(280px,380px)_minmax(0,1fr)] items-start">
          <section className="nx-panel nx-pad">
            <h2 className="text-[16px] font-semibold m-0 mb-3">Recommended companies</h2>
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search companies…" aria-label="Search companies" className="pl-9!" />
            </div>
            {list.length === 0 && <p className="text-[13px] text-ink-3 py-6 text-center m-0">No recommendations left. Run a new search to see more.</p>}
            <ul className="list-none m-0 p-0">
              {list.map(p => {
                const on = current?.id === p.id;
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => setSelected(p.id)} aria-pressed={on}
                      className={`w-full text-left flex items-center gap-3 px-3 py-3 border-0! border-b! border-line-subtle! rounded-[8px]! cursor-pointer min-h-0! ${on ? 'bg-brand-soft!' : 'bg-transparent! hover:bg-surface-hover!'}`}>
                      <span className="w-9 h-9 rounded-[8px] bg-surface-raised text-ink-2 text-[12px] font-semibold grid place-items-center shrink-0">{initials(p.name)}</span>
                      <span className="flex-1 min-w-0">
                        <strong className="block text-[14px] text-ink">{p.name}</strong>
                        <span className="block text-[12px] text-ink-3">{p.city}</span>
                        <span className="block text-[12px] text-ink-3 truncate">{p.signal}</span>
                      </span>
                      <span className="text-right shrink-0"><strong className="block text-[20px] text-brand tabular-nums">{p.fit}</strong><span className="text-[11px] text-ink-3">fit</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {current && (
            <section className="nx-panel nx-pad" aria-label={`${current.name} details`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-block text-[11px] font-semibold text-brand bg-brand-soft rounded-full px-2.5 py-0.5 mb-2">AI-recommended prospect</span>
                  <h2 className="text-[24px] font-semibold tracking-[-0.02em] m-0">{current.name}</h2>
                  <p className="m-0 mt-1 text-[13px] text-ink-3">{current.city}, {current.size}</p>
                </div>
                <div className="text-right shrink-0"><strong className="text-[32px] text-brand tabular-nums">{current.fit}</strong><span className="text-ink-3">/100</span><p className="m-0 text-[12px] text-ink-3">Sample fit score</p></div>
              </div>

              <div className="rounded-[10px] border border-line-subtle p-4 mt-5">
                <p className="m-0 text-[14px] font-semibold">Why this company?</p>
                <p className="m-0 mt-2 text-[15px] font-semibold text-ink">{current.signal}</p>
                <p className="m-0 mt-1 text-[14px] text-ink-2">{current.signalDetail}</p>
                <p className="m-0 mt-2 text-[12px] text-ink-3">Sample source: {current.source}</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2 mt-4">
                <div className="rounded-[10px] border border-line-subtle p-4">
                  <p className="m-0 text-[12px] text-ink-3">Suggested decision-maker</p>
                  <p className="m-0 mt-1 text-[15px] font-semibold">{current.role}</p>
                  <p className="m-0 mt-1 text-[12px] text-ink-3">Fictional role, enrichment follows approval</p>
                </div>
                <div className="rounded-[10px] border border-line-subtle p-4">
                  <p className="m-0 text-[12px] text-ink-3">Recommended first channel</p>
                  <p className="m-0 mt-1 text-[15px] font-semibold">{current.channel}</p>
                  <p className="m-0 mt-1 text-[12px] text-ink-3">{current.channelWhy}</p>
                </div>
              </div>

              <div className="nx-callout mt-4">
                <p className="m-0 text-[14px] font-semibold inline-flex items-center gap-2"><Target className="w-4 h-4 text-brand" aria-hidden="true" />What the agent will do next</p>
                <p className="m-0 mt-1 text-[13px] text-ink-2">Prepare the sample role and contact profile, select a suitable channel and write a tailored draft. You review the message before outreach.</p>
              </div>

              <div className="flex justify-end gap-3 mt-5 pt-4 border-t border-line-subtle">
                <button type="button" className="nx-btn" onClick={() => { setDismissed(prev => [...prev, current.id]); onNotify?.('Dismissed', `${current.name} was moved to Activity. You can restore it there.`); }}>Dismiss</button>
                <button type="button" className="nx-btn primary" onClick={() => approveProspect(current)}>Approve &amp; prepare outreach</button>
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'outreach' && (
        <div className="grid gap-[16px] lg:grid-cols-[minmax(280px,380px)_minmax(0,1fr)] items-start">
          <section className="nx-panel nx-pad">
            <h2 className="text-[16px] font-semibold m-0 mb-3">Outreach queue</h2>
            {queue.length === 0 && <p className="text-[13px] text-ink-3 py-6 text-center m-0">Nothing waiting. Approve a recommendation to prepare outreach.</p>}
            <ul className="list-none m-0 p-0">
              {queue.map(d => (
                <li key={d.id}>
                  <button type="button" onClick={() => setDraftId(d.id)} aria-pressed={draft?.id === d.id}
                    className={`w-full text-left flex items-center gap-3 px-3 py-3 border-0! border-b! border-line-subtle! rounded-[8px]! cursor-pointer min-h-0! ${draft?.id === d.id ? 'bg-brand-soft!' : 'bg-transparent! hover:bg-surface-hover!'}`}>
                    <span className="w-9 h-9 rounded-[8px] bg-surface-raised text-ink-2 text-[12px] font-semibold grid place-items-center shrink-0">{initials(d.company)}</span>
                    <span className="flex-1 min-w-0"><strong className="block text-[14px]">{d.company}</strong><span className="text-[12px] text-ink-3">{d.channel}</span></span>
                    <span className="text-[12px] text-warn font-medium shrink-0">Draft ready</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {draft && (
            <section className="nx-panel nx-pad nx-create" aria-label={`Outreach to ${draft.company}`}>
              <span className="inline-block text-[11px] font-semibold text-warn bg-warn-soft rounded-full px-2.5 py-0.5 mb-2">Draft ready</span>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] m-0">{draft.company}</h2>
              <p className="m-0 mt-1 text-[13px] text-ink-3">{draft.contact}, {draft.role}, fictional profile</p>

              <CompanyNameField
                draft={draft}
                onSave={name => upDraft(draft.id, { company: name, text: draft.text.split(draft.company).join(name) })}
              />

              <div className="nx-field">
                <label>Outreach channel</label>
                <div className="flex flex-wrap gap-[7px]" role="group" aria-label="Outreach channel">
                  {CHANNEL_OPTIONS.map(c => (
                    <button key={c.id} type="button" aria-pressed={draft.channel === c.id} className={`nx-chip ${draft.channel === c.id ? 'active' : ''}`} onClick={() => upDraft(draft.id, { channel: c.id })}>
                      {c.id} <span className="text-ink-3 font-normal">{c.note}</span>
                    </button>
                  ))}
                </div>
                {draft.channel === 'LinkedIn' && <p className="text-[12px] text-ink-3 mt-2 mb-0">Sample professional-role match. Prepare a manual connection or message task. Personal LinkedIn DMs are never automated.</p>}
                {draft.channel === 'WhatsApp' && <p className="text-[12px] text-warn mt-2 mb-0">Eligibility check: WhatsApp needs the contact's opt-in before any message.</p>}
              </div>

              <div className="nx-field">
                <label>Recipient / route</label>
                <p className="m-0 text-[14px] text-ink-2">{draft.contact}, {draft.role}, fictional professional profile</p>
              </div>

              <div className="nx-field">
                <label htmlFor="outreach-text">Sample outreach, personalised message</label>
                <textarea id="outreach-text" rows={7} value={draft.text} onChange={e => upDraft(draft.id, { text: e.target.value })} />
                <div className="flex items-center justify-between mt-2">
                  <button type="button" className="min-h-0! p-0! bg-transparent! border-0! text-[13px] text-brand font-medium hover:underline cursor-pointer"
                    onClick={() => upDraft(draft.id, { text: `Hi ${draft.contact.split(' ')[0]}, ${draft.company} caught our eye. Nexora answers every enquiry within a minute, qualifies it and books the next step. Open to a short walkthrough this week?` })}>
                    Regenerate sample draft
                  </button>
                  <span className="text-[12px] text-ink-3">Edits save locally, no messages sent</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-line-subtle">
                <span className="text-[13px] text-ink-3">Review the exact message and selected channel.</span>
                <button type="button" className="nx-btn primary" onClick={() => { setApproved(prev => [...prev, draft.id]); onNotify?.('Outreach approved', `${draft.company} was approved on ${draft.channel}. In this demo nothing is sent.`); }}>Approve outreach</button>
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'activity' && (
        <div className="space-y-[16px]">
          <section className="nx-panel nx-pad">
            <h2 className="text-[16px] font-semibold m-0">Acquisition activity</h2>
            <p className="m-0 mt-1 text-[13px] text-ink-3">Review simulated runs and outcomes. These are not actual conversion or usage figures.</p>
            <div className="nx-grid nx-thirds mt-4" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              {[['Sample outreach', String(approved.length)], ['Interested replies', '0'], ['Positive reply rate', '—'], ['Opt-outs', '0']].map(([l, v]) => (
                <div key={l} className="nx-metric"><span className="text-[13px] text-ink-3">{l}</span><div className="nx-number tabular-nums">{v}</div></div>
              ))}
            </div>
          </section>
          <section className="nx-panel nx-pad">
            <h2 className="text-[16px] font-semibold m-0 mb-3">Research runs</h2>
            <div className="nx-row"><div className="flex-1"><strong>UAE property pilot</strong><p>Sample run, today, Company websites, Careers, Public business signals</p></div><span className="text-[13px] text-ink-2">6 sample candidates</span></div>
          </section>
          <section className="nx-panel nx-pad">
            <div className="flex items-center justify-between"><h2 className="text-[16px] font-semibold m-0">Excluded contacts</h2>
              <button type="button" className="nx-btn sm" onClick={() => onNotify?.('Sample list exported', 'This is a demo. No file was created.')}>Export sample list</button></div>
            {[...EXCLUDED_SEED.map(x => ({ id: x.id, name: x.name, restore: false })), ...PROSPECTS.filter(p => dismissed.includes(p.id) && !drafts.some(d => d.id === `d-${p.id}`)).map(p => ({ id: p.id, name: p.name, restore: true }))].map(x => (
              <div key={x.id} className="nx-row">
                <div className="flex-1"><strong>{x.name}</strong><p>Dismissed</p></div>
                {x.restore && <button type="button" className="nx-btn sm" onClick={() => setDismissed(prev => prev.filter(i => i !== x.id))}>Restore to review</button>}
              </div>
            ))}
            <p className="text-[12px] text-ink-3 mt-3 mb-0">Suppressed contacts cannot be reactivated or sent follow-ups through this demo.</p>
          </section>
        </div>
      )}
    </div>
  );
}
