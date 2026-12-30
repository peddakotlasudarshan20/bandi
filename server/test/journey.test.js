import assert from 'node:assert/strict';
import test, { after, before, mock } from 'node:test';
import { signUp, start, stop, tripBody, visitor } from './helpers.js';
import { Place } from '../src/models/Place.js';
import { Trip } from '../src/models/Trip.js';

before(start);
after(stop);

async function lorryWithFriend(over) {
  const owner = await signUp('Owner');
  const friend = await signUp('Friend');
  const { body } = await owner.post('/api/trips').send(tripBody(over)).expect(201);
  const url = `/api/trips/${body.trip.id}`;
  await friend.post(`${url}/loads`).send({ crop: 'Beans', kg: 1000 }).expect(201);
  return { owner, friend, url };
}
const mineOf = (res) => res.body.trip.loads.find((l) => l.isMine);

test('driver: contact and UPI are only for farmers on the lorry', async () => {
  const { friend, url } = await lorryWithFriend();
  const outside = await visitor().get(url).expect(200);
  assert.equal(outside.body.trip.driver, undefined);
  assert.ok(!/9876543210|ravi@ybl/.test(JSON.stringify(outside.body)));
  assert.deepEqual((await friend.get(url)).body.trip.driver, { name: 'Ravi', phone: '9876543210', vehicle: 'AP39TB1234', upi: 'ravi@ybl' });
});

test('driver: bad numbers, plates and UPI IDs are refused', async () => {
  const owner = await signUp();
  const driver = tripBody().driver;
  for (const [field, value] of [['phone', '12345'], ['vehicle', 'HELLO'], ['upi', 'ravi'], ['upi', 'ravi@ybl&am=1']]) {
    const res = await owner.post('/api/trips').send(tripBody({ driver: { ...driver, [field]: value } })).expect(400);
    assert.ok(res.body.fields[`driver.${field}`], `${field} ${value}`);
  }
  await owner.post('/api/trips').send(tripBody({ driver: { name: 'Ravi', phone: '9876543210' } })).expect(201);
});

test('payment: opens when bookings close, and is confirmed by the arranger', async () => {
  const { owner, friend, url } = await lorryWithFriend();
  await friend.post(`${url}/loads/mine/paid`).send({ paid: true }).expect(409);
  await friend.post(`${url}/close`).expect(403);

  const closed = await owner.post(`${url}/close`).expect(200);
  assert.equal(closed.body.trip.sharesFinal, true);
  const late = await signUp('Late');
  assert.match((await late.post(`${url}/loads`).send({ crop: 'Tomato', kg: 50 }).expect(409)).body.error, /closed/);
  await friend.delete(`${url}/loads/mine`).expect(409);

  const load = mineOf(await friend.get(url));
  assert.equal(load.payment, 'due');
  await owner.post(`${url}/loads/${load.id}/received`).expect(409);
  assert.equal(mineOf(await friend.post(`${url}/loads/mine/paid`).send({ paid: true }).expect(200)).payment, 'sent');
  assert.equal((await Trip.findById(url.split('/').pop())).loads[1].payment.rupees, load.shareRupees);

  await friend.post(`${url}/loads/${load.id}/received`).expect(403);
  await owner.post(`${url}/loads/${load.id}/received`).expect(200);
  // Once confirmed it cannot be taken back.
  assert.equal(mineOf(await friend.post(`${url}/loads/mine/paid`).send({ paid: false }).expect(200)).payment, 'received');
});

test('payment: after someone pays, the driver, the shares and the trip are fixed', async () => {
  const { owner, friend, url } = await lorryWithFriend();
  await owner.post(`${url}/close`).expect(200);
  await friend.post(`${url}/loads/mine/paid`).send({ paid: true }).expect(200);
  const other = { name: 'Someone', phone: '9876500000', upi: 'someone@ybl' };
  await owner.put(`${url}/driver`).send(other).expect(409);
  await owner.post(`${url}/reopen`).expect(409);
  await owner.post(`${url}/cancel`).expect(409);

  await friend.post(`${url}/loads/mine/paid`).send({ paid: false }).expect(200);
  await owner.put(`${url}/driver`).send(other).expect(200);
  await owner.post(`${url}/reopen`).expect(200);
  await friend.delete(`${url}/loads/mine`).expect(200);
});

