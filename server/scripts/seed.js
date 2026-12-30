// Adds sample farmers, trips and prices so that a new install has something to show.
// Everything it writes is marked `sample`, the site labels it, and running it again replaces it.
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDb } from '../src/config/db.js';
import { findTown } from '../src/data/places.js';
import { daysAgo } from '../src/lib/dates.js';
import { PriceReport } from '../src/models/PriceReport.js';
import { Trip } from '../src/models/Trip.js';
import { User } from '../src/models/User.js';

await connectDb();
await Promise.all([User, Trip, PriceReport].map((model) => model.deleteMany({ sample: true })));

// Nobody can sign in as a sample farmer: the password is random and never shown.
const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
const farmers = await User.create(
  [
    ['Lakshmi', 'madanapalle'], ['Ramana', 'madanapalle'], ['Yasmin', 'madanapalle'], ['Ganesh', 'niphad'],
    ['Sunita', 'niphad'], ['Harish', 'agra-town'], ['Meena', 'agra-town'], ['Selvi', 'oddanchatram-town'],
  ].map(([name, town], i) => ({
    name: `${name} (sample)`,
    phone: `600000000${i}`,
    town,
    home: findTown(town),
    passwordHash,
    sample: true,
  })),
);

const at = (days, hour) => {
  const day = daysAgo(-days);
  return new Date(`${day}T${String(hour).padStart(2, '0')}:00:00+05:30`);
};
const trip = (details, loads) => ({
  ...details,
  origin: findTown(details.from),
  // ".example" can never be a real UPI handle, so nobody can pay a sample driver by mistake.
  driver: { name: 'Sample driver', phone: '6000000099', vehicle: '', upi: 'driver@example' },
  owner: farmers[loads[0][0]]._id,
  bookedKg: loads.reduce((sum, [, , kg]) => sum + kg, 0),
  loads: loads.map(([who, crop, kg]) => ({ farmer: farmers[who]._id, crop, kg })),
  sample: true,
});

await Trip.create([
  trip(
    { from: 'madanapalle', market: 'kolar', pickup: 'Beside the bypass petrol bunk', departAt: at(4, 4), capacityKg: 4000, hireRupees: 6000, note: 'Loading starts at 2:30. Bring your own crates.' },
    [[0, 'Tomato', 900], [1, 'Tomato', 650], [2, 'Beans', 400]],
  ),
  trip(
    { from: 'niphad', market: 'vashi', pickup: 'Market yard gate', departAt: at(6, 20), capacityKg: 9000, hireRupees: 14500, note: 'Covered lorry.' },
    [[3, 'Onion', 3500], [4, 'Onion', 1800]],
  ),
  trip(
    { from: 'agra-town', market: 'azadpur', pickup: 'Cold store road', departAt: at(9, 21), capacityKg: 7000, hireRupees: 13000 },
    [[5, 'Potato', 2600], [6, 'Potato', 1500]],
  ),
  trip(
    { from: 'oddanchatram-town', market: 'kochi', pickup: 'Bus stand road', departAt: at(13, 18), capacityKg: 4000, hireRupees: 9500 },
    [[7, 'Okra', 700]],
  ),
]);

const prices = {
  Tomato: { madanapalle: [14, 15, 13.5], kolar: [18, 17.5], chintamani: [16], palamaner: [13], chennai: [23, 24], bengaluru: [21], nashik: [12] },
  Onion: { lasalgaon: [15, 16], pimpalgaon: [15.5], vashi: [21, 22], pune: [19], nashik: [16] },
  Potato: { agra: [9, 9.5], azadpur: [14, 13], kanpur: [10], lucknow: [12] },
};
await PriceReport.create(
  Object.entries(prices).flatMap(([crop, markets]) =>
    Object.entries(markets).flatMap(([market, values]) =>
      values.map((rupeesPerKg, i) => ({ reporter: farmers[i]._id, market, crop, rupeesPerKg, soldOn: daysAgo(1), sample: true })))),
);

console.log('Sample data added.');
await mongoose.disconnect();
