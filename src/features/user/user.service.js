const crypto = require("crypto");
const userRepository = require("./user.repository");
const { validateProfileUpdateBody, hasUpdateOtpFields } = require("./user.validator");
const {
  enrichUserWithBMI,
  calculateBMI,
  getBMICategory,
} = require("../../core/utils/bmi.helper");
const { generateAIBmiReport } = require("../../core/utils/gemini.service");
const {
  sendProfileUpdateOtpEmail,
  sendOldEmailChangeOtpEmail,
  sendNewEmailVerificationOtpEmail,
} = require("../../core/utils/email.service");
const ApiError = require("../../core/utils/apiError");
const {
  HTTP_STATUS,
  TOKEN_EXPIRY,
} = require("../../core/constants/statusCodes");

const getUserProfile = async (userId) => {
  const user = await userRepository.findUserById(userId);
  if (!user) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "User not found.");
  }

  enrichUserWithBMI(user);

  delete user.password;
  delete user.refresh_token;
  delete user.created_at;
  delete user.updated_at;

  return user;
};

const prepareUpdateData = async (userId, body, currentUser) => {
  const {
    first_name,
    last_name,
    username,
    email,
    age,
    weight,
    height,
    blood_group,
    health_problem,
  } = body;

  const validationResult = validateProfileUpdateBody(body);
  if (!validationResult.isValid) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, validationResult.error);
  }

  if (email && email.trim().toLowerCase() !== currentUser.email?.toLowerCase()) {
    const existingUser = await userRepository.findUserByEmailOrUsername(
      email.trim().toLowerCase(),
      "",
    );
    if (existingUser && existingUser.id !== userId) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Email is already registered by another account.",
      );
    }
  }

  if (
    username &&
    username.trim().toLowerCase() !== currentUser.username?.toLowerCase()
  ) {
    const existingUser = await userRepository.findUserByEmailOrUsername(
      "",
      username.trim(),
    );
    if (existingUser && existingUser.id !== userId) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Username is already taken.");
    }
  }

  const updateData = {};
  if (first_name !== undefined)
    updateData.first_name = first_name === "" ? null : first_name.trim();
  if (last_name !== undefined)
    updateData.last_name = last_name === "" ? null : last_name.trim();
  if (username !== undefined)
    updateData.username = username === "" ? null : username.trim();
  if (email !== undefined)
    updateData.email = email === "" ? null : email.trim().toLowerCase();
  if (age !== undefined)
    updateData.age = age === "" || age === null ? null : parseInt(age, 10);
  if (weight !== undefined)
    updateData.weight =
      weight === "" || weight === null ? null : parseFloat(weight);
  if (height !== undefined)
    updateData.height =
      height === "" || height === null ? null : parseFloat(height);
  if (blood_group !== undefined)
    updateData.blood_group = blood_group === "" ? null : blood_group.trim();
  if (health_problem !== undefined)
    updateData.health_problem =
      health_problem === "" ? null : health_problem.trim();

  if (weight !== undefined || height !== undefined) {
    const finalWeight =
      weight !== undefined ? updateData.weight : currentUser.weight;
    const finalHeight =
      height !== undefined ? updateData.height : currentUser.height;
    updateData.bmi = calculateBMI(finalWeight, finalHeight);
  }

  if (Object.keys(updateData).length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "At least one valid field must be provided to update.",
    );
  }

  return updateData;
};

const requestUserProfileUpdate = async (userId, body) => {
  const user = await userRepository.findUserById(userId);
  if (!user) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "User not found.");
  }

  const updateData = await prepareUpdateData(userId, body, user);

  const isEmailChange = !!(
    updateData.email &&
    updateData.email.toLowerCase() !== user.email?.toLowerCase()
  );
  const isProd =
    process.env.NODE_ENV === "production" ||
    process.env.RENDER === "true" ||
    Boolean(process.env.RENDER_EXTERNAL_URL);
  const isDev = process.env.NODE_ENV === "development" && !isProd;

  if (isEmailChange) {
    const oldEmail = user.email.toLowerCase().trim();
    const newEmail = updateData.email.toLowerCase().trim();

    const oldEmailOtp = crypto.randomInt(100000, 1000000).toString();
    const newEmailOtp = crypto.randomInt(100000, 1000000).toString();

    await userRepository.saveUserUpdateOtp({
      userId,
      email: newEmail,
      updateData,
      isEmailChange: true,
      oldEmail,
      newEmail,
      oldEmailOtp,
      newEmailOtp,
      expiresInMinutes: TOKEN_EXPIRY.OTP_MINUTES,
    });

    const oldSent = await sendOldEmailChangeOtpEmail(
      oldEmail,
      oldEmailOtp,
      newEmail,
      user.first_name || user.username || "User",
    );

    const newSent = await sendNewEmailVerificationOtpEmail(
      newEmail,
      newEmailOtp,
      updateData.first_name || user.first_name || user.username || "User",
    );

    if (isProd && (!oldSent || !newSent)) {
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        "Unable to send verification email right now. Please try again later.",
      );
    }

    return {
      message:
        "Email update requires dual verification. OTP codes have been sent to both your current email and your new email.",
      data: {
        requiresOtp: true,
        isEmailChange: true,
        oldEmail,
        newEmail,
        expiresInMinutes: TOKEN_EXPIRY.OTP_MINUTES,
        pendingFields: Object.keys(updateData),
        ...(isDev
          ? { devOldEmailOtp: oldEmailOtp, devNewEmailOtp: newEmailOtp }
          : {}),
      },
    };
  }

  const otpCode = crypto.randomInt(100000, 1000000).toString();
  const targetEmail = user.email.toLowerCase().trim();

  await userRepository.saveUserUpdateOtp({
    userId,
    email: targetEmail,
    otpCode,
    updateData,
    isEmailChange: false,
    expiresInMinutes: TOKEN_EXPIRY.OTP_MINUTES,
  });

  const emailSent = await sendProfileUpdateOtpEmail(
    targetEmail,
    otpCode,
    updateData.first_name || user.first_name || user.username || "User",
  );

  if (isProd && !emailSent) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      "Unable to send verification email right now. Please try again later.",
    );
  }

  return {
    message:
      "Verification code has been sent to your email. Please submit the OTP to confirm your profile update.",
    data: {
      requiresOtp: true,
      isEmailChange: false,
      email: targetEmail,
      expiresInMinutes: TOKEN_EXPIRY.OTP_MINUTES,
      pendingFields: Object.keys(updateData),
      ...(isDev ? { devOtp: otpCode } : {}),
    },
  };
};