test('payment: a cancelled trip cannot be paid', async () => {
  const { owner, friend, url } = await lorryWithFriend();
  // Closed first, so that only the cancellation can be what stops the payment.
  await owner.post(`${url}/close`).expect(200);
  await owner.post(`${url}/cancel`).expect(200);
  for (const farmer of [owner, friend]) {
    const res = await farmer.post(`${url}/loads/mine/paid`).send({ paid: true }).expect(409);
    assert.match(res.body.error, /cancelled/);
    assert.equal(mineOf(await farmer.get(url).expect(200)).payment, 'due');
  }
});

test('driver: an older trip without one needs a driver before closing', async () => {
  const { owner, friend, url } = await lorryWithFriend();
  await Trip.updateOne({ _id: url.split('/').pop() }, { $unset: { driver: 1, origin: 1 } });
  assert.equal((await friend.get(url).expect(200)).body.trip.from.name, 'Madanapalle');
  await owner.post(`${url}/close`).expect(409);
  await friend.put(`${url}/driver`).send(tripBody().driver).expect(403);
  await owner.put(`${url}/driver`).send(tripBody().driver).expect(200);
  await owner.post(`${url}/close`).expect(200);
  const near = await visitor().get('/api/trips?from=punganur').expect(200);
  assert.ok(Array.isArray(near.body.trips));
});

test('places: any village in India can be found and used', async (t) => {
  const village = { id: 1, name: 'Rālegan Siddhi', latitude: 18.91, longitude: 74.41, country_code: 'IN', admin1: 'Maharashtra', admin2: 'Ahmednagar' };
  const fetchMock = mock.method(globalThis, 'fetch', async () =>
    Response.json({ results: [village, { ...village, id: 2, country_code: 'NP' }] }));
  t.after(() => fetchMock.mock.restore());

  const found = await visitor().get('/api/places/search?q=raleg').expect(200);
  assert.deepEqual(found.body.places, [{ id: 'in-1', name: 'Ralegan Siddhi', area: 'Ahmednagar, Maharashtra' }]);
  assert.equal(await Place.countDocuments({ id: 'in-1' }), 1);

  const owner = await signUp();
  const { body } = await owner.post('/api/trips').send(tripBody({ from: 'in-1', market: 'pune' })).expect(201);
  assert.equal(body.trip.from.name, 'Ralegan Siddhi');
  const near = await visitor().get('/api/trips?from=in-1').expect(200);
  assert.ok(near.body.trips.some((x) => x.id === body.trip.id));
  const far = await visitor().get('/api/trips?from=madanapalle').expect(200);
  assert.ok(!far.body.trips.some((x) => x.id === body.trip.id));

  const unknown = await owner.post('/api/trips').send(tripBody({ from: 'in-999' })).expect(400);
  assert.ok(unknown.body.fields.from);
});

test('places: the short list still works when the search is down', async (t) => {
  const fetchMock = mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  t.after(() => fetchMock.mock.restore());
  const { body } = await visitor().get('/api/places/search?q=Madan').expect(200);
  assert.equal(body.places[0].id, 'madanapalle');
});

test('compare: only the nearest markets are shown', async (t) => {
  const fetchMock = mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  t.after(() => fetchMock.mock.restore());
  const { body } = await visitor().get('/api/compare?from=niphad&crop=Onion').expect(200);
  assert.equal(body.markets.length, 8);
  assert.ok(body.markets.some((m) => m.id === 'lasalgaon'));
  assert.ok(!body.markets.some((m) => m.id === 'chennai'));
});
