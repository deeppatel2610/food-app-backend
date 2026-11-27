const ApiError = require("../../core/utils/apiError");
const { HTTP_STATUS } = require("../../core/constants/statusCodes");
const { analyzeFood } = require("../../core/utils/gemini.service");
const foodRepository = require("./food.repository");
const {
  validateAnalyzeFoodImage,
  validateUpdateFoodIsEat,
} = require("./food.validator");

const parseGeminiErrorMessage = (error, defaultMessage, prefix) => {
  let friendlyMessage = defaultMessage;
  try {
    const parsed = JSON.parse(error.message);
    if (parsed?.error?.message) {
      friendlyMessage = `${prefix}: ${parsed.error.message}`;
    }
  } catch (e) {
    if (error.message) {
      friendlyMessage = `${prefix}: ${error.message}`;
    }
  }
  return friendlyMessage;
};

const analyzeFoodImage = async ({ file, body = {}, userId }) => {
  const fileCheck = validateAnalyzeFoodImage({ file });
  if (!fileCheck.isValid) {
    throw new ApiError(fileCheck.statusCode, fileCheck.error);
  }

  try {
    const result = await analyzeFood(file.buffer, file.mimetype);

    let parsedResult;
    const cleanJson = result
      .replace(/^```json\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();

    try {
      parsedResult = JSON.parse(cleanJson);
    } catch (parseError) {
      console.error("Failed to parse Gemini response as JSON:", result);
      throw new ApiError(
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        "The model failed to return a valid JSON response. Please try again.",
        { rawResponse: result },
      );
    }

    let isEat = false;
    if (body.is_eat !== undefined) {
      isEat = body.is_eat === "true" || body.is_eat === true;
    } else if (body.isEat !== undefined) {
      isEat = body.isEat === "true" || body.isEat === true;
    }

    if (parsedResult.is_food === false) {
      isEat = false;
    }

    const savedRecord = await foodRepository.saveFoodAnalysis(
      userId,
      parsedResult,
      isEat,
    );

    return {
      analysis: parsedResult,
      recordId: savedRecord ? savedRecord.id : null,
      isEat: savedRecord ? savedRecord.is_eat : isEat,
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    console.error("Error during food analysis:", error);

    const isRateLimit =
      error.status === 429 || (error.message && error.message.includes("429"));
    const isServiceUnavailable =
      error.status === 503 ||
      (error.message &&
        (error.message.includes("503") ||
          error.message.includes("UNAVAILABLE") ||
          error.message.includes("high demand") ||
          error.message.includes("timed out")));

    if (isRateLimit) {
      const friendlyMessage = parseGeminiErrorMessage(
        error,
        "Gemini API rate limit or daily quota exceeded. Please wait a moment and try again.",
        "API Quota Exceeded",
      );
      throw new ApiError(HTTP_STATUS.TOO_MANY_REQUESTS, friendlyMessage);
    }

    if (isServiceUnavailable) {
      const friendlyMessage = parseGeminiErrorMessage(
        error,
        "Gemini AI service is currently experiencing high demand or timed out. Please try again in a moment.",
        "Gemini Service Unavailable",
      );
      throw new ApiError(HTTP_STATUS.SERVICE_UNAVAILABLE, friendlyMessage);
    }

    throw error;
  }
};

const getFoodAnalysisHistory = async (userId, { isEat, date } = {}) => {
  try {
    return await foodRepository.getFoodAnalysisHistoryByUserId(userId, {
      isEat,
      date,
    });
  } catch (error) {
    console.error("Error fetching food analysis history:", error);
    throw error;
  }
};

const updateFoodIsEatStatus = async ({ id, userId, body = {} }) => {
  const check = validateUpdateFoodIsEat({ params: { id }, body });
  if (!check.isValid) {
    throw new ApiError(check.statusCode, check.error);
  }

  const isEatValue = body.is_eat !== undefined ? body.is_eat : body.isEat;
  const isEat = isEatValue === true || isEatValue === "true";

  try {
    const record = await foodRepository.getFoodAnalysisById(
      parseInt(id, 10),
      userId,
    );
    if (!record) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Food analysis record not found or access denied.",
      );
    }

    if (record.is_food === false) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Cannot update eat status for non-food analysis records.",
      );
    }

    const updatedRecord = await foodRepository.updateFoodAnalysisIsEat(
      parseInt(id, 10),
      userId,
      isEat,
    );
    if (!updatedRecord) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Food analysis record not found or access denied.",
      );
    }

    return updatedRecord;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    console.error("Error updating food eat status:", error);
    throw error;
  }
};

module.exports = {
  analyzeFoodImage,
  getFoodAnalysisHistory,
  updateFoodIsEatStatus,
};
