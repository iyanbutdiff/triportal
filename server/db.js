import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const { Pool } = pg;

const host = process.env.SUPABASE_DB_HOST;
const port = Number(process.env.SUPABASE_DB_PORT || 5432);
const database = process.env.SUPABASE_DB_NAME || 'postgres';
const user = process.env.SUPABASE_DB_USER;
const password = process.env.SUPABASE_DB_PASSWORD;

if (!host || host.includes('your-') || !password || password.includes('replace-')) {
  console.warn('Supabase PostgreSQL credentials are not configured. Set SUPABASE_DB_* values in .env.');
}

const pool = new Pool({
  host,
  port,
  database,
  user,
  password,
  ssl: process.env.SUPABASE_DB_SSL === 'false' ? false : { rejectUnauthorized: false },
  max: Number(process.env.DB_POOL_MAX || 5),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: Number(process.env.DB_CONNECT_TIMEOUT_MS || 10000),
});

const normalizeSql = (sql) => {
  let normalized = sql
    .replace(/\bCURDATE\(\)/gi, 'CURRENT_DATE')
    .replace(/\bYEAR\(([^)]+)\)/gi, 'EXTRACT(YEAR FROM $1)')
    .replace(/\bMONTH\(([^)]+)\)/gi, 'EXTRACT(MONTH FROM $1)')
    .replace(/DATEDIFF\(([^,]+),\s*([^)]+)\)/gi, '(($1)::date - ($2)::date)')
    .replace(/DATE_FORMAT\(([^,]+),\s*'[^']*'\)/gi, 'TO_CHAR($1, \'Mon\')')
    .replace(/DATE_SUB\(([^,]+),\s*INTERVAL\s+(\d+)\s+MONTH\)/gi, (_match, date, amount) => `((${date}) - INTERVAL '${amount} months')`)
    .replace(/DATE_ADD\(([^,]+),\s*INTERVAL\s+(\d+)\s+DAY\)/gi, (_match, date, amount) => `((${date}) + INTERVAL '${amount} days')`)
    .replace(/\bNOW\(\)/gi, 'NOW()');

  let index = 0;
  normalized = normalized.replace(/\?/g, () => `$${++index}`);
  return normalized;
};

const originalQuery = pool.query.bind(pool);
pool.query = async (sql, params = []) => {
  let normalized = normalizeSql(sql);

  if (/^\s*INSERT\s+/i.test(normalized) && !/\bRETURNING\b/i.test(normalized)) {
    normalized = `${normalized.trim().replace(/;\s*$/, '')} RETURNING id`;
  }

  try {
    const result = await originalQuery(normalized, params);
    const insertResult = /^\s*INSERT\s+/i.test(normalized)
      ? [{ insertId: result.rows[0]?.id, rowCount: result.rowCount, rows: result.rows }]
      : [result.rows, result.fields];
    return insertResult;
  } catch (error) {
    if (error.code === '57P01' || error.code === '57P02' || error.code === 'ECONNREFUSED') {
      throw new Error('Unable to connect to the configured Supabase PostgreSQL database');
    }
    throw error;
  }
};

export default pool;
