const asyncHandler = require("../../core/utils/asyncHandler");
const { sendSuccess } = require("../../core/utils/apiResponse");
const { HTTP_STATUS } = require("../../core/constants/statusCodes");
const userService = require("./user.service");

/**
 * Get Authenticated User Profile details (Returns main details, BMI, and BMI report)
 */
const getUserProfile = asyncHandler(async (req, res) => {
  const user = await userService.getUserProfile(req.user.userId);
  return sendSuccess(
    res,
    "User details retrieved successfully.",
    user,
    HTTP_STATUS.OK,
  );
});

/**
 * Step 1: Request User Profile Update & Send OTP(s) via Email
 */
const requestUserProfileUpdate = asyncHandler(async (req, res) => {
  const result = await userService.requestUserProfileUpdate(
    req.user.userId,
    req.body,
  );
  return sendSuccess(res, result.message, result.data, HTTP_STATUS.OK);
});

/**
 * Step 2: Verify OTP(s) and apply pending profile updates to the database
 */
const verifyUserProfileUpdateOtp = asyncHandler(async (req, res) => {
  const updatedUser = await userService.verifyUserProfileUpdateOtp(
    req.user.userId,
    req.body,
  );
  return sendSuccess(
    res,
    "User profile updated successfully.",
    updatedUser,
    HTTP_STATUS.OK,
  );
});

/**
 * Unified Edit Profile Controller (Supports both 1-step and 2-step flows)
 */
const editUserProfile = asyncHandler(async (req, res) => {
  const result = await userService.editUserProfile(req.user.userId, req.body);
  return sendSuccess(res, result.message, result.data, HTTP_STATUS.OK);
});

/**
 * AI BMI Report Controller (GET & POST /api/user/ai-bmi-report)
 */
const getAIBmiReport = asyncHandler(async (req, res) => {
  const result = await userService.getAIBmiReport(req.user.userId, {
    body: req.body,
    query: req.query,
  });
  return sendSuccess(res, result.message, result.data, HTTP_STATUS.OK);
});

module.exports = {
  getUserProfile,
  editUserProfile,
  requestUserProfileUpdate,
  verifyUserProfileUpdateOtp,
  getAIBmiReport,
};
