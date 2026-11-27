const express = require("express");
const router = express.Router();
const { verifyToken } = require("../../core/middlewares/auth.middleware");
const { validate } = require("../../core/middlewares/validate.middleware");
const {
  upload,
  validateAnalyzeFoodImage,
  validateUpdateFoodIsEat,
} = require("./food.validator");
const {
  analyzeFoodImage,
  getFoodAnalysisHistory,
  updateFoodIsEatStatus,
} = require("./food.controller");

/**
 * @swagger
 * tags:
 *   name: Food
 *   description: Food analysis and nutrition extraction
 */

/**
 * @swagger
 * /food/analyze:
 *   post:
 *     summary: Analyze food image using Gemini AI (Protected by JWT)
 *     tags: [Food]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: The food image to upload and analyze
 *     responses:
 *       200:
 *         description: Food image analyzed successfully
 *       401:
 *         description: Unauthorized (missing or invalid JWT token)
 *       403:
 *         description: Forbidden (invalid JWT signature)
 *       400:
 *         description: Bad request (invalid input or file type)
 *       500:
 *         description: Internal Server Error
 */
router.post(
  "/analyze",
  verifyToken,
  upload.single("image"),
  validate(validateAnalyzeFoodImage),
  analyzeFoodImage,
);

/**
 * @swagger
 * /food/history:
 *   get:
 *     summary: Get food analysis history for the authenticated user (Protected by JWT)
 *     tags: [Food]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Food analysis history retrieved successfully
 *       401:
 *         description: Unauthorized (missing or invalid JWT token)
 *       403:
 *         description: Forbidden (invalid JWT signature)
 *       500:
 *         description: Internal Server Error
 */
router.get("/history", verifyToken, getFoodAnalysisHistory);

/**
 * @swagger
 * /food/history/{id}:
 *   patch:
 *     summary: Update the is_eat status of a food analysis record (Protected by JWT)
 *     tags: [Food]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Food analysis record ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               is_eat:
 *                 type: boolean
 *                 description: New is_eat status (true or false)
 *     responses:
 *       200:
 *         description: Eat status updated successfully
 *       400:
 *         description: Bad request (invalid record ID or record not found)
 *       401:
 *         description: Unauthorized (missing or invalid JWT token)
 *       500:
 *         description: Internal Server Error
 */
router.patch(
  "/history/:id",
  verifyToken,
  validate(validateUpdateFoodIsEat),
  updateFoodIsEatStatus,
);

module.exports = router;
