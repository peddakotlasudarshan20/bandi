import { MARKETS } from '../data/places.js';
import { straightLineKm } from '../lib/geo.js';
import { RoadDistance } from '../models/RoadDistance.js';

const OSRM = 'https://router.project-osrm.org/table/v1/driving';

const NEAREST = 8;

export const nearestMarkets = (place) =>
  MARKETS.map((market) => ({ market, km: straightLineKm(place, market) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, NEAREST)
    .map(({ market }) => market);

async function fetchFromOsrm(place, markets) {
  const points = [place, ...markets].map((p) => `${p.lon},${p.lat}`).join(';');
  const res = await fetch(`${OSRM}/${points}?sources=0&annotations=distance,duration`, {
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`OSRM answered ${res.status}`);
  const body = await res.json();
  if (body.code !== 'Ok') throw new Error(`OSRM answered ${body.code}`);
  return markets.map((market, i) => {
    const metres = body.distances[0][i + 1];
    const seconds = body.durations[0][i + 1];
    if (metres == null || seconds == null) throw new Error(`OSRM found no road to ${market.id}`);
    return {
      from: place.id,
      to: market.id,
      km: Math.round(metres / 1000),
      minutes: Math.round(seconds / 60),
    };
  });
}

// Road distances barely change, so each place is looked up once and stored.
// If OSRM is down the answer is an estimate, which is marked and never stored.
export async function distancesFrom(place, markets) {
  const saved = await RoadDistance.find({ from: place.id, to: { $in: markets.map((m) => m.id) } }).lean();
  if (saved.length === markets.length) {
    return new Map(saved.map((d) => [d.to, { km: d.km, minutes: d.minutes, estimated: false }]));
  }

  try {
    const rows = await fetchFromOsrm(place, markets);
    await RoadDistance.bulkWrite(
      rows.map((row) => ({
        updateOne: { filter: { from: row.from, to: row.to }, update: { $set: row }, upsert: true },
      })),
    );
    return new Map(rows.map((d) => [d.to, { km: d.km, minutes: d.minutes, estimated: false }]));
  } catch (error) {
    console.warn('Road distance lookup failed, using an estimate:', error.message);
    return new Map(
      markets.map((m) => {
        const km = Math.round(straightLineKm(place, m) * 1.3);
        return [m.id, { km, minutes: Math.round((km / 45) * 60), estimated: true }];
      }),
    );
  }
}
