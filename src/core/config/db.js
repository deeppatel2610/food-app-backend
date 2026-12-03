const { Pool } = require("pg");
const env = require("./env");

const resolveDbSsl = (host = env.DB_HOST, nodeEnv = env.NODE_ENV) => {
  if (process.env.DB_SSL === "true") return { rejectUnauthorized: false };
  if (process.env.DB_SSL === "false") return false;
  const isInternalRenderDb =
    typeof host === "string" &&
    host.startsWith("dpg-") &&
    !host.includes(".");
  if (isInternalRenderDb) return false;
  return nodeEnv === "production" ? { rejectUnauthorized: false } : false;
};

const dbConfig = {
  user: env.DB_USER,
  host: env.DB_HOST,
  database: env.DB_NAME,
  password: env.DB_PASSWORD,
  port: env.DB_PORT,
  ssl: resolveDbSsl(),
};

const pool = new Pool(dbConfig);

module.exports = pool;
module.exports.dbConfig = dbConfig;
module.exports.resolveDbSsl = resolveDbSsl;
