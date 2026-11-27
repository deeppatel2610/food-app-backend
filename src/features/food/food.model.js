const pool = require("../../core/config/db");

/**
 * Creates the `food_analyses` table in PostgreSQL database if it does not exist.
 */
const createFoodAnalysisTable = async () => {
  const createQuery = `
    CREATE TABLE IF NOT EXISTS food_analyses (
      id SERIAL PRIMARY KEY,
      user_id INT REFERENCES users(id) ON DELETE CASCADE,
      is_food BOOLEAN,
      food_name VARCHAR(255),
      brand VARCHAR(255),
      is_packaged BOOLEAN,
      ingredients JSONB,
      oil_used VARCHAR(255),
      nutrition JSONB,
      verdict JSONB,
      is_eat BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `;
  const alterQuery = `
    ALTER TABLE food_analyses ADD COLUMN IF NOT EXISTS is_eat BOOLEAN DEFAULT FALSE;
  `;
  const indexQuery = `
    CREATE INDEX IF NOT EXISTS idx_food_analyses_user_id ON food_analyses(user_id);
  `;
  try {
    await pool.query(createQuery);
    await pool.query(alterQuery);
    await pool.query(indexQuery);
    console.log("Food analyses table verified / created successfully.");
  } catch (error) {
    console.error("Error creating/altering food_analyses table:", error);
  }
};

module.exports = {
  createFoodAnalysisTable,
};
