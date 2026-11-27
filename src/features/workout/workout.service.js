const ApiError = require("../../core/utils/apiError");
const { HTTP_STATUS } = require("../../core/constants/statusCodes");
const workoutRepository = require("./workout.repository");
const {
  validateSaveLocations,
  validateFetchWorkoutLocations,
  validateStopWorkout,
} = require("./workout.validator");

/**
 * Normalizes input status strings into standard database values.
 */
const normalizeWorkoutStatus = (inputStatus) => {
  if (!inputStatus || typeof inputStatus !== "string") return null;
  const s = inputStatus.trim().toLowerCase().replace(/[-\s]+/g, "_");
  if (
    [
      "in_progress",
      "inprogress",
      "inprosses",
      "in_process",
      "inprocess",
    ].includes(s)
  ) {
    return "in_progress";
  }
  if (["completed", "complete", "comlited", "done", "finished"].includes(s)) {
    return "completed";
  }
  if (["paused", "pause"].includes(s)) {
    return "paused";
  }
  if (["cancelled", "canceled", "cancel"].includes(s)) {
    return "cancelled";
  }
  return s;
};

const fetchWorkoutTypes = async () => {
  try {
    return await workoutRepository.getWorkoutTypes();
  } catch (error) {
    console.error("Error fetching workout types:", error);
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Failed to retrieve workout types.",
      error.message,
    );
  }
};

const startWorkout = async ({ userId, body = {} }) => {
  if (!userId) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      "User ID missing from authentication token.",
    );
  }

  try {
    const existingActive = await workoutRepository.getActiveWorkoutByUserId(userId);
    if (existingActive) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        `You already have an active "${existingActive.workout_type_name}" workout session in progress. Complete or discard it before starting another one.`,
        existingActive,
      );
    }

    const workoutTypeId = body.workoutTypeId || body.workout_type_id;
    const { status, startTime } = body;

    if (!workoutTypeId) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "workoutTypeId is required.");
    }

    const workoutType = await workoutRepository.getWorkoutTypeById(workoutTypeId);
    if (!workoutType) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Workout type with ID ${workoutTypeId} not found.`,
      );
    }

    return await workoutRepository.createWorkout({
      userId,
      workoutTypeId,
      status: status || "in_progress",
      startTime: startTime || null,
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("Error starting workout session:", error);
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Failed to start workout session.",
      error.message,
    );
  }
};

const fetchActiveWorkout = async (userId) => {
  if (!userId) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      "User ID missing from authentication token.",
    );
  }

  try {
    const activeWorkout = await workoutRepository.getActiveWorkoutByUserId(userId);
    if (!activeWorkout) {
      return {
        message: "No active workout session found.",
        data: null,
      };
    }

    return {
      message: "Active workout session retrieved successfully.",
      data: activeWorkout,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("Error fetching active workout:", error);
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Failed to retrieve active workout.",
      error.message,
    );
  }
};

const saveLocations = async (body = {}) => {
  const check = validateSaveLocations({ body });
  if (!check.isValid) {
    throw new ApiError(check.statusCode, check.error);
  }

  const workoutId = body.workoutId || body.workout_id;
  const locations = body.locations;

  try {
    await workoutRepository.saveWorkoutLocations(workoutId, locations);
    return null;
  } catch (error) {
    console.error("Error saving location batch:", error);
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Failed to save location data.",
      error.message,
    );
  }
};

const fetchWorkoutLocations = async (workoutId) => {
  const check = validateFetchWorkoutLocations({ params: { workoutId } });
  if (!check.isValid) {
    throw new ApiError(check.statusCode, check.error);
  }

  try {
    return await workoutRepository.getLocationsByWorkoutId(workoutId);
  } catch (error) {
    console.error("Error fetching workout locations:", error);
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Failed to retrieve workout location points.",
      error.message,
    );
  }
};

const stopWorkout = async (body = {}) => {
  const check = validateStopWorkout({ body });
  if (!check.isValid) {
    throw new ApiError(check.statusCode, check.error);
  }

  const workoutId = body.workoutId || body.workout_id;

  try {
    const completedWorkout = await workoutRepository.finishWorkout(
      workoutId,
      body,
    );
    if (!completedWorkout) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Workout session with ID ${workoutId} not found.`,
      );
    }
    return completedWorkout;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("Error finishing workout session:", error);
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Failed to complete workout session.",
      error.message,
    );
  }
};

const fetchWorkoutHistory = async (userId) => {
  if (!userId) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      "User ID missing from authentication token.",
    );
  }

  try {
    return await workoutRepository.getWorkoutHistoryByUserId(userId);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("Error fetching workout history:", error);
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Failed to retrieve workout history.",
      error.message,
    );
  }
};

const updateWorkoutStatus = async ({
  userId,
  params = {},
  body = {},
  query = {},
}) => {
  if (!userId) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      "User ID missing from authentication token.",
    );
  }

  try {
    let workoutId =
      params.workoutId ||
      params.id ||
      body.workoutId ||
      body.workout_id ||
      body.id;

    if (!workoutId) {
      const activeWorkout =
        await workoutRepository.getActiveWorkoutByUserId(userId);
      if (activeWorkout) {
        workoutId = activeWorkout.id;
      } else {
        throw new ApiError(
          HTTP_STATUS.BAD_REQUEST,
          "workoutId is required or an active workout session must exist.",
        );
      }
    }

    const parsedWorkoutId = parseInt(workoutId, 10);
    if (isNaN(parsedWorkoutId)) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Invalid workoutId. Must be a valid integer.",
      );
    }

    const rawStatus = body.status || query.status;
    if (!rawStatus) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "status is required (e.g., 'in_progress', 'completed', 'paused', 'cancelled').",
      );
    }

    const normalizedStatus = normalizeWorkoutStatus(rawStatus);

    const workout = await workoutRepository.getWorkoutById(parsedWorkoutId);
    if (!workout) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Workout session with ID ${parsedWorkoutId} not found.`,
      );
    }

    if (workout.user_id !== userId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        "You are not authorized to update this workout session.",
      );
    }

    if (normalizedStatus === "in_progress" && workout.status !== "in_progress") {
      const existingActive =
        await workoutRepository.getActiveWorkoutByUserId(userId);
      if (existingActive && existingActive.id !== parsedWorkoutId) {
        throw new ApiError(
          HTTP_STATUS.CONFLICT,
          `You already have an active "${existingActive.workout_type_name}" workout session in progress (ID: ${existingActive.id}). Complete or cancel it first.`,
          existingActive,
        );
      }
    }

    const updatedWorkout = await workoutRepository.updateWorkoutStatus(
      parsedWorkoutId,
      {
        ...body,
        status: normalizedStatus,
      },
    );

    return {
      normalizedStatus,
      updatedWorkout,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("Error updating workout status:", error);
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Failed to update workout status.",
      error.message,
    );
  }
};

const cleanLocations = async () => {
  try {
    return await workoutRepository.clearWorkoutLocations();
  } catch (error) {
    console.error("Error cleaning location data:", error);
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      "Failed to clean workout_locations table.",
      error.message,
    );
  }
};

module.exports = {
  normalizeWorkoutStatus,
  fetchWorkoutTypes,
  startWorkout,
  fetchActiveWorkout,
  saveLocations,
  fetchWorkoutLocations,
  stopWorkout,
  fetchWorkoutHistory,
  updateWorkoutStatus,
  cleanLocations,
};
