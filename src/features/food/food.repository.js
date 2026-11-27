const pool = require("../../core/config/db");

const saveFoodAnalysis = async (userId, analysisData, isEat = false) => {
  const query = `
    INSERT INTO food_analyses (
      user_id, is_food, food_name, brand, is_packaged,
      ingredients, oil_used, nutrition, verdict, is_eat
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *;
  `;
  const values = [
    userId,
    analysisData.is_food,
    analysisData.food_name || null,
    analysisData.brand || null,
    analysisData.is_packaged ?? null,
    analysisData.ingredients ? JSON.stringify(analysisData.ingredients) : null,
    analysisData.oil_used || null,
    analysisData.nutrition ? JSON.stringify(analysisData.nutrition) : null,
    analysisData.verdict ? JSON.stringify(analysisData.verdict) : null,
    isEat,
  ];

  const result = await pool.query(query, values);
  return result.rows[0];
};

const getFoodAnalysisHistoryByUserId = async (userId, filters = {}) => {
  let query = `
    SELECT * FROM food_analyses 
    WHERE user_id = $1
  `;
  const values = [userId];
  let paramIndex = 2;

  if (
    filters.isEat !== undefined &&
    filters.isEat !== "all" &&
    filters.isEat !== ""
  ) {
    const isEatBool = filters.isEat === true || filters.isEat === "true";
    query += ` AND is_eat = $${paramIndex}`;
    values.push(isEatBool);
    paramIndex++;
  }

  if (filters.date) {
    query += ` AND (created_at AT TIME ZONE 'UTC')::date = $${paramIndex}`;
    values.push(filters.date);
    paramIndex++;
  }

  query += ` ORDER BY created_at DESC;`;

  const result = await pool.query(query, values);
  return result.rows;
};

const updateFoodAnalysisIsEat = async (id, userId, isEat) => {
  const query = `
    UPDATE food_analyses 
    SET is_eat = $1 
    WHERE id = $2 AND user_id = $3 
    RETURNING *;
  `;
  const result = await pool.query(query, [isEat, id, userId]);
  return result.rows[0];
};

const getFoodAnalysisById = async (id, userId) => {
  const query = `
    SELECT * FROM food_analyses 
    WHERE id = $1 AND user_id = $2;
  `;
  const result = await pool.query(query, [id, userId]);
  return result.rows[0];
};

module.exports = {
  saveFoodAnalysis,
  getFoodAnalysisHistoryByUserId,
  updateFoodAnalysisIsEat,
  getFoodAnalysisById,
};
