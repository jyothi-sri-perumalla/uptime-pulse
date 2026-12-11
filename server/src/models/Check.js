const mongoose = require('mongoose');

const THIRTY_DAYS = 60 * 60 * 24 * 30;

const checkSchema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor', required: true },
  status: { type: String, enum: ['up', 'down'], required: true },
  statusCode: { type: Number, default: null },
  responseTimeMs: { type: Number, required: true },
  error: { type: String, default: null },
  // TTL index: MongoDB deletes check records automatically after 30 days.
  checkedAt: { type: Date, default: Date.now, expires: THIRTY_DAYS },
});

// Fast "latest checks for this monitor" queries.
checkSchema.index({ monitor: 1, checkedAt: -1 });

module.exports = mongoose.model('Check', checkSchema);
