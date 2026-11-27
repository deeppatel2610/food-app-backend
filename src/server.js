const app = require("./app");
const env = require("./core/config/env");
const {
  createUserTable,
  createUserUpdateOtpTable,
} = require("./features/user/user.model");
const { createOtpTable } = require("./features/auth/auth.model");
const { createFoodAnalysisTable } = require("./features/food/food.model");
const { createWorkoutTables } = require("./features/workout/workout.model");
const { ensureWorkoutIcons } = require("./features/workout/workout.iconSeeder");
const { initScheduledTasks } = require("./core/utils/cron.scheduler");
const { startNgrokTunnel } = require("./core/utils/ngrok.helper");

app.listen(env.PORT, async () => {
  await ensureWorkoutIcons();
  await createUserTable();
  await createOtpTable();
  await createUserUpdateOtpTable();
  await createFoodAnalysisTable();
  await createWorkoutTables();
  initScheduledTasks();
  console.log(`Server is running on ${env.HOST}:${env.PORT}`);
  console.log(`http://${env.HOST}:${env.PORT}/api-docs`);

  // Start ngrok tunnel (only runs in local development, skipped in production)
  await startNgrokTunnel(env.PORT);
});
