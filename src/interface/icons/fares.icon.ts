import type { Icon } from '../icon.ts';

/** A ticket with a bite out of each short side. */
const ticket = (down: number) => `M4 ${14 + down}H60V${24 + down}a6 6 0 0 0 0 12V${46 + down}H4V${36 + down}a6 6 0 0 0 0 -12Z`;

const icon: Icon = [
  ['vermilion-dark', ticket(6)],
  ['vermilion', ticket(0)],
  ['paper', 'M24 24h3v3h-3ZM24 30h3v3h-3ZM24 36h3v3h-3ZM32 26h20v4H32ZM32 34h14v4H32Z'],
];

export default icon;
