process.env.JWT_SECRET = 'test-secret';
const request = require('supertest');
const app = require('../src/app');
const Check = require('../src/models/Check');
const db = require('./helpers/db');

let tokenA;
let tokenB;
const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function register(name) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email: `${name.toLowerCase()}@example.com`, password: 'password123' });
  return res.body.token;
}
const create = (token, body) => request(app).post('/api/monitors').set(auth(token)).send(body);
const sample = { name: 'Google DNS', url: 'http://8.8.8.8', intervalMinutes: 5 };

beforeAll(async () => {
  process.env.ALLOW_PRIVATE_URLS = 'false';
  process.env.MAX_MONITORS_PER_USER = '3';
  await db.connect();
});
beforeEach(async () => {
  tokenA = await register('Asha');
  tokenB = await register('Ravi');
});
afterEach(db.clear);
afterAll(db.disconnect);

describe('creating monitors', () => {
  test('creates a monitor and normalizes the URL', async () => {
    const res = await create(tokenA, sample);
    expect(res.status).toBe(201);
    expect(res.body.monitor).toMatchObject({ name: 'Google DNS', url: 'http://8.8.8.8/', intervalMinutes: 5, isActive: true });
  });

  test('requires authentication', async () => {
    const res = await request(app).post('/api/monitors').send(sample);
    expect(res.status).toBe(401);
  });

  test('rejects private and internal addresses', async () => {
    const res = await create(tokenA, { ...sample, url: 'http://169.254.169.254/' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/private or internal/);
  });

  test('rejects a non-http scheme and an invalid interval', async () => {
    expect((await create(tokenA, { ...sample, url: 'ftp://8.8.8.8' })).status).toBe(400);
    const bad = await create(tokenA, { ...sample, intervalMinutes: 7 });
    expect(bad.status).toBe(400);
  });

  test('rejects the same URL twice for one user but allows it for another user', async () => {
    await create(tokenA, sample);
    expect((await create(tokenA, sample)).status).toBe(409);
    expect((await create(tokenB, sample)).status).toBe(201);
  });

  test('enforces the per-user monitor limit', async () => {
    await create(tokenA, { ...sample, url: 'http://8.8.8.8' });
    await create(tokenA, { ...sample, url: 'http://8.8.4.4' });
    await create(tokenA, { ...sample, url: 'http://1.1.1.1' });
    const res = await create(tokenA, { ...sample, url: 'http://9.9.9.9' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/at most 3/);
  });
});

describe('ownership', () => {
  test('a user only sees their own monitors', async () => {
    await create(tokenA, sample);
    const a = await request(app).get('/api/monitors').set(auth(tokenA));
    const b = await request(app).get('/api/monitors').set(auth(tokenB));
    expect(a.body.monitors).toHaveLength(1);
    expect(b.body.monitors).toHaveLength(0);
  });

  test("another user gets 404 when reading, updating or deleting someone else's monitor", async () => {
    const { body } = await create(tokenA, sample);
    const id = body.monitor._id;
    expect((await request(app).get(`/api/monitors/${id}`).set(auth(tokenB))).status).toBe(404);
    expect((await request(app).patch(`/api/monitors/${id}`).set(auth(tokenB)).send({ isActive: false })).status).toBe(404);
    expect((await request(app).delete(`/api/monitors/${id}`).set(auth(tokenB))).status).toBe(404);
  });

  test('a malformed id returns 400', async () => {
    const res = await request(app).get('/api/monitors/not-an-id').set(auth(tokenA));
    expect(res.status).toBe(400);
  });
});

describe('updating and deleting', () => {
  test('pauses a monitor and changes its interval', async () => {
    const { body } = await create(tokenA, sample);
    const res = await request(app)
      .patch(`/api/monitors/${body.monitor._id}`)
      .set(auth(tokenA))
      .send({ isActive: false, intervalMinutes: 30 });
    expect(res.status).toBe(200);
    expect(res.body.monitor).toMatchObject({ isActive: false, intervalMinutes: 30 });
  });

  test('rejects an empty update', async () => {
    const { body } = await create(tokenA, sample);
    const res = await request(app).patch(`/api/monitors/${body.monitor._id}`).set(auth(tokenA)).send({});
    expect(res.status).toBe(400);
  });

  test('deleting a monitor also deletes its check history', async () => {
    const { body } = await create(tokenA, sample);
    const id = body.monitor._id;
    await Check.create({ monitor: id, status: 'up', statusCode: 200, responseTimeMs: 100 });
    expect((await request(app).delete(`/api/monitors/${id}`).set(auth(tokenA))).status).toBe(204);
    expect(await Check.countDocuments({ monitor: id })).toBe(0);
  });
});

describe('checks and stats', () => {
  test('computes uptime percentage and average response time', async () => {
    const { body } = await create(tokenA, sample);
    const id = body.monitor._id;
    await Check.create([
      { monitor: id, status: 'up', statusCode: 200, responseTimeMs: 100 },
      { monitor: id, status: 'up', statusCode: 200, responseTimeMs: 200 },
      { monitor: id, status: 'up', statusCode: 200, responseTimeMs: 300 },
      { monitor: id, status: 'down', statusCode: 500, responseTimeMs: 400, error: 'HTTP 500' },
    ]);
    const res = await request(app).get(`/api/monitors/${id}/stats?hours=24`).set(auth(tokenA));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ totalChecks: 4, uptimePercent: 75, avgResponseMs: 250 });
  });

  test('ignores checks older than the requested window', async () => {
    const { body } = await create(tokenA, sample);
    const id = body.monitor._id;
    const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000);
    await Check.create({ monitor: id, status: 'down', responseTimeMs: 50, checkedAt: twoHoursAgo });
    const res = await request(app).get(`/api/monitors/${id}/stats?hours=1`).set(auth(tokenA));
    expect(res.body).toMatchObject({ totalChecks: 0, uptimePercent: null, avgResponseMs: null });
  });

  test('lists checks newest first and caps the limit', async () => {
    const { body } = await create(tokenA, sample);
    const id = body.monitor._id;
    await Check.create([
      { monitor: id, status: 'up', responseTimeMs: 10, checkedAt: new Date(Date.now() - 60000) },
      { monitor: id, status: 'down', responseTimeMs: 20, checkedAt: new Date() },
    ]);
    const res = await request(app).get(`/api/monitors/${id}/checks?limit=1`).set(auth(tokenA));
    expect(res.body.checks).toHaveLength(1);
    expect(res.body.checks[0].status).toBe('down');
  });
});
