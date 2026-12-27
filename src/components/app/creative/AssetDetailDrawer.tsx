import React, { useEffect, useRef } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { GeneratedAsset } from '../../../types';
import { StatusBadge } from '../../ui';

interface Props {
  asset: GeneratedAsset;
  copied: boolean;
  onCopy: (text: string) => void;
  onClose: () => void;
  onUpdate: (patch: Partial<GeneratedAsset>) => void;
}

const clean = (t: string) => t.replace(/[━─═]{3,}/g, '').trim();

/** Everything about one piece of content: what it is, where it stands, the full text and its history. */
export default function AssetDetailDrawer({ asset, copied, onCopy, onClose, onUpdate }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const text = asset.content ?? asset.preview;
  const words = clean(text).split(/\s+/).filter(Boolean).length;
  const status = asset.status ?? 'Draft';

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); opener?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows: Array<[string, React.ReactNode]> = [
    ['Format', asset.type],
    ['Platform', asset.platform],
    ['Campaign', asset.campaign || 'Not linked'],
    ['Created', asset.createdAt],
    ['Version', `${asset.version ?? 1}${(asset.versions?.length ?? 0) > 0 ? ` · ${asset.versions!.length} earlier` : ''}`],
    ['Length', `${words} words`],
    ...(asset.scheduledFor ? [['Scheduled', `${asset.scheduledFor.channel} · ${asset.scheduledFor.at}`] as [string, React.ReactNode]] : []),
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end animate-fadeIn" role="dialog" aria-modal="true" aria-label={`${asset.title} details`}>
      <div className="fixed inset-0 bg-overlay backdrop-blur-[2px] cursor-pointer animate-fadeIn" onClick={onClose} aria-hidden="true" />
      <div className="nx-drawer relative w-full max-w-[560px] h-full flex flex-col z-10 bg-surface text-ink select-text animate-fadeIn">
        <div className="px-7 pt-6 pb-5 border-b border-line-subtle shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="eyebrow">{asset.type} · {asset.platform}</div>
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink mt-2 mb-0">{asset.title}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <StatusBadge status={status} />
                {asset.campaign && <span className="text-[13px] text-ink-3">{asset.campaign}</span>}
              </div>
            </div>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Close details" className="p-1.5 min-h-0! rounded-lg text-ink-3 hover:text-ink hover:bg-surface-hover cursor-pointer shrink-0">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-7 py-6 space-y-7">
          {asset.imageUrl && (
            <div className="aspect-video w-full rounded-[10px] overflow-hidden bg-surface-raised">
              <img src={asset.imageUrl} alt={asset.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </div>
          )}

          <section>
            <h3 className="text-[13px] font-semibold text-ink-3 m-0 mb-1">Details</h3>
            <dl className="m-0">
              {rows.map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-6 py-2.5 border-b border-line-subtle text-[14px]">
                  <dt className="text-ink-3">{k}</dt>
                  <dd className="m-0 text-ink font-medium text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[13px] font-semibold text-ink-3 m-0">Content</h3>
              <button type="button" onClick={() => onCopy(text)} className="min-h-0! p-0! bg-transparent! border-0! text-[13px] font-medium text-brand hover:underline cursor-pointer inline-flex items-center gap-1.5">
                {copied ? <><Check className="w-3.5 h-3.5 text-ok" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}
              </button>
            </div>
            <div className="rounded-[10px] bg-surface-raised p-4 text-[14px] leading-[1.7] text-ink whitespace-pre-wrap max-h-[360px] overflow-y-auto">
              {clean(text)}
            </div>
          </section>

          {asset.tags.length > 0 && (
            <section>
              <h3 className="text-[13px] font-semibold text-ink-3 m-0 mb-2">Tags</h3>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-2">
                {asset.tags.map(t => <span key={t}>#{t}</span>)}
              </div>
            </section>
          )}

          <section>
            <h3 className="text-[13px] font-semibold text-ink-3 m-0 mb-1">History</h3>
            <ul className="list-none m-0 p-0">
              <li className="py-2.5 border-b border-line-subtle text-[14px] flex items-baseline justify-between gap-4">
                <span className="text-ink font-medium">Version {asset.version ?? 1} (current)</span>
                <span className="text-ink-3 text-[13px]">{asset.createdAt}</span>
              </li>
              {[...(asset.versions ?? [])].reverse().map(v => (
                <li key={v.version} className="py-2.5 border-b border-line-subtle text-[14px]">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-ink-2 font-medium">Version {v.version}</span>
                    <span className="text-ink-3 text-[13px]">{v.at}</span>
                  </div>
                  <p className="m-0 mt-1 text-[13px] text-ink-3 line-clamp-2">{clean(v.text).replace(/\s+/g, ' ')}</p>
                </li>
              ))}
              {(asset.versions?.length ?? 0) === 0 && (
                <li className="py-2.5 text-[13px] text-ink-3">No earlier versions. Edit this draft in Create to start a history.</li>
              )}
            </ul>
          </section>
        </div>

        {!asset.imageUrl && (
          <div className="px-7 py-4 border-t border-line-subtle shrink-0 flex flex-wrap items-center gap-3">
            {status === 'Draft' && <button type="button" className="nx-btn primary" onClick={() => onUpdate({ status: 'Awaiting approval' })}>Request approval</button>}
            {status === 'Awaiting approval' && (
              <>
                <button type="button" className="nx-btn primary" onClick={() => onUpdate({ status: 'Approved' })}>Approve</button>
                <button type="button" className="nx-btn" onClick={() => onUpdate({ status: 'Draft' })}>Send back</button>
              </>
            )}
            {status === 'Approved' && <button type="button" className="nx-btn" onClick={() => onUpdate({ status: 'Draft' })}>Reopen as draft</button>}
            <button type="button" className="nx-btn ghost ml-auto" onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
}
