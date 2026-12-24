import assert from 'node:assert/strict';
import { test } from 'node:test';
import { order } from './order.mjs';

test('one date above 12 decides for the whole column', () => {
  assert.equal(order(['03/04/2026', '13/04/2026', '05/06/2026']), 'day first');
  assert.equal(order(['03/04/2026', '04/13/2026', '05/06/2026']), 'month first');
  assert.equal(order(['03.04.2026', '13.04.2026']), 'day first');
});

test('without such a date nobody can know', () => {
  assert.equal(order(['03/04/2026', '05/06/2026']), 'unknown');
  assert.equal(order([]), 'unknown');
});

test('two files glued together are noticed', () => {
  assert.equal(order(['13/04/2026', '04/13/2026']), 'mixed');
});
