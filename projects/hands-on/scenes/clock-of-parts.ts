import { defineBoard } from '../../../packs/sketchbook/src/types.ts';

// The two hands are parts of the kit Everyday, and each takes an angle. The hour hand moves with the minutes, as on any clock.
// Taking hold of it changes the hour and leaves the minutes alone. It is half the size, so the two handles never meet.
const wide = { at: [170, 200], side: 480 }, tall = { at: [110, 330], side: 500 };
const place = (box: { at: number[]; side: number }, n: number): [number, number] => {
  const a = n * Math.PI / 6, r = 5.15 * box.side / 12;
  return [Math.round(box.at[0] + box.side / 2 + Math.sin(a) * r), Math.round(box.at[1] + box.side / 2 - Math.cos(a) * r + 11)];
};
const numerals = Array.from({ length: 12 }, (_, k) => ({ id: `n${k + 1}`, text: String(k + 1), at: place(wide, k + 1), tall: place(tall, k + 1) }));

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
    { id: 'rim', kind: 'path', on: 'face', role: 'home', name: 'The rim', about: 'The edge of the clock.', at: ['5.8 * cos(t)', '5.8 * sin(t)'], to: '2 * pi' },
    ...numerals.map(n => ({ id: n.id, kind: 'equation' as const, name: `The number ${n.text}`, about: 'One of the twelve places round the face.', at: n.at, size: 34, is: n.text })),
    { id: 'hour', kind: 'part', part: 'hour-hand', on: 'face', at: [0, 0], size: 6.8, with: { angle: 'h * 30 + m / 2' }, name: 'The hour hand', about: 'The short, thick hand.' },
    { id: 'minute', kind: 'part', part: 'minute-hand', on: 'face', role: 'travel', at: [0, 0], size: 12.4, with: { angle: 'm * 6' }, name: 'The minute hand', about: 'The long, thin hand.' },
    { id: 'time', kind: 'equation', name: 'The time', about: 'The hour and the minutes that the hands show.', at: [960, 400], size: 40, is: [{ role: 'count', is: { value: 'h' } }, ' hours ', { role: 'travel', is: { value: 'm' } }, ' minutes'] },
  ],
  steps: [
    { name: 'Two hands', say: ['The short hand is the hour.', 'The long hand is the minutes.'], show: ['rim', ...numerals.map(n => n.id), 'hour', 'minute', 'time'], hide: ['face'] },
    { name: 'Half past six', say: ['Half past six: the short hand', 'is halfway from 6 to 7.'], set: { h: 6, m: 30 } },
  ],
  tall: {
    face: { at: [110, 330], size: [500, 500] }, time: { at: [360, 250], size: 44 },
    ...Object.fromEntries(numerals.map(n => [n.id, { at: n.tall, size: 34 }])),
  },
});
