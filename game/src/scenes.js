// scenes.js — level definitions and the difference data for every picture.
//
// Coordinates are normalised to one picture panel: x and y run 0..1 across
// and down the panel, r is the click radius as a fraction of the panel
// width. The painter in draw-scene.js reads the same ids: the left panel is
// drawn as "original", the right as "altered", and each difference below is
// exactly one place where the altered painting departs from the original.

export const SCENES = [
  {
    id: 'conservatory',
    name: 'I · The Clockwork Conservatory',
    subtitle: 'Dawn under the glass dome',
    time: 150,
    hints: 3,
    differences: [
      { id: 'sun',        x: 0.815, y: 0.155, r: 0.075, type: 'colour',  label: 'the rising sun' },
      { id: 'lantern',    x: 0.145, y: 0.285, r: 0.060, type: 'missing', label: 'a hanging lantern' },
      { id: 'clock',      x: 0.500, y: 0.175, r: 0.062, type: 'pattern', label: 'the dome clock' },
      { id: 'butterfly',  x: 0.625, y: 0.345, r: 0.055, type: 'extra',   label: 'a butterfly' },
      { id: 'fountain',   x: 0.500, y: 0.575, r: 0.065, type: 'missing', label: 'the fountain jet' },
      { id: 'roses',      x: 0.215, y: 0.745, r: 0.070, type: 'colour',  label: 'the rose pot' },
      { id: 'cat',        x: 0.755, y: 0.825, r: 0.075, type: 'missing', label: 'the sleeping cat' },
      { id: 'watering',   x: 0.375, y: 0.865, r: 0.060, type: 'colour',  label: 'the watering can' },
    ],
  },
  {
    id: 'harbor',
    name: 'II · Harbor Market at Noon',
    subtitle: 'Boats, stalls and gulls',
    time: 145,
    hints: 3,
    differences: [
      { id: 'lighthouse', x: 0.845, y: 0.300, r: 0.065, type: 'colour',  label: 'the lighthouse stripes' },
      { id: 'gull',       x: 0.300, y: 0.145, r: 0.055, type: 'missing', label: 'a gull' },
      { id: 'sail',       x: 0.565, y: 0.405, r: 0.070, type: 'colour',  label: 'the big sail' },
      { id: 'bunting',    x: 0.455, y: 0.205, r: 0.055, type: 'missing', label: 'a bunting flag' },
      { id: 'awning',     x: 0.205, y: 0.610, r: 0.075, type: 'pattern', label: 'the stall awning' },
      { id: 'fish',       x: 0.345, y: 0.815, r: 0.065, type: 'count',   label: 'fish in the crate' },
      { id: 'barrel',     x: 0.690, y: 0.830, r: 0.060, type: 'extra',   label: 'a barrel' },
      { id: 'lamp',       x: 0.115, y: 0.430, r: 0.050, type: 'colour',  label: 'the quay lamp' },
      { id: 'anchor',     x: 0.520, y: 0.885, r: 0.055, type: 'moved',   label: 'the anchor' },
    ],
  },
  {
    id: 'observatory',
    name: 'III · The Observatory Library',
    subtitle: 'Books, brass and starlight',
    time: 140,
    hints: 3,
    differences: [
      { id: 'moon',      x: 0.790, y: 0.180, r: 0.060, type: 'pattern', label: 'the moon' },
      { id: 'star',      x: 0.640, y: 0.110, r: 0.045, type: 'extra',   label: 'a bright star' },
      { id: 'bookrow',   x: 0.185, y: 0.360, r: 0.065, type: 'colour',  label: 'a row of books' },
      { id: 'globe',     x: 0.315, y: 0.665, r: 0.065, type: 'colour',  label: 'the globe' },
      { id: 'telescope', x: 0.610, y: 0.560, r: 0.070, type: 'moved',   label: 'the telescope' },
      { id: 'lamp',      x: 0.475, y: 0.720, r: 0.055, type: 'colour',  label: 'the reading lamp' },
      { id: 'owl',       x: 0.885, y: 0.475, r: 0.055, type: 'missing', label: 'the owl' },
      { id: 'ladder',    x: 0.085, y: 0.650, r: 0.060, type: 'count',   label: 'ladder rungs' },
      { id: 'rug',       x: 0.555, y: 0.885, r: 0.065, type: 'pattern', label: 'the rug medallion' },
    ],
  },
  {
    id: 'festival',
    name: 'IV · Night Festival Street',
    subtitle: 'Lanterns over the old town',
    time: 130,
    hints: 3,
    differences: [
      { id: 'firework',  x: 0.175, y: 0.150, r: 0.060, type: 'colour',  label: 'the firework' },
      { id: 'cabin',     x: 0.795, y: 0.235, r: 0.050, type: 'colour',  label: 'a ferris cabin' },
      { id: 'balloon',   x: 0.390, y: 0.300, r: 0.050, type: 'missing', label: 'a balloon' },
      { id: 'bulb',      x: 0.560, y: 0.377, r: 0.045, type: 'colour',  label: 'a string-light bulb' },
      { id: 'banner',    x: 0.255, y: 0.520, r: 0.055, type: 'pattern', label: 'the banner emblem' },
      { id: 'lantern',   x: 0.660, y: 0.545, r: 0.050, type: 'pattern', label: 'a paper lantern' },
      { id: 'window',    x: 0.090, y: 0.395, r: 0.050, type: 'missing', label: 'a lit window' },
      { id: 'sign',      x: 0.465, y: 0.700, r: 0.055, type: 'colour',  label: 'the food-stall sign' },
      { id: 'roofcat',   x: 0.615, y: 0.430, r: 0.045, type: 'extra',   label: 'the roof cat' },
      { id: 'star',      x: 0.920, y: 0.090, r: 0.040, type: 'extra',   label: 'a star' },
    ],
  },
];
