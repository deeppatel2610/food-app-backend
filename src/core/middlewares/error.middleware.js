const { sendError } = require("../utils/apiResponse");
const ApiError = require("../utils/apiError");
const { HTTP_STATUS } = require("../constants/statusCodes");

/**
 * 404 Route Not Found Middleware
 */
const notFoundHandler = (req, res, next) => {
  return sendError(
    res,
    `Route Not Found - ${req.originalUrl}`,
    null,
    HTTP_STATUS.NOT_FOUND,
  );
};

/**
 * Global Error Handling Middleware
 */
const globalErrorHandler = (err, req, res, next) => {
  if (err instanceof ApiError) {
    return sendError(
      res,
      err.message,
      err.errorDetails ?? null,
      err.statusCode,
    );
  }

  console.error("Uncaught Server Error:", err);

  const statusCode =
    err.statusCode || err.status || HTTP_STATUS.INTERNAL_SERVER_ERROR;
  const message = err.message || "Internal Server Error";
  const errorDetails = process.env.NODE_ENV === "development" ? err.stack : null;

  return sendError(res, message, errorDetails, statusCode);
};

module.exports = {
  notFoundHandler,
  globalErrorHandler,
};
