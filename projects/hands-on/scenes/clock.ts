import { defineBoard } from '../../../packs/sketchbook/src/types.ts';

// The hands can be turned by taking hold of their tips, or with the arrow keys. The face is a circle drawn as a path.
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
  alt: 'A clock face with a short hour hand and a long minute hand. Each hand can be turned all the way round. The time they show is written beside the clock.',
  background: 'squares',
  values: { h: 3, m: 20 },
  dials: {
    h: { name: 'The hour hand', with: 'hour', grab: 'hour', from: 0, to: 12, step: 1, drag: 'round', role: 'heat', say: ['Turn the short hand.', 'It says the hour.'] },
    m: { name: 'The minute hand', with: 'minute', grab: 'minute', from: 0, to: 60, step: 1, drag: 'round', role: 'water', say: ['Turn the long hand.', 'It says the minutes.'] },
  },
  items: [
    { id: 'face', kind: 'axes', name: 'The clock face', about: 'Twelve numbers in a ring.', at: [170, 200], size: [480, 480], x: [-6, 6], y: [-6, 6], ticks: [0, 0] },
    { id: 'rim', kind: 'path', on: 'face', role: 'land', name: 'The rim', about: 'The edge of the clock.', at: ['5.8 * cos(t)', '5.8 * sin(t)'], to: '2 * pi' },
    ...numerals.map(n => ({ id: n.id, kind: 'equation' as const, name: `The number ${n.text}`, about: 'One of the twelve places round the face.', at: n.at, size: 34, is: n.text })),
    { id: 'hour', kind: 'line', on: 'face', role: 'heat', name: 'The hour hand', about: 'The short hand.', from: [0, 0], to: ['3 * sin(h * pi / 6)', '3 * cos(h * pi / 6)'] },
    { id: 'minute', kind: 'line', on: 'face', role: 'water', name: 'The minute hand', about: 'The long hand.', from: [0, 0], to: ['4.2 * sin(m * pi / 30)', '4.2 * cos(m * pi / 30)'] },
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
