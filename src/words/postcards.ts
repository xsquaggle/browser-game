import type { Scene } from './passengers/outlook.ts';

/**
 * One postcard for each scene, stamped when passengers first see it. The name of the scene itself
 * is in the manifest. `place` is the caption on the picture and the name on the map. `message` is
 * the back, in some passenger's handwriting.
 */
export const postcards: Readonly<Record<Scene, { place: string; message: string }>> = {
  meadow: { place: 'Plain Green', message: 'Flat. Weather fine. Still flat.' },
  downs: { place: 'Much Rolling', message: 'It went up, and then it went down. Wish you were here.' },
  wood: { place: 'Standing Wood', message: 'Counted trees until I lost my place.' },
  hanger: { place: 'Upper Hanger', message: 'A wood on a slope. Tilted my head the whole way.' },
  pasture: { place: 'Little Grazing', message: 'Saw sheep. They saw us.' },
  fell: { place: 'Steep Grazing', message: 'The sheep here lean.' },
  parkland: { place: 'Great Lounging', message: 'Sheep under trees. A very good class of sheep.' },
  cottages: { place: 'Nether Stamping', message: 'Pretty houses. Waved. No reply.' },
  'hill-village': { place: 'Stamping-on-the-Hill', message: 'Would not care to deliver this card.' },
  farm: { place: 'Mutton Parva', message: 'The sheep seem to be in charge.' },
  village: { place: 'Much Stamping', message: 'Could live here. Have not seen anyone who does.' },
};

export const album = {
  title: 'Postcards',
  count: '{n} of 11',
  notYet: 'Not seen yet',
  stamped: 'Postcard stamped',
} as const;
