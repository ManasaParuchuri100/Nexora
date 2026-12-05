import React from 'react';
import { Card, Switch, TabProps, channelDot } from './shared';
import { MESSAGE_CHANNELS, MessageChannel, ChannelPref, useConnectedChannels } from './agentData';
import { Badge } from '../../ui';

export default function ChannelsTab({ cfg, setCfg, onNavigate, onNotify }: TabProps) {
  const info = useConnectedChannels();
  const setPref = (ch: MessageChannel, p: Partial<ChannelPref>) =>
    setCfg(prev => ({ ...prev, channels: { ...prev.channels, [ch]: { ...prev.channels[ch], ...p } } }));
  const live = MESSAGE_CHANNELS.filter(c => cfg.channels[c].enabled && info(c).status === 'Connected');

  return (
    <div className="grid gap-[16px]">
      <Card title="Where messages go" sub={live.length ? `The agent can send on ${live.join(', ')}.` : 'Turn on at least one connected channel so the agent can message leads.'}>
        <div className="nx-create grid gap-x-10 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-4 py-2 sm:col-span-1">
            <div>
              <p className="m-0 text-[14px] font-medium text-ink">Reply where the lead wrote</p>
              <p className="m-0 text-[12px] text-ink-3">Follow up on the same channel the lead first used.</p>
            </div>
            <Switch on={cfg.sameChannel} onChange={v => setCfg(p => ({ ...p, sameChannel: v }))} label="Reply where the lead wrote" />
          </div>
          <div className="py-2">
            <p className="m-0 text-[14px] font-medium text-ink mb-1.5">If a message cannot be delivered</p>
            <select value={cfg.fallbackChannel} onChange={e => setCfg(p => ({ ...p, fallbackChannel: e.target.value as any }))} aria-label="Fallback channel" className="max-w-[220px]">
              <option value="None">Do nothing</option>
              {MESSAGE_CHANNELS.map(c => <option key={c} value={c}>Try {c}</option>)}
            </select>
          </div>
        </div>
      </Card>

      {MESSAGE_CHANNELS.map(ch => {
        const meta = info(ch);
        const p = cfg.channels[ch];
        const connected = meta.status === 'Connected';
        return (
          <section key={ch} className="nx-panel">
            <div className="flex items-center gap-4 px-6 py-5">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${channelDot(meta.status)}`} aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="m-0 text-[15px] font-semibold text-ink">{ch}</p>
                <p className="m-0 text-[13px] text-ink-3 truncate">{connected ? meta.handle : meta.status === 'Setup Required' ? `${meta.handle} · finish setup to send` : 'Not connected'}</p>
              </div>
              {!connected && (
                <button type="button" className="nx-btn sm" onClick={() => onNavigate('settings', 'channels' as any)}>
                  {meta.status === 'Setup Required' ? 'Finish setup' : 'Connect'}
                </button>
              )}
              {connected && <Badge tone="success">Connected</Badge>}
              <Switch
                on={p.enabled && connected}
                disabled={!connected}
                onChange={v => { setPref(ch, { enabled: v }); onNotify?.(v ? `${ch} on` : `${ch} off`, v ? `The agent can now message leads on ${ch}.` : `The agent will not send on ${ch}.`); }}
                label={`Agent can send on ${ch}`}
              />
            </div>
            {p.enabled && connected && (
              <div className="px-6 pb-6 pt-1 border-t border-line-subtle">
                <div className="grid gap-x-10 gap-y-5 pt-5 md:grid-cols-3">
                  <div>
                    <p className="text-[13px] font-medium text-ink m-0 mb-2">The agent may send</p>
                    {([['replies', 'Replies to enquiries'], ['followUps', 'Follow-ups'], ['reminders', 'Call reminders']] as const).map(([k, l]) => (
                      <label key={k} className="flex items-center gap-2.5 py-1 text-[14px] text-ink-2 cursor-pointer">
                        <input type="checkbox" checked={p[k]} onChange={e => setPref(ch, { [k]: e.target.checked })} />
                        {l}
                      </label>
                    ))}
                  </div>
                  <div>
                    <p className="text-[13px] font-medium text-ink m-0 mb-2">Quiet hours</p>
                    <div className="flex items-center gap-2">
                      <input type="time" value={p.quietStart} onChange={e => setPref(ch, { quietStart: e.target.value })} aria-label={`${ch} quiet hours start`} />
                      <span className="text-ink-3 text-[13px]">to</span>
                      <input type="time" value={p.quietEnd} onChange={e => setPref(ch, { quietEnd: e.target.value })} aria-label={`${ch} quiet hours end`} />
                    </div>
                    <p className="text-[12px] text-ink-3 mt-1.5 mb-0">Follow-ups wait until quiet hours end.</p>
                  </div>
                  <div>
                    <p className="text-[13px] font-medium text-ink m-0 mb-2">Daily limit</p>
                    <select value={p.dailyLimit} onChange={e => setPref(ch, { dailyLimit: e.target.value })} aria-label={`${ch} daily limit`}>
                      {['25', '50', '100', '250', 'No limit'].map(o => <option key={o} value={o}>{o === 'No limit' ? o : `${o} messages`}</option>)}
                    </select>
                    <p className="text-[12px] text-ink-3 mt-1.5 mb-0">Keeps volume low enough to protect your sender reputation.</p>
                  </div>
                </div>
              </div>
            )}
          </section>
        );
      })}
      <p className="text-[12px] text-ink-3 m-0">Connect or disconnect accounts in Settings. Messages in this demo are simulated and are not delivered.</p>
    </div>
  );
}
