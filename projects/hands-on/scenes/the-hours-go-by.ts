import { defineBoard } from '../../../packs/sketchbook/src/types.ts';

// The time goes on by itself, twelve hours in 48 seconds, and starts again where nobody can see the join. A viewer can stop it, and take hold of a hand.
export default defineBoard({
  id: 'the-hours-go-by',
  values: { time: 180 },
  runs: { time: { from: 0, to: 720, seconds: 48, steps: [2] } },
  dials: { time: { name: 'The time', with: 'clock', grab: 'clock', from: 0, to: 720, step: 5, as: 'time', drag: 'round', say: ['Turn either hand.', 'The other one goes with it.'] } },
  items: [{ id: 'clock', kind: 'figure', figure: 'clock', with: { time: 'time', minutes: true } }],
  steps: [
    { name: 'Three', say: ['The short hand is at the 3,', 'and the long one at the 12.'], show: ['clock'] },
    { name: 'On and on', say: ['The long hand goes round once.', 'The short one goes one number.'], hold: 10 },
  ],
});
