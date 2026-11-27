const env = require("../../core/config/env");
const { validateUserFields } = require("../../core/utils/userFieldValidator");
const { HTTP_STATUS } = require("../../core/constants/statusCodes");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateRegister = (req) => validateUserFields(req.body || {}, false);

const validateVerifyOtp = (req) => {
  const { email, otp } = req.body || {};
  if (!email || !otp) {
    return {
      isValid: false,
      error: "Email and OTP code are required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  return { isValid: true };
};

const validateResendOtp = (req) => {
  const { email } = req.body || {};
  if (!email) {
    return {
      isValid: false,
      error: "Email is required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  return { isValid: true };
};

const validateLogin = (req) => {
  const { identifier, email, username, password } = req.body || {};
  const userIdentifier = identifier || email || username;
  if (!userIdentifier || !password) {
    return {
      isValid: false,
      error: "Email/Username and password are required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  return { isValid: true };
};

const validateRefresh = (req) => {
  const { refreshToken } = req.body || {};
  if (!refreshToken) {
    return {
      isValid: false,
      error: "Refresh token is required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  return { isValid: true };
};

const validateForgotPassword = (req) => {
  const { email } = req.body || {};
  if (!email) {
    return {
      isValid: false,
      error: "Email is required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return {
      isValid: false,
      error: "Please provide a valid email address.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  return { isValid: true };
};

const validateResetPassword = (req) => {
  const { token, otp, code, email, password } = req.body || {};
  const resetIdentifier = token || otp || code;

  if (!resetIdentifier || !password) {
    return {
      isValid: false,
      error: "Reset token/code and new password are required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }

  if (password.length < 6) {
    return {
      isValid: false,
      error: "Password must be at least 6 characters long.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }

  const cleanIdentifier = String(resetIdentifier).trim();
  if (/^\d{6}$/.test(cleanIdentifier) && !email) {
    return {
      isValid: false,
      error: "Email is required when using a 6-digit reset code.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }

  return { isValid: true };
};

const validateGoogleAuth = (req) => {
  const { idToken, googleId, email, bypassVerification } = req.body || {};
  if (bypassVerification && env.NODE_ENV !== "production") {
    if (!googleId || !email) {
      return {
        isValid: false,
        error: "googleId and email are required for bypass authentication.",
        statusCode: HTTP_STATUS.BAD_REQUEST,
      };
    }
    return { isValid: true };
  }

  if (!idToken) {
    return {
      isValid: false,
      error: "idToken is required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }

  return { isValid: true };
};

module.exports = {
  EMAIL_REGEX,
  validateRegister,
  validateVerifyOtp,
  validateResendOtp,
  validateLogin,
  validateRefresh,
  validateForgotPassword,
  validateResetPassword,
  validateGoogleAuth,
};
