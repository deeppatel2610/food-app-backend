const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");
const helmet = require("helmet");
const swaggerUi = require("swagger-ui-express");
const env = require("./core/config/env");
const swaggerSpec = require("./core/config/swagger");
const routes = require("./core/routing");
const { apiRateLimiter } = require("./core/middlewares/rateLimiter.middleware");
const {
  notFoundHandler,
  globalErrorHandler,
} = require("./core/middlewares/error.middleware");
const { requestLogger } = require("./core/middlewares/logger.middleware");
const { sendError } = require("./core/utils/apiResponse");
const { HTTP_STATUS } = require("./core/constants/statusCodes");

const app = express();

// Trust proxy for correct client IP detection in rate limiters
app.set("trust proxy", 1);

// Security headers with CSP customized to allow Swagger UI and cross-origin static icons
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "script-src": ["'self'", "'unsafe-inline'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:", "validator.swagger.io"],
      },
    },
  }),
);

// CORS configuration
const allowedOrigins = env.ALLOWED_ORIGINS.split(",").map((o) => o.trim());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      const isAllowed =
        allowedOrigins.includes(origin) ||
        allowedOrigins.includes("*") ||
        (env.PUBLIC_URL && origin === env.PUBLIC_URL) ||
        (env.NODE_ENV !== "production" &&
          (origin.endsWith(".ngrok-free.app") ||
            origin.endsWith(".ngrok.io") ||
            origin.endsWith(".ngrok.app")));
      if (isAllowed) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  }),
);

// Terminal API Logger Middleware
app.use(requestLogger);

// Body parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static assets under project-root/uploads
const uploadsDir = path.join(__dirname, "..", "uploads");
const iconsDir = path.join(uploadsDir, "icons");

app.use(
  "/uploads",
  express.static(uploadsDir, {
    maxAge: "7d",
    etag: true,
    setHeaders: (res) => {
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("Cache-Control", "public, max-age=604800");
    },
  }),
);

// Normalized fallback for workout icon filenames (handles casing or hyphen/space variants)
app.get("/uploads/icons/:filename", (req, res) => {
  const safeName = path
    .basename(req.params.filename || "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  const candidate = path.join(iconsDir, safeName);
  if (
    safeName.endsWith(".png") &&
    candidate.startsWith(`${iconsDir}${path.sep}`) &&
    fs.existsSync(candidate)
  ) {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("Cache-Control", "public, max-age=604800");
    return res.sendFile(candidate);
  }
  return sendError(
    res,
    `Icon not found - ${req.originalUrl}`,
    null,
    HTTP_STATUS.NOT_FOUND,
  );
});

// Return 404 for missing /uploads files before hitting API rate limiter
app.use("/uploads", (req, res) => {
  return sendError(
    res,
    `File not found - ${req.originalUrl}`,
    null,
    HTTP_STATUS.NOT_FOUND,
  );
});

// Silence browser favicon 404s before rate limiter and 404 handler
app.get("/favicon.ico", (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=604800");
  return res.status(204).end();
});

// Swagger UI Documentation Endpoint
app.use(
  "/api-docs",
  (req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate",
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
  },
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec),
);

// Global Rate Limiter for all APIs
app.use(apiRateLimiter);

// Main API Routes (mounted on /api and root / for backward & forward compatibility)
app.use("/api", routes);
app.use(routes);

// 404 Route Not Found Handler
app.use(notFoundHandler);

// Global Error Handler Middleware
app.use(globalErrorHandler);

module.exports = app;
