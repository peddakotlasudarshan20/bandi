import { MARKETS } from '../data/places.js';
import { RoadDistance } from '../models/RoadDistance.js';

const OSRM = 'https://router.project-osrm.org/table/v1/driving';

export function straightLineKm(a, b) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

async function fetchFromOsrm(town) {
  const points = [town, ...MARKETS].map((p) => `${p.lon},${p.lat}`).join(';');
  const res = await fetch(`${OSRM}/${points}?sources=0&annotations=distance,duration`, {
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`OSRM answered ${res.status}`);
  const body = await res.json();
  if (body.code !== 'Ok') throw new Error(`OSRM answered ${body.code}`);
  return MARKETS.map((market, i) => {
    const metres = body.distances[0][i + 1];
    const seconds = body.durations[0][i + 1];
    if (metres == null || seconds == null) throw new Error(`OSRM found no road to ${market.id}`);
    return {
      from: town.id,
      to: market.id,
      km: Math.round(metres / 1000),
      minutes: Math.round(seconds / 60),
    };
  });
}

// Road distances barely change, so each town is looked up once and stored.
// If OSRM is down the answer is an estimate, which is marked and never stored.
export async function distancesFrom(town) {
  const saved = await RoadDistance.find({ from: town.id }).lean();
  if (saved.length === MARKETS.length) {
    return new Map(saved.map((d) => [d.to, { km: d.km, minutes: d.minutes, estimated: false }]));
  }

  try {
    const rows = await fetchFromOsrm(town);
    await RoadDistance.bulkWrite(
      rows.map((row) => ({
        updateOne: { filter: { from: row.from, to: row.to }, update: { $set: row }, upsert: true },
      })),
    );
    return new Map(rows.map((d) => [d.to, { km: d.km, minutes: d.minutes, estimated: false }]));
  } catch (error) {
    console.warn('Road distance lookup failed, using an estimate:', error.message);
    return new Map(
      MARKETS.map((m) => {
        const km = Math.round(straightLineKm(town, m) * 1.3);
        return [m.id, { km, minutes: Math.round((km / 45) * 60), estimated: true }];
      }),
    );
  }
}
