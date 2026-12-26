import type { Channel, Place } from '../places.ts';

const CHANNELS: readonly Channel[] = ['music', 'effects', 'ambience'];
const PLACES: readonly Place[] = ['shed', 'carriage', 'berth', 'page'];

/** The compressor raises everything by a fixed amount of its own. This takes it back out. */
const COMPRESSOR_LIFT_DB = 4.2;
/** Seconds for the mix to follow the camera through the carriage window. */
const WALL_GLIDE = 0.12;
/** How much of the shed's own sound comes back from its roof, and how much of music that is not in the world. */
const ECHO = 0.32;
const PAGE_ECHO = 0.14;

/**
 * Where all sound comes together:
 *
 *   sound ─▶ channel volume, one per channel and place ─▶ place ─▶ wall ─▶ limiter ─▶ out
 *
 * The shed rings for two seconds. From inside the carriage, the shed and its echo are
 * heard through a wooden wall.
 */
export class Mixer {
  readonly #context: BaseAudioContext;
  readonly #inputs = new Map<string, GainNode>();
  readonly #walls: Record<'shed' | 'carriage', { filters: BiquadFilterNode[]; gain: GainNode }>;
  readonly #echo: GainNode;
  readonly #dip: GainNode;
  readonly #world: GainNode;
  readonly #master: GainNode;
  readonly #volumes: Record<Channel, number> = { music: 1, effects: 1, ambience: 1 };
  readonly #berth: GainNode;
  #inside = -1;
  #night = 0;
  #outdoors = 0;

