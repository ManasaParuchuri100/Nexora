import { ConversationItem } from '../data/conversations';

export interface ReplySource { title: string; updated: string; stale: boolean }
export interface ProposedReply { text: string; source: ReplySource }

/**
 * The reply the AI would have sent when it paused. It is shown to the person, never sent on its own.
 * A source that has not been updated in a year counts as stale, so a person has to review it.
 */
export function proposedReplyFor(c: ConversationItem): ProposedReply {
  const first = c.name.split(' ')[0];
  if (c.askedForPricing) {
    return {
      text: `Hi ${first}, thanks for asking about pricing. I'm confirming the current offer with our sales manager and will send exact figures today.`,
      source: { title: 'Pricing sheet', updated: '14 months ago', stale: true },
    };
  }
  if (c.readyToBookCall) {
    return {
      text: `Hi ${first}, happy to set up a call. Which day and time this week suit you? I'll share a joining link once it's confirmed.`,
      source: { title: 'Booking and availability', updated: '2 weeks ago', stale: false },
    };
  }
  return {
    text: `Hi ${first}, thanks for your message. A member of our team will reply personally within one business day.`,
    source: { title: 'Business hours and response times', updated: '1 month ago', stale: false },
  };
}
