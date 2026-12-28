import React, { useState } from 'react';

import { usePersisted } from './settings/store';
import { LiquidHeart } from '../ui/motion/LiquidHeart';

const Note = ({ children }: { children: React.ReactNode }) => <p className="text-[12px] text-ink-3 mt-3 mb-0">{children}</p>;

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="nx-metric">
      <span className="text-[13px] text-ink-3">{label}*</span>
      <div className="nx-number tabular-nums">{value}</div>
      <p className="m-0 text-[12px] text-ink-3">{hint}</p>
    </div>
  );
}

function Header({ title, sub, brand, setBrand, market, setMarket, onRun }: { title: string; sub: string; brand: string; setBrand: (v: string) => void; market: string; setMarket: (v: string) => void; onRun: () => void }) {
  return (
    <section className="nx-panel nx-pad nx-create">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="text-[18px] font-semibold m-0">{title}</h2><p className="m-0 mt-0.5 text-[13px] text-ink-3">{sub}</p></div>
        <span className="text-[11px] font-semibold text-brand bg-brand-soft rounded-full px-2.5 py-0.5">Interactive sample data</span>
      </div>
      <div className="flex flex-wrap items-end gap-3 mt-4">
        <div className="nx-field mb-0! flex-1 min-w-[200px]"><label htmlFor={`${title}-brand`}>Brand / website</label><input id={`${title}-brand`} value={brand} onChange={e => setBrand(e.target.value)} /></div>
        <div className="nx-field mb-0! flex-1 min-w-[200px]"><label htmlFor={`${title}-market`}>Target market</label><input id={`${title}-market`} value={market} onChange={e => setMarket(e.target.value)} /></div>
        <button type="button" className="nx-btn primary" onClick={onRun}>Run sample research</button>
      </div>
      <p className="text-[12px] text-ink-3 mt-3 mb-0"><strong className="text-ink-2">Illustrative baseline.</strong> No external data connected.</p>
    </section>
  );
}

const useBrief = () => usePersisted<{ brand: string; market: string }>('nexora_research_brief_v1', { brand: 'acmestudio.com', market: 'Dubai, UAE' });

/* ----------------------------- SEO ----------------------------- */
const KEYWORDS: Array<[string, string, number, string, number]> = [
  ['AI lead automation', 'Commercial', 4800, '#17', 42],
  ['WhatsApp lead management', 'Transactional', 2400, '#9', 31],
  ['AI marketing for small business', 'Commercial', 1900, '#28', 37],
  ['property lead follow-up', 'Transactional', 880, 'Not ranked', 24],
  ['automated customer engagement', 'Commercial', 1600, '#14', 38],
  ['AI appointment booking', 'Transactional', 720, '#22', 29],
];

