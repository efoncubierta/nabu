import { defineBoard } from '../../../../packs/sketchbook/src/types.ts';

const sum = [{ id: 'each', role: 'land', is: { value: 'each' } }, ' × ', { id: 'bikes', role: 'life', is: { value: 'bikes' } }, ' = ', { id: 'all', role: 'heat', is: { value: 'wheels(round(bikes))' } }];

export default defineBoard({
  id: 'numbers/wheels',
  alt: 'Bikes across, wheels up. One bike has two wheels, two bikes have four, and the dots make a straight line. For tricycles the line is steeper.',
  background: 'squares',
  values: { bikes: 1, each: 2 },
  functions: { 'wheels(n)': 'round(each) * n' },
  items: [
    { id: 'chart', kind: 'axes', name: 'The chart', about: 'Go across for bikes and up for wheels.', at: [120, 220], size: [600, 400], x: [0, 5.5], y: [0, 13], ticks: [1, 2], labels: ['bikes', 'wheels'] },
    { id: 'line', kind: 'curve', on: 'chart', role: 'water', name: 'The line', about: 'Every number of bikes has its place on it.', y: 'each * x', to: 4 },
    { id: 'here', kind: 'dot', on: 'chart', role: 'heat', name: 'How many wheels', about: 'Slide along the line to count more bikes.', at: ['bikes', 'each * bikes'], label: { value: 'wheels(round(bikes))' }, nudge: [-46, -14] },
    { id: 'sum', kind: 'equation', name: 'The sum', about: 'Wheels on each one, times how many there are.', at: [1000, 420], size: 52, is: sum },
  ],
  steps: [
    { name: 'One bike', say: ['One bike.', 'Two wheels.'], show: ['chart', 'here', 'sum'] },
    { name: 'More bikes', say: ['Each new bike', 'brings two more.'], show: ['line'], set: { bikes: 4 } },
    { name: 'Tricycles', say: ['Now swap them for tricycles.', 'What happens to the line?'], set: { each: 3 } },
  ],
  tall: { chart: { at: [110, 380], size: [520, 460] }, sum: { at: [360, 250], size: 56 } },
});