const verifyUserProfileUpdateOtp = async (userId, body) => {
  const pendingRecord = await userRepository.findUserUpdateOtp(userId);
  if (!pendingRecord) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "No pending profile update request found. Please submit your update details first.",
    );
  }

  if (new Date() > new Date(pendingRecord.expires_at)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "The OTP code has expired. Please submit your profile update request again to get a new code.",
    );
  }

  if (pendingRecord.is_email_change) {
    const oldEmailOtp = (
      body.old_email_otp ||
      body.oldEmailOtp ||
      body.oldOtp ||
      body.currentEmailOtp ||
      ""
    )
      .toString()
      .trim();

    const newEmailOtp = (
      body.new_email_otp ||
      body.newEmailOtp ||
      body.newOtp ||
      ""
    )
      .toString()
      .trim();

    if (!oldEmailOtp || !newEmailOtp) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Changing your email address requires verifying both codes: 'old_email_otp' (sent to current email) and 'new_email_otp' (sent to new email).",
      );
    }

    if (pendingRecord.old_email_otp !== oldEmailOtp) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Invalid authorization code for your current (old) email address.",
      );
    }

    if (pendingRecord.new_email_otp !== newEmailOtp) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Invalid verification code for your new email address.",
      );
    }
  } else {
    const otp = (body.otp || body.otp_code || body.otpCode || "")
      .toString()
      .trim();

    if (!otp) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "OTP code is required to verify profile update.",
      );
    }

    if (pendingRecord.otp_code !== otp) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Invalid OTP code. Please enter the correct code sent to your email.",
      );
    }
  }

  const updateData =
    typeof pendingRecord.update_data === "string"
      ? JSON.parse(pendingRecord.update_data)
      : pendingRecord.update_data;

  const updatedUser = await userRepository.updateUser(userId, updateData);
  if (!updatedUser) {
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Failed to update user profile.",
    );
  }

  await userRepository.deleteUserUpdateOtp(userId);

  enrichUserWithBMI(updatedUser);

  delete updatedUser.password;
  delete updatedUser.refresh_token;
  delete updatedUser.created_at;
  delete updatedUser.updated_at;

  return updatedUser;
};

const editUserProfile = async (userId, body) => {
  if (hasUpdateOtpFields(body)) {
    const updatedUser = await verifyUserProfileUpdateOtp(userId, body);
    return {
      message: "User profile updated successfully.",
      data: updatedUser,
    };
  }
  return requestUserProfileUpdate(userId, body);
};

const getAIBmiReport = async (userId, { body = {}, query = {} } = {}) => {
  const user = await userRepository.findUserById(userId);
  if (!user) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "User not found.");
  }

  const { weight, height, age, blood_group, health_problem } = body || {};

  const isCustomMetric =
    weight !== undefined || height !== undefined || age !== undefined;
  const forceRefresh = query.refresh === "true" || body?.refresh === true;

  if (!isCustomMetric && !forceRefresh && user.ai_bmi_report) {
    const existingReport =
      typeof user.ai_bmi_report === "string"
        ? JSON.parse(user.ai_bmi_report)
        : user.ai_bmi_report;
    return {
      message: "AI BMI report retrieved from profile cache.",
      data: existingReport,
    };
  }

  const finalWeight =
    weight !== undefined
      ? parseFloat(weight)
      : user.weight
      ? parseFloat(user.weight)
      : null;
  const finalHeight =
    height !== undefined
      ? parseFloat(height)
      : user.height
      ? parseFloat(user.height)
      : null;
  const finalAge = age !== undefined ? parseInt(age, 10) : user.age;
  const finalBloodGroup =
    blood_group !== undefined ? blood_group : user.blood_group;
  const finalHealthProblem =
    health_problem !== undefined ? health_problem : user.health_problem;

  if (!finalWeight || !finalHeight) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Weight and height are required to generate an AI BMI report. Please update your profile with weight and height first.",
    );
  }

  const calculatedBmi = calculateBMI(finalWeight, finalHeight);
  const bmiCategory = getBMICategory(calculatedBmi);

  const userDetailsForAi = {
    first_name: user.first_name || user.username || "User",
    age: finalAge,
    weight: finalWeight,
    height: finalHeight,
    bmi: calculatedBmi,
    bmi_category: bmiCategory,
    blood_group: finalBloodGroup,
    health_problem: finalHealthProblem,
  };

  const aiReport = await generateAIBmiReport(userDetailsForAi);

  if (!isCustomMetric) {
    await userRepository.saveUserAIBmiReport(userId, aiReport);
  }

  return {
    message: "AI BMI analysis report generated successfully.",
    data: aiReport,
  };
};

module.exports = {
  getUserProfile,
  requestUserProfileUpdate,
  verifyUserProfileUpdateOtp,
  editUserProfile,
  getAIBmiReport,
};
