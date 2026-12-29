import { PriceReport } from '../models/PriceReport.js';
import { daysAgo } from '../lib/dates.js';

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(value * 100) / 100;
}

// Market price for a crop, taken from the latest day with reports in the past
// week. The median keeps one wrong or dishonest report from moving the price.
export async function latestPrices(crop) {
  const reports = await PriceReport.find({ crop, soldOn: { $gte: daysAgo(7) } })
    .sort({ soldOn: -1 })
    .lean();

  const byMarket = new Map();
  for (const report of reports) {
    const entry = byMarket.get(report.market) ?? { soldOn: report.soldOn, values: [], sample: false };
    if (report.soldOn === entry.soldOn) {
      entry.values.push(report.rupeesPerKg);
      entry.sample ||= report.sample;
    }
    byMarket.set(report.market, entry);
  }

  return new Map(
    [...byMarket].map(([market, { soldOn, values, sample }]) => [
      market,
      { rupeesPerKg: median(values), soldOn, reports: values.length, sample },
    ]),
  );
}
