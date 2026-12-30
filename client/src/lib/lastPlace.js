const KEY = 'bandi-place';

// Remembers where this farmer loads from, on this phone only. Storage can be turned off.
export function readLastPlace() {
  try {
    const place = JSON.parse(localStorage.getItem(KEY));
    return place?.id && place?.name ? place : null;
  } catch {
    return null;
  }
}

export function saveLastPlace(place) {
  try {
    if (place) localStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // The page works without it.
  }
}
