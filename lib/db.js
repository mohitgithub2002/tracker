import mysql from "mysql2/promise";

// One pool per server process. Next.js dev reloads modules, so keep it on globalThis.
const g = globalThis;

function makePool() {
  const url = process.env.DATABASE_URL;
  const base = url
    ? { uri: url }
    : {
        host: process.env.DB_HOST || "127.0.0.1",
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
      };
  return mysql.createPool({
    ...base,
    waitForConnections: true,
    connectionLimit: 5,
    charset: "utf8mb4",
    supportBigNumbers: true,
    bigNumberStrings: false,
  });
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(190) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL DEFAULT '',
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash CHAR(64) PRIMARY KEY,
    user_id INT NOT NULL,
    expires_at DATETIME NOT NULL,
    INDEX (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS activities (
    user_id INT NOT NULL,
    id VARCHAR(40) NOT NULL,
    name VARCHAR(80) NOT NULL,
    color VARCHAR(16) NOT NULL,
    archived TINYINT(1) NOT NULL DEFAULT 0,
    sort INT NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS entries (
    user_id INT NOT NULL,
    id VARCHAR(40) NOT NULL,
    day CHAR(10) NOT NULL,
    activity_id VARCHAR(40) NOT NULL,
    start_ms BIGINT NOT NULL,
    end_ms BIGINT NOT NULL,
    PRIMARY KEY (user_id, id),
    INDEX (user_id, day),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS running (
    user_id INT PRIMARY KEY,
    activity_id VARCHAR(40) NOT NULL,
    start_ms BIGINT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS meta (
    k VARCHAR(64) PRIMARY KEY,
    v VARCHAR(255) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

async function migrate(pool) {
  for (const sql of SCHEMA) await pool.query(sql);
}

// Returns a ready pool; tables are created on first use, so a fresh database needs no manual setup.
export async function db() {
  if (!g.__dcPool) g.__dcPool = makePool();
  if (!g.__dcReady) g.__dcReady = migrate(g.__dcPool).catch((e) => { g.__dcReady = null; throw e; });
  await g.__dcReady;
  return g.__dcPool;
}
