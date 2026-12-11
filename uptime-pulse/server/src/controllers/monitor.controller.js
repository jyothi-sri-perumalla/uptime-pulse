const Monitor = require('../models/Monitor');
const Check = require('../models/Check');
const AppError = require('../utils/AppError');
const { assertPublicUrl } = require('../utils/urlGuard');
const { runCheck } = require('../services/checker');

// Always filter by the logged-in user so nobody can read or change someone else's monitor.
async function findOwned(req) {
  const monitor = await Monitor.findOne({ _id: req.params.id, user: req.user.id });
  if (!monitor) throw new AppError('Monitor not found', 404);
  return monitor;
}

exports.list = async (req, res) => {
  const monitors = await Monitor.find({ user: req.user.id }).sort({ createdAt: -1 });
  res.json({ monitors });
};

exports.create = async (req, res) => {
  const max = Number(process.env.MAX_MONITORS_PER_USER) || 10;
  if ((await Monitor.countDocuments({ user: req.user.id })) >= max) {
    throw new AppError(`You can have at most ${max} monitors`, 400);
  }
  const url = await assertPublicUrl(req.body.url); // validates + blocks internal addresses
  let monitor;
  try {
    monitor = await Monitor.create({
      user: req.user.id,
      name: req.body.name,
      url: url.href,
      intervalMinutes: req.body.intervalMinutes,
    });
  } catch (err) {
    if (err.code === 11000) throw new AppError('You are already monitoring this URL', 409);
    throw err;
  }
  res.status(201).json({ monitor });
};

exports.get = async (req, res) => {
  res.json({ monitor: await findOwned(req) });
};

exports.update = async (req, res) => {
  const monitor = await findOwned(req);
  Object.assign(monitor, req.body);
  await monitor.save();
  res.json({ monitor });
};

exports.remove = async (req, res) => {
  const monitor = await findOwned(req);
  await Check.deleteMany({ monitor: monitor._id });
  await monitor.deleteOne();
  res.status(204).end();
};

exports.checks = async (req, res) => {
  const monitor = await findOwned(req);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
  const checks = await Check.find({ monitor: monitor._id }).sort({ checkedAt: -1 }).limit(limit);
  res.json({ checks });
};

exports.stats = async (req, res) => {
  const monitor = await findOwned(req);
  const hours = Math.min(Math.max(parseInt(req.query.hours, 10) || 24, 1), 720);
  const since = new Date(Date.now() - hours * 3600 * 1000);
  const [row] = await Check.aggregate([
    { $match: { monitor: monitor._id, checkedAt: { $gte: since } } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        up: { $sum: { $cond: [{ $eq: ['$status', 'up'] }, 1, 0] } },
        avgResponseMs: { $avg: '$responseTimeMs' },
      },
    },
  ]);
  res.json({
    hours,
    totalChecks: row?.total ?? 0,
    uptimePercent: row ? Math.round((row.up / row.total) * 10000) / 100 : null,
    avgResponseMs: row ? Math.round(row.avgResponseMs) : null,
  });
};

exports.checkNow = async (req, res) => {
  const monitor = await findOwned(req);
  const check = await runCheck(monitor);
  res.status(201).json({ check });
};
