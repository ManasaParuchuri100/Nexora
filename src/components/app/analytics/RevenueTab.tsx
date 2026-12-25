import React, { useState } from 'react';
import { usePersisted } from '../settings/store';

type Cur = 'INR' | 'AED' | 'USD' | 'EUR' | 'GBP' | 'SAR';
type Freq = 'Monthly' | 'Quarterly' | 'Annual' | 'One-time';
interface Contract { id: string; company: string; person: string; source: string; amount: number | null; currency: Cur; freq: Freq; active: boolean }

const CURRENCIES: Cur[] = ['INR', 'AED', 'USD', 'EUR', 'GBP', 'SAR'];
const SEED: Contract[] = [
  { id: 'c1', company: 'Iberia Mobility', person: 'Carlos Mendes', source: 'Website', amount: 1200000, currency: 'INR', freq: 'Annual', active: true },
  { id: 'c2', company: 'Lumière Atelier', person: 'Sophie Dubois', source: 'Instagram', amount: null, currency: 'INR', freq: 'Monthly', active: true },
  { id: 'c3', company: 'Bloom Market', person: 'Meera Iyer', source: 'Referral', amount: null, currency: 'INR', freq: 'Monthly', active: true },
  { id: 'c4', company: 'Solstice Media House', person: 'Darius Vance', source: 'Newsletter', amount: null, currency: 'INR', freq: 'Monthly', active: true },
];
const DIV: Record<Freq, number> = { Monthly: 1, Quarterly: 3, Annual: 12, 'One-time': 0 };

const money = (n: number, c: Cur) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: c, minimumFractionDigits: 2 }).format(n);
const mrrOf = (c: Contract) => (c.amount && c.active && DIV[c.freq] ? c.amount / DIV[c.freq] : 0);

