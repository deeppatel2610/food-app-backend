const { validateUserFields } = require("../../core/utils/userFieldValidator");
const { HTTP_STATUS } = require("../../core/constants/statusCodes");

const hasUpdateOtpFields = (body) =>
  Boolean(
    body &&
      (body.otp ||
        body.old_email_otp ||
        body.oldEmailOtp ||
        body.oldOtp ||
        body.new_email_otp ||
        body.newEmailOtp),
  );

const validateProfileUpdateBody = (body) => {
  return validateUserFields(body || {}, true);
};

const validateSendUpdateOtp = (req) => validateProfileUpdateBody(req.body);

const validateUnifiedEditProfile = (req) => {
  if (hasUpdateOtpFields(req.body)) {
    return { isValid: true };
  }
  return validateProfileUpdateBody(req.body);
};

const validateVerifyUpdateOtp = (req) => {
  const body = req.body || {};
  const singleOtp = (body.otp || body.otp_code || body.otpCode || "")
    .toString()
    .trim();
  const oldEmailOtp = (
    body.old_email_otp ||
    body.oldEmailOtp ||
    body.oldOtp ||
    body.currentEmailOtp ||
    ""
  )
    .toString()
    .trim();
  const newEmailOtp = (body.new_email_otp || body.newEmailOtp || body.newOtp || "")
    .toString()
    .trim();

  if (!singleOtp && !oldEmailOtp && !newEmailOtp) {
    return {
      isValid: false,
      error: "OTP code is required to verify profile update.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  return { isValid: true };
};

module.exports = {
  hasUpdateOtpFields,
  validateProfileUpdateBody,
  validateSendUpdateOtp,
  validateUnifiedEditProfile,
  validateVerifyUpdateOtp,
};
