const assert = require("assert");
const http = require("http");
const { PassThrough } = require("stream");

// Ensure deterministic JWT secret during tests before importing env-dependent modules
if (!process.env.JWT) {
  process.env.JWT = "test_jwt_secret_for_unit_and_integration_suite";
}

// Mock pool.query before any repositories or controllers are loaded
const pool = require("../src/core/config/db");
let mockQueryHandler = async () => ({ rows: [] });
pool.query = async (...args) => mockQueryHandler(...args);

const { globalErrorHandler } = require("../src/core/middlewares/error.middleware");
const authController = require("../src/features/auth/auth.controller");
const userController = require("../src/features/user/user.controller");
const foodController = require("../src/features/food/food.controller");
const workoutController = require("../src/features/workout/workout.controller");
const {
  WORKOUT_ICON_FILENAMES,
} = require("../src/features/workout/workout.iconSeeder");
const app = require("../src/app");
const swaggerSpec = require("../src/core/config/swagger");

// Mock response object for controller unit tests
const createMockRes = () => {
  const res = {
    statusCode: null,
    data: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.data = payload;
      return this;
    },
  };
  return res;
};

// Route Express next(err) through globalErrorHandler just like Express runtime
const createMockNext = (req, res) => (err) => {
  if (err) {
    globalErrorHandler(err, req, res, () => {});
  }
};

// In-process Express dispatcher (avoids TCP port binding in restricted sandboxes)
function dispatchApp(method, url, { body = null, headers = {}, ip = "127.0.0.10" } = {}) {
  return new Promise((resolve) => {
    const reqSock = new PassThrough();
    reqSock.remoteAddress = ip;

    const resSock = new PassThrough();
    resSock.remoteAddress = ip;
    resSock.writable = true;
    resSock.cork = () => {};
    resSock.uncork = () => {};

    const payloadBuf =
      body !== null && body !== undefined
        ? Buffer.from(typeof body === "string" ? body : JSON.stringify(body))
        : null;

    const req = new http.IncomingMessage(reqSock);
    req._read = () => {};
    req.method = method;
    req.url = url;
    req.headers = {
      host: "localhost",
      ...(payloadBuf
        ? {
            "content-type": "application/json",
            "content-length": String(payloadBuf.length),
          }
        : {}),
      ...headers,
    };

    const res = new http.ServerResponse(req);
    res.assignSocket(resSock);

    const outChunks = [];
    resSock.write = (chunk, enc, cb) => {
      if (chunk) {
        outChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, enc));
      }
      if (typeof enc === "function") enc();
      else if (typeof cb === "function") cb();
      return true;
    };

    res.on("finish", () => {
      const raw = Buffer.concat(outChunks);
      const sep = raw.indexOf("\r\n\r\n");
      const rawBody = sep >= 0 ? raw.slice(sep + 4) : raw;
      let json = null;
      if (String(res.getHeader("content-type") || "").includes("application/json")) {
        try {
          json = JSON.parse(rawBody.toString("utf8"));
        } catch {
          json = null;
        }
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        body: rawBody,
        json,
      });
    });

    app(req, res);
    process.nextTick(() => {
      if (payloadBuf) {
        req.push(payloadBuf);
      }
      req.push(null);
    });
  });
}

