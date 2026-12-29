// Towns farmers load from, and wholesale markets they sell in.
// Coordinates are town centres, which is close enough for road distance.
export const TOWNS = [
  { id: 'madanapalle', name: 'Madanapalle', lat: 13.5503, lon: 78.5029 },
  { id: 'b-kothakota', name: 'B. Kothakota', lat: 13.6566, lon: 78.2706 },
  { id: 'chowdepalle', name: 'Chowdepalle', lat: 13.43, lon: 78.68 },
  { id: 'gurramkonda', name: 'Gurramkonda', lat: 13.7833, lon: 78.5833 },
  { id: 'kadiri', name: 'Kadiri', lat: 14.12, lon: 78.17 },
  { id: 'palamaner', name: 'Palamaner', lat: 13.2, lon: 78.75 },
  { id: 'pileru', name: 'Pileru', lat: 13.65, lon: 78.93 },
  { id: 'punganur', name: 'Punganur', lat: 13.3667, lon: 78.5833 },
  { id: 'rayachoty', name: 'Rayachoty', lat: 14.05, lon: 78.75 },
  { id: 'srinivaspur', name: 'Srinivaspur', lat: 13.33, lon: 78.21 },
  { id: 'valmikipuram', name: 'Valmikipuram', lat: 13.65, lon: 78.6333 },
];

export const MARKETS = [
  { id: 'madanapalle', name: 'Madanapalle', state: 'Andhra Pradesh', lat: 13.5503, lon: 78.5029 },
  { id: 'palamaner', name: 'Palamaner', state: 'Andhra Pradesh', lat: 13.2, lon: 78.75 },
  { id: 'punganur', name: 'Punganur', state: 'Andhra Pradesh', lat: 13.3667, lon: 78.5833 },
  { id: 'anantapur', name: 'Anantapur', state: 'Andhra Pradesh', lat: 14.6819, lon: 77.6006 },
  { id: 'kolar', name: 'Kolar', state: 'Karnataka', lat: 13.137, lon: 78.13 },
  { id: 'chintamani', name: 'Chintamani', state: 'Karnataka', lat: 13.4, lon: 78.05 },
  { id: 'bengaluru', name: 'Bengaluru', state: 'Karnataka', lat: 12.962, lon: 77.577 },
  { id: 'chennai', name: 'Chennai Koyambedu', state: 'Tamil Nadu', lat: 13.069, lon: 80.1948 },
];

export const CROPS = ['Tomato', 'Green chilli', 'Onion', 'Potato', 'Beans', 'Brinjal'];

export const findTown = (id) => TOWNS.find((t) => t.id === id);
export const findMarket = (id) => MARKETS.find((m) => m.id === id);
