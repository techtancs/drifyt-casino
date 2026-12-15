'use strict';
// The shared live Crash round, rebuilt for serverless.
//
// The old server kept the round in memory and pushed it to every browser over SSE. A serverless function can't do that,
// so now each round is a row in the database whose whole price path is a pure function of a secret seed. Whoever asks
// ("what is the price right now?") works it out from the clock, so every instance agrees without sharing memory.
// Positions live in crash_positions; auto cash-outs and rugs are settled lazily (and exactly once) by whoever polls next.
const crypto = require('crypto');
const db = require('./db');
const { Err, walk, rugAt } = require('./util');

const TICK = 250, AGG = 4, WAIT = 5000, RUG_MS = 3000, MAX_STEPS = 20000;
const pub = u => ({ username: u.username, bal: u.balance, net: u.net });

/* ---------- the price path ---------- */
function genPath(seed) {
  const cs = [], pkAt = []; let p = 1, pk = 1;
  for (let i = 0; i < MAX_STEPS; i++) {
    const h = crypto.createHmac('sha256', seed).update(String(i)).digest(), o = p;
    if (rugAt(o, h.readUInt32BE(0) / 2 ** 32) || i === MAX_STEPS - 1) { cs.push({ o, c: .02, h: o, l: .02 }); pkAt.push(pk); break; }
    p = walk(o, h.readUInt32BE(4) / 2 ** 32); pk = Math.max(pk, p);
    cs.push({ o, c: p, h: Math.max(o, p) * 1.01, l: Math.min(o, p) * .99 }); pkAt.push(pk);
  }
  return { cs, pkAt, peak: pk };
}
const paths = new Map();
function pathOf(round) {
  let p = paths.get(round.id);
  if (!p) { p = genPath(round.seed); paths.set(round.id, p); if (paths.size > 6) paths.delete(paths.keys().next().value); }
  return p;
}
const stepsDone = (round, path, now) => Math.min(path.cs.length, Math.max(0, Math.floor((now - round.run_at) / TICK)));
const phaseOf = (round, now) => now < round.run_at ? 'wait' : now < round.rug_at ? 'run' : 'rug';
const priceAt = (path, n) => n <= 0 ? 1 : n >= path.cs.length ? 0 : path.cs[n - 1].c;
function aggTail(path, n, keep = 40) {
  const G = Math.ceil(n / AGG), g0 = Math.max(0, G - keep), out = [];
  for (let g = g0; g < G; g++) {
    const a = g * AGG, b = Math.min(a + AGG, n) - 1; let h = -Infinity, l = Infinity;
    for (let j = a; j <= b; j++) { h = Math.max(h, path.cs[j].h); l = Math.min(l, path.cs[j].l); }
    out.push({ o: path.cs[a].o, c: path.cs[b].c, h, l });
  }
  return { cs: out, off: g0 };
}

/* ---------- feed + counters (also used by the other games) ---------- */
const recordSql = `with f as (insert into feed(n,g,a,m,p,x,t) values($1,$2,$3,$4,$5,$6::jsonb,$7)) update totals set bets=bets+1, wagered=wagered+$3, best=greatest(best,$4) where id=1`;
const record = (run, name, game, a, payout, x) =>
  run.query(recordSql, [name, game, a, a ? payout / a : 0, payout - a, JSON.stringify(x === undefined ? null : x), Date.now()]);

/* ---------- rounds ---------- */
let latest = null;
async function createRound(now, prev) {
  const seed = crypto.randomBytes(24).toString('hex'), path = genPath(seed);
  const created = prev && now - prev.ends_at < WAIT ? prev.ends_at : now;
  const runAt = created + WAIT, rugAt_ = runAt + path.cs.length * TICK;
  return db.tx(async t => {
    await t.query('select pg_advisory_xact_lock(7001)');                  // one creator at a time
    const cur = await t.one('select * from crash_rounds order by id desc limit 1');
    if (cur && now < cur.ends_at) return cur;                              // somebody else just did it
    return t.one('insert into crash_rounds(seed,created,run_at,rug_at,ends_at,peak,steps) values($1,$2,$3,$4,$5,$6,$7) returning *',
      [seed, created, runAt, rugAt_, rugAt_ + RUG_MS, path.peak, path.cs.length]);
  });
}
async function current(now) {
  if (latest && now < latest.ends_at) return latest;
  let r = await db.one('select * from crash_rounds order by id desc limit 1');
  if (!r || now >= r.ends_at) {
    if (r) await finalize(r, now);
    r = await createRound(now, r);
  }
  latest = r; return r;
}

