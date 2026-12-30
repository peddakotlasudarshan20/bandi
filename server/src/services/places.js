import { TOWNS, findTown } from '../data/places.js';
import { straightLineKm } from '../lib/geo.js';
import { HttpError } from '../lib/httpError.js';
import { Place } from '../models/Place.js';

const GEOCODER = 'https://geocoding-api.open-meteo.com/v1/search';
const cache = new Map();

// The search spells some names with marks, such as "Lāsalgaon". Farmers write them without.
const plain = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '');

async function askGeocoder(text) {
  const params = new URLSearchParams({ name: text, count: '10', language: 'en', format: 'json', countryCode: 'IN' });
  const res = await fetch(`${GEOCODER}?${params}`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`The place search answered ${res.status}`);
  const { results = [] } = await res.json();
  return results
    .filter((r) => r.country_code === 'IN')
    .map((r) => ({
      id: `in-${r.id}`,
      name: plain(r.name),
      area: plain([r.admin2, r.admin1].filter((part) => part && part !== r.name).join(', ')),
      lat: r.latitude,
      lon: r.longitude,
    }));
}

// Towns and villages in India whose name starts with the text.
export async function searchPlaces(text) {
  const query = text.toLowerCase();
  if (cache.has(query)) return cache.get(query);

  const own = TOWNS.filter((t) => t.name.toLowerCase().startsWith(query));
  let found;
  try {
    found = await askGeocoder(text);
  } catch (error) {
    console.warn('Place search failed, using the short list:', error.message);
    return own;
  }
  const fresh = found.filter((p) => !own.some((t) => t.name === p.name && straightLineKm(t, p) < 15));
  if (fresh.length) {
    await Place.bulkWrite(
      fresh.map((place) => ({ updateOne: { filter: { id: place.id }, update: { $set: place }, upsert: true } })),
    );
  }
  const places = [...own, ...fresh].slice(0, 8);
  if (cache.size > 1000) cache.clear();
  cache.set(query, places);
  return places;
}

export async function getPlace(id, field) {
  const place = findTown(id) ?? (await Place.findOne({ id }).lean());
  if (!place) throw new HttpError(400, 'Choose a place from the list.', { [field]: 'Choose a place from the list.' });
  const { name, area, lat, lon } = place;
  return { id, name, area, lat, lon };
}

// Records made before the all-India search hold only the id of a town in the short list.
export const placeOf = (saved, id) => (saved?.name ? saved : findTown(id)) ?? { id, name: id, area: '' };
export const placeName = ({ id, name, area }) => ({ id, name, area });
