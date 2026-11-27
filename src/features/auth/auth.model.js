const pool = require("../../core/config/db");

/**
 * Creates the `otp_verifications` table in PostgreSQL database if it does not exist.
 */
const createOtpTable = async () => {
  const queryText = `
    CREATE TABLE IF NOT EXISTS otp_verifications (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) UNIQUE NOT NULL,
      otp_code VARCHAR(10) NOT NULL,
      user_data JSONB NOT NULL,
      expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_otp_verifications_email ON otp_verifications(email);
  `;
  try {
    await pool.query(queryText);
    console.log("OTP verifications table verified / created successfully.");
  } catch (error) {
    console.error("Error creating otp_verifications table:", error);
  }
};

module.exports = {
  createOtpTable,
};
