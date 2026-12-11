process.env.JWT_SECRET = 'test-secret';
const http = require('http');
const mongoose = require('mongoose');
const Monitor = require('../src/models/Monitor');
const Check = require('../src/models/Check');
const { runCheck } = require('../src/services/checker');
const { tick } = require('../src/services/scheduler');
const db = require('./helpers/db');

let server;
let base;

// A tiny local web server we can control, so tests never depend on the internet.
beforeAll(async () => {
  process.env.ALLOW_PRIVATE_URLS = 'true'; // lets the checker reach 127.0.0.1
  process.env.CHECK_TIMEOUT_MS = '300';
  server = http.createServer((req, res) => {
    if (req.url === '/ok') { res.writeHead(200); res.end('ok'); }
    else if (req.url === '/fail') { res.writeHead(500); res.end(); }
    else if (req.url === '/redirect') { res.writeHead(302, { Location: '/ok' }); res.end(); }
    else if (req.url === '/slow') { /* never answers, so the checker must time out */ }
    else { res.writeHead(404); res.end(); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  await db.connect();
});
afterEach(db.clear);
afterAll(async () => {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
  delete process.env.ALLOW_PRIVATE_URLS;
  await db.disconnect();
});

const makeMonitor = (path, extra = {}) =>
  Monitor.create({ user: new mongoose.Types.ObjectId(), name: 'Test', url: `${base}${path}`, ...extra });

describe('runCheck', () => {
  test('marks a 200 response as up and stores the check', async () => {
    const monitor = await makeMonitor('/ok');
    const check = await runCheck(monitor);
    expect(check).toMatchObject({ status: 'up', statusCode: 200, error: null });
    expect(check.responseTimeMs).toBeGreaterThanOrEqual(0);
    const updated = await Monitor.findById(monitor._id);
    expect(updated.lastStatus).toBe('up');
    expect(updated.lastCheckedAt).toBeInstanceOf(Date);
  });

  test('marks a 500 response as down with a reason', async () => {
    const check = await runCheck(await makeMonitor('/fail'));
    expect(check).toMatchObject({ status: 'down', statusCode: 500, error: 'HTTP 500' });
  });

  test('treats a redirect as up without following it', async () => {
    const check = await runCheck(await makeMonitor('/redirect'));
    expect(check).toMatchObject({ status: 'up', statusCode: 302 });
  });

  test('marks a server that never answers as down after the timeout', async () => {
    const check = await runCheck(await makeMonitor('/slow'));
    expect(check).toMatchObject({ status: 'down', statusCode: null, error: 'Timed out' });
  });

  test('refuses private addresses when they are not allowed', async () => {
    process.env.ALLOW_PRIVATE_URLS = 'false';
    try {
      const check = await runCheck(await makeMonitor('/ok'));
      expect(check.status).toBe('down');
      expect(check.error).toMatch(/private or internal/);
    } finally {
      process.env.ALLOW_PRIVATE_URLS = 'true';
    }
  });
});

describe('scheduler tick', () => {
  test('checks only active monitors that are due', async () => {
    const due = await makeMonitor('/ok'); // never checked
    const notDue = await makeMonitor('/ok', { lastCheckedAt: new Date(), intervalMinutes: 5 });
    const overdue = await makeMonitor('/ok', { lastCheckedAt: new Date(Date.now() - 10 * 60000), intervalMinutes: 5 });
    const paused = await makeMonitor('/ok', { isActive: false });

    await tick();

    expect(await Check.countDocuments({ monitor: due._id })).toBe(1);
    expect(await Check.countDocuments({ monitor: overdue._id })).toBe(1);
    expect(await Check.countDocuments({ monitor: notDue._id })).toBe(0);
    expect(await Check.countDocuments({ monitor: paused._id })).toBe(0);
  });
});
