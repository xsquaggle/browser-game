/**
 * The listening room: plays the whole sound engine with a pretend factory, at any belt
 * speed. Development only. Run `npm start` and open /src/audio/bench/index.html.
 */
import { CELLS_PER_SECTION } from '../../sim/index.ts';
import { cues, machineSounds } from '../catalogue.ts';
import { Bank, recordingUrls } from '../engine/bank.ts';
import { INSTRUMENTS, INSTRUMENT_NAMES } from '../music/instruments/index.ts';
import { blockAt } from '../music/score.ts';
import { Soundscape } from '../soundscape.ts';
import { createChecks } from './checks.ts';
import type { Checks } from './checks.ts';
import { ALL_PEGS, PretendFactory, crew, fitted } from './pretend-factory.ts';
import type { PretendMachine } from './pretend-factory.ts';

declare global {
  interface Window {
    /** Used by scripts/check-audio.ts. */
    soundChecks?: Checks;
  }
}
window.soundChecks = createChecks();

type Child = Node | string;
function element<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const factory = new PretendFactory({ speed: 60 });
const machines = new Map<string, PretendMachine[]>();
let inside = 1;
let soundscape: Soundscape | null = null;
let bank: Bank | null = null;

function button(label: string, onClick: () => void, className = ''): HTMLButtonElement {
  const node = element('button', { type: 'button', className }, label);
  node.addEventListener('click', onClick);
  return node;
}

function toggle(label: string, onChange: (on: boolean) => void, on = false): HTMLButtonElement {
  const node = button(label, () => {
    const now = node.getAttribute('aria-pressed') !== 'true';
    node.setAttribute('aria-pressed', String(now));
    onChange(now);
  });
  node.setAttribute('aria-pressed', String(on));
  return node;
}

function slider(label: string, value: number, max: number, unit: string, onChange: (value: number) => void): HTMLLabelElement {
  const output = element('output', {}, `${value} ${unit}`);
  const input = element('input', { type: 'range', min: '0', max: String(max) });
  input.value = String(value);
  input.addEventListener('input', () => {
    output.textContent = `${input.value} ${unit}`;
    onChange(Number(input.value));
  });
  return element('label', {}, label, output, input);
}

let withFittings = false;
const updateMachines = () => {
  const all = [...machines.values()].flat();
  factory.change({ machines: withFittings ? fitted(all) : all });
};

const pegButtons: HTMLButtonElement[][] = [];
function machineRow({ kind, pace }: PretendMachine): HTMLElement {
  const pegs = [...ALL_PEGS];
  const count = element('output', {}, '0');
  const set = (amount: number) => {
    machines.set(kind, Array.from({ length: amount }, () => ({ kind, pace, pegs })));
    count.textContent = String(amount);
    updateMachines();
  };
  const buttons = pegs.map((_, i) => toggle('', (on) => (pegs[i] = on), true));
  buttons.forEach((node, i) => node.setAttribute('aria-label', `${kind}, peg ${i + 1}`));
  pegButtons.push(buttons);
  const amount = () => machines.get(kind)?.length ?? 0;
  return element(
    'div',
    { className: 'machine' },
    element('strong', {}, kind),
    element('div', { className: 'pegs' }, ...buttons),
    element('div', { className: 'row' }, button('−', () => set(Math.max(0, amount() - 1))), button('+', () => set(Math.min(5, amount() + 1)))),
    count,
  );
}

const meters = element('p', { className: 'meters' }, 'Press Start. Browsers allow no sound before the first click.');

async function start(): Promise<void> {
  if (soundscape) return;
  const context = new AudioContext();
  bank = new Bank(context);
  soundscape = new Soundscape(context, bank);
  for (const [channel, volume] of volumes) soundscape.setVolume(channel, volume);
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const { events, alpha } = factory.advance(Math.min(0.25, (now - last) / 1000));
    last = now;
    soundscape!.hear(factory.state, events, { alpha, inside, position: { x: 0, y: 4, z: 34 }, right: { x: 1, y: 0, z: 0 } });
    showMeters();
  };
  requestAnimationFrame(frame);
  await bank.load();
  if (bank.problems.length > 0) meters.append(element('strong', {}, ` Problems: ${bank.problems.join('; ')}`));
}

