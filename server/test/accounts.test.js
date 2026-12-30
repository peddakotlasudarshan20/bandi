import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { signUp, start, stop, tripBody, visitor } from './helpers.js';
import { ActivityLog } from '../src/models/ActivityLog.js';
import { User } from '../src/models/User.js';
import { useTransport } from '../src/services/email.js';
import { useGoogleClient } from '../src/services/google.js';
import { setEnvValues, withDatabase } from '../scripts/lib/envFile.js';

let outbox = [];
let mailWorks = true;

before(async () => {
  await start();
  process.env.SMTP_USER = 'bandi@example.com';
  process.env.SMTP_PASS = 'test';
  process.env.GOOGLE_CLIENT_ID = 'test-client';
  useTransport({
    async sendMail(message) {
      if (!mailWorks) throw Object.assign(new Error('refused'), { code: 'EAUTH' });
      outbox.push(message);
    },
  });
  // Stands in for Google: a credential is "sub|email|verified".
  useGoogleClient({
    async verifyIdToken({ idToken, audience }) {
      assert.equal(audience, 'test-client');
      const [sub, email, verified] = idToken.split('|');
      if (!email) throw new Error('bad signature');
      return { getPayload: () => ({ sub, email, email_verified: verified === 'yes', name: 'Google Farmer' }) };
    },
  });
});
after(stop);
beforeEach(() => {
  outbox = [];
  mailWorks = true;
});

const signUpAdmin = async () => {
  const agent = await signUp('Admin');
  await User.updateOne({ phone: agent.phone }, { role: 'admin' });
  return agent;
};

test('email: welcome, joined and cancelled messages go to the right farmers', async () => {
  const owner = await signUp('Owner');
  const friend = await signUp('<b>Friend</b>');
  assert.deepEqual(outbox.map((m) => m.to), [owner.email, friend.email]);

  const { body } = await owner.post('/api/trips').send(tripBody()).expect(201);
  outbox = [];
  await friend.post(`/api/trips/${body.trip.id}/loads`).send({ crop: 'Beans', kg: 100 }).expect(201);
  assert.deepEqual(outbox.map((m) => m.to).sort(), [owner.email, friend.email].sort());
  assert.ok(outbox.every((m) => !m.html.includes('<b>Friend</b>')), 'names are escaped');

  outbox = [];
  await owner.post(`/api/trips/${body.trip.id}/cancel`).expect(200);
  assert.equal(outbox.filter((m) => m.subject.startsWith('Cancelled')).length, 2);
});

test('email: a mail failure is logged and does not undo the booking', async () => {
  const owner = await signUp('Owner');
  mailWorks = false;
  await owner.post('/api/trips').send(tripBody()).expect(201);
  assert.ok(await ActivityLog.exists({ action: 'email failed', detail: /listed/ }));
});

