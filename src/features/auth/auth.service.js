const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const env = require("../../core/config/env");
const ApiError = require("../../core/utils/apiError");
const {
  HTTP_STATUS,
  TOKEN_EXPIRY,
} = require("../../core/constants/statusCodes");
const { calculateBMI, enrichUserWithBMI } = require("../../core/utils/bmi.helper");
const {
  sendPasswordResetEmail,
  sendOtpEmail,
} = require("../../core/utils/email.service");
const { verifyGoogleIdToken } = require("./googleAuth.helper");
const authRepository = require("./auth.repository");
const {
  validateRegister,
  validateVerifyOtp,
  validateResendOtp,
  validateLogin,
  validateRefresh,
  validateForgotPassword,
  validateResetPassword,
  validateGoogleAuth,
} = require("./auth.validator");

const assertValidation = (validatorFn, payload) => {
  const result = validatorFn({ body: payload });
  if (result && result.isValid === false) {
    throw new ApiError(
      result.statusCode || HTTP_STATUS.BAD_REQUEST,
      result.error,
    );
  }
};

const isCloudProduction = () =>
  env.IS_PRODUCTION ||
  process.env.NODE_ENV === "production" ||
  process.env.RENDER === "true" ||
  Boolean(process.env.RENDER_EXTERNAL_URL);

const getJwtSecretOrThrow = () => {
  const jwtSecret = env.JWT;
  if (!jwtSecret) {
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Internal server configuration error. JWT key missing.",
    );
  }
  return jwtSecret;
};

const issueAuthTokens = (user, jwtSecret) => {
  const accessToken = jwt.sign(
    { userId: user.id, username: user.username, email: user.email },
    jwtSecret,
    { expiresIn: TOKEN_EXPIRY.ACCESS_TOKEN },
  );

  const refreshToken = jwt.sign({ userId: user.id }, jwtSecret, {
    expiresIn: TOKEN_EXPIRY.REFRESH_TOKEN,
  });

  return { accessToken, refreshToken };
};

const register = async (body) => {
  assertValidation(validateRegister, body);

  const {
    first_name,
    last_name,
    username,
    email,
    password,
    age,
    weight,
    height,
    blood_group,
    health_problem,
  } = body;

  const cleanEmail = email.trim().toLowerCase();
  const cleanUsername = username ? username.trim() : null;

  const existingUser = await authRepository.findUserByEmailOrUsername(
    cleanEmail,
    cleanUsername,
  );
  if (existingUser) {
    if (existingUser.email?.toLowerCase() === cleanEmail) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Email is already registered.",
      );
    }
    if (
      existingUser.username &&
      cleanUsername &&
      existingUser.username.toLowerCase() === cleanUsername.toLowerCase()
    ) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Username is already taken.",
      );
    }
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const bmi = calculateBMI(weight, height);

  const pendingUserData = {
    first_name: first_name || null,
    last_name: last_name || null,
    username: cleanUsername,
    email: cleanEmail,
    password: hashedPassword,
    age: age !== undefined ? age : null,
    weight: weight !== undefined ? weight : null,
    height: height !== undefined ? height : null,
    bmi: bmi || null,
    blood_group: blood_group || null,
    health_problem: health_problem || null,
  };

  const otpCode = crypto.randomInt(100000, 1000000).toString();

  await authRepository.saveOtpVerification(
    cleanEmail,
    otpCode,
    pendingUserData,
    TOKEN_EXPIRY.OTP_MINUTES,
  );

  const emailSent = await sendOtpEmail(
    cleanEmail,
    otpCode,
    first_name || cleanUsername || "User",
  );
  const isProd = isCloudProduction();
  if (isProd && !emailSent) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      "Unable to send verification email right now. Please try again later.",
    );
  }

  const isDev = process.env.NODE_ENV === "development" && !isProd;
  return {
    email: cleanEmail,
    expiresInMinutes: TOKEN_EXPIRY.OTP_MINUTES,
    ...(isDev ? { devOtp: otpCode } : {}),
  };
};

const verifyOtp = async (body) => {
  assertValidation(validateVerifyOtp, body);

  const { email, otp } = body;
  const cleanEmail = email.trim().toLowerCase();
  const cleanOtp = String(otp).trim();

  const otpRecord = await authRepository.findOtpByEmail(cleanEmail);
  if (!otpRecord) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "No pending registration found for this email. Please submit your registration details first.",
    );
  }

  if (new Date() > new Date(otpRecord.expires_at)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "The OTP code has expired. Please request a new code using the resend option.",
    );
  }

  if (otpRecord.otp_code !== cleanOtp) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Invalid verification code. Please check your code and try again.",
    );
  }

  const userData =
    typeof otpRecord.user_data === "string"
      ? JSON.parse(otpRecord.user_data)
      : otpRecord.user_data;

  const existingUser = await authRepository.findUserByEmailOrUsername(
    userData.email,
    userData.username,
  );
  if (existingUser) {
    await authRepository.deleteOtpByEmail(cleanEmail);
    if (existingUser.email?.toLowerCase() === cleanEmail) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Email is already registered.",
      );
    }
    if (
      existingUser.username &&
      userData.username &&
      existingUser.username.toLowerCase() === userData.username.toLowerCase()
    ) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Username is already taken.",
      );
    }
  }

  const newUser = await authRepository.createUser(userData);
  await authRepository.deleteOtpByEmail(cleanEmail);

  const jwtSecret = getJwtSecretOrThrow();
  const { accessToken, refreshToken } = issueAuthTokens(newUser, jwtSecret);

  await authRepository.updateUserLoginStatus(newUser.id, refreshToken, true);
  enrichUserWithBMI(newUser);

  return {
    userId: newUser.id,
    user: newUser,
    accessToken,
    refreshToken,
  };
};

const resendOtp = async (body) => {
  assertValidation(validateResendOtp, body);

  const cleanEmail = body.email.trim().toLowerCase();

  const otpRecord = await authRepository.findOtpByEmail(cleanEmail);
  if (!otpRecord) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "No pending registration found for this email. Please submit your registration details first.",
    );
  }

  const userData =
    typeof otpRecord.user_data === "string"
      ? JSON.parse(otpRecord.user_data)
      : otpRecord.user_data;

  const newOtp = crypto.randomInt(100000, 1000000).toString();

  await authRepository.updateOtpCode(
    cleanEmail,
    newOtp,
    TOKEN_EXPIRY.OTP_MINUTES,
  );

  const emailSent = await sendOtpEmail(
    cleanEmail,
    newOtp,
    userData.first_name || userData.username || "User",
  );
  const isProd = isCloudProduction();
  if (isProd && !emailSent) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      "Unable to send verification email right now. Please try again later.",
    );
  }

  const isDev = process.env.NODE_ENV === "development" && !isProd;
  return {
    email: cleanEmail,
    expiresInMinutes: TOKEN_EXPIRY.OTP_MINUTES,
    ...(isDev ? { devOtp: newOtp } : {}),
  };
};

const login = async (body) => {
  assertValidation(validateLogin, body);

  const { identifier, email, username, password } = body;
  const userIdentifier = identifier || email || username;

  const user = await authRepository.findUserByEmailOrUsername(
    userIdentifier,
    userIdentifier,
  );
  if (!user) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      "Invalid email/username or password.",
    );
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      "Invalid email/username or password.",
    );
  }

  const jwtSecret = getJwtSecretOrThrow();
  const { accessToken, refreshToken } = issueAuthTokens(user, jwtSecret);

  await authRepository.updateUserLoginStatus(user.id, refreshToken, true);

  return {
    userId: user.id,
    accessToken,
    refreshToken,
  };
};

const refresh = async (body) => {
  assertValidation(validateRefresh, body);

  const { refreshToken } = body;
  const jwtSecret = getJwtSecretOrThrow();

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, jwtSecret);
  } catch (err) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      "Invalid or expired refresh token.",
    );
  }

  const user = await authRepository.findUserById(decoded.userId);
  if (!user || user.refresh_token !== refreshToken) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      "Invalid or revoked refresh token.",
    );
  }

  const newAccessToken = jwt.sign(
    { userId: user.id, username: user.username, email: user.email },
    jwtSecret,
    { expiresIn: TOKEN_EXPIRY.ACCESS_TOKEN },
  );

  return {
    accessToken: newAccessToken,
  };
};

const forgotPassword = async (body) => {
  assertValidation(validateForgotPassword, body);

  const cleanEmail = body.email.trim().toLowerCase();

  const user = await authRepository.findUserByEmailOrUsername(cleanEmail, "");
  if (!user) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "User with this email does not exist.",
    );
  }

  const resetCode = crypto.randomInt(100000, 1000000).toString();
  const jwtSecret = getJwtSecretOrThrow();
  const secret = jwtSecret + user.password;

  const resetToken = jwt.sign(
    { userId: user.id, email: user.email, resetCode },
    secret,
    { expiresIn: TOKEN_EXPIRY.PASSWORD_RESET_TOKEN },
  );

  await authRepository.saveOtpVerification(
    cleanEmail,
    resetCode,
    { type: "password_reset", userId: user.id },
    TOKEN_EXPIRY.PASSWORD_RESET_OTP_MINUTES,
  );

  const baseUrl =
    env.PUBLIC_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    `http://${env.HOST || "localhost"}:${env.PORT || 3001}`;
  const resetLink = `${baseUrl.replace(/\/+$/, "")}/api/auth/reset-password?token=${resetToken}&email=${encodeURIComponent(cleanEmail)}`;

  const emailSent = await sendPasswordResetEmail(
    user.email,
    resetLink,
    user.first_name || user.username || "User",
    resetCode,
  );
  const isProd = isCloudProduction();
  if (isProd && !emailSent) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      "Unable to send password reset email right now. Please try again later.",
    );
  }

  const isDev = env.NODE_ENV !== "production" && !isProd;
  return {
    email: cleanEmail,
    expiresInMinutes: TOKEN_EXPIRY.PASSWORD_RESET_OTP_MINUTES,
    ...(isDev ? { devResetCode: resetCode, resetToken, resetLink } : {}),
  };
};

const resetPassword = async (body) => {
  assertValidation(validateResetPassword, body);

  const { token, otp, code, email, password } = body;
  const resetIdentifier = token || otp || code;
  const cleanIdentifier = String(resetIdentifier).trim();

  let user = null;

  if (/^\d{6}$/.test(cleanIdentifier)) {
    const cleanEmail = email.trim().toLowerCase();
    const otpRecord = await authRepository.findOtpByEmail(cleanEmail);
    if (!otpRecord) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Invalid or expired password reset code. Please request a new code.",
      );
    }
    if (new Date() > new Date(otpRecord.expires_at)) {
      await authRepository.deleteOtpByEmail(cleanEmail);
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "The reset code has expired. Please request a new code.",
      );
    }
    if (otpRecord.otp_code !== cleanIdentifier) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Invalid password reset code. Please check and try again.",
      );
    }

    const userData =
      typeof otpRecord.user_data === "string"
        ? JSON.parse(otpRecord.user_data)
        : otpRecord.user_data;
    user = await authRepository.findUserById(userData.userId);
    if (!user) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "User not found.");
    }
    await authRepository.deleteOtpByEmail(cleanEmail);
  } else {
    let decoded;
    try {
      decoded = jwt.decode(cleanIdentifier);
      if (!decoded || !decoded.userId) {
        throw new ApiError(
          HTTP_STATUS.BAD_REQUEST,
          "Invalid password reset token format.",
        );
      }
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Invalid password reset token format.",
      );
    }

    user = await authRepository.findUserById(decoded.userId);
    if (!user) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "User not found.");
    }

    const jwtSecret = getJwtSecretOrThrow();
    const secret = jwtSecret + user.password;

    try {
      jwt.verify(cleanIdentifier, secret);
    } catch (err) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Invalid or expired password reset token.",
      );
    }
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  await authRepository.updateUserPassword(user.id, hashedPassword);

  const jwtSecret = getJwtSecretOrThrow();
  const { accessToken, refreshToken } = issueAuthTokens(user, jwtSecret);

  await authRepository.updateUserLoginStatus(user.id, refreshToken, true);

  const updatedUser = await authRepository.findUserById(user.id);
  enrichUserWithBMI(updatedUser);

  return {
    userId: user.id,
    user: updatedUser,
    accessToken,
    refreshToken,
  };
};

const googleAuth = async (body) => {
  assertValidation(validateGoogleAuth, body);

  const {
    idToken,
    googleId,
    email,
    firstName,
    lastName,
    bypassVerification,
  } = body;

  let googleUser = null;

  if (bypassVerification && env.NODE_ENV !== "production") {
    googleUser = {
      googleId,
      email,
      firstName: firstName || "",
      lastName: lastName || "",
      picture: null,
    };
  } else {
    try {
      googleUser = await verifyGoogleIdToken(idToken);
    } catch (err) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, err.message);
    }
  }

  let user = await authRepository.findUserByGoogleId(googleUser.googleId);

  if (!user) {
    const existingUser = await authRepository.findUserByEmail(googleUser.email);
    if (existingUser) {
      user = await authRepository.linkGoogleId(
        existingUser.id,
        googleUser.googleId,
      );
    } else {
      user = await authRepository.createUser({
        first_name: googleUser.firstName,
        last_name: googleUser.lastName,
        email: googleUser.email,
        google_id: googleUser.googleId,
      });
    }
  }

  const jwtSecret = getJwtSecretOrThrow();
  const { accessToken, refreshToken } = issueAuthTokens(user, jwtSecret);

  await authRepository.updateUserLoginStatus(user.id, refreshToken, true);

  return {
    userId: user.id,
    accessToken,
    refreshToken,
    isNewUser:
      !user.created_at ||
      Date.now() - new Date(user.created_at).getTime() < 10000,
  };
};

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
