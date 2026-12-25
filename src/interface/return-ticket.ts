/**
 * Both halves of a return ticket: one place as passengers saw it last, and as it looks now. Whether the two
 * are alike decides the fare, so they lie side by side.
 */
import { STATION } from '../sim/index.ts';
import { labels } from '../words/index.ts';
import { h } from './dom.ts';
import { reasonFor } from './journal.ts';
import type { Ticket, Time } from './journal.ts';
import { drawBefore, drawTicket } from './ticket.ts';

const text = labels.night;
const heads: Readonly<Record<Time, string>> = { day: text.byDay, night: text.byNight };

/** Whether somebody saw the place by night, before or now. Then the ticket has two halves. */
export function isReturn({ time, last }: Ticket): boolean {
  return time === 'night' || last?.time === 'night';
}

export function drawReturn(ticket: Ticket): HTMLElement {
  const before: Time = ticket.last?.time ?? (ticket.time === 'day' ? 'night' : 'day');
  const half = (time: Time, picture: HTMLElement) => h('div', `half ${time}`, h('small', '', heads[time]), picture);
  const now = drawTicket({ ...ticket, change: null });
  return h('div', `return-ticket${ticket.seen ? ' alike' : ''}`,
    half(before, h('div', 'printed-ticket', drawBefore(ticket) ?? h('i', 'no-ticket'))), half(ticket.time, now));
}

/** What came of it, in a sentence. */
export function verdictOf(ticket: Ticket): string {
  const reason = reasonFor(ticket);
  if (ticket.scene === STATION) return labels.ticketReasons.fresh;
  if (reason === 'fresh') return ticket.last ? text.verdicts.changed : labels.ticketReasons.fresh;
  if (reason === 'repeat') return text.verdicts.repeat;
  if (reason === 'seen-by-day') return text.verdicts.same;
  if (reason === 'seen-by-day-and-repeated') return text.verdicts.sameAndRepeat;
  return labels.ticketReasons[reason];
}
