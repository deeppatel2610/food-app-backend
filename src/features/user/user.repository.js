const pool = require("../../core/config/db");

const findUserByEmailOrUsername = async (email, username) => {
  const query = `
    SELECT * FROM users 
    WHERE (email = $1 OR username = $2) AND is_delete = FALSE
  `;
  const result = await pool.query(query, [email, username]);
  return result.rows[0];
};

const findUserById = async (id) => {
  const query = `SELECT * FROM users WHERE id = $1 AND is_delete = FALSE`;
  const result = await pool.query(query, [id]);
  return result.rows[0];
};

const createUser = async (userData) => {
  const {
    first_name,
    last_name,
    username,
    email,
    password,
    age,
    weight,
    height,
    bmi,
    blood_group,
    health_problem,
    google_id,
    apple_id,
    facebook_id,
  } = userData;

  const query = `
    INSERT INTO users (
      first_name, last_name, username, email, password,
      age, weight, height, bmi, blood_group, health_problem,
      google_id, apple_id, facebook_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
    RETURNING id, first_name, last_name, username, email, age, weight, height, bmi, blood_group, health_problem, is_online, google_id, apple_id, facebook_id, created_at;
  `;

  const values = [
    first_name || null,
    last_name || null,
    username || null,
    email,
    password || null,
    age || null,
    weight || null,
    height || null,
    bmi || null,
    blood_group || null,
    health_problem || null,
    google_id || null,
    apple_id || null,
    facebook_id || null,
  ];

  const result = await pool.query(query, values);
  return result.rows[0];
};

const findUserByGoogleId = async (googleId) => {
  const query = `SELECT * FROM users WHERE google_id = $1 AND is_delete = FALSE`;
  const result = await pool.query(query, [googleId]);
  return result.rows[0];
};

const findUserByAppleId = async (appleId) => {
  const query = `SELECT * FROM users WHERE apple_id = $1 AND is_delete = FALSE`;
  const result = await pool.query(query, [appleId]);
  return result.rows[0];
};

const findUserByFacebookId = async (facebookId) => {
  const query = `SELECT * FROM users WHERE facebook_id = $1 AND is_delete = FALSE`;
  const result = await pool.query(query, [facebookId]);
  return result.rows[0];
};

const findUserByEmail = async (email) => {
  const query = `SELECT * FROM users WHERE email = $1 AND is_delete = FALSE`;
  const result = await pool.query(query, [email]);
  return result.rows[0];
};

const linkGoogleId = async (userId, googleId) => {
  const query = `
    UPDATE users 
    SET google_id = $1, updated_at = CURRENT_TIMESTAMP
    WHERE id = $2 AND is_delete = FALSE
    RETURNING id, username, email, google_id, created_at;
  `;
  const result = await pool.query(query, [googleId, userId]);
  return result.rows[0];
};

const updateUserLoginStatus = async (userId, refreshToken, isOnline) => {
  const query = `
    UPDATE users 
    SET refresh_token = $1, is_online = $2, updated_at = CURRENT_TIMESTAMP
    WHERE id = $3
    RETURNING id, username, email, is_online;
  `;
  const result = await pool.query(query, [refreshToken, isOnline, userId]);
  return result.rows[0];
};

const updateUser = async (id, updateData) => {
  const fields = [];
  const values = [];
  let index = 1;

  for (const [key, value] of Object.entries(updateData)) {
    fields.push(`${key} = $${index}`);
    values.push(value);
    index++;
  }

  if (fields.length === 0) return null;

  values.push(id);
  const query = `
    UPDATE users 
    SET ${fields.join(", ")}, updated_at = CURRENT_TIMESTAMP
    WHERE id = $${index} AND is_delete = FALSE
    RETURNING id, first_name, last_name, username, email, age, weight, height, bmi, blood_group, health_problem, is_online, created_at, updated_at;
  `;

  const result = await pool.query(query, values);
  return result.rows[0];
};

const updateUserPassword = async (userId, hashedPassword) => {
  const query = `
    UPDATE users 
    SET password = $1, refresh_token = null, updated_at = CURRENT_TIMESTAMP
    WHERE id = $2 AND is_delete = FALSE
    RETURNING id, username, email;
  `;
  const result = await pool.query(query, [hashedPassword, userId]);
  return result.rows[0];
};

const saveUserAIBmiReport = async (userId, aiBmiReport) => {
  const query = `
    UPDATE users 
    SET ai_bmi_report = $1, updated_at = CURRENT_TIMESTAMP
    WHERE id = $2 AND is_delete = FALSE
    RETURNING id, first_name, last_name, username, email, bmi, ai_bmi_report;
  `;
  const result = await pool.query(query, [JSON.stringify(aiBmiReport), userId]);
  return result.rows[0];
};

const saveUserUpdateOtp = async ({
  userId,
  email,
  otpCode = "",
  updateData,
  isEmailChange = false,
  oldEmail = null,
  newEmail = null,
  oldEmailOtp = null,
  newEmailOtp = null,
  expiresInMinutes = 10,
}) => {
  const query = `
    INSERT INTO user_update_otps (
      user_id, email, otp_code, update_data, is_email_change,
      old_email, new_email, old_email_otp, new_email_otp, expires_at, created_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW() + ($10 || ' minutes')::INTERVAL, NOW())
    ON CONFLICT (user_id)
    DO UPDATE SET
      email = EXCLUDED.email,
      otp_code = EXCLUDED.otp_code,
      update_data = EXCLUDED.update_data,
      is_email_change = EXCLUDED.is_email_change,
      old_email = EXCLUDED.old_email,
      new_email = EXCLUDED.new_email,
      old_email_otp = EXCLUDED.old_email_otp,
      new_email_otp = EXCLUDED.new_email_otp,
      expires_at = EXCLUDED.expires_at,
      created_at = NOW()
    RETURNING id, user_id, email, otp_code, is_email_change, old_email, new_email, old_email_otp, new_email_otp, update_data, expires_at, created_at;
  `;
  const values = [
    userId,
    email.toLowerCase().trim(),
    otpCode || oldEmailOtp || "",
    JSON.stringify(updateData),
    isEmailChange,
    oldEmail ? oldEmail.toLowerCase().trim() : null,
    newEmail ? newEmail.toLowerCase().trim() : null,
    oldEmailOtp,
    newEmailOtp,
    expiresInMinutes,
  ];
  const result = await pool.query(query, values);
  return result.rows[0];
};

const findUserUpdateOtp = async (userId) => {
  const query = `SELECT * FROM user_update_otps WHERE user_id = $1;`;
  const result = await pool.query(query, [userId]);
  return result.rows[0];
};

const deleteUserUpdateOtp = async (userId) => {
  const query = `DELETE FROM user_update_otps WHERE user_id = $1;`;
  const result = await pool.query(query, [userId]);
  return result.rowCount;
};

module.exports = {
  findUserByEmailOrUsername,
  findUserById,
  createUser,
  updateUserLoginStatus,
  updateUser,
  updateUserPassword,
  findUserByGoogleId,
  findUserByAppleId,
  findUserByFacebookId,
  findUserByEmail,
  linkGoogleId,
  saveUserAIBmiReport,
  saveUserUpdateOtp,
  findUserUpdateOtp,
  deleteUserUpdateOtp,
};
