import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';

const base = process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-only-used-in-tests';
process.env.MONGODB_URI = `${base}/bandi_test_${randomBytes(4).toString('hex')}`;

const { default: app } = await import('../src/app.js');
const { connectDb } = await import('../src/config/db.js');

export const visitor = () => request(app);

export async function start() {
  await connectDb();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

export async function stop() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

let nextPhone = 9000000000;
export async function signUp(name = 'Test Farmer') {
  const agent = request.agent(app);
  const phone = String(nextPhone++);
  const email = `farmer${phone}@example.com`;
  const res = await agent
    .post('/api/auth/register')
    .send({ name, phone, email, password: 'tomato-crates', town: 'madanapalle' });
  if (res.status !== 201) throw new Error(JSON.stringify(res.body));
  agent.phone = phone;
  agent.email = email;
  return agent;
}

export const tripBody = (over = {}) => ({
  from: 'madanapalle',
  market: 'kolar',
  pickup: 'Market yard gate',
  departAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
  capacityKg: 2000,
  hireRupees: 5000,
  driver: { name: 'Ravi', phone: '9876543210', vehicle: 'ap 39 tb 1234', upi: 'ravi@ybl' },
  load: { crop: 'Tomato', kg: 500 },
  ...over,
});
