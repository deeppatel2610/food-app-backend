const { HTTP_STATUS } = require("../../core/constants/statusCodes");

const validateSaveLocations = (req) => {
  const body = req.body || {};
  const workoutId = body.workoutId || body.workout_id;
  const locations = body.locations;
  if (!workoutId || !locations) {
    return {
      isValid: false,
      error: "workoutId and locations array are required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  return { isValid: true };
};

const validateFetchWorkoutLocations = (req) => {
  const workoutId = req.params?.workoutId;
  if (!workoutId) {
    return {
      isValid: false,
      error: "workoutId path parameter is required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  return { isValid: true };
};

const validateStopWorkout = (req) => {
  const body = req.body || {};
  const workoutId = body.workoutId || body.workout_id;
  if (!workoutId) {
    return {
      isValid: false,
      error: "workoutId is required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  return { isValid: true };
};

module.exports = {
  validateSaveLocations,
  validateFetchWorkoutLocations,
  validateStopWorkout,
};
