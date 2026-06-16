import pg from 'pg';
import { getConfig } from './config.js';

const { Pool } = pg;

export function createPool() {
  const config = getConfig();
  return new Pool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.name,
    ssl: config.db.ssl ? { rejectUnauthorized: false } : false,
    max: 10,
  });
}

export async function withPool(fn) {
  const pool = createPool();
  try {
    return await fn(pool);
  } finally {
    await pool.end();
  }
}
