/**
 * Both halves of a return ticket: one place as passengers saw it last, and as it looks now. Whether the two
 * are alike decides the fare, so they lie side by side.
 */
import { labels } from '../words/index.ts';
import { h } from './dom.ts';
import { newness, reasonFor } from './journal.ts';
import type { Ticket, Time } from './journal.ts';
import { drawBefore, drawTicket } from './ticket.ts';

const text = labels.night;
const times: Readonly<Record<Time, string>> = { day: text.byDay, night: text.byNight };

/** Whether somebody has seen the place before. Then there are two halves to compare. */
export function isReturn({ time, last }: Ticket): boolean {
  return time === 'night' || last !== null;
}

export function drawReturn(ticket: Ticket): HTMLElement {
  const before: Time = ticket.last?.time ?? 'day';
  const { lastLap, thisLap } = labels.laps;
  const heads = before === ticket.time ? [lastLap, thisLap] as const : [times[before], times[ticket.time]] as const;
  const half = (time: Time, head: string, picture: HTMLElement) => h('div', `half ${time}`, h('small', '', head), picture);
  // Nobody remembers gaps or minds snow, so neither half shows them, and what is alike looks alike.
  const now = drawTicket({ ...ticket, cover: null, change: null, snowy: ticket.snowy && !ticket.seen }, true);
  return h('div', `return-ticket${ticket.seen ? ' alike' : ''}`,
    half(before, heads[0], h('div', 'printed-ticket', drawBefore(ticket) ?? h('i', 'no-ticket'))), half(ticket.time, heads[1], now));
}

/** What came of it, in a sentence. */
export function verdictOf(ticket: Ticket): string {
  const [news, reason] = [newness(ticket), reasonFor(ticket)];
  if (news && news !== reason) return `${labels.ticketLeads[news]} ${labels.ticketReasons[reason]}`;
  if (reason === 'new-by-night') return text.verdicts.changed;
  if (reason === 'repeat') return text.verdicts.repeat;
  if (reason === 'seen-by-day') return text.verdicts.same;
  if (reason === 'seen-by-day-and-repeated') return text.verdicts.sameAndRepeat;
  return labels.ticketReasons[reason];
}
