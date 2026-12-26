import { describe, expect, it } from 'vitest';
import { Nudge } from './nudge.ts';
import type { Step } from './nudge.ts';

/** As much of a ticket as a nudge touches. */
function ticket(): HTMLElement {
  const names = new Set<string>();
  return { classList: { contains: (name: string) => names.has(name), toggle: (name: string, on: boolean) => (on ? names.add(name) : names.delete(name)) } } as unknown as HTMLElement;
}
const step = (key: string, price: number): Step => ({ key, price, ticket: ticket() });
const marked = (steps: readonly Step[]) => steps.filter((each) => each.ticket.classList.contains('nudge')).map(({ key }) => key);
const rich = { money: 1000, rate: 3600, seconds: 1, quiet: false };

describe('Nudge', () => {
  it('picks one step that ten seconds of fares pay for', () => {
    const steps = [step('shafts 0', 1500), step('gearing 1', 400), step('boiler 2', 300)];
    expect(new Nudge().update(steps, rich)).toBe(true);
    expect(marked(steps)).toEqual(['gearing 1']);
  });

  it('leaves alone what costs more, or more than there is', () => {
    const nudge = new Nudge();
    const steps = [step('gearing 1', 400)];
    expect(nudge.update(steps, { ...rich, rate: 1200 })).toBe(false);
    expect(nudge.update(steps, { ...rich, money: 399 })).toBe(false);
    expect(marked(steps)).toEqual([]);
  });

  it('asks once for each step, and not for ever', () => {
    const nudge = new Nudge();
    const steps = [step('gearing 1', 400)];
    let asked = 0;
    for (let i = 0; i < 100; i++) if (nudge.update(steps, rich)) asked++;
    expect(asked).toBe(30);
    expect(marked(steps)).toEqual([]);
    expect(nudge.update([step('gearing 2', 400)], rich)).toBe(true);
  });

  it('keeps its time while something else asks', () => {
    const nudge = new Nudge();
    const steps = [step('gearing 1', 400)];
    nudge.update(steps, rich);
    for (let i = 0; i < 100; i++) expect(nudge.update(steps, { ...rich, quiet: true })).toBe(false);
    expect(marked(steps)).toEqual([]);
    expect(nudge.update(steps, rich)).toBe(true);
  });
});
