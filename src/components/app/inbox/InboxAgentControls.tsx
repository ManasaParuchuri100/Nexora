import React from 'react';
import { Switch } from '../agent/shared';
import { useAgent, SETTINGS_CHANNEL_DEFAULTS, SettingsChannel } from '../agent/agentData';
import { usePersisted } from '../settings/store';
import { usePendingApprovals } from '../../../data/followUps';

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
  const n = usePendingApprovals().length;
  if (!n) return null;
  return (
    <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 mb-3 rounded-[10px] bg-warn-soft text-[13px] text-ink" role="status">
      <span><strong>{n} agent {n === 1 ? 'message is' : 'messages are'} waiting for your approval.</strong> Nothing is sent until you approve it.</span>
      <button type="button" className="nx-btn sm" onClick={onReview}>Review approvals</button>
    </div>
  );
}

/** Warns when a channel the agent uses is not working, with the last time it synced. */
export function ChannelHealthNotice({ onReconnect }: { onReconnect: () => void }) {
  const [cfg] = useAgent();
  const [list] = usePersisted<Array<SettingsChannel & { lastSync?: string }>>('nexora_channels_v1', SETTINGS_CHANNEL_DEFAULTS);
  const broken = list.filter(c => c.status !== 'Connected' && cfg.channels[c.name as keyof typeof cfg.channels]?.enabled);
  if (!broken.length) return null;
  return (
    <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 mb-3 rounded-[10px] bg-danger-soft text-[13px] text-ink" role="alert">
      <span>
        <strong>{broken.map(c => c.name).join(' and ')} {broken.length === 1 ? 'is' : 'are'} not connected.</strong>{' '}
        {broken.map(c => `${c.name}: last successful sync ${c.lastSync && c.lastSync !== '—' ? c.lastSync : 'never'}`).join(', ')}. Messages on {broken.length === 1 ? 'it' : 'them'} will not be sent or received.
      </span>
      <button type="button" className="nx-btn sm" onClick={onReconnect}>Reconnect</button>
    </div>
  );
}
