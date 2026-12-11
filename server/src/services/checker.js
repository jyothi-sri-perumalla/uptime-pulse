const Monitor = require('../models/Monitor');
const Check = require('../models/Check');
const { assertPublicUrl } = require('../utils/urlGuard');

const TIMEOUT_MS = () => Number(process.env.CHECK_TIMEOUT_MS) || 10000;

// Pings one monitor, stores the result, and updates the monitor's latest status.
async function runCheck(monitor) {
  let started = Date.now();
  let status = 'down';
  let statusCode = null;
  let error = null;

  try {
    // Re-validated on every run: a hostname's DNS records can change after it was first saved.
    await assertPublicUrl(monitor.url);
    started = Date.now(); // time only the request itself, not our DNS safety check

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS());
    try {
      const res = await fetch(monitor.url, {
        method: 'GET',
        redirect: 'manual', // do not follow redirects: they could lead to an internal address
        signal: controller.signal,
        headers: { 'User-Agent': 'UptimePulse/1.0' },
      });
      statusCode = res.status;
      if (res.status < 400) status = 'up'; // 2xx and 3xx count as up
      else error = `HTTP ${res.status}`;
      try { await res.body?.cancel(); } catch { /* we only need the status, not the body */ }
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    error = err.name === 'AbortError' ? 'Timed out' : err.message;
  }

  const check = await Check.create({
    monitor: monitor._id,
    status,
    statusCode,
    responseTimeMs: Date.now() - started,
    error,
  });
  await Monitor.updateOne(
    { _id: monitor._id },
    { lastCheckedAt: check.checkedAt, lastStatus: status }
  );
  return check;
}

module.exports = { runCheck };
