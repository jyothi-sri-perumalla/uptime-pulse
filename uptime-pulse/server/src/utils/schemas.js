const { z } = require('zod');

const intervals = z.union([
  z.literal(1), z.literal(5), z.literal(10), z.literal(30), z.literal(60),
], { error: 'intervalMinutes must be one of 1, 5, 10, 30, 60' });

exports.registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  // bcrypt only uses the first 72 bytes, so we cap the length.
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

exports.loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

exports.createMonitorSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  url: z.string().trim().min(1, 'URL is required').max(2048),
  intervalMinutes: intervals.optional(),
});

exports.updateMonitorSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    intervalMinutes: intervals,
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });
