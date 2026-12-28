import { defineBoard } from '../../../packs/sketchbook/src/types.ts';

// The counters are one part of the kit Everyday, and it takes how many there are.
export default defineBoard({
  id: 'ten-frame',
  alt: 'A frame of ten boxes in two rows of five, with a counter in some of them. A slider puts in more or takes some out.',
  values: { n: 3 },
  dials: { n: { name: 'Counters', with: 'frame', from: 0, to: 10, step: 1, role: 'count', say: ['Put in more counters,', 'or take some out.'] } },
  items: [
    { id: 'frame', kind: 'part', part: 'counters', at: [640, 380], size: 760, with: { count: 'n' }, name: 'The frame', about: 'Two rows of five boxes: ten in all.' },
    { id: 'sum', kind: 'equation', name: 'The sum', about: 'The counters and the empty boxes make ten.', at: [640, 630], size: 56, is: [{ role: 'count', is: { value: 'n' } }, ' + ', { value: '10 - n' }, ' = 10'] },
  ],
  steps: [
    { name: 'Three', say: ['Three counters,', 'and seven empty boxes.'], show: ['frame', 'sum'] },
    { name: 'Five', say: ['Five fill a row.'], set: { n: 5 } },
    { name: 'Eight', say: ['Eight is five and three more.', 'Two boxes are empty.'], set: { n: 8 } },
  ],
  tall: { frame: { at: [360, 440], size: 640 }, sum: { at: [360, 700], size: 56 } },
});