async function runTests() {
  console.log("==========================================");
  console.log("🧪 Running Modular Architecture & API Tests");
  console.log("==========================================");

  let passed = 0;
  let total = 0;

  const test = async (name, fn) => {
    total++;
    try {
      await fn();
      console.log(`✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`❌ FAIL: ${name}`, err);
    }
  };

  // 1. Forgot Password with non-existent user
  await test("POST /api/auth/forgot-password returns 400 when user does not exist", async () => {
    mockQueryHandler = async () => ({ rows: [] });

    const req = { body: { email: "nonexistent_test@example.com" } };
    const res = createMockRes();

    await authController.forgotPassword(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.strictEqual(res.data.message, "User with this email does not exist.");
  });

  // 2. Reset Password with non-existent user (via OTP code)
  await test("POST /api/auth/reset-password returns 400 when user does not exist (OTP flow)", async () => {
    mockQueryHandler = async (text) => {
      if (text && text.includes("otp_verifications")) {
        return {
          rows: [
            {
              email: "test@example.com",
              otp_code: "123456",
              expires_at: new Date(Date.now() + 60000),
              user_data: { userId: 99999 },
            },
          ],
        };
      }
      return { rows: [] };
    };

    const req = {
      body: {
        email: "test@example.com",
        otp: "123456",
        password: "newpassword123",
      },
    };
    const res = createMockRes();

    await authController.resetPassword(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.strictEqual(res.data.message, "User not found.");
  });

  // 3. Reset Password with non-existent user (via JWT token)
  await test("POST /api/auth/reset-password returns 400 when user does not exist (JWT flow)", async () => {
    const jwt = require("jsonwebtoken");
    const fakeToken = jwt.sign({ userId: 88888 }, "dummysecret");
    mockQueryHandler = async () => ({ rows: [] });

    const req = {
      body: {
        token: fakeToken,
        password: "newpassword123",
      },
    };
    const res = createMockRes();

    await authController.resetPassword(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.strictEqual(res.data.message, "User not found.");
  });

  // 4. Verify Registration OTP with non-existent pending registration
  await test("POST /api/auth/verify-otp returns 400 when no pending registration exists", async () => {
    mockQueryHandler = async () => ({ rows: [] });

    const req = {
      body: {
        email: "unregistered@example.com",
        otp: "123456",
      },
    };
    const res = createMockRes();

    await authController.verifyOtp(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.message.includes("No pending registration found"));
  });

  // 5. Resend Registration OTP with non-existent pending registration
  await test("POST /api/auth/resend-otp returns 400 when no pending registration exists", async () => {
    mockQueryHandler = async () => ({ rows: [] });

    const req = {
      body: {
        email: "unregistered@example.com",
      },
    };
    const res = createMockRes();

    await authController.resendOtp(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.message.includes("No pending registration found"));
  });

  // 6. Get User Profile with non-existent user
  await test("GET /api/user returns 400 when authenticated user does not exist in DB", async () => {
    mockQueryHandler = async () => ({ rows: [] });

    const req = { user: { userId: 77777 } };
    const res = createMockRes();

    await userController.getUserProfile(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.strictEqual(res.data.message, "User not found.");
  });

  // 7. Request User Profile Update with non-existent user
  await test("POST /api/user/send-update-otp returns 400 when user does not exist in DB", async () => {
    mockQueryHandler = async () => ({ rows: [] });

    const req = { user: { userId: 77777 }, body: { first_name: "Test" } };
    const res = createMockRes();

    await userController.requestUserProfileUpdate(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.strictEqual(res.data.message, "User not found.");
  });

  // 8. Verify User Profile Update OTP with non-existent pending update record
  await test("POST /api/user/verify-update-otp returns 400 when pending update does not exist", async () => {
    mockQueryHandler = async () => ({ rows: [] });

    const req = { user: { userId: 77777 }, body: { otp: "123456" } };
    const res = createMockRes();

    await userController.verifyUserProfileUpdateOtp(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.message.includes("No pending profile update request found"));
  });

  // 9. AI BMI Report with non-existent user
  await test("GET/POST /api/user/ai-bmi-report returns 400 when user does not exist in DB", async () => {
    mockQueryHandler = async () => ({ rows: [] });

    const req = { user: { userId: 77777 }, body: {}, query: {} };
    const res = createMockRes();

    await userController.getAIBmiReport(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.strictEqual(res.data.message, "User not found.");
  });

  // 10. Food Analysis Record Not Found
  await test("PATCH /api/food/history/:id returns 400 when food record does not exist", async () => {
    mockQueryHandler = async () => ({ rows: [] });

    const req = { user: { userId: 1 }, params: { id: "999" }, body: { is_eat: true } };
    const res = createMockRes();

    await foodController.updateFoodIsEatStatus(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.message.includes("not found"));
  });

  // 11. Workout Type Not Found
  await test("POST /api/workout/start returns 400 when workout type does not exist", async () => {
    mockQueryHandler = async () => ({ rows: [] });

    const req = { user: { userId: 1 }, body: { workoutTypeId: 999 } };
    const res = createMockRes();

    await workoutController.startWorkout(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.message.includes("not found"));
  });

  // 12. Workout Session Not Found
  await test("POST /api/workout/stop returns 400 when workout session does not exist", async () => {
    mockQueryHandler = async () => ({ rows: [] });

    const req = { user: { userId: 1 }, body: { workoutId: 999 } };
    const res = createMockRes();

    await workoutController.stopWorkout(req, res, createMockNext(req, res));

    assert.strictEqual(res.statusCode, 400, `Expected status 400, got ${res.statusCode}`);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.message.includes("not found"));
  });

  // 13. Express Integration: Root '/' & Health endpoint & Swagger OpenAPI paths preserved
  await test("GET / and GET /api/health return 200 and Swagger spec includes all modular feature paths", async () => {
    const rootRes = await dispatchApp("GET", "/");
    assert.strictEqual(rootRes.status, 200);
    assert.strictEqual(rootRes.json.success, true);
    assert.strictEqual(rootRes.json.data.status, "OK");

    const apiRootRes = await dispatchApp("GET", "/api");
    assert.strictEqual(apiRootRes.status, 200);
    assert.strictEqual(apiRootRes.json.success, true);

    const faviconRes = await dispatchApp("GET", "/favicon.ico");
    assert.strictEqual(faviconRes.status, 204);

    mockQueryHandler = async () => ({ rows: [{ "?column?": 1 }] });

    const healthRes = await dispatchApp("GET", "/api/health");
    assert.strictEqual(healthRes.status, 200);
    assert.strictEqual(healthRes.json.status, "OK");
    assert.strictEqual(healthRes.json.database, "Connected");

    assert.ok(swaggerSpec.paths["/"], "Swagger missing /");
    assert.ok(swaggerSpec.paths["/auth/register"], "Swagger missing /auth/register");
    assert.ok(swaggerSpec.paths["/user"], "Swagger missing /user");
    assert.ok(swaggerSpec.paths["/food/analyze"], "Swagger missing /food/analyze");
    assert.ok(swaggerSpec.paths["/workout/types"], "Swagger missing /workout/types");
    assert.ok(swaggerSpec.paths["/health"], "Swagger missing /health");
  });

  // 14. Express Integration: Static workout icons & rate limiter isolation
  await test("Static /uploads/icons/*.png serve PNGs with cache headers and never trigger 429", async () => {
    for (const filename of WORKOUT_ICON_FILENAMES) {
      const res = await dispatchApp("GET", `/uploads/icons/${filename}`);
      assert.strictEqual(res.status, 200, `Expected 200 for ${filename}, got ${res.status}`);
      assert.ok(
        String(res.headers["content-type"]).includes("image/png"),
        `Expected image/png for ${filename}`,
      );
      assert.strictEqual(res.body.slice(1, 4).toString(), "PNG");
      assert.ok(String(res.headers["cache-control"]).includes("max-age=604800"));
      assert.strictEqual(res.headers["cross-origin-resource-policy"], "cross-origin");
    }

    const caseFallback = await dispatchApp("GET", "/uploads/icons/Running.png");
    assert.strictEqual(caseFallback.status, 200);

    for (let i = 0; i < 120; i++) {
      const r = await dispatchApp("GET", "/uploads/icons/missing_test.png");
      assert.strictEqual(r.status, 404);
    }

    const unknownApi = await dispatchApp("GET", "/api/not-found-after-static");
    assert.strictEqual(unknownApi.status, 404);
  });

  // 15. Express Integration: Auth, JWT guard, Validation, and Workout HTTP routes behave identically
  await test("End-to-end Express routing preserves JWT auth (401), validation (400), and workout start/conflict (409)", async () => {
    const jwt = require("jsonwebtoken");
    const env = require("../src/core/config/env");
    const token = jwt.sign({ userId: 1, username: "test", email: "test@example.com" }, env.JWT);

    const noAuth = await dispatchApp("GET", "/api/workout/history");
    assert.strictEqual(noAuth.status, 401);
    assert.strictEqual(noAuth.json.message, "Access denied. No token provided.");

    const badLogin = await dispatchApp("POST", "/api/auth/login", { body: {} });
    assert.strictEqual(badLogin.status, 400);
    assert.strictEqual(badLogin.json.message, "Email/Username and password are required.");

    mockQueryHandler = async (sql) => {
      if (sql.includes("FROM workouts w") && sql.includes("in_progress")) {
        return { rows: [{ id: 10, workout_type_name: "Running" }] };
      }
      return { rows: [] };
    };

    const conflictStart = await dispatchApp("POST", "/api/workout/start", {
      headers: { Authorization: `Bearer ${token}` },
      body: { workoutTypeId: 1 },
    });
    assert.strictEqual(conflictStart.status, 409);
    assert.strictEqual(conflictStart.json.success, false);
    assert.strictEqual(conflictStart.json.error.workoutTypeName, "Running");
  });

  // 16. Production Safeguard: Ngrok skipped automatically when RENDER=true
  await test("Ngrok tunnel is bypassed automatically on Render even if NODE_ENV=development", async () => {
    const { startNgrokTunnel } = require("../src/core/utils/ngrok.helper");
    const prevRender = process.env.RENDER;
    const prevNodeEnv = process.env.NODE_ENV;
    try {
      process.env.RENDER = "true";
      process.env.NODE_ENV = "development";
      const result = await startNgrokTunnel(3000);
      assert.strictEqual(result, null);
    } finally {
      if (prevRender === undefined) delete process.env.RENDER;
      else process.env.RENDER = prevRender;
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
    }
  });

  // 17. Email Dispatch: Brevo HTTP API over HTTPS (443) + fail-fast 503 in cloud production
  await test("Brevo HTTP API sends OTP over HTTPS when BREVO_API_KEY is set and /register fails cleanly with 503 if email fails in prod", async () => {
    const emailService = require("../src/core/utils/email.service");
    const prevFetch = global.fetch;
    const prevBrevoKey = process.env.BREVO_API_KEY;
    const prevRender = process.env.RENDER;

    let capturedUrl = null;
    let capturedHeaders = null;
    let capturedPayload = null;

    try {
      process.env.BREVO_API_KEY = "xkeysib-test-key";
      process.env.RENDER = "true";

      global.fetch = async (url, init) => {
        capturedUrl = url;
        capturedHeaders = init.headers;
        capturedPayload = JSON.parse(init.body);
        return {
          ok: true,
          status: 201,
          text: async () => JSON.stringify({ messageId: "<mock-msg-id>" }),
        };
      };

      const sent = await emailService.sendOtpEmail("deep@example.com", "123456", "Deep");
      assert.strictEqual(sent, true);
      assert.strictEqual(capturedUrl, "https://api.brevo.com/v3/smtp/email");
      assert.strictEqual(capturedHeaders["api-key"], "xkeysib-test-key");
      assert.strictEqual(capturedPayload.to[0].email, "deep@example.com");

      // Test POST /api/auth/register on Render succeeds cleanly without leaking devOtp
      mockQueryHandler = async (sql) => {
        if (sql.includes("FROM users")) return { rows: [] };
        return { rows: [{ id: 1, email: "deep@example.com" }] };
      };

      const okRes = await dispatchApp("POST", "/api/auth/register", {
        body: {
          first_name: "Deep",
          last_name: "Patel",
          username: "deeppatel",
          email: "deep@example.com",
          password: "password123",
        },
      });
      assert.strictEqual(okRes.status, 200);
      assert.strictEqual(okRes.json.success, true);
      assert.strictEqual(okRes.json.data.devOtp, undefined);

      // Simulate Brevo HTTP API error in Render production -> expects clean 503 (never hangs)
      global.fetch = async () => ({
        ok: false,
        status: 401,
        text: async () => JSON.stringify({ message: "Key not found" }),
      });

      const failRes = await dispatchApp("POST", "/api/auth/register", {
        body: {
          first_name: "Deep",
          last_name: "Patel",
          username: "deeppatel",
          email: "deep@example.com",
          password: "password123",
        },
      });
      assert.strictEqual(failRes.status, 503);
      assert.strictEqual(failRes.json.success, false);
    } finally {
      global.fetch = prevFetch;
      if (prevBrevoKey === undefined) delete process.env.BREVO_API_KEY;
      else process.env.BREVO_API_KEY = prevBrevoKey;
      if (prevRender === undefined) delete process.env.RENDER;
      else process.env.RENDER = prevRender;
    }
  });

  // 18. DB SSL Config: Internal Render Postgres hostnames work cleanly even under NODE_ENV=production
  await test("DB SSL uses false for Render internal dpg-* hostnames and rejectUnauthorized:false for external production DB", async () => {
    const db = require("../src/core/config/db");
    const env = require("../src/core/config/env");
    const prevNodeEnv = env.NODE_ENV;
    const prevDbHost = env.DB_HOST;
    try {
      env.NODE_ENV = "production";
      env.DB_HOST = "dpg-dc4k6gjl550s739kvgc0-a";
      assert.strictEqual(db.resolveDbSsl(), false);

      env.DB_HOST = "dpg-dc4k6gjl550s739kvgc0-a.oregon-postgres.render.com";
      assert.deepStrictEqual(db.resolveDbSsl(), { rejectUnauthorized: false });
    } finally {
      env.NODE_ENV = prevNodeEnv;
      env.DB_HOST = prevDbHost;
    }
  });

  console.log("==========================================");
  console.log(`Results: ${passed}/${total} tests passed!`);
  console.log("==========================================");

  if (passed !== total) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