export function SeoResearch({ onNotify, onPlan }: { onNotify?: (t: string, d: string) => void; onPlan?: () => void }) {
  const [b, setB] = useBrief();
  const [sub, setSub] = useState<'Keywords' | 'Competitor gaps' | 'Backlinks' | 'Technical audit' | 'Organic traffic'>('Keywords');
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[16px]">
      <Header title="SEO intelligence" sub="Keywords, rankings and technical health" brand={b.brand} setBrand={v => setB({ ...b, brand: v })} market={b.market} setMarket={v => setB({ ...b, market: v })} onRun={() => onNotify?.('Sample research complete', 'Illustrative results refreshed. No external data was used.')} />
      <div className="nx-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <Stat label="Tracked keywords" value="6" hint="Sample keyword set" />
        <Stat label="Top 10 rankings" value="1" hint="Sample Google positions" />
        <Stat label="Keyword gaps" value="6" hint="Competitor ahead" />
        <Stat label="Organic visits" value="810" hint="Illustrative monthly estimate" />
      </div>
      <section className="nx-panel nx-pad">
        <h2 className="text-[16px] font-semibold m-0">Search performance &amp; opportunities</h2>
        <p className="m-0 mt-1 text-[13px] text-ink-3">Discover keywords, benchmark competitors and identify site improvements.</p>
        <div className="flex flex-wrap gap-[7px] my-4" role="group" aria-label="SEO views">
          {(['Keywords', 'Competitor gaps', 'Backlinks', 'Technical audit', 'Organic traffic'] as const).map(t => (
            <button key={t} type="button" aria-pressed={sub === t} className={`nx-chip ${sub === t ? 'active' : ''}`} onClick={() => setSub(t)}>{t}</button>
          ))}
        </div>
        {sub === 'Keywords' || sub === 'Competitor gaps' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] [&_th:first-child]:text-left">
              <thead><tr><th>Keyword</th><th>Intent</th><th className="text-right">Monthly volume*</th><th className="text-right">Brand rank*</th><th className="text-right">Difficulty*</th><th className="text-right">Action</th></tr></thead>
              <tbody>
                {KEYWORDS.filter(k => sub === 'Keywords' || k[3] === 'Not ranked' || Number(k[3].slice(1)) > 14).map(k => (
                  <tr key={k[0]}>
                    <td className="font-medium text-ink">{k[0]}</td><td>{k[1]}</td>
                    <td className="text-right tabular-nums">{k[2].toLocaleString('en-IN')}</td><td className="text-right">{k[3]}</td><td className="text-right tabular-nums">{k[4]}/100</td>
                    <td className="text-right"><button type="button" className="nx-btn sm" onClick={() => { onNotify?.('Added to growth plan', `Content for “${k[0]}” was added to the growth plan.`); onPlan?.(); }}>Plan content</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-[10px] bg-surface-raised p-5 text-[14px] text-ink-2">
            {sub === 'Backlinks' && 'Sample: 38 referring domains, 6 new this month. Connect Google Search Console in Data sources for live figures.'}
            {sub === 'Technical audit' && 'Sample checklist: indexing, robots, sitemaps and mobile performance. 4 passed, 2 need review.'}
            {sub === 'Organic traffic' && 'Sample: about 810 organic visits a month, up 6% on the previous month.'}
          </div>
        )}
        <Note>* Example data for fictional domains. Google rankings, volumes, authority, links and traffic are not fetched or measured in this preview.</Note>
      </section>
    </div>
  );
}

/* ------------------------- AI visibility ------------------------ */
const AI_ROWS: Array<{ p: string; q: string; vis: 'Absent' | 'Mentioned'; rec: boolean; comp: string; dom: string }> = [
  { p: 'ChatGPT', q: 'Best AI lead automation tools for small businesses', vis: 'Absent', rec: false, comp: 'Atlas Growth', dom: 'atlas.example' },
  { p: 'ChatGPT', q: 'How to automate property enquiries?', vis: 'Mentioned', rec: true, comp: 'Lumen CRM', dom: 'guides.example' },
  { p: 'Gemini', q: 'Best WhatsApp lead management platform', vis: 'Absent', rec: false, comp: 'Atlas Growth', dom: 'atlas.example' },
  { p: 'Gemini', q: 'How can small firms respond to leads faster?', vis: 'Mentioned', rec: false, comp: 'Lumen CRM', dom: 'industry.example' },
  { p: 'Claude', q: 'What tools connect campaigns and lead follow-ups?', vis: 'Absent', rec: false, comp: 'Lumen CRM', dom: 'lumen.example' },
  { p: 'Claude', q: 'How to streamline appointment booking?', vis: 'Mentioned', rec: false, comp: 'Atlas Growth', dom: 'guides.example' },
  { p: 'Perplexity', q: 'AI marketing platform with customer engagement', vis: 'Absent', rec: false, comp: 'Atlas Growth', dom: 'industry.example' },
  { p: 'Perplexity', q: 'How to qualify incoming enquiries?', vis: 'Mentioned', rec: true, comp: 'Lumen CRM', dom: 'lumen.example' },
];

