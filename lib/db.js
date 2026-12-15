'use strict';
// Postgres access for serverless: one small pool per function instance, talking to Supabase's connection pooler.
const { Pool, types } = require('pg');
types.setTypeParser(20, v => Number(v));      // int8 / bigint / count(*) -> JS number (all our values are < 2^53)
types.setTypeParser(1700, v => Number(v));    // numeric -> number

let pool;
function getPool() {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || /host=\/|%2F/.test(url);
  pool = new Pool({
    connectionString: url,
    max: +process.env.PG_POOL_MAX || 3,        // serverless: keep it tiny, Supabase's pooler does the sharing
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 8000,
    ssl: local ? false : { rejectUnauthorized: false },
    ...(process.env.PG_SCHEMA ? { options: `-c search_path=${process.env.PG_SCHEMA}` } : {}),   // used by tests only
  });
  pool.on('error', e => console.error('pg pool error', e.message));
  return pool;
}
const query = (text, params) => getPool().query(text, params);
const one = async (text, params) => (await query(text, params)).rows[0] || null;
const all = async (text, params) => (await query(text, params)).rows;

/* run fn inside one transaction on one connection; fn gets { query, one, all } bound to that connection */
async function tx(fn) {
  const c = await getPool().connect();
  const t = { query: (s, p) => c.query(s, p), one: async (s, p) => (await c.query(s, p)).rows[0] || null, all: async (s, p) => (await c.query(s, p)).rows };
  try {
    await c.query('BEGIN');
    const r = await fn(t);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    try { await c.query('ROLLBACK'); } catch {}
    throw e;
  } finally { c.release(); }
}
const end = async () => { if (pool) { const p = pool; pool = null; await p.end(); } };
module.exports = { query, one, all, tx, end, getPool };
