/** Turns the simulation's word that something came off the land into a fall through the air. */
import { Matrix4, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { CELL_LENGTH, TICKS_PER_SECOND, pieceStart, slotAt } from '../sim/index.ts';
import type { DeepReadonly, Strip, Thing, ThingFell } from '../sim/index.ts';
import { fallLasts, fallTime } from '../techart/effects/index.ts';
import type { Fall, Falling } from '../techart/effects/index.ts';
import { STRIP_WIDTH } from '../models/measures.ts';
import { FELL, KINDS, standAt } from './arrivals.ts';
import type { Arrivals } from './arrivals.ts';
import { stripWidth } from './land.ts';
import { overNet } from './net-loads.ts';
import { frameAt, pointsOf } from './route.ts';
import { SHED } from './works.ts';

type ReadonlyStrip = DeepReadonly<Strip>;

/** Metres below the floor at which a thing in the Pit is out of sight. */
const PIT_DEPTH = 3;
/** Things fall clear of the strip that goes down beside them. */
const PIT_ASIDE = 0.9;
/**
 * What is shoved off land that lies upright goes over the front rail, and down in front of all works below. The
 * strip at the back has only a gap to the works before it. In metres from the middle of the strip.
 */
const OVER = { front: 5.7, back: 3.7 };
/** Steps that a strip may have made since the event, within one frame. */
const MOST_STEPS = 4;

const from = new Matrix4(), to = new Matrix4(), ahead = new Matrix4();
const place = new Vector3();

export interface FallScene {
  strip: ReadonlyStrip;
  arrivals: Arrivals;
  /** Cells the strip has moved at the moment on screen. */
  travel: number;
  /** That moment, in ticks. */
  now: number;
  /** The model that shows a thing of this kind and variety. */
  shapeOf(kind: Thing, variety: number): BufferGeometry;
}

/**
 * Lets the thing fall, and makes sure that it is drawn once: gone from where it stood, and up again
 * where it lands. Call it before the land is compared with how it was. The next fall reuses the
 * matrices of the answer. Null if the thing cannot be found.
 */
export function drop(event: Readonly<ThingFell>, scene: FallScene, falling: Pick<Falling, 'add'>): Fall | null {
  const { strip, arrivals, travel, now } = scene;
  const k = KINDS.findIndex(({ field }) => field === event.thing);
  const back = stepsSince(event, strip, arrivals, k);
  if (back === null) return null;

  const slot = slotAt(strip, event.place + back);
  const source = { ...arrivals.stand(strip, slot, k) };
  standAt(strip, travel, source, from);
  arrivals.leave(slot, k, -Infinity);

  const at = now / TICKS_PER_SECOND;
  const fall: Fall = { geometry: scene.shapeOf(event.thing, source.variety), from, to, onto: event.onto, at, seed: source.tone * 1000 };
  if (event.onto === 'land' || event.onto === 'boards') {
    const landing = slotAt(strip, event.at + back);
    const stands = event.onto === 'land' && strip.land[event.thing][landing] !== 0;
    if (stands) {
      arrivals.moveTo(strip, slot, landing, k);
      arrivals.makeRoom(strip, landing);
    }
    const stand = { ...arrivals.stand(strip, landing, k) };
    if (!stands) stand.scale = source.scale;
    standAt(strip, travel, stand, to);
    // The land goes on while the thing is in the air.
    standAt(strip, travel + strip.speed * fallTime(from, to), stand, to);
    fall.drift = strip.speed * CELL_LENGTH * Math.sign(frameAt(strip.path, event.at, ahead).elements[0]!);
    if (stands) arrivals.arrive(landing, k, now + fallLasts(fall) * TICKS_PER_SECOND, FELL);
  } else {
    place.setFromMatrixPosition(from);
    if (event.cause === 'shaken' && frameAt(strip.path, event.place, ahead).elements[0]! > 0) {
      const { z } = strip.path;
      const wide = stripWidth(strip.id);
      fall.over = z + (wide === STRIP_WIDTH ? OVER.front : OVER.back);
      // It comes in from the front, and stays in that half of the net.
      place.z = z + wide * 0.2 + (place.z - z) * 0.25;
    }
    if (event.onto === 'net') overNet(strip, event.at, place.x, place.z, source.turn, source.scale, to);
    else {
      const stage = pointsOf(strip.path)[pieceStart(strip.path, 'stage')!]!;
      to.makeTranslation(place.x + PIT_ASIDE, stage.y + SHED.cellar - PIT_DEPTH, place.z);
    }
  }
  falling.add(fall);
  return fall;
}

/**
 * How many steps the strip has made since the event. Several ticks may lie between two frames, and
 * the thing has gone on to a later place: the first one where it stood and stands no longer.
 */
function stepsSince({ thing, place: left }: Readonly<ThingFell>, strip: ReadonlyStrip, arrivals: Arrivals, k: number): number | null {
  for (let back = 0; back <= MOST_STEPS; back++) {
    const slot = slotAt(strip, left + back);
    if (arrivals.stood(slot, k) && strip.land[thing][slot] === 0) return back;
  }
  return null;
}