/* ---------- history (rounds table) ---------- */
const recorded = new Set();
async function recordHistory(round, path) {
  if (recorded.has(round.id)) return; recorded.add(round.id); if (recorded.size > 50) recorded.delete(recorded.values().next().value);
  const step = Math.max(1, Math.ceil(path.cs.length / 40));
  const closes = JSON.stringify(path.cs.filter((_, i) => i % step === 0 || i === path.cs.length - 1).map(c => +c.c.toFixed(3)));
  await db.query('insert into rounds(peak,closes,ts,crash_id) values($1,$2,$3,$4) on conflict (crash_id) do nothing', [round.peak, closes, round.rug_at, round.id]);
  hist.at = 0;
}
const hist = { at: 0, h: [], stats: { n2: 0, n10: 0, n50: 0, best: 0 } };
async function history() {
  if (Date.now() - hist.at < 1500) return hist;
  const rows = await db.all('select peak, closes from rounds order by id desc limit 100');
  hist.h = rows.slice(0, 14).map(r => ({ pk: r.peak, c: JSON.parse(r.closes) }));
  const s = { n2: 0, n10: 0, n50: 0, best: 0 };
  for (const r of rows) { if (r.peak >= 2) s.n2++; if (r.peak >= 10) s.n10++; if (r.peak >= 50) s.n50++; s.best = Math.max(s.best, r.peak); }
  hist.stats = s; hist.at = Date.now(); return hist;
}

/* ---------- positions ---------- */
const lockPos = (t, roundId, uid) => t.one('select p.*, u.crash_auto auto from crash_positions p join users u on u.id=p.user_id where p.round_id=$1 and p.user_id=$2 for update of p', [roundId, uid]);

/* sell `frac` of a locked position at price p */
async function sellCore(t, row, frac, p, byAuto) {
  const v = row.sh * frac * p, cost = row.cost * frac;
  await t.query('update users set balance=balance+$1, net=net+$1 where id=$2', [v, row.user_id]);
  if (frac >= 1) await t.query(`update crash_positions set sh=0, cost=0, real=real+$3, status='sold', sold_value=$4, sold_cost=$5, notified=$6 where round_id=$1 and user_id=$2`, [row.round_id, row.user_id, v, v, cost, !byAuto]);
  else await t.query('update crash_positions set sh=sh-sh*$3, cost=cost-$4, real=real+$5 where round_id=$1 and user_id=$2', [row.round_id, row.user_id, frac, cost, v]);
  await record(t, row.name, 'crash', Math.round(cost), v);
  return { value: v, cost };
}
/* first step at or after `from` where the price reached the auto target (before the rug, and already happened) */
function crossing(path, from, target, n) {
  if (!(target >= 1.1)) return -1;
  const end = Math.min(n, path.cs.length - 1);
  for (let j = from; j < end; j++) if (path.cs[j].c >= target) return j;
  return -1;
}
/* settle one locked, open position: auto cash-out if its target was reached, or mark it lost if the round has rugged */
async function settleLocked(t, row, path, n) {
  if (!row || row.status !== 'open' || !(row.sh > 0)) return false;
  const j = crossing(path, row.from_step, row.auto, n);
  if (j >= 0) { await sellCore(t, row, 1, path.cs[j].c, true); return true; }
  if (n >= path.cs.length) {
    await t.query(`update crash_positions set status='lost' where round_id=$1 and user_id=$2`, [row.round_id, row.user_id]);
    await record(t, row.name, 'crash', Math.round(row.cost), 0);
    return true;
  }
  return false;
}
async function settleRound(round, path, now, rows) {
  const n = stepsDone(round, path, now); let changed = false;
  for (const r of rows) {
    if (r.status !== 'open' || !(r.sh > 0)) continue;
    if (crossing(path, r.from_step, r.auto, n) < 0 && n < path.cs.length) continue;
    changed = await db.tx(async t => settleLocked(t, await lockPos(t, round.id, r.user_id), path, n)) || changed;
  }
  return changed;
}
async function finalize(round, now) {
  const path = pathOf(round);
  await recordHistory(round, path);
  const rows = await db.all(`select p.*, u.crash_auto auto from crash_positions p join users u on u.id=p.user_id where p.round_id=$1 and p.status='open'`, [round.id]);
  await settleRound(round, path, round.ends_at, rows);
}

