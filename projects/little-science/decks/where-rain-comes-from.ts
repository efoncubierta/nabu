import { defineDeck } from '../../../packs/sketchbook/src/types.ts';

export default defineDeck({
  id: 'where-rain-comes-from', title: 'Where does the rain come from?', sign: 'Little Science',
  slides: [
    { layout: 'title', title: 'Where does the rain come from?', text: 'And where does it go when it’s finished?', part: 'rain', notes: 'Ask first. Collect every answer, the silly ones too.' },
    { scene: 'water/the-water-cycle', notes: ['Who has felt the sea warm at the end of summer?', 'Think of a puddle that isn’t there after lunch.', 'Blow on your hand. That’s wind.', 'Make rain with your fingers on the table.', 'Which river is near us?', 'So the water in your glass is very, very old.'] },
    {
      layout: 'compare', title: 'Which puddle goes first?',
      sides: [{ name: 'In the sun', text: 'On the warm side of the street.', parts: ['sun', 'sea'] }, { name: 'In the shade', text: 'Under the big tree.', parts: ['tree', 'sea'] }],
      notes: ['Don’t tell them. Let them vote.', 'Now ask why.'],
    },
    { layout: 'points', title: 'Try it at home', points: ['Put a little water in a glass.', 'Draw a line where it stops.', 'Leave it in the sun and look again tomorrow.'], part: 'sun' },
    { layout: 'close', title: 'Where did the water go?', text: 'You know this one now.', part: 'cloud' },
  ],
});
