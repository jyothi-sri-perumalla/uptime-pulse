const Monitor = require('../models/Monitor');
const { runCheck } = require('./checker');

const TICK_MS = 30 * 1000; // how often we look for monitors that are due
const BATCH_SIZE = 10; // max checks running at the same time
let running = false; // prevents two ticks overlapping if one is slow

async function tick() {
  if (running) return;
  running = true;
  try {
    // Due = never checked, or lastCheckedAt + interval is already in the past.
    const due = await Monitor.find({
      isActive: true,
      $or: [
        { lastCheckedAt: null },
        {
          $expr: {
            $lte: [
              { $add: ['$lastCheckedAt', { $multiply: ['$intervalMinutes', 60000] }] },
              new Date(),
            ],
          },
        },
      ],
    });
    for (let i = 0; i < due.length; i += BATCH_SIZE) {
      await Promise.allSettled(due.slice(i, i + BATCH_SIZE).map(runCheck));
    }
  } catch (err) {
    console.error('Scheduler error:', err.message);
  } finally {
    running = false;
  }
}

function startScheduler() {
  tick(); // run once right away
  const handle = setInterval(tick, TICK_MS);
  return () => clearInterval(handle); // call the returned function to stop
}

module.exports = { startScheduler, tick };
