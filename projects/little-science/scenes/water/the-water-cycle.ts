import { defineScene } from '../../../../packs/sketchbook/src/types.ts';

export default defineScene({
  id: 'water/the-water-cycle',
  alt: 'The sun warms the sea. Water floats up and becomes a cloud. Wind takes the cloud to the mountain, where it rains. A river carries the water back to the sea.',
  background: 'squares',
  nodes: [
    { id: 'sun', kind: 'sun', at: [0, 0] },
    { id: 'sea', kind: 'sea', at: [1, 1] },
    { id: 'cloud', kind: 'cloud', at: [1, 0], name: 'above' },
    { id: 'mountain', kind: 'mountain', at: [3, 1] },
    { id: 'river', kind: 'river', at: [2, 1] },
  ],
  edges: [
    { id: 'warm', from: 'sun', to: 'sea', kind: 'warms', bend: 'y' },
    { id: 'up', from: 'sea', to: 'cloud', kind: 'rises', bend: 'y' },
    { id: 'down', from: 'cloud', to: 'mountain', kind: 'falls' },
    { id: 'melt', from: 'mountain', to: 'river', kind: 'flows' },
    { id: 'home', from: 'river', to: 'sea', kind: 'flows' },
  ],
  steps: [
    { name: 'Sun', say: ['The sun warms the sea.'], show: ['sun', 'sea'], flow: ['warm'] },
    { name: 'Up', say: ['Some of the water floats up,', 'in bits too small to see.'], show: ['cloud', 'up'], flow: ['up'] },
    { name: 'Wind', say: ['Wind pushes the cloud along.', 'Its drops join up and get heavy.'], move: { cloud: [3, 0] }, become: { cloud: 'rain' } },
    { name: 'Rain', say: ['Too heavy to float?', 'Down it comes.'], show: ['mountain', 'down'], flow: ['down'] },
    { name: 'River', say: ['It runs downhill, into a river,', 'and the river goes to the sea.'], show: ['river', 'melt', 'home'], flow: ['melt', 'home'] },
    { name: 'Again', say: ['Then it all starts again,', 'with the same water.'], flow: ['warm', 'up'] },
  ],
  tall: {
    cell: [150, 230],
    at: { sun: [0, 0], cloud: [0, 1], sea: [0, 2], mountain: [2, 2], river: [2, 3] },
    change: { warm: { via: [[-1, 0], [-1, 2]] }, up: { bend: 'y' }, home: { bend: 'x' }, sea: { name: 'right' }, mountain: { name: 'right' } },
  },
});
