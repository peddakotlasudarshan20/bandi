import { describe, expect, test } from 'vitest';
import { CRATES, cratesFor } from '../src/lib/crates.js';
import { duration, indiaDateTime, rupees, tripTime } from '../src/lib/format.js';
import { upiLink } from '../src/lib/upi.js';
import { rankMarkets, takeHome } from '../src/lib/takeHome.js';

const inputs = { kg: 1000, ratePerKm: 50, capacityKg: 4000, commissionPercent: 10, shared: true };

describe('take-home money', () => {
  test('a shared lorry is paid for by weight', () => {
    expect(takeHome({ ...inputs, price: 20, km: 80 })).toEqual({ sale: 20000, commission: 2000, hire: 1000, net: 17000 });
  });
  test('a lorry hired alone is paid for in full', () => {
    expect(takeHome({ ...inputs, price: 20, km: 80, shared: false }).hire).toBe(4000);
  });
  test('sharing can change which market is best', () => {
    const markets = [
      { id: 'near', road: { km: 0 }, price: { rupeesPerKg: 14 } },
      { id: 'far', road: { km: 80 }, price: { rupeesPerKg: 18 } },
      { id: 'none', road: { km: 10 }, price: null },
    ];
    expect(rankMarkets(markets, inputs).map((m) => m.id)).toEqual(['far', 'near', 'none']);
    expect(rankMarkets(markets, { ...inputs, shared: false })[0].id).toBe('near');
    expect(rankMarkets(markets, inputs, { none: '30' })[0].id).toBe('none');
  });
});

describe('crates on the lorry', () => {
  test('a full lorry uses every crate', () => {
    expect(cratesFor([{ kg: 1000 }, { kg: 3000 }], 4000)).toHaveLength(CRATES);
  });
  test('a tiny load still gets a crate and nothing overflows', () => {
    const crates = cratesFor([{ id: 'a', kg: 25 }, { id: 'b', kg: 19975 }], 20000);
    expect(crates.filter((c) => c.id === 'a')).toHaveLength(1);
    expect(crates).toHaveLength(CRATES);
  });
});

describe('formatting', () => {
  test('rupees use Indian grouping', () => expect(rupees(125000)).toBe('₹1,25,000'));
  test('a typed time is Indian time', () => {
    expect(tripTime(indiaDateTime('2027-01-02', '04:30'))).toMatch(/4:30\s?am/i);
    expect(indiaDateTime('', '04:30')).toBeUndefined();
  });
  test('durations', () => expect([duration(45), duration(60), duration(95)]).toEqual(['45 min', '1 h', '1 h 35 min']));
});

describe('paying the driver', () => {
  test('the QR code holds the UPI ID and the exact share', () => {
    const link = upiLink({ upi: 'ravi@ybl', name: 'Ravi & Sons', rupees: 1585, note: 'Lorry to Kolar' });
    expect(link).toBe('upi://pay?pa=ravi@ybl&pn=Ravi%20%26%20Sons&am=1585.00&cu=INR&tn=Lorry%20to%20Kolar');
  });
});
