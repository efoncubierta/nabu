import { defineBoard } from '../../../packs/sketchbook/src/types.ts';

// A viewer can take hold of the point and move it: with a finger, a mouse, or the arrow keys.
export default defineBoard({
  id: 'number-line',
  alt: 'A number line from 0 to 10, with a point on it. The point can be moved to any whole number, and the number under it is written below.',
  background: 'squares',
  values: { n: 3 },
  dials: { n: { name: 'The point', with: 'point', grab: 'point', from: 0, to: 10, step: 1, role: 'heat', say: ['Move the point.', 'Where does it stop?'] } },
  items: [
    { id: 'line', kind: 'axes', name: 'The number line', about: 'The whole numbers from 0 to 10, in order.', at: [140, 360], size: [1000, 100], x: [0, 10], y: [0, 1], ticks: [1, 0] },
    { id: 'point', kind: 'dot', on: 'line', role: 'heat', name: 'The point', about: 'It sits on one number at a time.', at: ['n', 0] },
    { id: 'number', kind: 'equation', name: 'The number', about: 'The number under the point.', at: [640, 600], size: 64, is: { value: 'n', digits: 0 } },
  ],
  steps: [
    { name: 'The line', say: ['Numbers in a row,', 'from 0 to 10.'], show: ['line', 'point', 'number'] },
    { name: 'Seven', say: ['Seven is a long way along.', 'Now it is your turn.'], set: { n: 7 } },
  ],
  tall: { line: { at: [40, 400], size: [640, 100] }, number: { at: [360, 640], size: 64 } },
});
