const pool = require("../../core/config/db");
const userRepository = require("../user/user.repository");

const saveOtpVerification = async (
  email,
  otpCode,
  userData,
  expiresInMinutes = 10,
) => {
  const query = `
    INSERT INTO otp_verifications (email, otp_code, user_data, expires_at, created_at)
    VALUES ($1, $2, $3, NOW() + ($4 || ' minutes')::INTERVAL, NOW())
    ON CONFLICT (email)
    DO UPDATE SET
      otp_code = EXCLUDED.otp_code,
      user_data = EXCLUDED.user_data,
      expires_at = EXCLUDED.expires_at,
      created_at = NOW()
    RETURNING id, email, otp_code, expires_at, created_at;
  `;
  const values = [
    email.toLowerCase().trim(),
    otpCode,
    JSON.stringify(userData),
    expiresInMinutes,
  ];
  const result = await pool.query(query, values);
  return result.rows[0];
};

const findOtpByEmail = async (email) => {
  const query = `
    SELECT * FROM otp_verifications 
    WHERE LOWER(email) = LOWER($1);
  `;
  const result = await pool.query(query, [email.trim()]);
  return result.rows[0];
};

const updateOtpCode = async (email, newOtpCode, expiresInMinutes = 10) => {
  const query = `
    UPDATE otp_verifications
    SET otp_code = $2,
        expires_at = NOW() + ($3 || ' minutes')::INTERVAL,
        created_at = NOW()
    WHERE LOWER(email) = LOWER($1)
    RETURNING id, email, otp_code, user_data, expires_at;
  `;
  const values = [email.toLowerCase().trim(), newOtpCode, expiresInMinutes];
  const result = await pool.query(query, values);
  return result.rows[0];
};

const deleteOtpByEmail = async (email) => {
  const query = `DELETE FROM otp_verifications WHERE LOWER(email) = LOWER($1);`;
  const result = await pool.query(query, [email.trim()]);
  return result.rowCount;
};

const cleanupExpiredOtps = async () => {
  const query = `DELETE FROM otp_verifications WHERE expires_at < NOW();`;
  const result = await pool.query(query);
  return result.rowCount;
};

module.exports = {
  saveOtpVerification,
  findOtpByEmail,
  updateOtpCode,
  deleteOtpByEmail,
  cleanupExpiredOtps,
  findUserByEmailOrUsername: userRepository.findUserByEmailOrUsername,
  findUserById: userRepository.findUserById,
  findUserByEmail: userRepository.findUserByEmail,
  findUserByGoogleId: userRepository.findUserByGoogleId,
  createUser: userRepository.createUser,
  linkGoogleId: userRepository.linkGoogleId,
  updateUserLoginStatus: userRepository.updateUserLoginStatus,
  updateUserPassword: userRepository.updateUserPassword,
};
