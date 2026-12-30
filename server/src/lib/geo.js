const KM_PER_DEGREE = 111.2;
const rad = (deg) => (deg * Math.PI) / 180;

export function straightLineKm(a, b) {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// A box around a point, for a quick database search. It is a little larger than the circle.
export function boxAround({ lat, lon }, km) {
  const dLat = km / KM_PER_DEGREE;
  const dLon = dLat / Math.cos(rad(lat));
  return { lat: { $gte: lat - dLat, $lte: lat + dLat }, lon: { $gte: lon - dLon, $lte: lon + dLon } };
}
