import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { usePersisted } from '../settings/store';
import { NxModal } from '../followups/FollowUpKit';

export interface Competitor { id: string; name: string; followers?: string; note?: string }

const MAX = 9;

/** Sample pages to pick from in this demo. Names and numbers are made up. */
const CATALOG: Competitor[] = [
  { id: 'c1', name: 'Urban Nest Interiors', followers: '48.2K', note: 'Interior design · Mumbai' },
  { id: 'c2', name: 'Casa Verde Studio', followers: '31.7K', note: 'Residential interiors · Pune' },
  { id: 'c3', name: 'Hearth & Home Design', followers: '22.4K', note: 'Home decor · Bengaluru' },
  { id: 'c4', name: 'Studio Meraki', followers: '19.8K', note: 'Boutique design · Delhi' },
  { id: 'c5', name: 'Oakline Interiors', followers: '64.5K', note: 'Modular kitchens · Hyderabad' },
  { id: 'c6', name: 'Maison Pune', followers: '12.1K', note: 'Luxury interiors · Pune' },
  { id: 'c7', name: 'Livable Spaces', followers: '27.9K', note: 'Office interiors · Pune' },
  { id: 'c8', name: 'Nova Habitat', followers: '35.0K', note: 'Turnkey interiors · Chennai' },
  { id: 'c9', name: 'The Design Loft', followers: '16.3K', note: 'Interior design · Ahmedabad' },
  { id: 'c10', name: 'Greywood Studio', followers: '9.6K', note: 'Furniture and interiors · Jaipur' },
  { id: 'c11', name: 'Terra & Tone', followers: '14.2K', note: 'Residential interiors · Kochi' },
  { id: 'c12', name: 'Archway Interiors', followers: '41.0K', note: 'Commercial interiors · Mumbai' },
];

export function useCompetitors() {
  return usePersisted<Competitor[]>('nexora_competitors_v1', []);
}

/** The dismissible "Add a competitor" prompt, and the dialog it opens. */
/** Whether competitor tracking is switched on. Separate from the list, so it can be paused without losing it. */
export function useCompetitorTracking() {
  return usePersisted<boolean>('nexora_competitor_tracking_v1', false);
}

