/**
 * What the Company has to say, as slips of paper at the top of the page. One at a time, each once
 * in a game, and never in the first minute. src/words says when each belongs.
 */
import { BARE, PEGS, cellCount, isStationOffered, mainStrip, nextUpgrade } from '../sim/index.ts';
import type { ReadonlyState, Refusal, SimEvent } from '../sim/index.ts';
import { fill, labels, notices, saveNotices } from '../words/index.ts';
import type { NoticeId } from '../words/index.ts';
import { h, press, replay } from './dom.ts';
import { coins } from './figures.ts';
import { foundParts } from './found-parts.ts';
import type { Kept } from './kept.ts';

/** Seconds that a notice lies there: at least, and for every letter. Reading it is up to the player. */
const STAY = { least: 5, letter: 0.075 };
/** Seconds of peace between two of them. */
const APART = 4;
/** The Company waits until the applause is over. */
const WELCOME_AFTER = 7;
const TIME_AWAY_FROM = 60;

type SaveTrouble = 'unavailable' | 'failing';
type Id = NoticeId | SaveTrouble;
interface Waiting {
  id: Id;
  title?: string | undefined;
  text: string;
}

export class Notices {
  readonly root = h('div', 'notice');
  readonly #kept: Kept;
  readonly #save: () => void;
  readonly #playCue: (name: string) => void;
  readonly #queue: Waiting[] = [];
  #shown: Waiting | null = null;
  #left = 0;
  #sinceStart: number | null = null;
  /** Sections in a row that looked by night as they did by day. */
  #alike = 0;
  #tick = -1;

  constructor(kept: Kept, save: () => void, playCue: (name: string) => void) {
    this.#kept = kept;
    this.#save = save;
    this.#playCue = playCue;
    this.root.hidden = true;
    this.root.setAttribute('role', 'status');
  }

  /** Something was refused. The first time that steam is the reason, the Company explains. */
  refused(reason: Refusal): void {
    if (reason === 'steam') this.#post('no-steam');
  }

  get isShown(): boolean {
    return this.#shown !== null;
  }

  /**
   * `wait` while a scene plays: what happens in it is told afterwards. `hold` while somebody else has the player's
   * attention: then only trouble with saving is told.
   */
  update(state: ReadonlyState, events: readonly SimEvent[], seconds: number, { saving, wait, hold }: { saving: string; wait: boolean; hold: boolean }): void {
    // Another game starts without anything having been said.
    if (state.tick < this.#tick || (this.#tick < 0 && !state.locomotive)) this.#forget();
    this.#tick = state.tick;
    this.#listen(state, events, seconds, saving);
    if (wait) return;

    this.#left -= seconds;
    if (this.#shown && this.#left <= 0) this.#putAway();
    if (!this.#shown && this.#left <= -APART) {
      const urgent = this.#queue.findIndex(({ id }) => id === 'unavailable' || id === 'failing');
      const [next] = this.#queue.splice(Math.max(0, urgent), hold && urgent < 0 ? 0 : 1);
      if (next) this.#lay(next);
    }
  }

  #listen(state: ReadonlyState, events: readonly SimEvent[], seconds: number, saving: string): void {
    for (const event of events) {
      if (event.type === 'locomotive-started') this.#sinceStart = 0;
      if (event.type === 'thing-fell' && event.cause === 'unset') this.#post(`${event.thing}-fell`);
      if (event.type === 'unlocked' && event.id === 'undercroft') this.#post('undercroft');
      if (event.type === 'unlocked' && event.id === 'peg-drums') this.#post('peg-drums');
      if (event.type === 'unlocked' && event.id === 'mountain-strip') this.#post('mountains');
      if (event.type === 'upgraded' && event.id === 'shafts') this.#post('shafts');
      if (event.type === 'roll-low') this.#post(event.warning === 1 ? 'roll-quarter' : 'roll-last');
      if (event.type === 'spliced') this.#post('spliced');
      if (event.type === 'station-part-built' && event.parts === labels.stationParts.length) this.#post('station-finished');
      if (event.type === 'night-seen') {
        this.#post('return-tickets');
        this.#alike = event.because === 'seen-last-lap' && event.sight !== BARE ? this.#alike + 1 : 0;
        if (this.#alike >= PEGS) this.#post('seen-by-day');
      }
      if (event.type === 'time-away-paid' && event.seconds >= TIME_AWAY_FROM && event.paid >= 1) this.#welcomeBack(event.seconds, event.paid);
    }
    if (this.#sinceStart !== null) {
      this.#sinceStart += seconds;
      if (this.#sinceStart > WELCOME_AFTER) {
        this.#sinceStart = null;
        this.#post('welcome');
      }
    }
    if (!state.locomotive) return;
    if (saving === 'unavailable' || saving === 'failing') this.#post(saving);
    const seat = nextUpgrade(state, 'carriage');
    if (state.levels.carriage === 0 && seat && !seat.needs && seat.price <= state.money) this.#post('platform-full');
    for (const part of foundParts(state, events, this.#kept.read)) this.#post(part);
    const main = mainStrip(state);
    if (!main.joined) return;
    if (main.steps - state.splicedAt >= cellCount(main)) this.#post('second-lap');
    if (isStationOffered(state)) this.#post('station-offered');
  }

  #welcomeBack(seconds: number, paid: number): void {
    const minutes = Math.round(seconds / 60);
    const hours = Math.round(minutes / 60);
    const days = Math.round(hours / 24);
    const unit = (n: number, name: string) => `${n} ${name}${n === 1 ? '' : 's'}`;
    const time = minutes < 90 ? unit(minutes, 'minute') : hours < 36 ? unit(hours, 'hour') : unit(days, 'day');
    const { title, text } = notices['time-away'];
    this.#queue.push({ id: 'time-away', title, text: fill(text, { time, n: coins(paid) }) });
    this.#left = -APART;
  }

  #post(id: Id): void {
    if (this.#kept.read.includes(id)) return;
    this.#kept.read.push(id);
    this.#save();
    const { title, text }: { title?: string; text: string } = id === 'unavailable' || id === 'failing' ? saveNotices[id] : notices[id];
    this.#queue.push({ id, title, text });
  }

  #lay(notice: Waiting): void {
    this.#shown = notice;
    this.#left = STAY.least + notice.text.length * STAY.letter;
    this.root.replaceChildren(
      h('div', '', notice.title && h('b', '', notice.title), h('p', '', notice.text)),
      press('put-away', () => this.#putAway(), h('i')),
    );
    this.root.hidden = false;
    replay(this.root, 'laid');
    this.#playCue('open');
  }

  #putAway(): void {
    if (!this.#shown) return;
    this.#shown = null;
    this.#left = 0;
    this.root.hidden = true;
  }

  #forget(): void {
    this.#queue.length = 0;
    this.#putAway();
    this.#left = -APART;
    if (this.#kept.read.length === 0) return;
    this.#kept.read = [];
    this.#save();
  }
}
