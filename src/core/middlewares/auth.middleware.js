const jwt = require("jsonwebtoken");
const env = require("../config/env");
const { sendError } = require("../utils/apiResponse");
const { HTTP_STATUS } = require("../constants/statusCodes");

/**
 * JWT Authentication Middleware
 * Verifies Bearer token in request Authorization header.
 */
const verifyToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return sendError(
        res,
        "Access denied. No token provided.",
        null,
        HTTP_STATUS.UNAUTHORIZED,
      );
    }

    const token = authHeader.split(" ")[1];
    const jwtSecret = env.JWT;

    if (!jwtSecret) {
      return sendError(
        res,
        "Internal server configuration error. JWT key missing.",
        null,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
      );
    }

    const decoded = jwt.verify(token, jwtSecret);
    req.user = decoded;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return sendError(
        res,
        "Token has expired. Please log in again.",
        null,
        HTTP_STATUS.UNAUTHORIZED,
      );
    }
    return sendError(
      res,
      "Invalid authentication token.",
      null,
      HTTP_STATUS.FORBIDDEN,
    );
  }
};

module.exports = {
  verifyToken,
};
