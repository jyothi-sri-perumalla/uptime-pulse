const AppError = require('../utils/AppError');

// validate(schema) checks req.body against a zod schema and replaces it with the cleaned result.
module.exports = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    }));
    throw new AppError('Validation failed', 400, details);
  }
  req.body = result.data;
  next();
};
