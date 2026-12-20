import React from 'react';
import { Switch } from '../agent/shared';
import { useAgent } from '../agent/agentData';

/** Pause or resume the AI for the whole workspace without leaving the Inbox. */
export function AiPauseSwitch({ onNotify }: { onNotify?: (title: string, desc: string) => void }) {
  const [cfg, setCfg] = useAgent();
  return (
    <label className="inline-flex items-center gap-2.5 text-[13px] text-ink-2">
      AI replies: <span className={cfg.on ? 'text-ok font-medium' : 'text-warn font-medium'}>{cfg.on ? 'On' : 'Paused'}</span>
      <Switch
        on={cfg.on}
        onChange={v => { setCfg(p => ({ ...p, on: v })); onNotify?.(v ? 'AI resumed' : 'AI paused for the workspace', v ? 'The AI is replying to customers again.' : 'New messages wait for a person. No follow-ups are sent.'); }}
        label="AI replies on or paused"
      />
    </label>
  );
}

/** Agent messages that need a person's approval before they are sent. */
export function ApprovalsNotice({ onReview }: { onReview: () => void }) {
  const [cfg] = useAgent();
  const n = cfg.queue.length;
  if (!n) return null;
  return (
    <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 mb-3 rounded-[10px] bg-warn-soft text-[13px] text-ink" role="status">
      <span><strong>{n} agent {n === 1 ? 'message is' : 'messages are'} waiting for your approval.</strong> Nothing is sent until you approve it.</span>
      <button type="button" className="nx-btn sm" onClick={onReview}>Review approvals →</button>
    </div>
  );
}