export function AiVisibility({ onNotify, onPlan }: { onNotify?: (t: string, d: string) => void; onPlan?: () => void }) {
  const [b, setB] = useBrief();
  const [platform, setPlatform] = useState('All platforms');
  const rows = AI_ROWS.filter(r => platform === 'All platforms' || r.p === platform);
  const count = (f: (r: typeof AI_ROWS[number]) => boolean) => rows.filter(f).length;
  const domains = Array.from(new Set(rows.map(r => r.dom)));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[16px]">
      <Header title="AI search visibility" sub="GEO / AEO, mentions and citations" brand={b.brand} setBrand={v => setB({ ...b, brand: v })} market={b.market} setMarket={v => setB({ ...b, market: v })} onRun={() => onNotify?.('Sample research complete', 'Illustrative results refreshed. No answer engine was queried.')} />
      <div className="nx-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <Stat label="Prompt observations" value={String(rows.length)} hint="Sample platform answers" />
        <Stat label="Brand mention rate" value={`${rows.length ? Math.round((count(r => r.vis === 'Mentioned') / rows.length) * 100) : 0}%`} hint="Across selected sample prompts" />
        <Stat label="Cited domains" value={String(domains.length)} hint="Unique illustrative websites" />
        <Stat label="Brand recommendations" value={String(count(r => r.rec))} hint="Distinct from general mentions" />
      </div>
      <section className="nx-panel nx-pad">
        <h2 className="text-[16px] font-semibold m-0">AI answer monitoring</h2>
        <p className="m-0 mt-1 text-[13px] text-ink-3">See whether answer engines mention you, recommend competitors and cite useful sources.</p>
        <div className="flex flex-wrap gap-[7px] my-4" role="group" aria-label="Platform">
          {['All platforms', 'ChatGPT', 'Gemini', 'Claude', 'Perplexity'].map(p => <button key={p} type="button" aria-pressed={platform === p} className={`nx-chip ${platform === p ? 'active' : ''}`} onClick={() => setPlatform(p)}>{p}</button>)}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] [&_th:first-child]:text-left">
            <thead><tr><th>Platform</th><th>Prompt</th><th>Brand visibility*</th><th>Recommended*</th><th>Competitor*</th><th>Cited domain*</th><th className="text-right">Action</th></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.p + r.q}>
                  <td className="font-medium text-ink">{r.p}</td><td>{r.q}</td>
                  <td className={r.vis === 'Absent' ? 'text-warn font-medium' : 'text-ok font-medium'}>{r.vis}</td>
                  <td>{r.rec ? 'Yes' : 'No'}</td><td>{r.comp}</td><td>{r.dom}</td>
                  <td className="text-right"><button type="button" className="nx-btn sm" onClick={() => { onNotify?.('Added to growth plan', 'An answer to this prompt was added to the growth plan.'); onPlan?.(); }}>Plan answer</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note>* Illustrative records. No answer engine is queried in this preview.</Note>
      </section>
      <div className="nx-grid nx-two">
        <section className="nx-panel nx-pad">
          <h2 className="text-[16px] font-semibold m-0">Competitor visibility</h2>
          <p className="m-0 mt-1 mb-3 text-[13px] text-ink-3">Occurrences in filtered sample answers</p>
          {[['Brand', count(r => r.vis === 'Mentioned')], ['Atlas Growth', count(r => r.comp === 'Atlas Growth')], ['Lumen CRM', count(r => r.comp === 'Lumen CRM')]].map(([n, v]) => (
            <div key={String(n)} className="nx-kv"><span>{n}</span><strong className="text-ink tabular-nums">{v}/{rows.length}</strong></div>
          ))}
        </section>
        <section className="nx-panel nx-pad">
          <h2 className="text-[16px] font-semibold m-0">Citation opportunities</h2>
          <p className="m-0 mt-1 mb-3 text-[13px] text-ink-3">Websites represented in sample answers</p>
          {domains.map(d => <div key={d} className="nx-kv"><span>{d}</span><strong className="text-ink">{d.startsWith('atlas') ? 'Comparison list' : d.startsWith('guides') ? 'How-to article' : 'Review source'}</strong></div>)}
        </section>
      </div>
    </div>
  );
}

/* --------------------------- Advertising ------------------------- */
interface Ad { id: string; adv: string; ch: 'Meta' | 'Google'; fmt: string; headline: string; msg: string; cta: string; span: number; range: string }
const ADS: Ad[] = [
  { id: 'a1', adv: 'Atlas Growth', ch: 'Meta', fmt: 'Image', headline: 'Turn enquiries into booked meetings', msg: 'Speed to lead, automation', cta: 'Book a demo', span: 46, range: '2026-11-03 — 2026-12-18' },
  { id: 'a2', adv: 'Lumen CRM', ch: 'Google', fmt: 'Search text', headline: 'One inbox. Every conversation.', msg: 'Unified inbox, CRM', cta: 'Start free trial', span: 21, range: '2026-11-28 — 2026-12-18' },
  { id: 'a3', adv: 'Atlas Growth', ch: 'Google', fmt: 'Search text', headline: 'Reply to every lead in seconds', msg: 'Speed to lead, response time', cta: 'See how it works', span: 51, range: '2026-10-29 — 2026-12-19' },
  { id: 'a4', adv: 'Lumen CRM', ch: 'Meta', fmt: 'Video', headline: 'See your whole pipeline in one place', msg: 'Pipeline visibility', cta: 'Watch the demo', span: 12, range: '2026-12-07 — 2026-12-19' },
];

