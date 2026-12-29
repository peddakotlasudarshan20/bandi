import { useEffect, useState } from 'react';
import { api } from './api.js';

const EMPTY = { towns: [], markets: [], crops: [] };
let request = null;

// Towns, markets and crops never change during a visit, so every page shares one request.
export function usePlaces() {
  const [places, setPlaces] = useState(EMPTY);
  useEffect(() => {
    let active = true;
    request ??= api('/places').catch((error) => {
      request = null;
      throw error;
    });
    request.then((data) => active && setPlaces(data)).catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return places;
}