export default function CompetitorTracking({ open, setOpen, list, setList, onNotify }: { open: boolean; setOpen: (v: boolean) => void; list: Competitor[]; setList: (next: Competitor[] | ((prev: Competitor[]) => Competitor[])) => void; onNotify?: (title: string, desc: string) => void }) {
  const [dismissed, setDismissed] = usePersisted<boolean>('nexora_competitor_prompt_dismissed_v1', false);
  const [query, setQuery] = useState('');

  const added = new Set(list.map(c => c.name.toLowerCase()));
  const q = query.trim().toLowerCase();
  const matches = useMemo(
    () => (q ? CATALOG.filter(c => c.name.toLowerCase().includes(q) || (c.note ?? '').toLowerCase().includes(q)) : CATALOG),
    [q],
  );
  const full = list.length >= MAX;
  const canAddTyped = q.length >= 2 && !added.has(q) && !CATALOG.some(c => c.name.toLowerCase() === q);

  const add = (c: Competitor) => {
    if (full || added.has(c.name.toLowerCase())) return;
    setList(prev => [...prev, c]);
    onNotify?.('Competitor added', `${c.name} is now tracked.`);
  };
  const remove = (id: string) => setList(prev => prev.filter(c => c.id !== id));
  const close = () => { setOpen(false); setQuery(''); };

  return (
    <>
      {(!dismissed || list.length > 0) && (
        <section className="nx-panel flex items-start justify-between gap-4 px-6 py-4" aria-label="Competitor tracking">
          <div className="min-w-0">
            <h2 className="font-display text-[16px] font-semibold text-ink m-0">{list.length ? 'Competitors' : 'Add a competitor'}</h2>
            <p className="text-[14px] text-ink-2 mt-1 mb-0">
              {list.length
                ? `Tracking ${list.length} ${list.length === 1 ? 'page' : 'pages'}: ${list.slice(0, 3).map(c => c.name).join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''}. `
                : 'Track your follower and post performance against your competitors. '}
              <button type="button" onClick={() => setOpen(true)} className="min-h-0! p-0! bg-transparent! border-0! text-brand font-semibold hover:underline cursor-pointer">
                {list.length ? 'Edit' : 'Add'}
              </button>
            </p>
          </div>
          {list.length === 0 && (
            <button type="button" aria-label="Dismiss" onClick={() => setDismissed(true)} className="min-h-0! p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-surface-hover cursor-pointer shrink-0">
              <X className="w-5 h-5" />
            </button>
          )}
        </section>
      )}

      {open && (
        <NxModal
          title="Edit competitors"
          onClose={close}
          width={560}
          footer={<button type="button" className="nx-btn primary" onClick={close}>Done</button>}
        >
          <div className="pt-1">
            <h3 className="font-display text-[18px] font-semibold text-ink m-0">Select and track your top competitor</h3>
            <p className="text-[14px] text-ink-3 mt-1 mb-0">Benchmark against key metrics like follower growth</p>
            <p className="text-[13px] text-ink-3 mt-2 mb-4" aria-live="polite">{list.length}/{MAX} competitors added</p>

            <div className="relative mb-4">
              <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search by page name"
                aria-label="Search by page name"
                className="w-full !rounded-full pl-10"
              />
            </div>

            {list.length > 0 && (
              <div className="mb-4">
                <p className="text-[12px] font-medium text-ink-3 m-0 mb-2">Tracking</p>
                <div className="flex flex-wrap gap-2">
                  {list.map(c => (
                    <span key={c.id} className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft text-brand pl-3 pr-1.5 py-1 text-[13px] font-medium">
                      {c.name}
                      <button type="button" aria-label={`Remove ${c.name}`} onClick={() => remove(c.id)} className="min-h-0! p-0.5 rounded-full hover:bg-surface cursor-pointer bg-transparent! border-0! text-brand">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-line-subtle">
              {matches.map(c => {
                const on = added.has(c.name.toLowerCase());
                return (
                  <div key={c.id} className="flex items-center gap-3 py-3 border-b border-line-subtle">
                    <div className="flex-1 min-w-0">
                      <p className="m-0 text-[14px] font-medium text-ink truncate">{c.name}</p>
                      <p className="m-0 text-[12px] text-ink-3 truncate">{c.note}{c.followers ? ` · ${c.followers} followers` : ''}</p>
                    </div>
                    {on ? (
                      <button type="button" className="nx-btn sm" onClick={() => remove(list.find(x => x.name.toLowerCase() === c.name.toLowerCase())!.id)}>Remove</button>
                    ) : (
                      <button type="button" className="nx-btn sm primary" disabled={full} onClick={() => add(c)}>Add</button>
                    )}
                  </div>
                );
              })}
              {matches.length === 0 && !canAddTyped && <p className="text-[13px] text-ink-3 py-6 text-center m-0">No pages match “{query}”.</p>}
              {canAddTyped && (
                <div className="flex items-center gap-3 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="m-0 text-[14px] font-medium text-ink truncate">Track “{query.trim()}”</p>
                    <p className="m-0 text-[12px] text-ink-3">Add this page by name</p>
                  </div>
                  <button type="button" className="nx-btn sm primary" disabled={full} onClick={() => { add({ id: `custom-${Date.now()}`, name: query.trim(), note: 'Added by name' }); setQuery(''); }}>Add</button>
                </div>
              )}
            </div>
            {full && <p className="text-[13px] text-warn mt-3 mb-0" role="status">You have reached the limit of {MAX} competitors. Remove one to add another.</p>}
            <p className="text-[12px] text-ink-3 mt-4 mb-1">Sample pages and numbers are shown in this demo. Live benchmarks need a connected account.</p>
          </div>
        </NxModal>
      )}
    </>
  );
}
