const { sendError } = require("../utils/apiResponse");
const { HTTP_STATUS } = require("../constants/statusCodes");

/**
 * Reusable request validation middleware wrapper.
 * Accepts a validator function (req) => { isValid: boolean, error?: string, statusCode?: number }.
 */
const validate = (validatorFn) => (req, res, next) => {
  const result = validatorFn(req);
  if (result && result.isValid === false) {
    return sendError(
      res,
      result.error || "Invalid request payload.",
      null,
      result.statusCode || HTTP_STATUS.BAD_REQUEST,
    );
  }
  return next();
};

module.exports = {
  validate,
};
