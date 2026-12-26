import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast } from '../src/tokens.ts';

test('contrast matches the WCAG reference values', () => {
  assert.equal(contrast('#000000', '#ffffff').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
});
