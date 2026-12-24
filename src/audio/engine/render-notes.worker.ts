/** Works out every note of every instrument and sends each one over as soon as it is ready. */
import { INSTRUMENTS, INSTRUMENT_NAMES, renderNote } from '../music/instruments/index.ts';
import type { InstrumentName, Samples } from '../music/instruments/index.ts';

export interface RenderedNote {
  instrument: InstrumentName;
  root: number;
  channels: Samples[];
}

for (const instrument of INSTRUMENT_NAMES) {
  for (const root of INSTRUMENTS[instrument].roots) {
    const channels = renderNote(instrument, root);
    const message: RenderedNote = { instrument, root, channels };
    self.postMessage(message, { transfer: channels.map((channel) => channel.buffer) });
  }
}
self.postMessage('done');
