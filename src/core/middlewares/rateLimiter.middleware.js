const rateLimit = require("express-rate-limit");
const { sendError } = require("../utils/apiResponse");
const { HTTP_STATUS } = require("../constants/statusCodes");

/**
 * Global Rate Limiter for API endpoints
 * Excludes static assets, docs, and health checks; allows sufficient headroom for active workouts and GPS tracking.
 */
const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    req.path === "/" ||
    req.path === "/api" ||
    req.path === "/api/" ||
    req.path === "/favicon.ico" ||
    req.path.startsWith("/uploads") ||
    req.path.startsWith("/api-docs") ||
    req.path === "/health" ||
    req.path === "/api/health",
  handler: (req, res, next, options) => {
    return sendError(
      res,
      "Too many requests from this IP, please try again after 15 minutes.",
      null,
      HTTP_STATUS.TOO_MANY_REQUESTS,
    );
  },
});

module.exports = {
  apiRateLimiter,
};
