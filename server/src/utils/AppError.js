// An error we throw on purpose, with an HTTP status the client can act on.
class AppError extends Error {
  constructor(message, status = 500, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
module.exports = AppError;
