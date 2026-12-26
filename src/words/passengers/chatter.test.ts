import { describe, expect, it } from 'vitest';
import { Chatter, PACE, SAME_WORDS_AGAIN } from './chatter.ts';
import type { Remark } from './chatter.ts';
import type { Notice, Outlook, Passing } from './outlook.ts';

const cover = { hill: 0, grass: 0, trees: 0, sheep: 0, houses: 0, snow: 0 };
const bare: Passing = { scene: 'bare', snowy: false, cover, because: 'fresh', loose: null };
const downs: Passing = { scene: 'downs', snowy: false, cover: { ...cover, hill: 1, grass: 1 }, because: 'fresh', loose: null };
const wood: Passing = { scene: 'wood', snowy: false, cover: { ...cover, grass: 1, trees: 1 }, because: 'fresh', loose: null };
const thinWood: Passing = { ...wood, cover: { ...cover, grass: 1, trees: 0.5 } };

const outlook = (passed: readonly Passing[], changes: Partial<Outlook> = {}): Outlook => ({
  passed,
  lapAgo: null,
  nights: [],
  banging: false,
  behind: null,
  outpaced: new Set(),
  mph: 20,
  topMph: 20,
  secondsAtThisSpeed: 10,
  secondsHere: 600,
  canVary: true,
  ploughed: false,
  looped: false,
  wantsToArrive: false,
  stationParts: 0,
  ...changes,
});
const passed: Notice = { type: 'land-passed' };

/** Lets the same land pass for a while, and collects what is said, with the time. */
function listen(chatter: Chatter, view: Outlook, seconds: number, notice = passed): (Remark & { at: number })[] {
  const heard: (Remark & { at: number })[] = [];
  for (let at = 0; at < seconds; at += 3) {
    chatter.wait(3);
    const remark = chatter.notice(view, notice);
    if (remark) heard.push({ ...remark, at });
  }
  return heard;
}

describe('Chatter', () => {
  it('hints at the crank when nobody turns it', () => {
    const chatter = new Chatter();
    const still = outlook([], { mph: 0, secondsHere: 20 });
    const heard = listen(chatter, still, 60, { type: 'second-passed' }).map((r) => r.words);
    expect(heard).toEqual(['Ahem.', 'Is there a delay?', "What's that handle for?", 'Shall I turn it?']);
  });

  it('greets a scene once, the first time it is ever seen', () => {
    const chatter = new Chatter();
    const first = chatter.notice(outlook([{ ...downs, because: 'first' }]), passed);
    expect(first?.condition).toBe('first-downs');
    chatter.wait(100);
    expect(chatter.notice(outlook([{ ...downs, because: 'first' }]), passed)?.condition).not.toBe('first-downs');
  });

  it('names a trouble first, and says it plainly the second time', () => {
    const heard = listen(new Chatter(), outlook([bare, bare, bare]), 120);
    expect(heard[0]).toMatchObject({ condition: 'bare', words: "There's nothing there." });
    expect(heard[1]).toMatchObject({ condition: 'bare', voice: 'cap' });
  });

  it('blames speed only when a machine cannot keep up', () => {
    const thin = [thinWood, thinWood, thinWood];
    expect(new Chatter().notice(outlook(thin), passed)?.condition).toBe('thin-trees');
    expect(new Chatter().notice(outlook(thin, { outpaced: new Set(['trees']) }), passed)?.condition).toBe('late-trees');
  });

  it('sees what sways, and has the cap say what it wants', () => {
    const swaying = outlook([{ ...wood, loose: 'tree' }]);
    const heard = listen(new Chatter(), swaying, 120);
    expect(heard[0]).toMatchObject({ condition: 'sway-trees', voice: 'sailor' });
    expect(heard[1]).toMatchObject({ condition: 'sway-trees', voice: 'cap' });
  });

  it('does not complain of sameness before the land can vary', () => {
    const again = outlook([{ ...downs, because: 'repeat' }, downs], { canVary: false });
    expect(new Chatter().notice(again, passed)).toBeNull();
    expect(new Chatter().notice({ ...again, canVary: true }, passed)?.condition).toMatch(/^same/);
  });

  it('leaves silences, and longer ones the longer nothing changes', () => {
    const heard = listen(new Chatter(), outlook([thinWood, thinWood, thinWood]), 600);
    const pauses = heard.slice(1).map((r, i) => r.at - heard[i]!.at);
    expect(Math.min(...pauses)).toBeGreaterThanOrEqual(PACE.trouble.again);
    expect(pauses.at(-1)).toBeGreaterThan(pauses[0]!);
  });

  it('never repeats words within five minutes', () => {
    const chatter = new Chatter();
    const views = [[bare, bare], [downs], [wood], [thinWood, thinWood, thinWood], [{ ...downs, because: 'repeat' as const }]];
    const saidAt = new Map<string, number>();
    let now = 0;
    for (let i = 0; i < 3000; i++) {
      now += 2;
      chatter.wait(2);
      const remark = chatter.notice(outlook(views[Math.floor(i / 10) % views.length]!), passed);
      if (!remark) continue;
      expect(now - (saidAt.get(remark.words) ?? -Infinity)).toBeGreaterThanOrEqual(SAME_WORDS_AGAIN);
      saidAt.set(remark.words, now);
    }
    expect(saidAt.size).toBeGreaterThan(20);
  });
});
