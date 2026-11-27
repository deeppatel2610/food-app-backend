const multer = require("multer");
const { HTTP_STATUS } = require("../../core/constants/statusCodes");

// Configure multer for in-memory buffer storage (saves disk I/O and speeds up API response)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed!"), false);
    }
  },
});

const validateAnalyzeFoodImage = (req) => {
  if (!req.file) {
    return {
      isValid: false,
      error: "Please upload an image file under the form field name 'image'.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }
  return { isValid: true };
};

const validateUpdateFoodIsEat = (req) => {
  const { id } = req.params || {};
  const body = req.body || {};
  const isEatValue = body.is_eat !== undefined ? body.is_eat : body.isEat;

  if (isEatValue === undefined) {
    return {
      isValid: false,
      error: "is_eat is a required field.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }

  if (
    isEatValue !== true &&
    isEatValue !== false &&
    isEatValue !== "true" &&
    isEatValue !== "false"
  ) {
    return {
      isValid: false,
      error: "is_eat must be a boolean value.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }

  if (!id || isNaN(id)) {
    return {
      isValid: false,
      error: "Valid food analysis ID is required.",
      statusCode: HTTP_STATUS.BAD_REQUEST,
    };
  }

  return { isValid: true };
};

module.exports = {
  upload,
  validateAnalyzeFoodImage,
  validateUpdateFoodIsEat,
};
