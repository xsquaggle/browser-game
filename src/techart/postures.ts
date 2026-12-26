/**
 * How passengers feel, without a face: how they sit, where they look, and what their arms and hat do.
 *
 * Most of the time they are seen from behind, so whatever matters happens beside the head or above
 * the shoulders. A posture is a handful of numbers. The one before fades into the one that is on.
 */
import { Euler, Quaternion, Vector3 } from 'three';
import type { Animation, AnimationInput, PartPose } from './animation.ts';
import { MOODS } from './moods.ts';
import type { Mood } from './moods.ts';

/** Angles in radians, `rise` and `hatUp` in metres. Right is their own right. */
interface Posture {
  rise: number;
  /** How much taller breath makes them. */
  breath: number;
  /** The whole person: forward, over to the right, and turned to the right. */
  lean: number;
  tip: number;
  turn: number;
  /** The head: down, over to the right, and turned to the right. */
  nod: number;
  tilt: number;
  look: number;
  hatUp: number;
  /** The hat: down over the forehead, and over to the right. */
  hatForward: number;
  hatTip: number;
  /** Arms hang inside the coat. `Up` raises one to the front, `Out` to its side, and `In` turns it towards the other. `Long` is how much it stretches. */
  leftUp: number;
  leftOut: number;
  leftIn: number;
  leftLong: number;
  rightUp: number;
  rightOut: number;
  rightIn: number;
  rightLong: number;
  /** 1 with a handkerchief in the right hand. */
  cloth: number;
  /** 0 if it hangs from a raised hand, 1 if the wind has it. `sag` is how far it then hangs down, and `twist` how far its flat side looks up. */
  flying: number;
  sag: number;
  twist: number;
  /** How far the loose half of it is bent. */
  bend: number;
}

const none = (): Posture => ({
  rise: 0, breath: 0, lean: 0, tip: 0, turn: 0, nod: 0, tilt: 0, look: 0, hatUp: 0, hatForward: 0, hatTip: 0,
  leftUp: 0, leftOut: 0, leftIn: 0, leftLong: 0, rightUp: 0, rightOut: 0, rightIn: 0, rightLong: 0, cloth: 0,
  flying: 0, sag: 0, twist: 0, bend: 0,
});
const NAMES = Object.keys(none()) as (keyof Posture)[];

const TURN = Math.PI * 2;
/** Seconds in which one posture gives way to the next. */
const FADE = 0.35;
const FRIGHT = 0.1;

