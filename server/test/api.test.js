import assert from 'node:assert/strict';
import test, { after, before, mock } from 'node:test';
import mongoose from 'mongoose';
import { signUp, start, stop, tripBody, visitor } from './helpers.js';
import { daysAgo, indiaDay } from '../src/lib/dates.js';

before(start);
after(stop);

test('accounts: register, session, sign out, sign in', async () => {
  const agent = await signUp('Lakshmi');
  const me = await agent.get('/api/auth/me');
  assert.equal(me.body.user.name, 'Lakshmi');
  assert.equal(me.body.user.passwordHash, undefined);

  await agent.post('/api/auth/logout').expect(204);
  assert.equal((await agent.get('/api/auth/me')).body.user, null);

  await agent.post('/api/auth/login').send({ login: agent.phone, password: 'wrong-one' }).expect(401);
  await agent.post('/api/auth/login').send({ login: agent.phone, password: 'tomato-crates' }).expect(200);
  await visitor().post('/api/auth/login').send({ login: agent.email.toUpperCase(), password: 'tomato-crates' }).expect(200);
});

test('accounts: bad input and repeated phone numbers are refused', async () => {
  const agent = await signUp();
  const again = { name: 'Copy', phone: agent.phone, email: 'copy@example.com', password: 'tomato-crates', town: 'madanapalle' };
  await visitor().post('/api/auth/register').send(again).expect(409);
  const bad = await visitor().post('/api/auth/register').send({ ...again, phone: '123' }).expect(400);
  assert.match(bad.body.fields.phone, /10-digit/);
  // A query object in place of a string must not reach MongoDB.
  await visitor().post('/api/auth/login').send({ login: { $gt: '' }, password: 'x' }).expect(400);
});

test('a forged session is ignored', async () => {
  await visitor().post('/api/trips').set('Cookie', 'bandi_session=forged').send(tripBody()).expect(401);
});

test('trips: arrange, join, share the hire, leave', async () => {
  const owner = await signUp('Owner');
  const friend = await signUp('Friend');
  const { body } = await owner.post('/api/trips').send(tripBody()).expect(201);
  const url = `/api/trips/${body.trip.id}`;

  const joined = await friend.post(`${url}/loads`).send({ crop: 'Beans', kg: 1000 }).expect(201);
  assert.equal(joined.body.trip.bookedKg, 1500);
  assert.deepEqual(joined.body.trip.loads.map((l) => l.shareRupees), [1667, 3333]);

  await friend.post(`${url}/loads`).send({ crop: 'Beans', kg: 25 }).expect(409);
  await owner.delete(`${url}/loads/mine`).expect(409);

  const left = await friend.delete(`${url}/loads/mine`).expect(200);
  assert.equal(left.body.trip.bookedKg, 500);
  await friend.delete(`${url}/loads/mine`).expect(404);
});

test('trips: phone numbers are only shown to people on the lorry', async () => {
  const owner = await signUp('Owner');
  const other = await signUp('Other');
  const { body } = await owner.post('/api/trips').send(tripBody()).expect(201);
  const url = `/api/trips/${body.trip.id}`;
  for (const who of [visitor(), other]) {
    const res = await who.get(url).expect(200);
    assert.ok(!JSON.stringify(res.body).includes(owner.phone));
  }
  await other.post(`${url}/loads`).send({ crop: 'Tomato', kg: 100 }).expect(201);
  assert.equal((await other.get(url)).body.trip.owner.phone, owner.phone);
});

test('trips: many farmers booking at once never overfill the lorry', async () => {
  const owner = await signUp('Owner');
  const { body } = await owner.post('/api/trips').send(tripBody()).expect(201);
  const url = `/api/trips/${body.trip.id}`;
  const farmers = await Promise.all(Array.from({ length: 10 }, (_, i) => signUp(`Farmer ${i}`)));
  const results = await Promise.all(
    farmers.map((f) => f.post(`${url}/loads`).send({ crop: 'Tomato', kg: 400 })),
  );
  // 1500 kg is free, so exactly three loads of 400 kg fit.
  assert.equal(results.filter((r) => r.status === 201).length, 3);
  assert.equal(results.filter((r) => r.status === 409).length, 7);
  const { trip } = (await visitor().get(url)).body;
  assert.equal(trip.bookedKg, 1700);
  assert.equal(trip.loads.reduce((sum, l) => sum + l.kg, 0), 1700);
});

test('trips: leaving twice at once gives the space back once', async () => {
  const owner = await signUp('Owner');
  const friend = await signUp('Friend');
  const { body } = await owner.post('/api/trips').send(tripBody()).expect(201);
  const url = `/api/trips/${body.trip.id}`;
  await friend.post(`${url}/loads`).send({ crop: 'Tomato', kg: 300 }).expect(201);
  await Promise.all([1, 2, 3].map(() => friend.delete(`${url}/loads/mine`)));
  assert.equal((await visitor().get(url)).body.trip.bookedKg, 500);
});