function showMeters(): void {
  const report = soundscape!.report;
  const { block, bar } = blockAt(report.bar);
  const section = Math.floor((factory.state.strips[0]?.steps ?? 0) / CELLS_PER_SECTION) % CELLS_PER_SECTION;
  meters.textContent =
    `${report.beatsPerMinute.toFixed(0)} beats a minute, ${report.cellsPerBeat} cells to a beat. ` +
    `${block.name}, bar ${bar + 1}, ${block.chords[bar]}. ` +
    `Voices: ${report.voices.music} music, ${report.voices.machines} machines, ${report.voices.cues} other. ` +
    `${report.cut} cut short and ${report.refused} turned away so far.`;
  for (const row of pegButtons) row.forEach((node, i) => node.classList.toggle('now', i === section));
}

const volumes = new Map<'master' | 'music' | 'effects' | 'ambience', number>();
const volumeSlider = (channel: 'master' | 'music' | 'effects' | 'ambience') =>
  slider(`Volume: ${channel}`, 100, 100, '%', (value) => {
    volumes.set(channel, value / 100);
    soundscape?.setVolume(channel, value / 100);
  });

/** Plays one sound by itself, past the mixer. */
function playAlone(buffer: AudioBuffer | undefined): void {
  if (!buffer) return;
  const context = new AudioContext();
  const source = new AudioBufferSourceNode(context, { buffer });
  source.connect(context.destination);
  source.addEventListener('ended', () => void context.close());
  source.start();
}

const kinds = crew(machineSounds.size).filter(({ kind }) => machineSounds.has(kind));
document.querySelector('#room')!.append(
  element('h1', {}, 'Listening room'),
  element('p', { className: 'note' }, 'The real sound engine with a pretend factory. Add machines, set their pegs, and change the speed of the belt. The tempo follows it.'),
  element('div', { className: 'row' }, button('Start', () => void start(), 'big')),
  meters,
  element(
    'div',
    { className: 'sliders' },
    slider('Belt speed', 60, 90, 'sections a minute', (speed) => factory.change({ speed })),
    slider('Inside the carriage', 100, 100, '%', (value) => (inside = value / 100)),
  ),
  element(
    'div',
    { className: 'row' },
    toggle('Locomotive', (locomotive) => factory.change({ locomotive })),
    toggle('Undercroft open', (undercroft) => factory.change({ undercroft })),
    toggle('Spliced', (spliced) => factory.change({ spliced })),
    toggle('Mountains', (mountains) => factory.change({ mountains })),
    toggle('Fittings', (on) => {
      withFittings = on;
      updateMachines();
    }),
  ),
  element('h2', {}, 'Machines'),
  ...kinds.map(machineRow),
  element('h2', {}, 'Cues'),
  element('div', { className: 'row' }, ...[...cues.keys()].map((name) => button(name, () => void start().then(() => soundscape!.playCue(name))))),
  element('h2', {}, 'Volumes'),
  element('div', { className: 'sliders' }, volumeSlider('master'), volumeSlider('music'), volumeSlider('effects'), volumeSlider('ambience')),
  element('h2', {}, 'Recordings, alone and dry'),
  element(
    'div',
    { className: 'row' },
    ...[...recordingUrls()].flatMap(([name, urls]) =>
      urls.map((_, take) => button(`${name} ${take + 1}`, () => void start().then(() => playAlone(bank!.recording(name, take))))),
    ),
  ),
  element('h2', {}, 'Instruments, on D'),
  element(
    'div',
    { className: 'row' },
    ...INSTRUMENT_NAMES.map((name) => {
      const { roots } = INSTRUMENTS[name];
      const middle = roots[Math.floor(roots.length / 2)]!;
      return button(name, () => void start().then(() => playAlone(bank!.note(name, middle)?.buffer)));
    }),
  ),
);