/** Recurring revenue from confirmed won contracts. Only recorded, active contracts count; currencies are never mixed. */
export default function RevenueTab() {
  const [list, setList] = usePersisted<Contract[]>('nexora_contracts_v1', SEED);
  const [cur, setCur] = useState<Cur>('INR');
  const [editing, setEditing] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [freq, setFreq] = useState<Freq>('Monthly');

  const inCur = list.filter(c => c.currency === cur);
  const recurring = inCur.filter(c => c.amount && c.active && DIV[c.freq]);
  const mrr = recurring.reduce((n, c) => n + mrrOf(c), 0);
  const oneTime = inCur.filter(c => c.amount && c.active && c.freq === 'One-time').reduce((n, c) => n + (c.amount ?? 0), 0);
  const missing = list.filter(c => c.amount === null).length;

  const save = (c: Contract) => {
    const n = Number(amount);
    if (!n || n <= 0) return;
    setList(prev => prev.map(x => (x.id === c.id ? { ...x, amount: n, freq, currency: cur } : x)));
    setEditing(null);
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[16px]">
      <section className="nx-panel nx-pad">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold m-0">Recurring revenue</h2>
            <p className="m-0 mt-1 text-[13px] text-ink-3">Current run-rate from confirmed won customer contracts. Separate from the selected reporting range.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Reporting currency">
            <span className="text-[12px] text-ink-3 mr-1">Reporting currency</span>
            {CURRENCIES.map(c => (
              <button key={c} type="button" aria-pressed={cur === c} onClick={() => setCur(c)} className={`nx-chip ${cur === c ? 'active' : ''}`}>{c}</button>
            ))}
          </div>
        </div>

        <div className="nx-grid mt-5" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          <div className="nx-metric"><span className="text-[13px] text-ink-3">MRR</span><div className="nx-number tabular-nums text-[24px]!">{money(mrr, cur)}</div><p className="m-0 text-[12px] text-ink-3">Active monthly recurring run-rate</p></div>
          <div className="nx-metric"><span className="text-[13px] text-ink-3">ARR</span><div className="nx-number tabular-nums text-[24px]!">{money(mrr * 12, cur)}</div><p className="m-0 text-[12px] text-ink-3">MRR × 12, not cash collected</p></div>
          <div className="nx-metric"><span className="text-[13px] text-ink-3">Recurring contracts</span><div className="nx-number tabular-nums">{recurring.length}</div><p className="m-0 text-[12px] text-ink-3">Confirmed active won deals</p></div>
          <div className="nx-metric"><span className="text-[13px] text-ink-3">One-time won value</span><div className="nx-number tabular-nums text-[24px]!">{money(oneTime, cur)}</div><p className="m-0 text-[12px] text-ink-3">Excluded from MRR and ARR</p></div>
        </div>
        <p className="text-[13px] text-ink-2 mt-4 mb-0">
          {missing} of {list.length} won leads still need contract details. Only confirmed active recurring contracts count. Currencies are not combined{cur !== 'INR' && inCur.length === 0 ? `, and no contracts are recorded in ${cur} yet` : ''}.
        </p>
      </section>

      <section className="nx-panel nx-pad">
        <h2 className="text-[16px] font-semibold m-0">Won customer contracts</h2>
        <p className="m-0 mt-1 mb-3 text-[13px] text-ink-3">Enter the recurring commitment and billing frequency. Mark a contract ended to exclude it.</p>
        {list.map(c => {
          const open = editing === c.id;
          return (
            <div key={c.id} className="py-4 border-t border-line-subtle first:border-t-0">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <div className="flex-1 min-w-[200px]">
                  <strong className="text-[15px] text-ink">{c.company}</strong>
                  <p className="m-0 text-[12px] text-ink-3">{c.person} · {c.source}</p>
                </div>
                <div className="min-w-[160px]">
                  <p className="m-0 text-[14px] font-medium text-ink tabular-nums">{c.amount ? money(c.amount, c.currency) : 'Not recorded'}</p>
                  <p className="m-0 text-[12px] text-ink-3">{c.amount ? `${c.freq} · ${c.active ? 'Active' : 'Ended'}` : 'Add confirmed terms'}</p>
                </div>
                <div className="min-w-[110px] text-right">
                  <p className="m-0 text-[12px] text-ink-3">MRR</p>
                  <p className="m-0 text-[14px] font-semibold tabular-nums">{c.amount && c.currency === cur ? money(mrrOf(c), c.currency) : '—'}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="nx-btn sm" onClick={() => { setEditing(open ? null : c.id); setAmount(c.amount ? String(c.amount) : ''); setFreq(c.freq); }}>{c.amount ? 'Edit contract' : 'Record contract'}</button>
                  {c.amount && <button type="button" className="nx-btn ghost sm" onClick={() => setList(prev => prev.map(x => (x.id === c.id ? { ...x, active: !x.active } : x)))}>{c.active ? 'Mark ended' : 'Reactivate'}</button>}
                </div>
              </div>
              {open && (
                <div className="nx-create flex flex-wrap items-end gap-3 mt-3 p-4 rounded-[10px] bg-surface-raised">
                  <div className="nx-field mb-0!"><label htmlFor={`amt-${c.id}`}>Contract amount ({cur})</label><input id={`amt-${c.id}`} type="number" min={1} value={amount} onChange={e => setAmount(e.target.value)} className="w-[180px]" /></div>
                  <div className="nx-field mb-0!"><label htmlFor={`frq-${c.id}`}>Billing frequency</label>
                    <select id={`frq-${c.id}`} value={freq} onChange={e => setFreq(e.target.value as Freq)}>{(['Monthly', 'Quarterly', 'Annual', 'One-time'] as Freq[]).map(f => <option key={f}>{f}</option>)}</select></div>
                  <button type="button" className="nx-btn primary" onClick={() => save(c)}>Save contract</button>
                  <button type="button" className="nx-btn ghost" onClick={() => setEditing(null)}>Cancel</button>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
