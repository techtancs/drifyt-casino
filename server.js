'use strict';
// DRIFT Casino server.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
let DatabaseSync;
try { ({ DatabaseSync } = require('node:sqlite')); }
catch { console.error(`DRIFT needs Node 22.13 or newer (this is ${process.version}). Try: nvm install 22 && nvm use 22`); process.exit(1); }

const PORT = +process.env.PORT || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'rug.db');
const START_COINS = 0;
const SESSION_MS = 30 * 24 * 3600 * 1000;
const PUBLIC = path.join(__dirname, 'public');
const R = () => crypto.randomInt(0, 2 ** 32) / 2 ** 32;

if (DB_FILE !== ':memory:') fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new DatabaseSync(DB_FILE);
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, username TEXT UNIQUE COLLATE NOCASE NOT NULL,
  salt BLOB NOT NULL, hash BLOB NOT NULL,
  balance REAL NOT NULL, net REAL NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, cat TEXT NOT NULL, sub TEXT NOT NULL, msg TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Open', at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS games(
  user_id INTEGER NOT NULL REFERENCES users(id), kind TEXT NOT NULL, state TEXT NOT NULL, PRIMARY KEY(user_id,kind));
CREATE TABLE IF NOT EXISTS rounds(id INTEGER PRIMARY KEY AUTOINCREMENT, peak REAL NOT NULL, closes TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS transactions(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, type TEXT NOT NULL, amount REAL NOT NULL, currency TEXT NOT NULL DEFAULT 'COIN', note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
`);
for (const col of ['last_bonus INTEGER', 'ref TEXT', 'wagered REAL NOT NULL DEFAULT 0', 'rb_pending REAL NOT NULL DEFAULT 0', 'vip_claimed INTEGER NOT NULL DEFAULT 0', 'ld_net REAL NOT NULL DEFAULT 0', 'ld_at INTEGER NOT NULL DEFAULT 0', 'lw_net REAL NOT NULL DEFAULT 0', 'lw_at INTEGER NOT NULL DEFAULT 0', 'spin_at INTEGER NOT NULL DEFAULT 0', 'email TEXT', 'email_verified INTEGER NOT NULL DEFAULT 0', 'is_admin INTEGER NOT NULL DEFAULT 0']) { try { db.exec('ALTER TABLE users ADD COLUMN ' + col); } catch { /* already there */ } }
for (const col of ['reply TEXT', 'replied_at INTEGER']) { try { db.exec('ALTER TABLE tickets ADD COLUMN ' + col); } catch { /* already there */ } }
const q = {
  userByName: db.prepare('SELECT * FROM users WHERE username=?'),
  userById: db.prepare('SELECT * FROM users WHERE id=?'),
  addUser: db.prepare('INSERT INTO users(username,salt,hash,balance,net,created,ref,email) VALUES(?,?,?,?,0,?,?,?)'),
  refs: db.prepare('SELECT COUNT(*) n FROM users WHERE ref = ? COLLATE NOCASE'),
  wager: db.prepare('UPDATE users SET wagered=wagered+?, rb_pending=rb_pending+? WHERE id=?'),
  gift: db.prepare('UPDATE users SET balance=balance+? WHERE id=?'),
  setCol: Object.fromEntries(['rb_pending', 'vip_claimed', 'ld_net', 'ld_at', 'lw_net', 'lw_at', 'spin_at', 'username', 'email', 'email_verified', 'ref', 'is_admin'].map(c => [c, db.prepare(`UPDATE users SET ${c}=? WHERE id=?`)])),
  setPw: db.prepare('UPDATE users SET salt=?, hash=? WHERE id=?'),
  setBal: db.prepare('UPDATE users SET balance=? WHERE id=?'),
  addTx: db.prepare('INSERT INTO transactions(user_id,type,amount,currency,note,at) VALUES(?,?,?,?,?,?)'),
  txs: db.prepare('SELECT id, type, amount, currency, note, at FROM transactions WHERE user_id=? ORDER BY id DESC LIMIT 60'),
  allUsers: db.prepare('SELECT id, username, email, email_verified, balance, net, wagered, is_admin, ref, created FROM users ORDER BY id DESC'),
  allTickets: db.prepare('SELECT t.id, t.user_id, u.username, u.email, t.cat, t.sub, t.msg, t.status, t.reply, t.replied_at, t.at FROM tickets t LEFT JOIN users u ON u.id=t.user_id ORDER BY t.id DESC LIMIT 100'),
  replyTicket: db.prepare('UPDATE tickets SET reply=?, replied_at=?, status=? WHERE id=?'),
  addTicket: db.prepare('INSERT INTO tickets(user_id,cat,sub,msg,at) VALUES(?,?,?,?,?)'),
  tickets: db.prepare('SELECT id, cat, sub, msg, status, reply, replied_at, at FROM tickets WHERE user_id=? ORDER BY id DESC LIMIT 30'),
  bonus: db.prepare('UPDATE users SET balance=balance+?, last_bonus=? WHERE id=?'),
  addChat: db.prepare('INSERT INTO chat(name,text,at) VALUES(?,?,?)'),
  chatAfter: db.prepare('SELECT id, name n, text t, at FROM chat WHERE id > ? ORDER BY id DESC LIMIT 60'),
  chatTrim: db.prepare('DELETE FROM chat WHERE id < (SELECT MAX(id) - 500 FROM chat)'),
  addSession: db.prepare('INSERT INTO sessions VALUES(?,?,?)'),
  session: db.prepare('SELECT user_id FROM sessions WHERE token=? AND expires>?'),
  delSession: db.prepare('DELETE FROM sessions WHERE token=?'),
  purge: db.prepare('DELETE FROM sessions WHERE expires<=?'),
  adjust: db.prepare('UPDATE users SET balance=balance+?, net=net+? WHERE id=?'),
  getG: db.prepare('SELECT state FROM games WHERE user_id=? AND kind=?'),
  setG: db.prepare('INSERT OR REPLACE INTO games VALUES(?,?,?)'),
  delG: db.prepare('DELETE FROM games WHERE user_id=? AND kind=?'),
  delAllG: db.prepare('DELETE FROM games WHERE user_id=?'),
  addRound: db.prepare('INSERT INTO rounds(peak,closes,ts) VALUES(?,?,?)'),
  lastRounds: db.prepare('SELECT peak, closes FROM rounds ORDER BY id DESC LIMIT 100'),
  count: db.prepare('SELECT COUNT(*) n FROM users'),
  rank: { net: db.prepare('SELECT COUNT(*)+1 n FROM users WHERE net > ?'), balance: db.prepare('SELECT COUNT(*)+1 n FROM users WHERE balance > ?') },
  reset: db.prepare('UPDATE users SET balance=?, net=0 WHERE id=?'),
  board: {
    net: db.prepare('SELECT username handle, CAST(net AS INTEGER) net, CAST(balance AS INTEGER) balance FROM users ORDER BY net DESC, id LIMIT 50'),
    balance: db.prepare('SELECT username handle, CAST(net AS INTEGER) net, CAST(balance AS INTEGER) balance FROM users ORDER BY balance DESC, id LIMIT 50'),
  },
};

/* ---------- accounts ---------- */
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64);
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
/* seed default admin account */
(() => {
  const name = 'techtancs', pw = '@techtancs7760', ex = q.userByName.get(name);
  if (!ex) {
    const salt = crypto.randomBytes(16);
    const id = q.addUser.run(name, salt, hashPw(pw, salt), START_COINS, Date.now(), null, null).lastInsertRowid;
    q.setCol.is_admin.run(1, Number(id));
  } else if (!ex.is_admin) {
    q.setCol.is_admin.run(1, ex.id);
  }
})();
const validEmail = e => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const needAdmin = u => { if (!u || !u.is_admin) throw new Err('Admin access required', 403); };
function newSession(uid) {
  const tok = crypto.randomBytes(32).toString('base64url');
  q.addSession.run(sha(tok), uid, Date.now() + SESSION_MS);
  return tok;
}
const cookie = (v, maxAge) =>
  `rug_s=${v}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${process.env.COOKIE_SECURE ? '; Secure' : ''}`;
function userFrom(req) {
  const m = /(?:^|;\s*)rug_s=([\w-]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const s = q.session.get(sha(m[1]), Date.now());
  return s ? q.userById.get(s.user_id) : null;
}
const BONUS = 100, BONUS_MS = 24 * 3600 * 1000, REWARD_WAGER = 10000;
const needWager = row => {
  if (row.wagered < REWARD_WAGER) throw new Err(`Wager ${REWARD_WAGER.toLocaleString()} coins ($${REWARD_WAGER / 100}) to unlock rewards (${Math.floor(row.wagered).toLocaleString()} wagered)`);
};
const pub = u => ({ username: u.username, bal: u.balance, net: u.net });
/* VIP: ranks by total wagered. Rakeback is a share of the ~1% house edge on every bet. */
const VIP = [
  { name: 'Unranked', w: 0, rb: 0, up: 0 }, { name: 'Bronze', w: 1e3, rb: .05, up: 50 }, { name: 'Silver', w: 1e4, rb: .08, up: 250 },
  { name: 'Gold', w: 5e4, rb: .1, up: 1000 }, { name: 'Platinum', w: 2.5e5, rb: .15, up: 5000 }, { name: 'Diamond', w: 1e6, rb: .2, up: 20000 },
];
const tierOf = w => { let t = 0; VIP.forEach((v, i) => { if (w >= v.w) t = i; }); return t; };
const DAY = 24 * 3600 * 1000, WEEK = 7 * DAY, LOSSBACK = { day: { pct: .05, ms: DAY, net: 'ld_net', at: 'ld_at' }, week: { pct: .1, ms: WEEK, net: 'lw_net', at: 'lw_at' } };
const SPIN = [[10, 30], [25, 25], [50, 20], [100, 13], [250, 7], [500, 4], [1000, 1]];
const lossOf = (u, k) => Math.max(0, Math.floor((u[LOSSBACK[k].net] - u.net) * LOSSBACK[k].pct));
const vipInfo = u => {
  const t = tierOf(u.wagered), nx = VIP[t + 1];
  return { tier: t, name: VIP[t].name, wagered: u.wagered, next: nx ? nx.w : null, nextName: nx ? nx.name : null, from: VIP[t].w, rbRate: VIP[t].rb,
    rakeback: Math.floor(u.rb_pending), levelUp: VIP.slice(u.vip_claimed + 1, t + 1).reduce((a, v) => a + v.up, 0),
    lossDay: lossOf(u, 'day'), lossDayAt: u.ld_at + DAY, lossWeek: lossOf(u, 'week'), lossWeekAt: u.lw_at + WEEK, spinAt: u.spin_at + DAY, rewardWager: REWARD_WAGER, tiers: VIP };
};
const profile = u => ({ ...pub(u), email: u.email || '', emailVerified: !!u.email_verified, isAdmin: !!u.is_admin, refBy: u.ref || '', created: u.created, refs: q.refs.get(u.username).n, bonusAt: (u.last_bonus || 0) + BONUS_MS, vip: vipInfo(u) });

// crude per-IP throttle on auth attempts
const tries = new Map();
const recent = k => (tries.get(k) || []).filter(x => Date.now() - x < 60000);
const blocked = (k, max) => recent(k).length >= max;
const strike = k => { const t = recent(k); t.push(Date.now()); tries.set(k, t); };
setInterval(() => { const n = Date.now(); for (const [k, v] of tries) if (!v.some(x => n - x < 60000)) tries.delete(k); q.purge.run(n); }, 60000).unref();

/* ---------- helpers for games ---------- */
class Err extends Error { constructor(m, c = 400) { super(m); this.code = c; } }
function bet(u, raw) {
  const a = raw;
  if (!Number.isInteger(a) || a < 1) throw new Err('Invalid bet');
  const row = q.userById.get(u.id);
  if (a > row.balance) throw new Err('Not enough coins');
  q.adjust.run(-a, -a, u.id); q.wager.run(a, a * .01 * VIP[tierOf(row.wagered)].rb, u.id);
  return a;
}
const pay = (u, x) => { q.adjust.run(x, x, u.id); };
/* recent results across all games (in memory) */
const feed = [];
const totals = { bets: 0, wagered: 0, best: 0 };
function record(u, game, a, payout, x) {
  totals.bets++; totals.wagered += a; if (a && payout / a > totals.best) totals.best = payout / a;
  feed.unshift({ n: u.username, g: game, a, m: a ? payout / a : 0, p: payout - a, x, t: Date.now() });
  if (feed.length > 300) feed.pop();
}
const wallet = u => pub(q.userById.get(u.id));
const walk = p => Math.max(.2, p * (1 + (R() - .46) * .09 * Math.min(2, Math.sqrt(p))));
const rugAt = p => R() < .006 + Math.max(0, p - 1) * .0015;

/* Standard: one shared round for everybody */
const AGG = 4; // ticks per displayed candle (one second)
const std = { ph: 'wait', t: 5, p: 1, pk: 1, cs: [], agg: [], h: [], stats: { n2: 0, n10: 0, n50: 0, best: 0 }, pos: new Map(), pl: new Map(), auto: new Map(), sold: new Map(), lost: null };
function loadRounds() {
  const rows = q.lastRounds.all();
  std.h = rows.slice(0, 14).map(r => ({ pk: r.peak, c: JSON.parse(r.closes) }));
  std.stats = { n2: 0, n10: 0, n50: 0, best: 0 };
  for (const r of rows) { if (r.peak >= 2) std.stats.n2++; if (r.peak >= 10) std.stats.n10++; if (r.peak >= 50) std.stats.n50++; std.stats.best = Math.max(std.stats.best, r.peak); }
}
loadRounds();
const streams = new Set();
function aggAdd(c) {
  const gi = Math.floor((std.cs.length - 1) / AGG), a = std.agg[gi];
  if (!a) std.agg.push({ o: c.o, c: c.c, h: c.h, l: c.l });
  else { a.c = c.c; a.h = Math.max(a.h, c.h); a.l = Math.min(a.l, c.l); }
}
function sellPos(uid, frac, p) {
  const pos = std.pos.get(uid), v = pos.sh * frac * p, cost = pos.cost * frac;
  q.adjust.run(v, v, uid); record({ username: pos.name }, 'crash', Math.round(cost), v);
  const pl = std.pl.get(uid); if (pl) pl.real += v;
  if (frac >= 1) std.pos.delete(uid); else { pos.sh -= pos.sh * frac; pos.cost -= cost; }
  return { value: v, cost };
}
setInterval(() => {
  const s = std;
  if (s.ph === 'wait') { s.t -= .25; if (s.t <= 0) { s.ph = 'run'; s.p = 1; s.pk = 1; s.cs = []; s.agg = []; } }
  else if (s.ph === 'run') {
    const o = s.p;
    if (rugAt(o)) {
      s.p = 0; s.ph = 'rug'; s.t = 3; s.cs.push({ o, c: .02, h: o, l: .02 }); aggAdd(s.cs[s.cs.length - 1]);
      const step = Math.max(1, Math.ceil(s.cs.length / 40));
      q.addRound.run(s.pk, JSON.stringify(s.cs.filter((_, i) => i % step === 0 || i === s.cs.length - 1).map(c => +c.c.toFixed(3))), Date.now());
      loadRounds();
      for (const pos of s.pos.values()) record({ username: pos.name }, 'crash', Math.round(pos.cost), 0);
      s.lost = s.pos; s.pos = new Map();
    } else {
      s.p = walk(o); s.pk = Math.max(s.pk, s.p); s.cs.push({ o, c: s.p, h: Math.max(o, s.p) * 1.01, l: Math.min(o, s.p) * .99 }); aggAdd(s.cs[s.cs.length - 1]);
      for (const [uid] of [...s.pos]) { const t = s.auto.get(uid); if (t && s.p >= t) s.sold.set(uid, sellPos(uid, 1, s.p)); }
    }
  } else { s.t -= .25; if (s.t <= 0) { s.ph = 'wait'; s.t = 5; s.p = 1; s.cs = []; s.agg = []; s.lost = null; s.pl = new Map(); } }
  const players = [...s.pl.values()].map(x => {
    const pos = s.pos.get(x.uid), pnl = x.real + (pos ? pos.sh * s.p : 0) - x.cost;
    return { n: x.name, pnl, pct: x.cost ? pnl / x.cost * 100 : 0 };
  }).sort((a, b) => b.pnl - a.pnl).slice(0, 12);
  const cs = s.agg.slice(-40);
  const base = { ph: s.ph, t: s.t, p: s.p, pk: s.pk, h: s.h, stats: s.stats, cs, off: s.agg.length - cs.length, players };
  for (const c of streams) {
    const pos = s.pos.get(c.uid) || (s.lost && s.lost.get(c.uid)), sold = s.sold.get(c.uid);
    const msg = { ...base, pos: pos || null, lost: !!(s.ph === 'rug' && s.lost && s.lost.get(c.uid)), auto: s.auto.get(c.uid) || 0 };
    if (sold) { msg.sold = sold; Object.assign(msg, pub(q.userById.get(c.uid))); }
    c.res.write('data:' + JSON.stringify(msg) + '\n\n');
  }
  s.sold.clear();
}, 250).unref();

/* in-progress BBC / Clusters rounds live in the DB so a restart never eats a bet */
const games = {
  get: (uid, k) => { const r = q.getG.get(uid, k); return r ? JSON.parse(r.state) : null; },
  set: (uid, k, g) => q.setG.run(uid, k, JSON.stringify(g)),
  del: (uid, k) => q.delG.run(uid, k),
};
const BBC_UNIT_MS = 900; // marker phase advances 1 unit per 900ms (client uses the same)
const tri = x => Math.abs(((x % 2) + 2) % 2 - 1);
const cmul = (n, k = 5) => { let m = .97; for (let i = 0; i < n; i++) m *= (25 - i) / (25 - k - i); return m; };

/* Wheel: 20 segments per risk level, each about 99% return */
const WHEEL = {
  low: [1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0],
  medium: [0, 1.9, 0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.9, 0, 1.5, 0, 2, 0, 1.5, 0, 3],
  high: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 19.8],
};
/* Moles: pick 1-5 of 9 holes, 3 moles pop up; pay by hits (about 96% return) */
const MOLES = { 1: [0, 2.9], 2: [0, 1.2, 4.4], 3: [0, 0, 3.5, 18], 4: [0, .5, 1.5, 4], 5: [0, .3, 1.2, 2.4] };

/* Monte Carlo odds for Breakout targets and Straddle, computed once at startup */
const BO_T = [1.1, 1.2, 1.3, 1.5, 1.75, 2, 2.5, 3, 4, 5, 7.5, 10, 15, 20, 30, 50, 75, 100];
const ODDS = (() => {
  const N = 20000, hit = BO_T.map(() => 0); let str = 0;
  for (let i = 0; i < N; i++) {
    let p = 1, pk = 1;
    for (let n = 0; n < 5000 && !rugAt(p); n++) { p = walk(p); if (p > pk) pk = p; }
    BO_T.forEach((t, j) => { if (pk >= t) hit[j]++; });
    p = 1; for (let n = 0; n < 12; n++) p = Math.max(.3, p * (1 + (R() - .5) * .14));
    if (Math.abs(p - 1) >= .1) str++;
  }
  return { bo: BO_T.map((t, j) => [t, hit[j] / N]), str: str / N, wheel: WHEEL, moles: MOLES };
})();

/* slot artwork in public/slots */
let slotCache = { at: 0, files: {} };
const SLOT_FILES = () => {
  if (Date.now() - slotCache.at < 10000) return slotCache.files;
  const files = {};
  try {
    const list = fs.readdirSync(path.join(PUBLIC, 'slots')).filter(f => /\.(png|jpe?g|webp|gif|avif)$/i.test(f)).sort();
    list.forEach((f, i) => { files[i + 1] = 'slots/' + f; });
  } catch {}
  slotCache = { at: Date.now(), files }; return files;
};

/* ---------- API ---------- */
const routes = {
  'POST /signup': (u, b, req, res) => {
    const name = String(b.username || '').trim(), pw = String(b.password || ''), email = String(b.email || '').trim().slice(0, 120);
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Err('Username: 3-16 letters, numbers or _');
    if (pw.length < 8 || pw.length > 200) throw new Err('Password must be 8+ characters');
    if (!validEmail(email)) throw new Err('Enter a valid email address');
    const ip = 'su|' + req.socket.remoteAddress;
    if (blocked(ip, 20)) throw new Err('Too many sign-ups, wait a minute', 429);
    if (q.userByName.get(name)) throw new Err('Username taken', 409);
    strike(ip);
    const salt = crypto.randomBytes(16);
    const referrer = q.userByName.get(String(b.ref || '').trim());
    const id = q.addUser.run(name, salt, hashPw(pw, salt), START_COINS, Date.now(), referrer ? referrer.username : null, email || null).lastInsertRowid;
    res.setHeader('Set-Cookie', cookie(newSession(Number(id)), SESSION_MS / 1000));
    return pub(q.userById.get(id));
  },
  'POST /login': (u, b, req, res) => {
    const key = 'li|' + req.socket.remoteAddress + '|' + String(b.username || '').trim().toLowerCase();
    if (blocked(key, 8)) throw new Err('Too many attempts, wait a minute', 429);
    const row = q.userByName.get(String(b.username || '').trim()), pw = String(b.password || '');
    const salt = row ? row.salt : Buffer.alloc(16);
    const h = hashPw(pw.slice(0, 200), salt);
    if (!row || !crypto.timingSafeEqual(h, row.hash)) { strike(key); throw new Err('Wrong username or password', 401); }
    res.setHeader('Set-Cookie', cookie(newSession(row.id), SESSION_MS / 1000));
    return pub(row);
  },
  'POST /logout': (u, b, req, res) => {
    const m = /(?:^|;\s*)rug_s=([\w-]+)/.exec(req.headers.cookie || '');
    if (m) q.delSession.run(sha(m[1]));
    res.setHeader('Set-Cookie', cookie('', 0));
    return {};
  },
  'GET /health': () => { db.prepare('SELECT 1').get(); return { ok: true }; },
  'GET /feed': (u, b, req, res, url) => {
    const g = url.searchParams.get('game'), mine = url.searchParams.get('mine') === '1';
    return { rows: feed.filter(r => (!g || r.g === g) && (!mine || (u && r.n === u.username))).slice(0, 40) };
  },
  'GET /odds': () => ODDS,
  'GET /me': u => (u ? profile(u) : { guest: true }),
  'GET /stats': () => ({ players: q.count.get().n, online: streams.size, ...totals }),
  'POST /bonus': u => {
    const now = Date.now(), row = q.userById.get(u.id);
    needWager(row);
    if ((row.last_bonus || 0) + BONUS_MS > now) throw new Err('Your next reward is not ready yet');
    q.bonus.run(BONUS, now, u.id); // a gift, so it does not count as profit
    q.addTx.run(u.id, 'Bonus', BONUS, 'COIN', 'Daily drop', now);
    return { ...profile(q.userById.get(u.id)), amount: BONUS };
  },
  'POST /rakeback': u => {
    const row = q.userById.get(u.id);
    needWager(row);
    const amt = Math.floor(row.rb_pending);
    if (amt < 1) throw new Err('No rakeback to claim yet');
    q.gift.run(amt, u.id); q.setCol.rb_pending.run(row.rb_pending - amt, u.id);
    q.addTx.run(u.id, 'Rakeback', amt, 'COIN', 'VIP rakeback claim', Date.now());
    return { ...profile(q.userById.get(u.id)), amount: amt };
  },
  'POST /lossback': (u, b) => {
    const k = b.period === 'week' ? 'week' : 'day', L = LOSSBACK[k], row = q.userById.get(u.id), now = Date.now();
    needWager(row);
    if (row[L.at] + L.ms > now) throw new Err('Not ready yet');
    const amt = lossOf(row, k); if (amt < 1) throw new Err('No losses to give back yet');
    q.gift.run(amt, u.id); q.setCol[L.net].run(row.net, u.id); q.setCol[L.at].run(now, u.id);
    q.addTx.run(u.id, 'Loss-back', amt, 'COIN', k === 'week' ? 'Weekly loss-back' : 'Daily loss-back', now);
    return { ...profile(q.userById.get(u.id)), amount: amt };
  },
  'POST /levelup': u => {
    const row = q.userById.get(u.id);
    needWager(row);
    const v = vipInfo(row); if (!v.levelUp) throw new Err('Reach the next rank to unlock a bonus');
    q.gift.run(v.levelUp, u.id); q.setCol.vip_claimed.run(v.tier, u.id);
    q.addTx.run(u.id, 'Level-up', v.levelUp, 'COIN', 'Reached ' + v.name, Date.now());
    return { ...profile(q.userById.get(u.id)), amount: v.levelUp };
  },
  'POST /spin': u => {
    const row = q.userById.get(u.id), now = Date.now();
    needWager(row);
    if (row.spin_at + DAY > now) throw new Err('Your next free spin is not ready yet');
    let r = crypto.randomInt(100), i = 0; while (r >= SPIN[i][1]) { r -= SPIN[i][1]; i++; }
    q.gift.run(SPIN[i][0], u.id); q.setCol.spin_at.run(now, u.id);
    q.addTx.run(u.id, 'Lucky spin', SPIN[i][0], 'COIN', 'Daily lucky spin', now);
    return { ...profile(q.userById.get(u.id)), amount: SPIN[i][0], index: i, prizes: SPIN.map(p => p[0]) };
  },
  'GET /transactions': u => ({ rows: q.txs.all(u.id) }),
  'POST /profile/username': (u, b) => {
    const name = String(b.username || '').trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Err('Username: 3-16 letters, numbers or _');
    const ex = q.userByName.get(name);
    if (ex && ex.id !== u.id) throw new Err('Username taken', 409);
    q.setCol.username.run(name, u.id);
    return profile(q.userById.get(u.id));
  },
  'POST /profile/email': (u, b) => {
    const email = String(b.email || '').trim().slice(0, 120);
    if (!email || !validEmail(email)) throw new Err('Enter a valid email address');
    const row = q.userById.get(u.id);
    if ((row.email || '').toLowerCase() !== email.toLowerCase()) {
      q.setCol.email.run(email, u.id);
      q.setCol.email_verified.run(0, u.id);
    }
    return profile(q.userById.get(u.id));
  },
  'POST /profile/ref': (u, b) => {
    const ref = String(b.ref || '').trim();
    if (!ref) throw new Err('Enter a referral username');
    const row = q.userById.get(u.id);
    if (row.ref) throw new Err('Referral is already set');
    if (ref.toLowerCase() === row.username.toLowerCase()) throw new Err('You cannot refer yourself');
    const target = q.userByName.get(ref);
    if (!target) throw new Err('Referral user not found');
    q.setCol.ref.run(target.username, u.id);
    return profile(q.userById.get(u.id));
  },
  'GET /admin/users': u => { needAdmin(u); return { rows: q.allUsers.all() }; },
  'POST /admin/user/balance': (u, b) => {
    needAdmin(u);
    const id = Number(b.userId), bal = Number(b.balance);
    if (!Number.isInteger(id) || !Number.isFinite(bal) || bal < 0) throw new Err('Invalid user or balance');
    const target = q.userById.get(id); if (!target) throw new Err('User not found', 404);
    const diff = bal - target.balance;
    q.setBal.run(bal, id);
    if (diff !== 0) q.addTx.run(id, diff > 0 ? 'Deposit' : 'Withdrawal', Math.abs(diff), 'COIN', 'Admin balance update', Date.now());
    return { ok: true, user: q.allUsers.all().find(r => r.id === id) };
  },
  'POST /admin/user/password': (u, b) => {
    needAdmin(u);
    const id = Number(b.userId), pw = String(b.password || '');
    if (!Number.isInteger(id) || pw.length < 8 || pw.length > 200) throw new Err('Password must be 8+ characters');
    const target = q.userById.get(id); if (!target) throw new Err('User not found', 404);
    const salt = crypto.randomBytes(16);
    q.setPw.run(salt, hashPw(pw, salt), id);
    return { ok: true };
  },
  'POST /admin/user/verify': (u, b) => {
    needAdmin(u);
    const id = Number(b.userId), v = b.verified ? 1 : 0;
    const target = q.userById.get(id); if (!target) throw new Err('User not found', 404);
    q.setCol.email_verified.run(v, id);
    return { ok: true, verified: !!v };
  },
  'GET /admin/tickets': u => { needAdmin(u); return { rows: q.allTickets.all() }; },
  'POST /admin/ticket/reply': (u, b) => {
    needAdmin(u);
    const id = Number(b.id), reply = String(b.reply || '').trim().slice(0, 1000), status = String(b.status || 'Answered').slice(0, 20);
    if (!Number.isInteger(id) || !reply) throw new Err('Enter a reply message');
    q.replyTicket.run(reply, Date.now(), status, id);
    return { ok: true };
  },
  'GET /tickets': u => ({ rows: q.tickets.all(u.id) }),
  'POST /tickets': (u, b) => {
    const cat = String(b.cat || '').slice(0, 40), sub = String(b.sub || '').trim().slice(0, 80), msg = String(b.msg || '').trim().slice(0, 1000);
    if (!cat || !sub || !msg) throw new Err('Fill in a topic, subject and message');
    const k = 'tk|' + u.id; if (blocked(k, 5)) throw new Err('Too many tickets, try again later'); strike(k);
    return { id: Number(q.addTicket.run(u.id, cat, sub, msg, Date.now()).lastInsertRowid) };
  },
  'GET /slots': () => ({ files: SLOT_FILES() }),
  'GET /chat': (u, b, req, res, url) => ({ rows: q.chatAfter.all(Math.max(0, +url.searchParams.get('after') || 0)).reverse() }),
  'POST /chat': (u, b) => {
    const t = String(b.text || '').replace(/\s+/g, ' ').trim();
    if (!t || t.length > 200) throw new Err('Messages are 1-200 characters');
    const k = 'chat|' + u.id; if (blocked(k, 1)) throw new Err('Slow down a little');
    tries.set(k, [Date.now() - 58500]); // one message every 1.5s
    const id = q.addChat.run(u.username, t, Date.now()).lastInsertRowid; if (id % 50 === 0) q.chatTrim.run();
    return { id: Number(id) };
  },
  'GET /leaderboard': (u, b, req, res, url) => {
    const sort = url.searchParams.get('sort') === 'balance' ? 'balance' : 'net';
    const out = { rows: q.board[sort].all(), total: q.count.get().n };
    if (u) { const me = q.userById.get(u.id); out.me = { handle: me.username, net: Math.trunc(me.net), balance: Math.trunc(me.balance), rank: q.rank[sort].get(me[sort]).n }; }
    return out;
  },
  'POST /reset': u => { q.reset.run(START_COINS, u.id); q.setCol.ld_net.run(0, u.id); q.setCol.lw_net.run(0, u.id); std.pos.delete(u.id); std.pl.delete(u.id); std.auto.delete(u.id); q.delAllG.run(u.id); return wallet(u); },

  'GET /active': u => {
    const b = games.get(u.id, 'bbc'), c = games.get(u.id, 'clu');
    return { bbc: b && { off: b.off, elapsed: Date.now() - b.t0 }, clu: c && { open: c.open, k: c.k, a: c.a } };
  },

  'POST /std/buy': (u, b) => {
    if (std.ph === 'rug') throw new Err('Round is over');
    const a = bet(u, b.bet), p = std.ph === 'run' ? std.p : 1;
    const cur = std.pos.get(u.id) || { sh: 0, cost: 0, buys: [], name: u.username };
    cur.sh += a / p; cur.cost += a; cur.buys.push({ i: Math.max(0, std.agg.length - 1), p, a });
    std.pos.set(u.id, cur);
    const pl = std.pl.get(u.id) || { uid: u.id, name: u.username, cost: 0, real: 0 };
    pl.cost += a; std.pl.set(u.id, pl);
    return wallet(u);
  },
  'POST /std/sell': (u, b) => {
    const pct = b.pct === undefined ? 100 : b.pct;
    if (!Number.isInteger(pct) || pct < 1 || pct > 100) throw new Err('Invalid percent');
    if (std.ph !== 'run' || !std.pos.get(u.id)) throw new Err('Nothing to sell');
    return { ...sellPos(u.id, pct / 100, std.p), ...wallet(u) };
  },
  'POST /std/auto': (u, b) => {
    const t = +b.target;
    if (!(t === 0 || (t >= 1.1 && t <= 1000))) throw new Err('Target must be 0 (off) or 1.1x-1000x');
    if (t) std.auto.set(u.id, t); else std.auto.delete(u.id);
    return { auto: t };
  },

  'POST /dice': (u, b) => {
    const t = +b.target, over = !!b.over;
    if (!(Number.isInteger(t) && t >= 2 && t <= 98)) throw new Err('Target must be 2-98');
    const mult = +(99 / (over ? 100 - t : t)).toFixed(4), a = bet(u, b.bet), roll = crypto.randomInt(10000) / 100;
    const win = over ? roll > t : roll < t;
    if (win) pay(u, a * mult);
    record(u, 'dice', a, win ? a * mult : 0, roll);
    return { ...wallet(u), roll, win, mult, amount: a };
  },
  'POST /wheel': (u, b) => {
    const segs = WHEEL[b.risk]; if (!segs) throw new Err('Pick a risk level');
    const a = bet(u, b.bet), i = crypto.randomInt(segs.length), m = segs[i];
    if (m) pay(u, a * m);
    record(u, 'wheel', a, a * m, i);
    return { ...wallet(u), i, m, amount: a };
  },
  'POST /moles': (u, b) => {
    const h = Array.isArray(b.holes) ? b.holes : [];
    if (!h.length || h.length > 5 || new Set(h).size !== h.length || !h.every(x => Number.isInteger(x) && x >= 0 && x <= 8)) throw new Err('Pick 1-5 holes');
    const a = bet(u, b.bet), moles = new Set(); while (moles.size < 3) moles.add(crypto.randomInt(9));
    const hits = h.filter(x => moles.has(x)).length, m = MOLES[h.length][hits];
    if (m) pay(u, a * m);
    record(u, 'moles', a, a * m, hits);
    return { ...wallet(u), moles: [...moles], hits, m, amount: a };
  },
  'POST /tot': (u, b) => {
    if (![0, 1, 2].includes(b.door)) throw new Err('Pick a door');
    const a = bet(u, b.bet), w = crypto.randomInt(3);
    if (b.door === w) pay(u, a * 2.85);
    record(u, 'tot', a, b.door === w ? a * 2.85 : 0, b.door === w ? 'treat' : 'trick');
    return { ...wallet(u), winner: w, win: b.door === w, amount: a };
  },

  'POST /bbc/start': (u, b) => {
    if (games.get(u.id, 'bbc')) throw new Err('Round already running');
    const a = bet(u, b.bet), off = R() * 2;
    games.set(u.id, 'bbc', { a, off, t0: Date.now() });
    return { ...wallet(u), off };
  },
  'POST /bbc/stop': (u, b) => {
    const g = games.get(u.id, 'bbc');
    if (!g) throw new Err('No round running');
    games.del(u.id, 'bbc');
    // The client reports how long its marker had run when the player clicked, so the result is
    // exactly what they saw. Its clock starts after ours, so a genuine report is never ahead of
    // the server's elapsed time; anything implausible falls back to the server's own timing.
    const se = Date.now() - g.t0, at = +b.at;
    const ms = Number.isFinite(at) && at >= 0 && at <= se && at >= se - 5000 ? at : se;
    const p = tri(g.off + ms / BBC_UNIT_MS), d = Math.abs(p - .5);
    const m = d <= .04 ? 5 : d <= .1 ? 2 : d <= .2 ? 1 : 0;
    pay(u, g.a * m); record(u, 'bbc', g.a, g.a * m);
    return { ...wallet(u), mult: m, pos: p, amount: g.a };
  },

  'POST /clu/start': (u, b) => {
    if (games.get(u.id, 'clu')) throw new Err('Round already running');
    const k = b.mines === undefined ? 5 : b.mines;
    if (!Number.isInteger(k) || k < 1 || k > 20) throw new Err('Rugs must be 1-20');
    const a = bet(u, b.bet), m = new Set();
    while (m.size < k) m.add(crypto.randomInt(25));
    games.set(u.id, 'clu', { a, k, m: [...m], open: [] });
    return { ...wallet(u), k, next: cmul(1, k) };
  },
  'POST /clu/pick': (u, b) => {
    const g = games.get(u.id, 'clu');
    if (!g) throw new Err('No round running');
    if (!Number.isInteger(b.i) || b.i < 0 || b.i > 24 || g.open.includes(b.i)) throw new Err('Bad tile');
    if (g.m.includes(b.i)) { games.del(u.id, 'clu'); record(u, 'clu', g.a, 0); return { ...wallet(u), mine: true, mines: g.m, amount: g.a }; }
    g.open.push(b.i); games.set(u.id, 'clu', g);
    const n = g.open.length;
    return { mine: false, n, mult: cmul(n, g.k), next: n < 25 - g.k ? cmul(n + 1, g.k) : null, safeLeft: 25 - g.k - n };
  },
  'POST /clu/cash': u => {
    const g = games.get(u.id, 'clu');
    if (!g || !g.open.length) throw new Err('Nothing to cash out');
    games.del(u.id, 'clu');
    const v = g.a * cmul(g.open.length, g.k); pay(u, v); record(u, 'clu', g.a, v);
    return { ...wallet(u), value: v, mines: g.m };
  },

  'POST /cf': (u, b) => {
    if (b.pick !== 'g' && b.pick !== 'r') throw new Err('Pick a color');
    const a = bet(u, b.bet), green = R() < .5, win = (b.pick === 'g') === green;
    if (win) pay(u, a * 1.95);
    record(u, 'cf', a, win ? a * 1.95 : 0, green ? 'g' : 'r');
    return { ...wallet(u), green, win, amount: a };
  },

  // Breakout / Straddle: the whole run is decided on the server; the path is sent so the client can animate it.
  'POST /bo': (u, b) => {
    const t = Math.min(100, Math.max(1.1, +b.target || 2));
    const a = bet(u, b.bet), path = [];
    let p = 1, win = false;
    for (let i = 0; i < 5000; i++) {
      if (rugAt(p)) { path.push(0); break; }
      p = walk(p); path.push(+p.toFixed(4));
      if (p >= t) { win = true; break; }
    }
    if (win) pay(u, a * t);
    record(u, 'bo', a, win ? a * t : 0, +t.toFixed(2));
    return { ...wallet(u), path, target: t, win, amount: a };
  },
  'POST /str': (u, b) => {
    const a = bet(u, b.bet), path = [];
    let p = 1;
    for (let n = 0; n < 12; n++) { p = Math.max(.3, p * (1 + (R() - .5) * .14)); path.push(+p.toFixed(4)); }
    const win = Math.abs(p - 1) >= .1;
    if (win) pay(u, a * 2);
    record(u, 'str', a, win ? a * 2 : 0);
    return { ...wallet(u), path, win, amount: a };
  },
};
const open = new Set(['GET /slots', 'GET /stats', 'GET /chat', 'GET /health', 'GET /odds', 'POST /signup', 'POST /login', 'POST /logout', 'GET /me', 'GET /leaderboard', 'GET /feed']);

/* ---------- http ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif' };
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
};
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...HEADERS, ...(res.getHeader('Set-Cookie') ? { 'Set-Cookie': res.getHeader('Set-Cookie') } : {}) }); res.end(JSON.stringify(obj)); };

function readBody(req) {
  return new Promise((ok, no) => {
    let s = ''; req.on('data', c => { s += c; if (s.length > 10000) { no(new Err('Too large', 413)); req.destroy(); } });
    req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch { no(new Err('Bad JSON')); } });
    req.on('error', no);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      const sub = url.pathname.slice(4);
      if (req.method === 'GET' && sub === '/std/stream') {
        // spectators (not signed in) get the same live round without any position
        if (streams.size >= 1000) return send(res, 503, { error: 'Too many viewers' });
        const u = userFrom(req);
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no', ...HEADERS });
        res.write('retry: 2000\n\n');
        const c = { res, uid: u ? u.id : 0 }; streams.add(c);
        const drop = () => streams.delete(c); req.on('close', drop); res.on('error', drop);
        return;
      }
      const key = req.method + ' ' + sub, fn = routes[key];
      if (!fn) return send(res, 404, { error: 'Not found' });
      let body = {};
      if (req.method === 'POST') {
        if (!(req.headers['content-type'] || '').startsWith('application/json')) throw new Err('JSON only', 415);
        body = await readBody(req);
      }
      const u = userFrom(req);
      if (!open.has(key) && !u) throw new Err('Not signed in', 401);
      return send(res, 200, fn(u, body, req, res, url));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = path.join(PUBLIC, rel);
    if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404, HEADERS); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', ...HEADERS });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    if (!(e instanceof Err)) console.error(e);
    send(res, e instanceof Err ? e.code : 500, { error: e instanceof Err ? e.message : 'Server error' });
  }
});

if (require.main === module) {
  server.listen(PORT, () => console.log('DRIFT listening on http://localhost:' + PORT));
  const stop = () => {
    // a round cut short by a restart is void: give back what open positions cost
    for (const [uid, pos] of std.pos) q.adjust.run(pos.cost, pos.cost, uid);
    std.pos.clear();
    for (const c of streams) c.res.end();
    server.close(() => { db.close(); process.exit(0); });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
module.exports = { server, db };