/* ---------- what the browser polls ---------- */
async function state(u) {
  const now = Date.now(), round = await current(now), path = pathOf(round), n = stepsDone(round, path, now), ph = phaseOf(round, now);
  if (ph === 'rug') await recordHistory(round, path);
  const load = () => db.all('select p.*, u.crash_auto auto from crash_positions p join users u on u.id=p.user_id where p.round_id=$1', [round.id]);
  let rows = await load();
  if (await settleRound(round, path, now, rows)) rows = await load();
  const p = priceAt(path, n), me = u && rows.find(r => r.user_id === u.id), { cs, off } = aggTail(path, n);
  const players = rows.map(r => {
    const pnl = r.real + (r.status === 'open' ? r.sh * p : 0) - r.tcost;
    return { n: r.name, pnl, pct: r.tcost ? pnl / r.tcost * 100 : 0 };
  }).sort((a, b) => b.pnl - a.pnl).slice(0, 12);
  const h = await history();
  const msg = {
    ph, t: ph === 'wait' ? (round.run_at - now) / 1000 : ph === 'rug' ? (round.ends_at - now) / 1000 : 0, p,
    pk: n ? path.pkAt[Math.min(n, path.cs.length) - 1] : 1, h: h.h, stats: h.stats, cs, off, players,
    pos: null, lost: false, auto: u ? u.crash_auto : 0,
  };
  if (me && (me.status === 'open' || me.status === 'lost') && me.sh > 0) { msg.pos = { sh: me.sh, cost: me.cost, buys: me.buys, name: me.name }; msg.lost = me.status === 'lost'; }
  if (me && me.status === 'sold' && !me.notified) {
    const claimed = await db.one(`update crash_positions set notified=true where round_id=$1 and user_id=$2 and notified=false returning 1 x`, [round.id, u.id]);
    if (claimed) { msg.sold = { value: me.sold_value, cost: me.sold_cost }; const w = await db.one('select username, balance, net from users where id=$1', [u.id]); Object.assign(msg, pub(w)); }
  }
  return msg;
}

/* ---------- player actions ---------- */
async function buy(u, rawBet) {
  if (!Number.isInteger(rawBet) || rawBet < 1) throw new Err('Invalid bet');
  const now = Date.now(), round = await current(now), path = pathOf(round);
  if (phaseOf(round, now) === 'rug') throw new Err('Round is over');
  const n = stepsDone(round, path, now), p = priceAt(path, n) || 1, idx = Math.max(0, Math.ceil(n / AGG) - 1);
  return db.tx(async t => {
    await settleLocked(t, await lockPos(t, round.id, u.id), path, n);   // an auto cash-out that already happened comes first
    const w = await t.one(`update users set balance=balance-$1, net=net-$1, wagered=wagered+$1,
      rb_pending=rb_pending+$1*.01*(case when wagered>=1000000 then .2 when wagered>=250000 then .15 when wagered>=50000 then .1 when wagered>=10000 then .08 when wagered>=1000 then .05 else 0 end)
      where id=$2 and balance>=$1 returning username, balance, net`, [rawBet, u.id]);
    if (!w) throw new Err('Not enough coins');
    await t.query(`insert into crash_positions(round_id,user_id,name,sh,cost,tcost,buys,from_step,status,notified)
      values($1,$2,$3,$4,$5,$5,$6::jsonb,$7,'open',true)
      on conflict (round_id,user_id) do update set
        sh = case when crash_positions.status='open' then crash_positions.sh else 0 end + excluded.sh,
        cost = case when crash_positions.status='open' then crash_positions.cost else 0 end + excluded.cost,
        tcost = crash_positions.tcost + excluded.tcost,
        buys = case when crash_positions.status='open' then crash_positions.buys else '[]'::jsonb end || excluded.buys,
        from_step = excluded.from_step, status='open', notified=true, name=excluded.name`,
      [round.id, u.id, u.username, rawBet / p, rawBet, JSON.stringify([{ i: idx, p, a: rawBet }]), n]);
    return pub(w);
  });
}
async function sell(u, rawPct) {
  const pct = rawPct === undefined ? 100 : rawPct;
  if (!Number.isInteger(pct) || pct < 1 || pct > 100) throw new Err('Invalid percent');
  const now = Date.now(), round = await current(now), path = pathOf(round), n = stepsDone(round, path, now);
  if (phaseOf(round, now) !== 'run') throw new Err('Nothing to sell');
  return db.tx(async t => {
    let row = await lockPos(t, round.id, u.id);
    await settleLocked(t, row, path, n);
    row = await lockPos(t, round.id, u.id);
    if (!row || row.status !== 'open' || !(row.sh > 0)) throw new Err('Nothing to sell');
    const r = await sellCore(t, row, pct / 100, priceAt(path, n), false);
    return { ...r, ...pub(await t.one('select username, balance, net from users where id=$1', [u.id])) };
  });
}
async function setAuto(u, raw) {
  const target = +raw;
  if (!(target === 0 || (target >= 1.1 && target <= 1000))) throw new Err('Target must be 0 (off) or 1.1x-1000x');
  const now = Date.now(), round = await current(now), path = pathOf(round), n = stepsDone(round, path, now);
  await db.tx(async t => {
    await settleLocked(t, await lockPos(t, round.id, u.id), path, n);
    await t.query('update users set crash_auto=$1 where id=$2', [target, u.id]);
    if (phaseOf(round, now) !== 'rug') await t.query(`update crash_positions set from_step=$3 where round_id=$1 and user_id=$2 and status='open'`, [round.id, u.id, n]);
  });
  return { auto: target };
}

module.exports = { state, buy, sell, setAuto, record, _test: { genPath, clearCache() { latest = null; paths.clear(); hist.at = 0; recorded.clear(); } } };
