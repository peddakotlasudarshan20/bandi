// Adds sample farmers, trips and prices so that a new install has something to show.
// Everything it writes is marked `sample`, the site labels it, and running it again replaces it.
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDb } from '../src/config/db.js';
import { daysAgo } from '../src/lib/dates.js';
import { PriceReport } from '../src/models/PriceReport.js';
import { Trip } from '../src/models/Trip.js';
import { User } from '../src/models/User.js';

await connectDb();
await Promise.all([User, Trip, PriceReport].map((model) => model.deleteMany({ sample: true })));

// Nobody can sign in as a sample farmer: the password is random and never shown.
const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
const farmers = await User.create(
  ['Lakshmi', 'Ramana', 'Yasmin', 'Venkatesh', 'Sujatha'].map((name, i) => ({
    name: `${name} (sample)`,
    phone: `600000000${i}`,
    town: 'madanapalle',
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
  owner: farmers[loads[0][0]]._id,
  bookedKg: loads.reduce((sum, [, , kg]) => sum + kg, 0),
  loads: loads.map(([who, crop, kg]) => ({ farmer: farmers[who]._id, crop, kg })),
  sample: true,
});

await Trip.create([
  trip(
    { from: 'madanapalle', market: 'kolar', pickup: 'Beside the bypass petrol bunk', departAt: at(2, 4), capacityKg: 4000, hireRupees: 6000, note: 'Loading starts at 2:30. Bring your own crates.' },
    [[0, 'Tomato', 900], [1, 'Tomato', 650], [2, 'Beans', 400]],
  ),
  trip(
    { from: 'punganur', market: 'chennai', pickup: 'Market yard gate', departAt: at(3, 19), capacityKg: 7000, hireRupees: 16500, note: 'Covered lorry.' },
    [[3, 'Tomato', 2200], [4, 'Green chilli', 700]],
  ),
  trip(
    { from: 'b-kothakota', market: 'madanapalle', pickup: 'Bus stand road', departAt: at(1, 5), capacityKg: 1500, hireRupees: 1800 },
    [[4, 'Tomato', 500], [0, 'Brinjal', 300]],
  ),
]);

const prices = { madanapalle: [14, 15, 13.5], kolar: [18, 17.5], chintamani: [16], palamaner: [13], chennai: [23, 24], bengaluru: [21] };
await PriceReport.create(
  Object.entries(prices).flatMap(([market, values]) =>
    values.map((rupeesPerKg, i) => ({ reporter: farmers[i]._id, market, crop: 'Tomato', rupeesPerKg, soldOn: daysAgo(1), sample: true })),
  ),
);

console.log('Sample data added.');
await mongoose.disconnect();
