import { indiaDay } from '../lib/dates.js';

const CACHE_MS = 60 * 60 * 1000;
const cache = new Map();

// Rain at the loading point and at the market on the day the lorry leaves.
// Returns null when there is no forecast, because the trip page works without it.
export async function rainForTrip(town, market, departAt) {
  const day = indiaDay(departAt);
  const key = `${town.id}:${market.id}:${day}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;

  const params = new URLSearchParams({
    latitude: `${town.lat},${market.lat}`,
    longitude: `${town.lon},${market.lon}`,
    daily: 'precipitation_sum,precipitation_probability_max',
    timezone: 'Asia/Kolkata',
    start_date: day,
    end_date: day,
  });

  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Open-Meteo answered ${res.status}`);
    const [atTown, atMarket] = (await res.json()).map((place) => ({
      mm: place.daily.precipitation_sum[0],
      chance: place.daily.precipitation_probability_max[0],
    }));
    const value = { day, pickup: atTown, market: atMarket };
    if (cache.size > 500) cache.clear();
    cache.set(key, { value, expires: Date.now() + CACHE_MS });
    return value;
  } catch (error) {
    console.warn('Weather lookup failed:', error.message);
    return null;
  }
}
