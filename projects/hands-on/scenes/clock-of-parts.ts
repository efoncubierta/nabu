import { defineBoard } from '../../../packs/sketchbook/src/types.ts';

// The face and the two hands are parts of the kit Everyday, and each hand takes an angle. The hour hand moves with the minutes, as on any clock.
// Taking hold of it changes the hour and leaves the minutes alone. It is half the size, so the two handles never meet.
export default defineBoard({
  id: 'clock-of-parts',
  alt: 'A clock face with a short, thick hour hand and a long, thin minute hand. Each hand can be turned, and the hour hand moves a little when the minutes do.',
  values: { h: 3, m: 15 },
  dials: {
    h: { name: 'The hour hand', with: 'hour', grab: 'hour', from: 1, to: 12, step: 1, role: 'count', say: ['Turn the short hand.', 'The minutes stay as they are.'] },
    m: { name: 'The minute hand', with: 'minute', grab: 'minute', from: 0, to: 60, step: 1, drag: 'round', role: 'travel', say: ['Turn the long hand.', 'The short one moves a little too.'] },
  },
  items: [
    { id: 'face', kind: 'axes', name: 'The middle of the clock', about: 'It is never shown. The hands turn about it.', at: [170, 200], size: [480, 480], x: [-6, 6], y: [-6, 6], ticks: [0, 0] },
    { id: 'dial', kind: 'part', part: 'clock-face', on: 'face', at: [0, 0], size: 17, name: 'The face', about: 'Twelve numbers, and a mark for each minute.' },
    { id: 'hour', kind: 'part', part: 'hour-hand', on: 'face', at: [0, 0], size: 6.8, with: { angle: 'h * 30 + m / 2' }, name: 'The hour hand', about: 'The short, thick hand.' },
    { id: 'minute', kind: 'part', part: 'minute-hand', on: 'face', role: 'travel', at: [0, 0], size: 12.4, with: { angle: 'm * 6' }, name: 'The minute hand', about: 'The long, thin hand.' },
    { id: 'time', kind: 'equation', name: 'The time', about: 'The hour and the minutes that the hands show.', at: [960, 400], size: 40, is: [{ role: 'count', is: { value: 'h' } }, ' hours ', { role: 'travel', is: { value: 'm' } }, ' minutes'] },
  ],
  steps: [
    { name: 'Two hands', say: ['The short hand is the hour.', 'The long hand is the minutes.'], show: ['dial', 'hour', 'minute', 'time'], hide: ['face'] },
    { name: 'Half past six', say: ['Half past six: the short hand', 'is halfway from 6 to 7.'], set: { h: 6, m: 30 } },
  ],
  tall: {
    face: { at: [110, 330], size: [500, 500] }, time: { at: [360, 250], size: 44 },
  },
});
