const asyncHandler = require("../../core/utils/asyncHandler");
const { sendSuccess } = require("../../core/utils/apiResponse");
const { HTTP_STATUS } = require("../../core/constants/statusCodes");
const workoutService = require("./workout.service");

const getUserIdFromReq = (req) => req.user?.userId || req.user?.id;

const fetchWorkoutTypes = asyncHandler(async (req, res) => {
  const workoutTypes = await workoutService.fetchWorkoutTypes();
  return sendSuccess(
    res,
    "Workout types retrieved successfully.",
    workoutTypes,
    HTTP_STATUS.OK,
  );
});

const startWorkout = asyncHandler(async (req, res) => {
  const workoutSession = await workoutService.startWorkout({
    userId: getUserIdFromReq(req),
    body: req.body,
  });
  return sendSuccess(
    res,
    "Workout session started successfully.",
    workoutSession,
    HTTP_STATUS.CREATED,
  );
});

const fetchActiveWorkout = asyncHandler(async (req, res) => {
  const result = await workoutService.fetchActiveWorkout(getUserIdFromReq(req));
  return sendSuccess(res, result.message, result.data, HTTP_STATUS.OK);
});

const saveLocations = asyncHandler(async (req, res) => {
  await workoutService.saveLocations(req.body);
  return sendSuccess(
    res,
    "GPS locations recorded successfully.",
    null,
    HTTP_STATUS.OK,
  );
});

const fetchWorkoutLocations = asyncHandler(async (req, res) => {
  const locations = await workoutService.fetchWorkoutLocations(
    req.params.workoutId,
  );
  return sendSuccess(
    res,
    "Workout location points retrieved successfully.",
    locations,
    HTTP_STATUS.OK,
  );
});

const stopWorkout = asyncHandler(async (req, res) => {
  const completedWorkout = await workoutService.stopWorkout(req.body);
  return sendSuccess(
    res,
    "Workout session status updated successfully.",
    completedWorkout,
    HTTP_STATUS.OK,
  );
});

const fetchWorkoutHistory = asyncHandler(async (req, res) => {
  const history = await workoutService.fetchWorkoutHistory(
    getUserIdFromReq(req),
  );
  return sendSuccess(
    res,
    "Workout history retrieved successfully.",
    history,
    HTTP_STATUS.OK,
  );
});

const updateWorkoutStatusController = asyncHandler(async (req, res) => {
  const { normalizedStatus, updatedWorkout } =
    await workoutService.updateWorkoutStatus({
      userId: getUserIdFromReq(req),
      params: req.params,
      body: req.body,
      query: req.query,
    });

  return sendSuccess(
    res,
    `Workout status updated to '${normalizedStatus}' successfully.`,
    updatedWorkout,
    HTTP_STATUS.OK,
  );
});

const cleanLocations = asyncHandler(async (req, res) => {
  const deletedRows = await workoutService.cleanLocations();
  return sendSuccess(
    res,
    `Successfully deleted ${deletedRows} records from workout_locations.`,
    { deletedCount: deletedRows },
    HTTP_STATUS.OK,
  );
});

module.exports = {
  fetchWorkoutTypes,
  startWorkout,
  fetchActiveWorkout,
  saveLocations,
  fetchWorkoutLocations,
  stopWorkout,
  updateWorkoutStatusController,
  updateWorkoutStatus: updateWorkoutStatusController,
  fetchWorkoutHistory,
  cleanLocations,
};