  constructor(context: BaseAudioContext) {
    this.#context = context;
    const gain = (value: number) => new GainNode(context, { gain: value });

    // Nothing reaches the loudspeakers above full scale. In normal play neither stage does anything.
    const limiter = new DynamicsCompressorNode(context, { threshold: -8, knee: 4, ratio: 12, attack: 0.003, release: 0.16 });
    const level = gain(10 ** (-COMPRESSOR_LIFT_DB / 20));
    const ceiling = new WaveShaperNode(context, { curve: ceilingCurve() });
    this.#master = gain(1);
    this.#master.connect(limiter).connect(level).connect(ceiling).connect(context.destination);

    this.#world = gain(1);
    this.#world.connect(this.#master);

    const wall = () => {
      const filters = [0.62, 1.1].map((Q) => new BiquadFilterNode(context, { type: 'lowpass', frequency: 20_000, Q }));
      const through = gain(1);
      filters[0]!.connect(filters[1]!).connect(through).connect(this.#world);
      return { filters, gain: through };
    };
    this.#walls = { shed: wall(), carriage: wall() };

    const shed = gain(1);
    const carriage = gain(1);
    const page = gain(1);
    this.#berth = gain(0);
    this.#berth.connect(this.#world);
    shed.connect(this.#walls.shed.filters[0]!);
    carriage.connect(this.#walls.carriage.filters[0]!);
    page.connect(this.#master);

    this.#echo = gain(ECHO);
    const hall = new ConvolverNode(context, { buffer: hallEcho(context, 2.3) });
    shed.connect(this.#echo).connect(hall).connect(this.#walls.shed.filters[0]!);
    const cabin = new ConvolverNode(context, { buffer: hallEcho(context, 0.28) });
    carriage.connect(gain(0.2)).connect(cabin).connect(this.#walls.carriage.filters[0]!);

    this.#dip = gain(1);
    this.#dip.connect(shed);

    const buses: Record<Place, GainNode> = { shed, carriage, berth: this.#berth, page };
    for (const channel of CHANNELS) {
      for (const place of PLACES) {
        const input = gain(1);
        // Music in the shed steps back for a moment when something important happens.
        input.connect(channel === 'music' && place === 'shed' ? this.#dip : buses[place]);
        // Instruments without any room around them sound like a toy.
        if (channel === 'music' && place === 'page') input.connect(gain(PAGE_ECHO)).connect(hall);
        this.#inputs.set(`${channel}/${place}`, input);
      }
    }
    this.setInside(0);
  }

  input(channel: Channel, place: Place): AudioNode {
    return this.#inputs.get(`${channel}/${place}`)!;
  }

  setVolume(channel: Channel | 'master', volume: number): void {
    // Loudness is heard in ratios, so an even slider needs a curve.
    const level = Math.min(1, Math.max(0, volume)) ** 1.6;
    if (channel === 'master') this.#glide(this.#master.gain, level, 0.03);
    else {
      this.#volumes[channel] = level;
      for (const place of PLACES) this.#glide(this.#inputs.get(`${channel}/${place}`)!.gain, level, 0.03);
    }
  }

  /** 0 in the shed, 1 in a carriage: by day in the one of the train, with `night` at 1 in the night carriage deep under it. */
  setInside(inside: number, night = 0): void {
    const amount = Math.min(1, Math.max(0, inside));
    if (Math.abs(amount - this.#inside) < 0.002 && Math.abs(night - this.#night) < 0.002) return;
    const instant = this.#inside < 0;
    this.#inside = amount;
    this.#night = night;
    const day = amount * (1 - night);
    const { shed, carriage } = this.#walls;
    const set = (param: AudioParam, value: number) => (instant ? (param.value = value) : this.#glide(param, value, WALL_GLIDE));
    // Moving by equal ratios makes the wall seem to pass at an even pace.
    for (const node of shed.filters) set(node.frequency, 20_000 * (520 / 20_000) ** amount);
    set(shed.gain.gain, 10 ** ((-5 * amount - 5 * amount * night) / 20));
    for (const node of carriage.filters) set(node.frequency, 2400 * (20_000 / 2400) ** day);
    set(carriage.gain.gain, 10 ** ((-7 * (1 - day) - 17 * amount * night) / 20));
    set(this.#berth.gain, amount * night);
  }

  /** 0 under the roof, which rings, and 1 under the sky, which does not. */
  setOutdoors(outdoors: number): void {
    const amount = Math.min(1, Math.max(0, outdoors));
    if (Math.abs(amount - this.#outdoors) < 0.002) return;
    this.#outdoors = amount;
    this.#glide(this.#echo.gain, ECHO * (1 - amount), WALL_GLIDE);
  }

  /** Lowers the shed's music for a moment, so that a sound which matters is heard. */
  makeRoom(time: number, seconds: number, decibels = 6): void {
    const { gain } = this.#dip;
    gain.cancelScheduledValues(time);
    gain.setTargetAtTime(10 ** (-decibels / 20), time, 0.02);
    gain.setTargetAtTime(1, time + seconds, 0.18);
  }

  /** Fades everything except the interface, for a paused game. */
  setWorld(level: number, glide = 0.08): void {
    this.#glide(this.#world.gain, level, glide);
  }

  #glide(param: AudioParam, value: number, glide: number): void {
    param.setTargetAtTime(value, this.#context.currentTime, glide);
  }
}

/** Straight up to three quarters of full scale, then bending so that it never quite gets there. */
function ceilingCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(4097);
  const knee = 0.75;
  const top = 0.97;
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    const size = Math.abs(x);
    const bent = size <= knee ? size : knee + (top - knee) * Math.tanh((size - knee) / (top - knee));
    curve[i] = Math.sign(x) * bent;
  }
  return curve;
}

/** An echo made of noise that dies away, faster at the top than at the bottom, after a few early slaps. */
function hallEcho(context: BaseAudioContext, seconds: number): AudioBuffer {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.ceil(seconds * rate), rate);
  let seed = 9176;
  const random = () => {
    seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0;
    return (seed / 2 ** 32) * 2 - 1;
  };
  for (let channel = 0; channel < 2; channel++) {
    const out = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      const left = t / seconds;
      const dullness = Math.min(0.97, 0.35 + 0.6 * left);
      smooth += (random() - smooth) * (1 - dullness);
      const build = Math.min(1, t / (0.03 * seconds));
      out[i] = smooth * build * 10 ** (-3 * left) * (1 + 1.6 * dullness);
    }
    // Walls at different distances left and right.
    for (const [time, level] of [[0.011, 0.5], [0.023, 0.36], [0.041, 0.3], [0.067, 0.2]] as const) {
      const at = Math.round(time * seconds * (channel === 0 ? 0.43 : 0.5) * rate);
      if (at < out.length) out[at]! += level * (channel === 0 ? 1 : -1);
    }
  }
  return buffer;
}
