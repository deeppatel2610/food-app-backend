const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const { sendSuccess } = require("../utils/apiResponse");
const { HTTP_STATUS } = require("../constants/statusCodes");
const authRoutes = require("../../features/auth/auth.routes");
const userRoutes = require("../../features/user/user.routes");
const foodRoutes = require("../../features/food/food.routes");
const workoutRoutes = require("../../features/workout/workout.routes");

/**
 * @swagger
 * /:
 *   get:
 *     summary: Root API Status Endpoint
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Food App Backend API is running
 */
router.get("/", (req, res) => {
  return sendSuccess(
    res,
    "Food App Backend API is running successfully.",
    {
      service: "food-app-backend",
      status: "OK",
      docsUrl: "/api-docs",
      healthUrl: "/api/health",
    },
    HTTP_STATUS.OK,
  );
});

/**
 * @swagger
 * /health:
 *   get:
 *     summary: API Health Check
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: API is running smoothly
 *       500:
 *         description: API is running but database is disconnected
 */
router.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({
      status: "OK",
      message: "API is running smooth!",
      database: "Connected",
    });
  } catch (error) {
    console.error("Health check Database connection failure:", error);
    res.status(500).json({
      status: "ERROR",
      message: "API is active but Database connection failed.",
      database: "Disconnected",
      error: error.message,
    });
  }
});

router.use("/auth", authRoutes);
router.use("/user", userRoutes);
router.use("/food", foodRoutes);
router.use("/workout", workoutRoutes);

module.exports = router;
