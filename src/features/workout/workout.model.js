const pool = require("../../core/config/db");

/**
 * Creates workout database tables (workout_types, workouts, workout_locations) if they do not exist
 * and seeds initial default workout types.
 */
const createWorkoutTables = async () => {
  const createTypesTable = `
    CREATE TABLE IF NOT EXISTS workout_types (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) UNIQUE NOT NULL,
      category VARCHAR(100) NOT NULL,
      icon_url VARCHAR(255),
      is_gps_enabled BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const createWorkoutsTable = `
    CREATE TABLE IF NOT EXISTS workouts (
      id SERIAL PRIMARY KEY,
      user_id INT REFERENCES users(id) ON DELETE CASCADE,
      workout_type_id INT REFERENCES workout_types(id) ON DELETE CASCADE,
      status VARCHAR(50) DEFAULT 'in_progress',
      start_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      end_time TIMESTAMP WITH TIME ZONE,
      duration_seconds INT DEFAULT 0,
      distance_meters DECIMAL(10, 2) DEFAULT 0,
      calories_burned DECIMAL(10, 2) DEFAULT 0,
      elevation_gain_meters DECIMAL(10, 2) DEFAULT 0,
      average_speed_mps DECIMAL(10, 2) DEFAULT 0,
      average_pace_sec_per_km INT DEFAULT 0,
      notes TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const createLocationsTable = `
    CREATE TABLE IF NOT EXISTS workout_locations (
      id SERIAL PRIMARY KEY,
      workout_id INT REFERENCES workouts(id) ON DELETE CASCADE,
      latitude DECIMAL(10, 8) NOT NULL,
      longitude DECIMAL(11, 8) NOT NULL,
      altitude DECIMAL(8, 2),
      speed DECIMAL(6, 2) DEFAULT 0,
      accuracy DECIMAL(6, 2),
      timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const createIndexes = `
    CREATE INDEX IF NOT EXISTS idx_workouts_user_id ON workouts(user_id);
    CREATE INDEX IF NOT EXISTS idx_workouts_status ON workouts(status);
    CREATE INDEX IF NOT EXISTS idx_workout_locations_workout_id ON workout_locations(workout_id);
  `;

  try {
    await pool.query(createTypesTable);
    await pool.query(createWorkoutsTable);
    await pool.query(createLocationsTable);
    await pool.query(createIndexes);

    const checkCount = await pool.query("SELECT COUNT(*) FROM workout_types;");
    if (parseInt(checkCount.rows[0].count, 10) === 0) {
      const seedTypes = `
        INSERT INTO workout_types (name, category, icon_url, is_gps_enabled) VALUES
        ('Running', 'Cardio', '/uploads/icons/running.png', true),
        ('Cycling', 'Cardio', '/uploads/icons/cycling.png', true),
        ('Walking', 'Cardio', '/uploads/icons/walking.png', true),
        ('Gym', 'Strength', '/uploads/icons/gym.png', false),
        ('Yoga', 'Flexibility', '/uploads/icons/yoga.png', false),
        ('Treadmill', 'Cardio', '/uploads/icons/treadmill.png', false),
        ('Swimming', 'Cardio', '/uploads/icons/swimming.png', false),
        ('Hiking', 'Outdoor', '/uploads/icons/hiking.png', true),
        ('Jump Rope', 'Cardio', '/uploads/icons/jump_rope.png', false),
        ('Strength Training', 'Strength', '/uploads/icons/strength_training.png', false),
        ('HIIT', 'Cardio', '/uploads/icons/hiit.png', false),
        ('Rowing', 'Cardio', '/uploads/icons/rowing.png', false),
        ('Elliptical', 'Cardio', '/uploads/icons/elliptical.png', false),
        ('Stair Climbing', 'Cardio', '/uploads/icons/stair_climbing.png', false),
        ('Custom Workout', 'Other', '/uploads/icons/custom_workout.png', false);
      `;
      await pool.query(seedTypes);
      console.log("Pre-seeded default workout types into PostgreSQL.");
    }
    console.log("Workout tables verified / created successfully.");
  } catch (error) {
    console.error("Error creating workout tables:", error);
  }
};

module.exports = {
  createWorkoutTables,
};
