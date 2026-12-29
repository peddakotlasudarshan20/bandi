import assert from 'node:assert/strict';
import test from 'node:test';
import { indiaDay } from '../src/lib/dates.js';
import { splitHire } from '../src/lib/money.js';
import { median } from '../src/services/prices.js';
import { straightLineKm } from '../src/services/roads.js';

test('the hire is split by weight', () => {
  assert.deepEqual(splitHire(6000, [{ kg: 1000 }, { kg: 2000 }]), [2000, 4000]);
});

test('shares always add up to the hire, whatever the rounding', () => {
  assert.deepEqual(splitHire(100, [{ kg: 1 }, { kg: 1 }, { kg: 1 }]), [34, 33, 33]);
  for (let hire = 101; hire < 9000; hire += 97) {
    const loads = [{ kg: 333 }, { kg: 25 }, { kg: 1217 }, { kg: 708 }];
    assert.equal(splitHire(hire, loads).reduce((a, b) => a + b), hire);
  }
});

test('no loads means no shares', () => assert.deepEqual(splitHire(500, []), []));

test('the median ignores one wild price', () => {
  assert.equal(median([14, 15, 900]), 15);
  assert.equal(median([14, 15]), 14.5);
});

test('the Indian day is used just after midnight in India', () => {
  assert.equal(indiaDay(new Date('2026-12-30T19:00:00Z')), '2026-12-31');
});

test('straight line distance is sensible', () => {
  const km = straightLineKm({ lat: 13.5503, lon: 78.5029 }, { lat: 13.137, lon: 78.13 });
  assert.ok(km > 58 && km < 64, `got ${km}`);
});
