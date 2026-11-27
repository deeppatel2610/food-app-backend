const pool = require("../../core/config/db");

/**
 * Creates the `users` table in PostgreSQL database if it does not exist.
 */
const createUserTable = async () => {
  const queryText = `
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      first_name VARCHAR(100),
      last_name VARCHAR(100),
      username VARCHAR(100) UNIQUE,
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255),
      age INT,
      weight DECIMAL(5,2),
      height DECIMAL(5,2),
      bmi DECIMAL(5,2),
      blood_group VARCHAR(10),
      health_problem TEXT,
      refresh_token TEXT,
      is_online BOOLEAN DEFAULT FALSE,
      is_delete BOOLEAN DEFAULT FALSE,
      google_id VARCHAR(255) UNIQUE,
      apple_id VARCHAR(255) UNIQUE,
      facebook_id VARCHAR(255) UNIQUE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `;
  try {
    await pool.query(queryText);

    try {
      await pool.query("ALTER TABLE users ALTER COLUMN password DROP NOT NULL;");
      await pool.query("ALTER TABLE users ALTER COLUMN username DROP NOT NULL;");
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255) UNIQUE;");
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS apple_id VARCHAR(255) UNIQUE;");
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS facebook_id VARCHAR(255) UNIQUE;");
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_bmi_report JSONB;");
    } catch (migError) {
      console.warn("Non-blocking DB migration warning:", migError.message);
    }

    console.log("Users table verified / created successfully.");
  } catch (error) {
    console.error("Error creating users table:", error);
  }
};

/**
 * Creates the `user_update_otps` table in PostgreSQL database if it does not exist.
 */
const createUserUpdateOtpTable = async () => {
  const queryText = `
    CREATE TABLE IF NOT EXISTS user_update_otps (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email VARCHAR(255) NOT NULL,
      otp_code VARCHAR(10) NOT NULL,
      update_data JSONB NOT NULL,
      expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT unique_user_update_otp UNIQUE (user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_user_update_otps_user_id ON user_update_otps(user_id);
  `;
  try {
    await pool.query(queryText);

    try {
      await pool.query("ALTER TABLE user_update_otps ADD COLUMN IF NOT EXISTS old_email VARCHAR(255);");
      await pool.query("ALTER TABLE user_update_otps ADD COLUMN IF NOT EXISTS new_email VARCHAR(255);");
      await pool.query("ALTER TABLE user_update_otps ADD COLUMN IF NOT EXISTS old_email_otp VARCHAR(10);");
      await pool.query("ALTER TABLE user_update_otps ADD COLUMN IF NOT EXISTS new_email_otp VARCHAR(10);");
      await pool.query("ALTER TABLE user_update_otps ADD COLUMN IF NOT EXISTS is_email_change BOOLEAN DEFAULT FALSE;");
    } catch (migErr) {
      console.warn("user_update_otps column migration notice:", migErr.message);
    }

    console.log("User update OTPs table verified / created successfully.");
  } catch (error) {
    console.error("Error creating user_update_otps table:", error);
  }
};

module.exports = {
  createUserTable,
  createUserUpdateOtpTable,
};
