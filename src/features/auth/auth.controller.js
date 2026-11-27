const asyncHandler = require("../../core/utils/asyncHandler");
const { sendSuccess } = require("../../core/utils/apiResponse");
const { HTTP_STATUS } = require("../../core/constants/statusCodes");
const authService = require("./auth.service");

const register = asyncHandler(async (req, res) => {
  const data = await authService.register(req.body);
  return sendSuccess(
    res,
    "Verification code has been sent to your email. Please verify OTP to complete registration.",
    data,
    HTTP_STATUS.OK,
  );
});

const verifyOtp = asyncHandler(async (req, res) => {
  const data = await authService.verifyOtp(req.body);
  return sendSuccess(
    res,
    "Email verified and user registered successfully.",
    data,
    HTTP_STATUS.CREATED,
  );
});

const resendOtp = asyncHandler(async (req, res) => {
  const data = await authService.resendOtp(req.body);
  return sendSuccess(
    res,
    "A fresh verification code has been sent to your email.",
    data,
    HTTP_STATUS.OK,
  );
});

const login = asyncHandler(async (req, res) => {
  const data = await authService.login(req.body);
  return sendSuccess(res, "Login successful.", data, HTTP_STATUS.OK);
});

const refresh = asyncHandler(async (req, res) => {
  const data = await authService.refresh(req.body);
  return sendSuccess(
    res,
    "Token refreshed successfully.",
    data,
    HTTP_STATUS.OK,
  );
});

const forgotPassword = asyncHandler(async (req, res) => {
  const data = await authService.forgotPassword(req.body);
  return sendSuccess(
    res,
    "Password reset code has been sent to your email.",
    data,
    HTTP_STATUS.OK,
  );
});

const resetPassword = asyncHandler(async (req, res) => {
  const data = await authService.resetPassword(req.body);
  return sendSuccess(
    res,
    "Password has been reset successfully. You are now logged in.",
    data,
    HTTP_STATUS.OK,
  );
});

const googleAuth = asyncHandler(async (req, res) => {
  const data = await authService.googleAuth(req.body);
  return sendSuccess(
    res,
    "Google authentication successful.",
    data,
    HTTP_STATUS.OK,
  );
});

module.exports = {
  register,
  verifyOtp,
  resendOtp,
  login,
  refresh,
  forgotPassword,
  resetPassword,
  googleAuth,
};