/** 0 before `from`, 1 after `to`, and smooth between. */
const ramp = (t: number, from: number, to: number): number => {
  const x = Math.max(0, Math.min(1, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};
/** Up after `from` and down again by `to`, with `edge` seconds for each. */
const during = (t: number, from: number, to: number, edge = 0.3): number => ramp(t, from, from + edge) - ramp(t, to - edge, to);
const wave = (t: number, hertz: number): number => Math.sin(t * hertz * TURN);
const fraction = (value: number): number => value - Math.floor(value);

/** How far a child comes up by standing on the bench. */
const STANDING = 0.27;

/** Writes what a mood looks like `t` seconds after it began. Whatever it leaves out is 0. */
const postures: Readonly<Record<Mood, (p: Posture, t: number, input: AnimationInput, child: boolean) => void>> = {
  waiting(p, _, { time, phase, side }) {
    // Now and then a glance at the crank, and politely back to the window.
    const glance = during(fraction(time / 7.5 + phase) * 7.5, 0, 2.1, 0.35);
    p.look = side * 0.75 * glance;
    p.turn = side * 0.12 * glance;
    p.nod = 0.1 * glance;
    p.rise = 0.012;
  },

  looking(p, _, { travel, speed, phase, side }, child) {
    // They pick something out as it comes into the window, follow it, and jump back to the next.
    const at = fraction(travel / 11 + phase);
    const far = 0.52 / (1 + speed / 20);
    p.look = at < 0.84 ? far * (at / 0.42 - 1) : far * (1 - 2 * ramp(at, 0.84, 1));
    // Towards the glass, hat pushed back. Children stand up on the bench.
    p.rise = child ? STANDING : -0.05;
    p.lean = child ? 0.12 : 0.36;
    p.nod = -0.16;
    p.tilt = side * 0.05;
    p.hatForward = -0.3;
  },

  bored(p, _, { time, phase, side }) {
    // Sunk into the seat. Every so often a long sigh, in and out.
    const sigh = fraction(time / 8 + phase) * 8;
    const air = ramp(sigh, 0, 1.3) - ramp(sigh, 1.5, 2.1);
    p.rise = -0.045 + 0.035 * air;
    p.breath = 0.035 * air;
    p.lean = -0.1;
    p.tip = side * 0.07;
    p.nod = 0.24 - 0.34 * air;
    p.tilt = side * (0.24 - 0.14 * air);
    p.look = side * -0.2;
  },

  asleep(p, _, { time, phase, side }) {
    // The head sinks lower and lower, comes up with a start, and sinks again.
    const at = fraction(time / 9 + phase);
    const sink = ramp(at, 0.03, 0.8) - during(at, 0.88, 1.03, 0.05);
    p.rise = -0.05;
    p.breath = 0.018 * wave(time + phase * 5, 0.24);
    p.lean = 0.06 + 0.05 * sink;
    p.tip = side * (0.1 + 0.09 * sink);
    p.nod = 0.3 + 0.3 * sink;
    p.tilt = side * (0.18 + 0.2 * sink);
    p.hatForward = 0.24;
  },

  watching(p, _, { toLever }, child) {
    // The head goes most of the way, the shoulders a little. A child leans over to be closer. The others make room, or
    // a wide brim would hide the lever.
    const side = Math.sign(toLever);
    p.look = 0.85 * toLever;
    p.turn = 0.25 * toLever;
    p.nod = 0.14;
    p.tip = side * (child ? 0.13 : -0.09);
    p.rise = child ? STANDING * 0.5 : 0;
    p.lean = child ? 0.2 : -0.06;
    p.tilt = side * (child ? 0 : -0.08);
  },

  farewell(p, _, { time, phase }, child) {
    // The arm is out and up, and goes to and fro along the train. The wind of the journey comes from their right.
    const at = time + phase * 7;
    const pace = 0.62 + 0.2 * phase;
    const swing = wave(at, pace);
    p.rightUp = 2.74 + 0.1 * wave(at + 0.2, pace * 2);
    p.rightOut = 0.6 + 0.34 * swing;
    p.rightLong = 0.62;
    // Against the wind the cloth pulls flat. With the wind it goes slack and sinks, and either way a moment after the hand.
    const pull = wave(at - 0.16, pace) - wave(at - 0.36, pace);
    p.cloth = 1.7;
    p.flying = 1;
    p.sag = 0.14 + 0.34 * pull + 0.08 * wave(at, 2.9);
    p.twist = 0.65 + 0.2 * wave(at, 2.1 + phase);
    // The loose half does the same as the half before it, a little later, and flaps.
    p.bend = -0.4 + 0.45 * wave(at - 0.14, 2.1 + phase) + 0.25 * (wave(at - 0.3, pace) - wave(at - 0.5, pace));
    p.tip = -0.07 - 0.05 * swing;
    p.rise = (child ? STANDING : 0) + 0.025 * Math.abs(wave(at, pace));
    p.nod = -0.3;
    p.look = -0.35 + 0.15 * swing;
  },

  ahead(p, _, { time, phase }) {
    // Now and then a look back along the train.
    const back = during(fraction(time / 6 + phase) * 6, 0, 1.9, 0.4);
    p.look = 0.75 - 1.5 * back;
    p.turn = 0.3 - 0.35 * back;
    p.nod = -0.5;
    p.tilt = 0.06 * wave(time + phase * 5, 0.3);
    p.hatForward = -0.12;
  },

  applause(p, t, { phase, side }, child) {
    if (child || phase > 0.3) {
      // Both arms in the air. They lean back a little, so that no hat hides them.
      p.rise = (child ? STANDING : 0.02) + 0.06 * Math.abs(wave(t + phase, 1.15));
      p.leftUp = p.rightUp = -0.3;
      p.leftOut = p.rightOut = 2.5 + 0.24 * wave(t + phase, 2.3);
      p.leftLong = p.rightLong = 0.6;
      p.tilt = 0.12 * wave(t, 1.15);
      return;
    }
    // Hands together above the shoulder that has no neighbour, clear of any hat.
    p.turn = side * -1;
    p.look = side * 0.75;
    p.tip = side * 0.04;
    p.rise = 0.02 * Math.abs(wave(t, 2));
    p.nod = 0.06 * wave(t, 2);
    p.leftUp = p.rightUp = 2.18;
    p.leftLong = p.rightLong = 0.66;
    p.leftIn = p.rightIn = 0.32 + 0.16 * wave(t + phase, 3.9 + phase);
  },

  'hat-up'(p, t, { toLever }) {
    // The hand goes to the brim, and the hat goes up a whole head and over to the side. With the arm away from the
    // lever, so that neither hides it from whoever sits behind.
    const side = toLever > 0 ? -1 : 1;
    const reach = during(t, 0, 1.95, 0.24);
    const held = during(t, 0.2, 1.75, 0.26);
    const [out, up, long] = [3.02 * reach, -0.12 * reach, 0.5 * reach + 0.5 * held];
    if (side < 0) [p.leftOut, p.leftUp, p.leftLong] = [out, up, long];
    else [p.rightOut, p.rightUp, p.rightLong] = [out, up, long];
    p.hatUp = 0.48 * held;
    p.hatTip = side * 0.44 * held;
    p.nod = 0.22 * during(t, 0.6, 1.5, 0.3);
    p.lean = 0.12 * during(t, 0.6, 1.5, 0.3);
    p.tip = side * 0.05 * held;
  },

  delight(p, t, { side }, child) {
    // Out of the seat, pointing, and then: did you see that?
    const telling = during(t, 1.15, 2.2);
    p.rise = (child ? STANDING : 0) + 0.05 * Math.abs(wave(t, 1.25)) * (1 - ramp(t, 1, 1.4));
    p.lean = 0.2 * (1 - 0.7 * telling);
    p.look = side * 0.95 * telling;
    p.nod = 0.12 * wave(t, 1.6) * telling;
    const pointing = 1 - ramp(t, 2.1, 2.5);
    // With the arm away from the neighbour, so that it does not cross them.
    if (side > 0) {
      p.leftUp = 2.1 * pointing;
      p.leftIn = -0.6;
      p.leftLong = 0.35;
    } else {
      p.rightUp = 2.1 * pointing;
      p.rightIn = -0.6;
      p.rightLong = 0.35;
    }
  },

  puzzled(p, t, { side }) {
    // One way, the other way, and a scratch of the head.
    p.tilt = side * (0.34 * during(t, 0, 1.3, 0.3) - 0.3 * during(t, 1.1, 3, 0.3));
    p.lean = 0.1;
    p.look = side * 0.12;
    const scratching = during(t, 0.7, 2.7, 0.3);
    p.rightOut = (3.26 + 0.07 * wave(t, 3.4)) * scratching;
    p.rightLong = 0.14 * scratching;
    p.hatForward = 0.14 * scratching + 0.03 * wave(t, 3.4) * scratching;
  },

  chat(p, t, { side, phase }) {
    // Two neighbours take turns: one talks with a hand, the other nods.
    const talking = ramp(wave(t + (side > 0 ? 0 : 1.6) + phase * 0.2, 1 / 3.2), -0.2, 0.2);
    p.turn = side * 0.42;
    p.look = side * 0.78;
    p.tip = side * 0.05;
    p.nod = 0.05 + talking * 0.07 * wave(t, 2.1) + (1 - talking) * 0.13 * Math.max(0, wave(t, 1.1));
    p.tilt = side * 0.08 * (1 - talking);
    const hand = talking * (1.5 + 0.28 * wave(t, 1.7));
    if (side > 0) p.leftUp = hand;
    else p.rightUp = hand;
    p.leftIn = p.rightIn = -0.25;
    p.leftLong = p.rightLong = 0.15;
  },

  startled(p, t) {
    // Off the seat, hat and all, and then a look at where it went.
    const jump = during(t, 0, 0.42, 0.14);
    const after = during(t, 0.5, 1.7, 0.3);
    p.rise = 0.12 * jump - 0.02 * during(t, 0.36, 0.62, 0.1);
    p.breath = -0.05 * during(t, 0.36, 0.62, 0.1);
    p.lean = -0.16 * jump + 0.16 * after;
    p.leftOut = p.rightOut = 2.15 * during(t, 0, 0.8, 0.14);
    p.leftLong = p.rightLong = 0.05;
    p.hatUp = 0.17 * during(t, 0.05, 0.52, 0.2);
    p.look = 0.75 * after;
    p.nod = 0.16 * after;
  },

  hop(p, t, { side, phase }, child) {
    // They go down with the seat, and the hat stays where it was. It lands a little crooked.
    const air = Math.max(0, Math.min(1, (t - 0.04) / (0.42 + phase * 0.08)));
    const thrown = 4 * air * (1 - air);
    p.rise = (child ? STANDING : 0) + 0.05 * thrown - 0.04 * during(t, 0.4, 0.7, 0.12);
    p.breath = -0.06 * during(t, 0.4, 0.7, 0.12);
    p.hatUp = 0.34 * thrown;
    p.hatTip = side * 0.16 * ramp(t, 0.1, 0.4);
    p.nod = 0.14 * during(t, 0.38, 0.7, 0.12);
    p.leftOut = p.rightOut = 0.5 * during(t, 0, 0.6, 0.14);
  },

  cough(p, t, { side }) {
    // Handkerchief to the cheek, both shoulders jump.
    const jump = during(t, 0.4, 0.72, 0.13);
    p.cloth = 1;
    p.rightOut = 3.3 * during(t, 0, 1.25, 0.24);
    p.rightUp = -0.2 * during(t, 0, 1.25, 0.24);
    p.rightLong = 0.12;
    p.rise = 0.07 * jump;
    p.nod = 0.12 * during(t, 0.15, 1.1, 0.2) + 0.25 * jump;
    p.lean = 0.1 * jump;
    p.hatForward = 0.1 * jump;
    // Then all the way round, to look at whoever is sitting behind.
    const round = during(t, 1.15, 3.35, 0.42);
    p.turn = side * 1.05 * round;
    p.look = side * 1.35 * round;
    p.nod += 0.16 * during(t, 1.85, 2.25, 0.16) + 0.16 * during(t, 2.25, 2.65, 0.16);
  },

  wave(p, t, { side, phase }, child) {
    p.lean = 0.12;
    p.rise = (child ? STANDING : 0) + 0.03 * Math.abs(wave(t + phase, 0.9));
    p.cloth = 1;
    p.tilt = side * 0.12;
    const swing = 2.7 + 0.34 * wave(t + phase, 1.7);
    if (side > 0) p.leftOut = swing;
    else p.rightOut = swing;
    p.leftLong = p.rightLong = 0.32;
  },
};

/** A cloth lies along its arm, with its flat sides to the front and to the back. In the wind it points to their left. */
const FORWARD = new Vector3(1, 0, 0);
/** How far behind the hand its model has it. */
const BEHIND = 0.09;
const UP = new Vector3(0, 1, 0);
const angles = new Euler();
const turned = new Quaternion();
const held = new Quaternion();
const flown = new Quaternion();

const now = none();
const before = none();

function clear(posture: Posture): void {
  for (const name of NAMES) posture[name] = 0;
}

/** Leaves the posture of this moment in `now`. */
function sit(input: AnimationInput, child: boolean): void {
  const { mood, moodBefore, sinceMood, time, travel, speed, phase } = input;
  clear(now);
  postures[mood](now, sinceMood, input, child);
  const fade = mood === 'startled' || mood === 'hop' ? FRIGHT : FADE;
  if (sinceMood < fade) {
    clear(before);
    // A mood that passes has come to its end by the time that another begins.
    const lasted: number = MOODS[moodBefore];
    postures[moodBefore](before, (Number.isFinite(lasted) ? lasted : 0) + sinceMood, input, child);
    const share = ramp(sinceMood, 0, fade);
    for (const name of NAMES) now[name] = before[name] + (now[name] - before[name]) * share;
  }
  now.breath += 0.007 * wave(time + phase * 4, 0.27);
  // The carriage does not go anywhere, but it rocks as if it did, and knocks at every joint in the rails.
  const going = Math.min(1, speed / 6);
  now.tip += 0.014 * going * wave(travel / 16 + phase * 0.12, 1);
  now.rise += 0.01 * going * Math.exp(-fraction(travel / 8) * 9);
}

const bodyTurn = (angle: Euler): Euler => angle.set(now.tip, -now.turn, -now.lean);
const headTurn = (angle: Euler): Euler => angle.set(now.tilt, -now.look, -now.nod);
const armTurn = (angle: Euler, up: number, out: number, inwards: number, side: 1 | -1): Euler => angle.set(-side * out, side * inwards, up);

const arm = (pose: PartPose, up: number, out: number, inwards: number, long: number, side: 1 | -1): void => {
  armTurn(pose.rotation, up, out, inwards, side);
  pose.scale.y = 1 + long;
};

/** How the body of whoever was posed last is turned, seen from the seat, and how the head on it is. */
export const bodyFrame = (out: Quaternion): Quaternion => out.setFromEuler(bodyTurn(angles));
export const headFrame = (out: Quaternion): Quaternion => bodyFrame(out).multiply(turned.setFromEuler(headTurn(angles)));

/** All twelve share this. Children do some things standing on the bench. */
export const passengerAnimation = (child: boolean): Animation => ({
  /** Comes first in every passenger, and works out the posture for the parts after it. */
  body(pose, input) {
    sit(input, child);
    pose.position.y = now.rise;
    bodyTurn(pose.rotation);
    pose.scale.y = 1 + now.breath;
  },
  head(pose) {
    headTurn(pose.rotation);
  },
  hat(pose) {
    pose.position.y = now.hatUp;
    pose.position.z = 0.16 * now.hatTip;
    pose.rotation.set(now.hatTip, 0, -now.hatForward);
  },
  'arm-left'(pose) {
    arm(pose, now.leftUp, now.leftOut, now.leftIn, now.leftLong, -1);
  },
  'arm-right'(pose) {
    arm(pose, now.rightUp, now.rightOut, now.rightIn, now.rightLong, 1);
  },
  handkerchief(pose) {
    const size = Math.max(1e-4, now.cloth);
    pose.scale.setScalar(size);
    if (now.flying === 0) return;
    // The wind does not care which way the arm points, so take back what the body and the arm have turned.
    held.setFromEuler(bodyTurn(angles)).multiply(turned.setFromEuler(armTurn(angles, now.rightUp, now.rightOut, now.rightIn, 1))).invert();
    flown.setFromAxisAngle(UP, -0.5).multiply(turned.setFromAxisAngle(FORWARD, -Math.PI / 2 - now.sag)).multiply(turned.setFromAxisAngle(UP, -now.twist));
    turned.identity().slerp(held.multiply(flown), now.flying);
    pose.rotation.setFromQuaternion(turned);
    // Hanging, it is behind the hand, or the cuff would show through it. In the wind it is in the hand.
    pose.position.set(BEHIND * size * now.flying, 0, 0).applyQuaternion(turned);
  },
  'handkerchief-end'(pose) {
    pose.rotation.z = now.bend;
  },
});
