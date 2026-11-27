const pool = require("../../core/config/db");

const getWorkoutTypes = async () => {
  const query = `
    SELECT id, name, category, icon_url, is_gps_enabled, created_at 
    FROM workout_types 
    ORDER BY id;
  `;
  const result = await pool.query(query);
  return result.rows;
};

const getWorkoutTypeById = async (id) => {
  const query = `
    SELECT id, name, category, icon_url, is_gps_enabled 
    FROM workout_types 
    WHERE id = $1;
  `;
  const result = await pool.query(query, [id]);
  return result.rows[0];
};

const getWorkoutById = async (workoutId) => {
  const query = `
    SELECT 
      w.*,
      wt.name AS workout_type_name,
      wt.category AS workout_type_category,
      wt.icon_url AS workout_type_icon_url,
      wt.is_gps_enabled
    FROM workouts w
    JOIN workout_types wt ON w.workout_type_id = wt.id
    WHERE w.id = $1;
  `;
  const result = await pool.query(query, [workoutId]);
  return result.rows[0];
};

const createWorkout = async ({
  userId,
  workoutTypeId,
  status = "in_progress",
  startTime,
}) => {
  const query = `
    WITH inserted AS (
      INSERT INTO workouts (user_id, workout_type_id, status, start_time)
      VALUES ($1, $2, $3, COALESCE($4, NOW()))
      RETURNING *
    )
    SELECT 
      w.id,
      w.user_id,
      w.workout_type_id,
      w.status,
      w.start_time,
      w.created_at,
      wt.name AS workout_type_name,
      wt.category AS workout_type_category,
      wt.icon_url AS workout_type_icon_url,
      wt.is_gps_enabled
    FROM inserted w
    JOIN workout_types wt ON w.workout_type_id = wt.id;
  `;
  const values = [userId, workoutTypeId, status, startTime || null];
  const result = await pool.query(query, values);
  return result.rows[0];
};

