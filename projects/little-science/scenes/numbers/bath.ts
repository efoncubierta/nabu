import { defineBoard } from '../../../../packs/sketchbook/src/types.ts';

export default defineBoard({
  id: 'numbers/bath',
  alt: 'Minutes across, litres each minute up. The tap gives ten litres each minute, a flat line. The ground under it for three minutes is thirty litres. With the tap half closed it is only fifteen. Wait twice as long and the ground is lower and longer, and it is thirty again.',
  background: 'squares',
  values: { tap: 10, minutes: 0 },
  functions: { 'flow(t)': 'round(tap)' },
  items: [
    { id: 'chart', kind: 'axes', name: 'The chart', about: 'Across is time. Up is how fast the water comes.', at: [130, 220], size: [600, 400], x: [0, 7.5], y: [0, 13], ticks: [1, 5], labels: ['minutes', 'litres each minute'] },
    { id: 'water', kind: 'area', on: 'chart', role: 'water', name: 'The water in the bath', about: 'Every square under the line is water that came out.', y: 'tap', to: 'minutes' },
    { id: 'line', kind: 'curve', on: 'chart', role: 'heat', name: 'The tap', about: 'Open it more and the line goes up.', y: 'tap', to: 7 },
    { id: 'sum', kind: 'equation', name: 'The sum', about: 'How fast, times how long.', at: [1000, 380], size: 48, is: [{ role: 'heat', is: { value: 'tap' } }, ' × ', { value: 'minutes' }, ' = ', { role: 'water', is: { value: 'area(t, 0, round(minutes), flow(t))' } }] },
    { id: 'litres', kind: 'equation', name: 'Litres', about: 'A big bottle of water is about one and a half.', at: [1000, 460], size: 34, is: 'litres in the bath' },
  ],
  steps: [
    { name: 'The tap', say: ['Open the tap.', 'Ten litres come out each minute.'], show: ['chart', 'line'] },
    { name: 'Three minutes', say: ['Wait three minutes.', 'Colour in what’s under the line.'], show: ['water', 'sum', 'litres'], set: { minutes: 3 } },
    { name: 'Half the tap', say: ['What if the tap is half closed?', 'Half the water.'], set: { tap: 5 } },
    { name: 'Twice as long', say: ['So wait twice as long.', 'Same water, different shape.'], set: { minutes: 6 } },
  ],
  tall: { chart: { at: [110, 400], size: [540, 430] }, sum: { at: [360, 230], size: 52 }, litres: { at: [360, 300], size: 36 } },
});
