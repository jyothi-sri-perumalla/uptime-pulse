const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');

module.exports = function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError('Authentication required', 401);
  const payload = jwt.verify(token, process.env.JWT_SECRET); // throws if invalid/expired
  req.user = { id: payload.sub };
  next();
};
