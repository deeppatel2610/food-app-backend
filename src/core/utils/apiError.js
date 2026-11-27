/**
 * Operational Error class used by services and middlewares to emit
 * deterministic HTTP responses cleanly without leaking unhandled stack traces.
 */
class ApiError extends Error {
  constructor(statusCode, message, errorDetails = null) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.errorDetails = errorDetails;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
