const env = require("../config/env");

let listener = null;

/**
 * Initializes an ngrok tunnel for local development.
 * Strictly bypassed in production environments.
 */
async function startNgrokTunnel(port) {
  const isHostedEnv =
    env.IS_PRODUCTION ||
    process.env.NODE_ENV === "production" ||
    process.env.RENDER === "true" ||
    Boolean(process.env.RENDER_EXTERNAL_URL) ||
    Boolean(process.env.RAILWAY_ENVIRONMENT) ||
    Boolean(process.env.FLY_APP_NAME) ||
    Boolean(process.env.HEROKU_APP_NAME) ||
    Boolean(process.env.VERCEL);

  if (isHostedEnv) {
    return null;
  }

  if (env.ENABLE_NGROK === false || env.ENABLE_NGROK === "false") {
    console.log("ℹ️  Ngrok tunnel disabled via ENABLE_NGROK=false");
    return null;
  }

  try {
    const ngrok = require("@ngrok/ngrok");

    const forwardOptions = {
      addr: port || env.PORT,
    };

    if (env.NGROK_AUTHTOKEN) {
      forwardOptions.authtoken = env.NGROK_AUTHTOKEN;
    }

    listener = await ngrok.forward(forwardOptions);
    const ngrokUrl = listener.url();

    console.log("\n==================================================");
    console.log("🚀 Ngrok Tunnel Active (Development Only)");
    console.log(`🔗 Public URL: ${ngrokUrl}`);
    console.log(`📖 API Docs:   ${ngrokUrl}/api-docs`);
    console.log("==================================================\n");

    return ngrokUrl;
  } catch (error) {
    console.warn("\n⚠️  Ngrok tunnel could not be started:", error.message);
    if (!env.NGROK_AUTHTOKEN) {
      console.warn(
        "💡 To enable Ngrok: Sign up free at https://dashboard.ngrok.com/get-started/your-authtoken",
      );
      console.warn("   and set NGROK_AUTHTOKEN in your .env file.\n");
    }
    return null;
  }
}

/**
 * Gracefully shuts down active ngrok tunnel.
 */
async function stopNgrokTunnel() {
  if (listener) {
    try {
      await listener.close();
      listener = null;
    } catch {
      // Ignore shutdown errors
    }
  }
}

process.on("SIGINT", async () => {
  await stopNgrokTunnel();
});
process.on("SIGTERM", async () => {
  await stopNgrokTunnel();
});

module.exports = {
  startNgrokTunnel,
  stopNgrokTunnel,
};
