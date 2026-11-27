const asyncHandler = require("../../core/utils/asyncHandler");
const { sendSuccess } = require("../../core/utils/apiResponse");
const { HTTP_STATUS } = require("../../core/constants/statusCodes");
const foodService = require("./food.service");

const analyzeFoodImage = asyncHandler(async (req, res) => {
  const data = await foodService.analyzeFoodImage({
    file: req.file,
    body: req.body,
    userId: req.user.userId,
  });

  return sendSuccess(
    res,
    "Food image analyzed and saved successfully.",
    data,
    HTTP_STATUS.OK,
  );
});

const getFoodAnalysisHistory = asyncHandler(async (req, res) => {
  const history = await foodService.getFoodAnalysisHistory(req.user.userId, {
    isEat: req.query.isEat,
    date: req.query.date,
  });

  return sendSuccess(
    res,
    "Food analysis history retrieved successfully.",
    history,
    HTTP_STATUS.OK,
  );
});

const updateFoodIsEatStatus = asyncHandler(async (req, res) => {
  const updatedRecord = await foodService.updateFoodIsEatStatus({
    id: req.params.id,
    userId: req.user.userId,
    body: req.body,
  });

  return sendSuccess(
    res,
    "Food analysis eat status updated successfully.",
    updatedRecord,
    HTTP_STATUS.OK,
  );
});

module.exports = {
  analyzeFoodImage,
  getFoodAnalysisHistory,
  updateFoodIsEatStatus,
};
