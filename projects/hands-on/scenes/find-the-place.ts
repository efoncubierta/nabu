import { defineBoard } from '../../../packs/sketchbook/src/types.ts';

// The slider is quiet: nobody reads or hears the number, so a page can ask for a place. The turn event has it.
// It goes by twos and starts at 23, so that the step a screen reader says is not the number.
export default defineBoard({
  id: 'find-the-place',
  alt: 'A number line from 20 to 60, with a number at every ten, and a point on it that can be moved.',
  background: 'squares',
  values: { n: 53 },
  dials: { n: { name: 'The point', with: 'point', grab: 'point', from: 23, to: 59, step: 2, quiet: true, role: 'heat', say: ['Put the point at 37.'] } },
  items: [
    { id: 'line', kind: 'axes', name: 'The number line', about: 'It goes from 20 to 60, with a number at every ten.', at: [140, 360], size: [1000, 100], x: [20, 60], y: [0, 1], ticks: [10, 0] },
    { id: 'point', kind: 'dot', on: 'line', role: 'heat', name: 'The point', about: 'Take hold of it, and move it.', at: ['n', 0] },
  ],
  steps: [{ name: 'Your turn', say: ['Put the point at 37.'], show: ['line', 'point'] }],
  tall: { line: { at: [60, 400], size: [600, 100] } },
});
