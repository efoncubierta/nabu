import { defineBoard } from '../../../packs/sketchbook/src/types.ts';

// The hands can be turned by taking hold of their tips, or with the arrow keys. The face is a circle drawn as a path.
// The hour hand moves with the minutes, as on any clock: half of the way to the next number at half past.
// Taking hold of it changes the hour and leaves the minutes alone, so it stops at twelve places, each as far past its number as the minutes say.
// Its hours go from 1 to 12, so that nothing ever says 0. The tips are far apart, so that their handles don't meet when the hands do.
const hour = '(h + m / 60) * pi / 6', minute = 'm * pi / 30';
// A box on the page: its top left corner and its side. The face spans 12 units, so each is a twelfth of the side.
const wide = { at: [170, 200], side: 480 }, tall = { at: [110, 330], side: 500 };
/** Where the twelve numbers go on a page: round the middle of the face, a little lower because a number is written on its baseline. */
const place = (box: { at: number[]; side: number }, n: number): [number, number] => {
  const a = n * Math.PI / 6, r = 5.2 * box.side / 12;
  return [Math.round(box.at[0] + box.side / 2 + Math.sin(a) * r), Math.round(box.at[1] + box.side / 2 - Math.cos(a) * r + 11)];
};
const numerals = Array.from({ length: 12 }, (_, k) => ({ id: `n${k + 1}`, text: String(k + 1), at: place(wide, k + 1), tall: place(tall, k + 1) }));

export default defineBoard({
  id: 'clock',
  alt: 'A clock face with a short, thick hour hand and a long, thin minute hand. Each hand can be turned all the way round. The time they show is written beside the clock.',
  background: 'squares',
  values: { h: 3, m: 20 },
  dials: {
    h: { name: 'The hour hand', with: 'hour', grab: 'hour', from: 1, to: 12, step: 1, role: 'heat', say: ['Turn the short hand.', 'The minutes stay as they are.'] },
    m: { name: 'The minute hand', with: 'minute', grab: 'minute', from: 0, to: 60, step: 1, drag: 'round', role: 'water', say: ['Turn the long hand.', 'The short one moves a little too.'] },
  },
  items: [
    { id: 'face', kind: 'axes', name: 'The clock face', about: 'Twelve numbers in a ring.', at: [170, 200], size: [480, 480], x: [-6, 6], y: [-6, 6], ticks: [0, 0] },
    { id: 'rim', kind: 'path', on: 'face', role: 'land', name: 'The rim', about: 'The edge of the clock.', at: ['5.8 * cos(t)', '5.8 * sin(t)'], to: '2 * pi' },
    ...numerals.map(n => ({ id: n.id, kind: 'equation' as const, name: `The number ${n.text}`, about: 'One of the twelve places round the face.', at: n.at, size: 34, is: n.text })),
    { id: 'hour', kind: 'line', on: 'face', role: 'heat', name: 'The hour hand', about: 'The short, thick hand.', thick: true, from: [0, 0], to: [`2.3 * sin(${hour})`, `2.3 * cos(${hour})`] },
    { id: 'minute', kind: 'line', on: 'face', role: 'water', name: 'The minute hand', about: 'The long, thin hand.', from: [0, 0], to: [`4.4 * sin(${minute})`, `4.4 * cos(${minute})`] },
    { id: 'time', kind: 'equation', name: 'The time', about: 'The hour and the minutes the hands show.', at: [960, 400], size: 40, is: [{ role: 'heat', is: { value: 'h', digits: 0 } }, ' hours ', { role: 'water', is: { value: 'm', digits: 0 } }, ' minutes'] },
  ],
  steps: [
    { name: 'The face', say: ['A clock has twelve numbers.', 'The hands go round them.'], show: ['rim', ...numerals.map(n => n.id)], hide: ['face'] },
    { name: 'Two hands', say: ['The short hand is the hour.', 'The long hand is the minutes.'], show: ['hour', 'minute', 'time'] },
    { name: 'Half past two', say: ['Now it says half past two.', 'Your turn: turn the hands.'], set: { h: 2, m: 30 } },
  ],
  tall: {
    face: { at: [110, 330], size: [500, 500] }, time: { at: [360, 250], size: 44 },
    ...Object.fromEntries(numerals.map(n => [n.id, { at: n.tall, size: 34 }])),
  },
});
