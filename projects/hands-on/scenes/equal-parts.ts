import { defineBoard } from '../../../packs/sketchbook/src/types.ts';

// The bar is a figure: it says what it is, and its cuts, its colour and its words come from two values. Nobody wrote a line of it.
export default defineBoard({
  id: 'equal-parts',
  values: { parts: 4, taken: 3 },
  dials: {
    parts: { name: 'Equal parts', with: 'bar', from: 1, to: 12, step: 1, say: ['Cut the bar another way.', 'It stays the same size.'] },
    taken: { name: 'With colour', with: 'bar', grab: 'bar', from: 0, to: 12, step: 1, say: ['Take more parts, or fewer.', 'All of them make one whole.'] },
  },
  items: [{ id: 'bar', kind: 'figure', figure: 'fraction', with: { parts: 'parts', taken: 'min(taken, parts)', write: true } }],
  steps: [
    { name: 'Three of four', say: ['Four equal parts,', 'and three have colour.'], show: ['bar'] },
    { name: 'Cut again', say: ['Each part is cut in two.', 'The colour is just as long.'], set: { parts: 8, taken: 6 } },
  ],
});