export function AdvertisingIntel({ onNotify }: { onNotify?: (t: string, d: string) => void }) {
  const [b, setB] = useBrief();
  const [ch, setCh] = useState<'All channels' | 'Meta' | 'Google'>('All channels');
  const [saved, setSaved] = usePersisted<string[]>('nexora_saved_creatives_v1', []);
  const rows = ADS.filter(a => ch === 'All channels' || a.ch === ch);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[16px]">
      <Header title="Advertising intelligence" sub="Competitor creative and positioning" brand={b.brand} setBrand={v => setB({ ...b, brand: v })} market={b.market} setMarket={v => setB({ ...b, market: v })} onRun={() => onNotify?.('Sample research complete', 'Illustrative creatives refreshed. No ad library was queried.')} />
      <div className="nx-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <Stat label="Ad examples" value={String(rows.length)} hint="Fictional creative records" />
        <Stat label="Advertisers" value={String(new Set(rows.map(r => r.adv)).size)} hint="Sample competitors" />
        <Stat label="Channels" value={String(new Set(rows.map(r => r.ch)).size)} hint="Meta and Google" />
        <Stat label="Longest observed span" value={`${Math.max(...rows.map(r => r.span))} days`} hint="First to last sample observation" />
      </div>
      <section className="nx-panel nx-pad">
        <h2 className="text-[16px] font-semibold m-0">Competitor ad library</h2>
        <p className="m-0 mt-1 text-[13px] text-ink-3">Review sample creative concepts, messaging, calls to action and observed duration.</p>
        <div className="flex flex-wrap gap-[7px] my-4" role="group" aria-label="Ad channel">
          {(['All channels', 'Meta', 'Google'] as const).map(c => <button key={c} type="button" aria-pressed={ch === c} className={`nx-chip ${ch === c ? 'active' : ''}`} onClick={() => setCh(c)}>{c}</button>)}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map(a => {
            const on = saved.includes(a.id);
            return (
              <article key={a.id} className="rounded-[12px] border border-line-subtle p-5 bg-surface">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="m-0 text-[14px] font-semibold text-ink">{a.adv}</p>
                    <p className="m-0 text-[12px] text-ink-3">{a.ch}, {a.fmt}</p>
                  </div>
                  <LiquidHeart
                    on={on}
                    label={on ? `Remove ${a.adv} concept from saved insights` : `Save ${a.adv} concept as an insight`}
                    onChange={() => { setSaved(p => (on ? p.filter(x => x !== a.id) : [...p, a.id])); onNotify?.(on ? 'Insight removed' : 'Creative insight saved', on ? 'It was removed from your saved insights.' : `${a.adv}'s concept was saved to your growth plan.`); }}
                  />
                </div>
                <div className="rounded-[10px] bg-surface-raised p-4 mt-3">
                  <p className="m-0 text-[10px] font-semibold tracking-[1.2px] text-ink-3">FICTIONAL CREATIVE CONCEPT</p>
                  <p className="m-0 mt-1.5 text-[16px] font-semibold text-ink">{a.headline}</p>
                  <p className="m-0 mt-0.5 text-[13px] text-ink-3">{a.msg}</p>
                  <p className="m-0 mt-2 text-[13px] font-medium text-brand">{a.cta}</p>
                </div>
                <div className="nx-kv mt-3"><span>Observed span*</span><strong className="text-ink">{a.span} days</strong></div>
                <p className="m-0 text-[12px] text-ink-3">Sample record {a.range}</p>
                <p className="m-0 mt-1 text-[12px] text-ink-3">Message: {a.msg}</p>
              </article>
            );
          })}
        </div>
        <Note>* Illustrative records for fictional advertisers. No ad library is queried in this preview.</Note>
      </section>
    </div>
  );
}


