const mongoose = require('mongoose');

const monitorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    url: { type: String, required: true, maxlength: 2048 },
    intervalMinutes: { type: Number, enum: [1, 5, 10, 30, 60], default: 5 },
    isActive: { type: Boolean, default: true },
    lastCheckedAt: { type: Date, default: null },
    lastStatus: { type: String, enum: ['up', 'down', null], default: null },
  },
  { timestamps: true }
);

// A user cannot add the same URL twice.
monitorSchema.index({ user: 1, url: 1 }, { unique: true });

module.exports = mongoose.model('Monitor', monitorSchema);