test('trips: only the owner can cancel, and nobody can join after that', async () => {
  const owner = await signUp('Owner');
  const other = await signUp('Other');
  const { body } = await owner.post('/api/trips').send(tripBody()).expect(201);
  const url = `/api/trips/${body.trip.id}`;
  await other.post(`${url}/cancel`).expect(403);
  await owner.post(`${url}/cancel`).expect(200);
  const res = await other.post(`${url}/loads`).send({ crop: 'Tomato', kg: 100 }).expect(409);
  assert.match(res.body.error, /cancelled/);
  const open = await visitor().get('/api/trips');
  assert.ok(!open.body.trips.some((t) => t.id === body.trip.id));
});

test('trips: past dates, oversized loads and unknown ids are refused', async () => {
  const owner = await signUp();
  await owner.post('/api/trips').send(tripBody({ departAt: '2020-01-01T00:00:00Z' })).expect(400);
  const heavy = await owner.post('/api/trips').send(tripBody({ load: { crop: 'Tomato', kg: 2500 } })).expect(400);
  assert.ok(heavy.body.fields['load.kg']);
  await visitor().get('/api/trips/not-an-id').expect(404);
  await visitor().get('/api/trips/64b000000000000000000000').expect(404);
});

test('prices: the board shows the median of the latest day', async () => {
  const farmers = await Promise.all([signUp(), signUp(), signUp()]);
  const report = { market: 'kolar', crop: 'Onion', soldOn: indiaDay() };
  await farmers[0].post('/api/prices').send({ ...report, rupeesPerKg: 5, soldOn: daysAgo(3) }).expect(201);
  for (const [i, rupeesPerKg] of [20, 22, 500].entries()) {
    await farmers[i].post('/api/prices').send({ ...report, rupeesPerKg }).expect(201);
  }
  const board = await visitor().get('/api/prices?crop=Onion').expect(200);
  assert.equal(board.body.latest[0].rupeesPerKg, 22);
  assert.equal(board.body.latest[0].reports, 3);

  // Reporting the same sale again corrects it.
  await farmers[2].post('/api/prices').send({ ...report, rupeesPerKg: 21 }).expect(201);
  const fixed = await visitor().get('/api/prices?crop=Onion');
  assert.equal(fixed.body.latest[0].rupeesPerKg, 21);
  assert.equal(fixed.body.latest[0].reports, 3);
});

test('prices: a trip price needs a load on that trip, after it leaves', async () => {
  const owner = await signUp();
  const other = await signUp();
  const { body } = await owner.post('/api/trips').send(tripBody()).expect(201);
  const price = { market: 'kolar', crop: 'Tomato', rupeesPerKg: 18, soldOn: indiaDay(), tripId: body.trip.id };
  await other.post('/api/prices').send(price).expect(403);
  await owner.post('/api/prices').send(price).expect(409);
  await mongoose.model('Trip').updateOne({ _id: body.trip.id }, { departAt: new Date(Date.now() - 60000) });
  await owner.post('/api/prices').send({ ...price, soldOn: indiaDay() }).expect(201);
  await other.post(`/api/trips/${body.trip.id}/loads`).send({ crop: 'Tomato', kg: 100 }).expect(409);
});

test('compare: road distances are fetched once, and estimated when the service is down', async (t) => {
  const fetchMock = mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  t.after(() => fetchMock.mock.restore());

  const down = await visitor().get('/api/compare?from=madanapalle&crop=Tomato').expect(200);
  assert.equal(down.body.markets.find((m) => m.id === 'kolar').road.estimated, true);

  // The place comes first in the request, then the eight nearest markets.
  fetchMock.mock.mockImplementation(async (url) => {
    const points = url.split('/driving/')[1].split('?')[0].split(';');
    assert.equal(points.length, 9);
    return Response.json({ code: 'Ok', distances: [points.map(() => 73316.8)], durations: [points.map(() => 4291)] });
  });
  const calls = fetchMock.mock.callCount();
  for (let i = 0; i < 2; i += 1) {
    const up = await visitor().get('/api/compare?from=madanapalle&crop=Tomato').expect(200);
    assert.deepEqual(up.body.markets.find((m) => m.id === 'kolar').road, { km: 73, minutes: 72, estimated: false });
  }
  assert.equal(fetchMock.mock.callCount(), calls + 1);
});

test('rain: the forecast is read for both ends, and a failure is not an error', async (t) => {
  const owner = await signUp();
  const { body } = await owner.post('/api/trips').send(tripBody()).expect(201);
  const fetchMock = mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  t.after(() => fetchMock.mock.restore());
  assert.equal((await visitor().get(`/api/trips/${body.trip.id}/rain`).expect(200)).body.rain, null);

  const place = (mm, chance) => ({ daily: { precipitation_sum: [mm], precipitation_probability_max: [chance] } });
  fetchMock.mock.mockImplementation(async () => Response.json([place(0, 5), place(12.4, 80)]));
  const { rain } = (await visitor().get(`/api/trips/${body.trip.id}/rain`)).body;
  assert.deepEqual(rain.market, { mm: 12.4, chance: 80 });
});

test('unknown API addresses and broken JSON answer clearly', async () => {
  await visitor().get('/api/nothing').expect(404);
  await visitor().post('/api/auth/login').set('Content-Type', 'application/json').send('{oops').expect(400);
});