const saveWorkoutLocations = async (workoutId, locations) => {
  if (!locations || !Array.isArray(locations) || locations.length === 0) {
    return true;
  }
  const values = [];
  const valueStrings = locations
    .map((loc, idx) => {
      const base = idx * 7;
      values.push(
        workoutId,
        loc.latitude ?? loc.lat,
        loc.longitude ?? loc.lng,
        loc.altitude ?? null,
        loc.speed ?? 0,
        loc.accuracy ?? null,
        loc.timestamp || new Date(),
      );
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7})`;
    })
    .join(", ");
  const query = `
    INSERT INTO workout_locations (workout_id, latitude, longitude, altitude, speed, accuracy, timestamp)
    VALUES ${valueStrings};
  `;
  await pool.query(query, values);
  return true;
};

const getLocationsByWorkoutId = async (workoutId) => {
  const query = `
    SELECT id, workout_id, latitude, longitude, altitude, speed, accuracy, timestamp
    FROM workout_locations
    WHERE workout_id = $1
    ORDER BY timestamp ASC;
  `;
  const result = await pool.query(query, [workoutId]);
  return result.rows;
};

const finishWorkout = async (workoutId, finishData = {}) => {
  const {
    status = finishData.status || "completed",
    endTime = finishData.endTime || finishData.end_time || null,
    durationSeconds = finishData.durationSeconds ||
      finishData.duration_seconds ||
      0,
    distanceMeters = finishData.distanceMeters ||
      finishData.distance_meters ||
      0,
    caloriesBurned = finishData.caloriesBurned ||
      finishData.calories_burned ||
      0,
    elevationGainMeters = finishData.elevationGainMeters ||
      finishData.elevation_gain_meters ||
      0,
    averageSpeedMps = finishData.averageSpeedMps ||
      finishData.average_speed_mps ||
      0,
    averagePaceSecPerKm = finishData.averagePaceSecPerKm ||
      finishData.average_pace_sec_per_km ||
      0,
    notes = finishData.notes || null,
  } = finishData;

  const query = `
    WITH updated AS (
      UPDATE workouts
      SET status = $2,
          end_time = COALESCE($3, NOW()),
          duration_seconds = COALESCE($4, duration_seconds),
          distance_meters = COALESCE($5, distance_meters),
          calories_burned = COALESCE($6, calories_burned),
          elevation_gain_meters = COALESCE($7, elevation_gain_meters),
          average_speed_mps = COALESCE($8, average_speed_mps),
          average_pace_sec_per_km = COALESCE($9, average_pace_sec_per_km),
          notes = COALESCE($10, notes)
      WHERE id = $1
      RETURNING *
    )
    SELECT 
      w.*,
      wt.name AS workout_type_name,
      wt.category AS workout_type_category,
      wt.icon_url AS workout_type_icon_url,
      wt.is_gps_enabled
    FROM updated w
    JOIN workout_types wt ON w.workout_type_id = wt.id;
  `;
  const values = [
    workoutId,
    status || "completed",
    endTime || null,
    durationSeconds || 0,
    distanceMeters || 0,
    caloriesBurned || 0,
    elevationGainMeters || 0,
    averageSpeedMps || 0,
    averagePaceSecPerKm || 0,
    notes || null,
  ];
  const result = await pool.query(query, values);
  return result.rows[0];
};

const updateWorkoutStatus = async (workoutId, updateData = {}) => {
  const {
    status,
    endTime = updateData.endTime || updateData.end_time || null,
    durationSeconds = updateData.durationSeconds ?? updateData.duration_seconds,
    distanceMeters = updateData.distanceMeters ?? updateData.distance_meters,
    caloriesBurned = updateData.caloriesBurned ?? updateData.calories_burned,
    elevationGainMeters = updateData.elevationGainMeters ??
      updateData.elevation_gain_meters,
    averageSpeedMps = updateData.averageSpeedMps ?? updateData.average_speed_mps,
    averagePaceSecPerKm = updateData.averagePaceSecPerKm ??
      updateData.average_pace_sec_per_km,
    notes = updateData.notes,
  } = updateData;

  const query = `
    WITH updated AS (
      UPDATE workouts
      SET status = COALESCE($2, status),
          end_time = CASE 
            WHEN $3::timestamptz IS NOT NULL THEN $3::timestamptz
            WHEN $2 = 'completed' AND end_time IS NULL THEN NOW()
            WHEN $2 = 'in_progress' THEN NULL
            ELSE end_time
          END,
          duration_seconds = COALESCE($4, duration_seconds),
          distance_meters = COALESCE($5, distance_meters),
          calories_burned = COALESCE($6, calories_burned),
          elevation_gain_meters = COALESCE($7, elevation_gain_meters),
          average_speed_mps = COALESCE($8, average_speed_mps),
          average_pace_sec_per_km = COALESCE($9, average_pace_sec_per_km),
          notes = COALESCE($10, notes)
      WHERE id = $1
      RETURNING *
    )
    SELECT 
      w.*,
      wt.name AS workout_type_name,
      wt.category AS workout_type_category,
      wt.icon_url AS workout_type_icon_url,
      wt.is_gps_enabled
    FROM updated w
    JOIN workout_types wt ON w.workout_type_id = wt.id;
  `;

  const values = [
    workoutId,
    status || null,
    endTime || null,
    durationSeconds !== undefined ? durationSeconds : null,
    distanceMeters !== undefined ? distanceMeters : null,
    caloriesBurned !== undefined ? caloriesBurned : null,
    elevationGainMeters !== undefined ? elevationGainMeters : null,
    averageSpeedMps !== undefined ? averageSpeedMps : null,
    averagePaceSecPerKm !== undefined ? averagePaceSecPerKm : null,
    notes !== undefined ? notes : null,
  ];

  const result = await pool.query(query, values);
  return result.rows[0];
};

const getWorkoutHistoryByUserId = async (userId) => {
  const query = `
    SELECT 
      w.id,
      w.user_id,
      w.workout_type_id,
      w.status,
      w.start_time,
      w.end_time,
      w.duration_seconds,
      w.distance_meters,
      w.calories_burned,
      w.elevation_gain_meters,
      w.average_speed_mps,
      w.average_pace_sec_per_km,
      w.notes,
      w.created_at,
      wt.name AS workout_type_name,
      wt.category AS workout_type_category,
      wt.icon_url AS workout_type_icon_url,
      wt.is_gps_enabled
    FROM workouts w
    JOIN workout_types wt ON w.workout_type_id = wt.id
    WHERE w.user_id = $1
    ORDER BY w.created_at DESC;
  `;
  const result = await pool.query(query, [userId]);
  return result.rows;
};

const getActiveWorkoutByUserId = async (userId) => {
  const query = `
    SELECT 
      w.id,
      w.user_id,
      w.workout_type_id,
      w.status,
      w.start_time,
      w.created_at,
      wt.name AS workout_type_name,
      wt.category AS workout_type_category,
      wt.icon_url AS workout_type_icon_url,
      wt.is_gps_enabled
    FROM workouts w
    JOIN workout_types wt ON w.workout_type_id = wt.id
    WHERE w.user_id = $1 AND w.status = 'in_progress'
    LIMIT 1;
  `;
  const result = await pool.query(query, [userId]);
  return result.rows[0];
};

const clearWorkoutLocations = async () => {
  const query = `DELETE FROM workout_locations;`;
  const result = await pool.query(query);
  return result.rowCount;
};

module.exports = {
  getWorkoutTypes,
  getWorkoutTypeById,
  getWorkoutById,
  createWorkout,
  saveWorkoutLocations,
  getLocationsByWorkoutId,
  finishWorkout,
  updateWorkoutStatus,
  getWorkoutHistoryByUserId,
  getActiveWorkoutByUserId,
  clearWorkoutLocations,
};
