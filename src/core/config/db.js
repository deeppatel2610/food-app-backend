const { Pool } = require("pg");
const env = require("./env");

const dbConfig = {
  user: env.DB_USER,
  host: env.DB_HOST,
  database: env.DB_NAME,
  password: env.DB_PASSWORD,
  port: env.DB_PORT,
  ssl: env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
};

const pool = new Pool(dbConfig);

module.exports = pool;
module.exports.dbConfig = dbConfig;