test('password reset: the link works once and signs out old sessions', async () => {
  const agent = await signUp('Forgetful');
  outbox = [];
  await visitor().post('/api/auth/forgot-password').send({ email: 'nobody@example.com' }).expect(200);
  assert.equal(outbox.length, 0);
  await visitor().post('/api/auth/forgot-password').send({ email: agent.email }).expect(200);
  const token = outbox[0].text.match(/#([a-f\d]{64})/)[1];

  const reset = { token, password: 'brand-new-crates' };
  await visitor().post('/api/auth/reset-password').send(reset).expect(200);
  await visitor().post('/api/auth/reset-password').send(reset).expect(400);
  assert.equal((await agent.get('/api/auth/me')).body.user, null);
  await visitor().post('/api/auth/login').send({ login: agent.email, password: 'tomato-crates' }).expect(401);
  await visitor().post('/api/auth/login').send({ login: agent.email, password: 'brand-new-crates' }).expect(200);
});

test('password reset: an expired link is refused', async () => {
  const agent = await signUp('Late');
  outbox = [];
  await visitor().post('/api/auth/forgot-password').send({ email: agent.email }).expect(200);
  const token = outbox[0].text.match(/#([a-f\d]{64})/)[1];
  await User.updateOne({ email: agent.email }, { resetExpires: new Date(Date.now() - 1000) });
  await visitor().post('/api/auth/reset-password').send({ token, password: 'brand-new-crates' }).expect(400);
});

test('google: a new farmer adds phone and town once, then signs in directly', async () => {
  const credential = 'g1|New@Gmail.com|yes';
  const first = await visitor().post('/api/auth/google').send({ credential }).expect(200);
  assert.equal(first.body.needsDetails, true);
  const made = await visitor().post('/api/auth/google').send({ credential, phone: '9876500001', town: 'madanapalle' }).expect(201);
  assert.equal(made.body.user.email, 'new@gmail.com');
  const again = await visitor().post('/api/auth/google').send({ credential }).expect(200);
  assert.equal(again.body.user.id, made.body.user.id);
  // An account without a password cannot be entered with one.
  await visitor().post('/api/auth/login').send({ login: 'new@gmail.com', password: 'anything-at-all' }).expect(401);
});

test('google: bad credentials and unproved email addresses are refused', async () => {
  const agent = await signUp('Password User');
  await visitor().post('/api/auth/google').send({ credential: 'forged' }).expect(401);
  await visitor().post('/api/auth/google').send({ credential: 'g2|x@gmail.com|no' }).expect(401);
  await visitor().post('/api/auth/google').send({ credential: `g3|${agent.email}|yes` }).expect(409);
  await User.updateOne({ email: agent.email }, { emailVerified: true });
  const linked = await visitor().post('/api/auth/google').send({ credential: `g3|${agent.email}|yes` }).expect(200);
  assert.equal(linked.body.user.phone, agent.phone);
});

test('admin: everything is closed to visitors and farmers', async () => {
  const farmer = await signUp('Farmer');
  const id = '0'.repeat(24);
  for (const path of ['overview', 'users', 'trips', 'prices', 'logs']) {
    await visitor().get(`/api/admin/${path}`).expect(401);
    await farmer.get(`/api/admin/${path}`).expect(403);
  }
  await farmer.patch(`/api/admin/users/${id}`).send({ blocked: true }).expect(403);
  await visitor().delete(`/api/admin/users/${id}`).expect(401);
  await farmer.delete(`/api/admin/users/${id}`).expect(403);
  await farmer.post(`/api/admin/trips/${id}/cancel`).expect(403);
  await farmer.delete(`/api/admin/prices/${id}`).expect(403);
});

test('admin: nobody can make themselves an admin while registering', async () => {
  const res = await visitor().post('/api/auth/register').send({
    name: 'Sly', phone: '9876500002', email: 'sly@example.com', password: 'tomato-crates', town: 'madanapalle', role: 'admin',
  }).expect(201);
  assert.equal(res.body.user.role, 'farmer');
});

test('admin: blocking ends the session at once, and unblocking restores it', async () => {
  const admin = await signUpAdmin();
  const farmer = await signUp('Trouble');
  const { body } = await admin.get(`/api/admin/users?search=${farmer.phone}`).expect(200);
  assert.equal(body.items.length, 1);
  const url = `/api/admin/users/${body.items[0].id}`;
  await admin.patch(url).send({ blocked: true }).expect(200);
  assert.equal((await farmer.get('/api/auth/me')).body.user, null);
  await visitor().post('/api/auth/login').send({ login: farmer.phone, password: 'tomato-crates' }).expect(403);
  await admin.patch(url).send({ blocked: false }).expect(200);
  await visitor().post('/api/auth/login').send({ login: farmer.phone, password: 'tomato-crates' }).expect(200);

  const me = (await admin.get('/api/auth/me')).body.user;
  await admin.patch(`/api/admin/users/${me.id}`).send({ blocked: true }).expect(409);
  assert.equal((await admin.get('/api/admin/users?search=.*').expect(200)).body.items.length, 0);
});

const findUser = async (admin, { phone }) =>
  (await admin.get(`/api/admin/users?search=${phone}`).expect(200)).body.items[0];

test('admin: a user with no trips can be deleted, and their prices stay', async () => {
  const admin = await signUpAdmin();
  const farmer = await signUp('Leaving');
  const { indiaDay } = await import('../src/lib/dates.js');
  await farmer.post('/api/prices').send({ market: 'kolar', crop: 'Garlic', rupeesPerKg: 90, soldOn: indiaDay() }).expect(201);

  const user = await findUser(admin, farmer);
  assert.equal(user.hasTrips, false);
  await admin.delete(`/api/admin/users/${user.id}`).expect(204);
  await admin.delete(`/api/admin/users/${user.id}`).expect(404);
  assert.equal(await findUser(admin, farmer), undefined);
  assert.equal((await farmer.get('/api/auth/me')).body.user, null);
  await visitor().post('/api/auth/login').send({ login: farmer.phone, password: 'tomato-crates' }).expect(401);

  const { reports } = (await visitor().get('/api/prices?crop=Garlic').expect(200)).body;
  assert.deepEqual(reports.map((r) => [r.rupeesPerKg, r.reporter]), [[90, 'A farmer']]);
  const [log] = (await admin.get('/api/admin/logs?action=deleted%20user').expect(200)).body.items;
  assert.deepEqual([log.userName, log.detail], ['Admin', 'Leaving']);
});

test('admin: anyone who has been on a trip cannot be deleted, even after it is cancelled', async () => {
  const admin = await signUpAdmin();
  const owner = await signUp('Owner');
  const friend = await signUp('Friend');
  const { body } = await owner.post('/api/trips').send(tripBody()).expect(201);
  await friend.post(`/api/trips/${body.trip.id}/loads`).send({ crop: 'Beans', kg: 100 }).expect(201);

  const refused = async () => {
    for (const farmer of [owner, friend]) {
      const user = await findUser(admin, farmer);
      assert.equal(user.hasTrips, true);
      const res = await admin.delete(`/api/admin/users/${user.id}`).expect(409);
      assert.match(res.body.error, /on a trip/);
      // The refusal must not leave them blocked.
      assert.equal((await farmer.get('/api/auth/me')).body.user.id, user.id);
    }
  };
  await refused();
  await owner.post(`/api/trips/${body.trip.id}/cancel`).expect(200);
  await refused();

  // Someone who was already blocked stays blocked.
  const { id } = await findUser(admin, friend);
  await admin.patch(`/api/admin/users/${id}`).send({ blocked: true }).expect(200);
  await admin.delete(`/api/admin/users/${id}`).expect(409);
  assert.equal((await findUser(admin, friend)).blocked, true);
});

test('admin: admin and sample accounts cannot be deleted', async () => {
  const admin = await signUpAdmin();
  const sample = await signUp('Sample');
  await User.updateOne({ phone: sample.phone }, { sample: true });
  for (const who of [admin, sample]) {
    const { id } = await findUser(admin, who);
    await admin.delete(`/api/admin/users/${id}`).expect(409);
    assert.ok(await User.exists({ _id: id, blocked: false }));
  }
});

test('admin: cancel a trip, delete a price, and read it all in the logs', async () => {
  const admin = await signUpAdmin();
  const farmer = await signUp('Seller');
  const { body } = await farmer.post('/api/trips').send(tripBody()).expect(201);
  await admin.post(`/api/admin/trips/${body.trip.id}/cancel`).expect(200);
  assert.equal((await farmer.get(`/api/trips/${body.trip.id}`)).body.trip.status, 'cancelled');

  const { indiaDay } = await import('../src/lib/dates.js');
  await farmer.post('/api/prices').send({ market: 'kolar', crop: 'Onion', rupeesPerKg: 20, soldOn: indiaDay() }).expect(201);
  const price = (await admin.get('/api/admin/prices')).body.items[0];
  assert.equal(price.crop, 'Onion');
  await admin.delete(`/api/admin/prices/${price.id}`).expect(204);
  await admin.delete(`/api/admin/prices/${price.id}`).expect(404);

  const logs = (await admin.get('/api/admin/logs')).body;
  assert.equal(logs.items[0].action, 'deleted price');
  assert.equal(logs.items[0].userName, 'Admin');
  const only = (await admin.get('/api/admin/logs?action=cancelled%20trip')).body.items;
  assert.ok(only.length >= 1 && only.every((l) => l.action === 'cancelled trip'));
  const overview = (await admin.get('/api/admin/overview')).body;
  assert.ok(overview.counts.farmers >= 1);
});

test('setup: the database name is added and .env keeps its other lines', () => {
  assert.equal(withDatabase('mongodb+srv://u:p@c.net/'), 'mongodb+srv://u:p@c.net/bandi');
  assert.equal(withDatabase('mongodb+srv://u:p@c.net/?w=majority'), 'mongodb+srv://u:p@c.net/bandi?w=majority');
  assert.equal(withDatabase('mongodb://127.0.0.1:27017/mine'), 'mongodb://127.0.0.1:27017/mine');
  assert.equal(withDatabase('hello'), null);
  assert.equal(setEnvValues('# note\nA=1\nB=2\n', { A: '3', C: 'x y' }), '# note\nA=3\nB=2\nC="x y"\n');
});
