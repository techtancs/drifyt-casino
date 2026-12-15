'use strict';
// DRIFT Casino API: every route, written for Postgres + serverless. Used by api/[...path].js (Vercel) and server.js (local).
const crypto = require('crypto');
const { promisify } = require('util');
const db = require('./db');
const crash = require('./crash');
const { Err, R, walk, rugAt, WHEEL, MOLES, VIP, tierOf } = require('./util');
const ODDS = require('./odds.json');
const SLOTS = require('./slots.json');

const scrypt = promisify(crypto.scrypt);
const START_COINS = 0, SESSION_MS = 30 * 24 * 3600 * 1000;
const hashPw = (pw, salt) => scrypt(pw, salt, 64);
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const validEmail = e => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const needAdmin = u => { if (!u || !u.is_admin) throw new Err('Admin access required', 403); };
const pub = u => ({ username: u.username, bal: u.balance, net: u.net });
const isUnique = e => e && e.code === '23505';

/* ---------- admin account (credentials come from environment variables, never from the code) ---------- */
let adminReady;
function ensureAdmin() {
  if (!adminReady) adminReady = (async () => {
    const name = (process.env.ADMIN_USERNAME || '').trim(), pw = process.env.ADMIN_PASSWORD || '';
    if (!name || !pw) return;
    const ex = await db.one('select id, is_admin from users where lower(username)=lower($1)', [name]);
    if (!ex) {
      const salt = crypto.randomBytes(16);
      await db.query('insert into users(username,salt,hash,balance,net,created,is_admin) values($1,$2,$3,$4,0,$5,1) on conflict do nothing', [name, salt, await hashPw(pw, salt), START_COINS, Date.now()]);
    } else if (!ex.is_admin) await db.query('update users set is_admin=1 where id=$1', [ex.id]);
  })().catch(e => { adminReady = null; console.error('ensureAdmin failed', e.message); });
  return adminReady;
}

/* ---------- sessions & rate limits (stored in the database, since function instances share no memory) ---------- */
const COOKIE_RE = /(?:^|;\s*)rug_s=([\w-]+)/;
const secure = req => process.env.COOKIE_SECURE === '1' || req.headers['x-forwarded-proto'] === 'https' || !!process.env.VERCEL;
const cookie = (req, v, maxAge) => `rug_s=${v}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure(req) ? '; Secure' : ''}`;
async function newSession(req, res, uid) {
  const tok = crypto.randomBytes(32).toString('base64url');
  await db.query('insert into sessions(token,user_id,expires) values($1,$2,$3)', [sha(tok), uid, Date.now() + SESSION_MS]);
  res.setHeader('Set-Cookie', cookie(req, tok, SESSION_MS / 1000));
}
async function userFrom(req) {
  const m = COOKIE_RE.exec(req.headers.cookie || ''); if (!m) return null;
  return db.one('select u.* from sessions s join users u on u.id=s.user_id where s.token=$1 and s.expires>$2', [sha(m[1]), Date.now()]);
}
const ipOf = req => String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || (req.socket && req.socket.remoteAddress) || '').split(',')[0].trim();
const blocked = async (k, max, ms = 60000) => (await db.one('select count(*) n from rate_hits where k=$1 and at>$2', [k, Date.now() - ms])).n >= max;
const strike = k => db.query('insert into rate_hits(k,at) values($1,$2)', [k, Date.now()]);
async function maybeClean() {                               // housekeeping, ~2% of write requests
  if (Math.random() > .02) return;
  const now = Date.now();
  await db.query('delete from rate_hits where at<$1', [now - 120000]);
  await db.query('delete from sessions where expires<=$1', [now]);
  await db.query('delete from feed where id < (select max(id)-300 from feed)');
  await db.query('delete from chat where id < (select max(id)-500 from chat)');
  await db.query('delete from crash_rounds where id < (select max(id)-30 from crash_rounds)');
}

/* ---------- accounts, VIP & rewards ---------- */
const BONUS = 100, BONUS_MS = 24 * 3600 * 1000, REWARD_WAGER = 10000;
const needWager = row => {
  if (row.wagered < REWARD_WAGER) throw new Err(`Wager ${REWARD_WAGER.toLocaleString()} coins ($${REWARD_WAGER / 100}) to unlock rewards (${Math.floor(row.wagered).toLocaleString()} wagered)`);
};
const DAY = 24 * 3600 * 1000, WEEK = 7 * DAY, LOSSBACK = { day: { pct: .05, ms: DAY, net: 'ld_net', at: 'ld_at' }, week: { pct: .1, ms: WEEK, net: 'lw_net', at: 'lw_at' } };
const SPIN = [[10, 30], [25, 25], [50, 20], [100, 13], [250, 7], [500, 4], [1000, 1]];
const lossOf = (u, k) => Math.max(0, Math.floor((u[LOSSBACK[k].net] - u.net) * LOSSBACK[k].pct));
const vipInfo = u => {
  const t = tierOf(u.wagered), nx = VIP[t + 1];
  return { tier: t, name: VIP[t].name, wagered: u.wagered, next: nx ? nx.w : null, nextName: nx ? nx.name : null, from: VIP[t].w, rbRate: VIP[t].rb,
    rakeback: Math.floor(u.rb_pending), levelUp: VIP.slice(u.vip_claimed + 1, t + 1).reduce((a, v) => a + v.up, 0),
    lossDay: lossOf(u, 'day'), lossDayAt: u.ld_at + DAY, lossWeek: lossOf(u, 'week'), lossWeekAt: u.lw_at + WEEK, spinAt: u.spin_at + DAY, rewardWager: REWARD_WAGER, tiers: VIP };
};
const userById = id => db.one('select * from users where id=$1', [id]);
const userByName = name => db.one('select * from users where lower(username)=lower($1)', [name]);
const profile = async u => ({ ...pub(u), email: u.email || '', emailVerified: !!u.email_verified, isAdmin: !!u.is_admin, refBy: u.ref || '', created: u.created,
  refs: (await db.one('select count(*) n from users where lower(ref)=lower($1)', [u.username])).n, bonusAt: (u.last_bonus || 0) + BONUS_MS, vip: vipInfo(u) });
const profileOf = async id => profile(await userById(id));
const addTx = (run, uid, type, amount, note) => run.query('insert into transactions(user_id,type,amount,currency,note,at) values($1,$2,$3,$4,$5,$6)', [uid, type, amount, 'COIN', note, Date.now()]);

/* ---------- betting helpers ---------- */
const checkBet = a => { if (!Number.isInteger(a) || a < 1) throw new Err('Invalid bet'); return a; };
const RAKE = `(case when wagered>=1000000 then .2 when wagered>=250000 then .15 when wagered>=50000 then .1 when wagered>=10000 then .08 when wagered>=1000 then .05 else 0 end)`;
/* place a bet and pay out its result in ONE atomic statement (so a crash between the two can never eat or invent coins) */
async function play(u, a, payout, game, x) {
  const w = await db.one(`update users set balance=balance-$1+$2, net=net-$1+$2, wagered=wagered+$1, rb_pending=rb_pending+$1*.01*${RAKE}
    where id=$3 and balance>=$1 returning username, balance, net`, [a, payout, u.id]);
  if (!w) throw new Err('Not enough coins');
  await crash.record(db, u.username, game, a, payout, x);
  await maybeClean();
  return pub(w);
}
/* take a bet now, pay later (Big Bass Clusters / Mines), inside the caller's transaction */
async function takeBet(t, uid, a) {
  const w = await t.one(`update users set balance=balance-$1, net=net-$1, wagered=wagered+$1, rb_pending=rb_pending+$1*.01*${RAKE} where id=$2 and balance>=$1 returning username, balance, net`, [a, uid]);
  if (!w) throw new Err('Not enough coins');
  return w;
}
const payTx = (t, uid, x) => t.one('update users set balance=balance+$1, net=net+$1 where id=$2 returning username, balance, net', [x, uid]);
const BBC_UNIT_MS = 900;
const tri = x => Math.abs(((x % 2) + 2) % 2 - 1);
const cmul = (n, k = 5) => { let m = .97; for (let i = 0; i < n; i++) m *= (25 - i) / (25 - k - i); return m; };
const gameGet = async (run, uid, k, lock) => { const r = await run.one(`select state from games where user_id=$1 and kind=$2${lock ? ' for update' : ''}`, [uid, k]); return r ? JSON.parse(r.state) : null; };
const wallet = async id => pub(await db.one('select username, balance, net from users where id=$1', [id]));

/* ---------- API ---------- */
const routes = {
  'POST /signup': async (u, b, c) => {
    const name = String(b.username || '').trim(), pw = String(b.password || ''), email = String(b.email || '').trim().slice(0, 120);
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Err('Username: 3-16 letters, numbers or _');
    if (pw.length < 8 || pw.length > 200) throw new Err('Password must be 8+ characters');
    if (!validEmail(email)) throw new Err('Enter a valid email address');
    const ip = 'su|' + c.ip;
    if (await blocked(ip, 20)) throw new Err('Too many sign-ups, wait a minute', 429);
    if (await userByName(name)) throw new Err('Username taken', 409);
    await strike(ip);
    const salt = crypto.randomBytes(16), referrer = await userByName(String(b.ref || '').trim());
    const row = await db.one('insert into users(username,salt,hash,balance,net,created,ref,email) values($1,$2,$3,$4,0,$5,$6,$7) on conflict do nothing returning *',
      [name, salt, await hashPw(pw, salt), START_COINS, Date.now(), referrer ? referrer.username : null, email || null]);
    if (!row) throw new Err('Username taken', 409);
    await newSession(c.req, c.res, row.id);
    return pub(row);
  },
  'POST /login': async (u, b, c) => {
    const key = 'li|' + c.ip + '|' + String(b.username || '').trim().toLowerCase();
    if (await blocked(key, 8)) throw new Err('Too many attempts, wait a minute', 429);
    const row = await userByName(String(b.username || '').trim()), pw = String(b.password || '');
    const h = await hashPw(pw.slice(0, 200), row ? row.salt : Buffer.alloc(16));
    if (!row || !crypto.timingSafeEqual(h, row.hash)) { await strike(key); throw new Err('Wrong username or password', 401); }
    await newSession(c.req, c.res, row.id);
    return pub(row);
  },
  'POST /logout': async (u, b, c) => {
    const m = COOKIE_RE.exec(c.req.headers.cookie || '');
    if (m) await db.query('delete from sessions where token=$1', [sha(m[1])]);
    c.res.setHeader('Set-Cookie', cookie(c.req, '', 0));
    return {};
  },
  'GET /health': async () => { await db.query('select 1'); return { ok: true }; },
  'GET /feed': async (u, b, c) => {
    const g = c.url.searchParams.get('game'), mine = c.url.searchParams.get('mine') === '1';
    if (mine && !u) return { rows: [] };
    return { rows: await db.all('select n, g, a, m, p, x, t from feed where ($1::text is null or g=$1) and (not $2 or n=$3) order by id desc limit 40', [g, mine, u ? u.username : '']) };
  },
  'GET /odds': async () => ODDS,
  'GET /me': async u => (u ? profile(u) : { guest: true }),
  'GET /stats': async () => {
    const [p, t] = await Promise.all([db.one('select count(*) n from users'), db.one('select bets, wagered, best from totals where id=1')]);
    return { players: p.n, online: 0, bets: t.bets, wagered: t.wagered, best: t.best };
  },
  'POST /bonus': async u => {
    const now = Date.now(), row = await userById(u.id);
    needWager(row);
    if ((row.last_bonus || 0) + BONUS_MS > now) throw new Err('Your next reward is not ready yet');
    await db.tx(async t => {
      const ok = await t.one('update users set balance=balance+$1, last_bonus=$2 where id=$3 and coalesce(last_bonus,0)+$4<=$2 returning id', [BONUS, now, u.id, BONUS_MS]); // a gift, so it does not count as profit
      if (!ok) throw new Err('Your next reward is not ready yet');
      await addTx(t, u.id, 'Bonus', BONUS, 'Daily drop');
    });
    return { ...await profileOf(u.id), amount: BONUS };
  },
  'POST /rakeback': async u => {
    const row = await userById(u.id);
    needWager(row);
    const amt = Math.floor(row.rb_pending);
    if (amt < 1) throw new Err('No rakeback to claim yet');
    await db.tx(async t => {
      const ok = await t.one('update users set balance=balance+$1, rb_pending=rb_pending-$1 where id=$2 and rb_pending>=$1 returning id', [amt, u.id]);
      if (!ok) throw new Err('No rakeback to claim yet');
      await addTx(t, u.id, 'Rakeback', amt, 'VIP rakeback claim');
    });
    return { ...await profileOf(u.id), amount: amt };
  },
  'POST /lossback': async (u, b) => {
    const k = b.period === 'week' ? 'week' : 'day', L = LOSSBACK[k], row = await userById(u.id), now = Date.now();
    needWager(row);
    if (row[L.at] + L.ms > now) throw new Err('Not ready yet');
    const amt = lossOf(row, k); if (amt < 1) throw new Err('No losses to give back yet');
    await db.tx(async t => {
      const ok = await t.one(`update users set balance=balance+$1, ${L.net}=$2, ${L.at}=$3 where id=$4 and ${L.at}=$5 returning id`, [amt, row.net, now, u.id, row[L.at]]);
      if (!ok) throw new Err('Not ready yet');
      await addTx(t, u.id, 'Loss-back', amt, k === 'week' ? 'Weekly loss-back' : 'Daily loss-back');
    });
    return { ...await profileOf(u.id), amount: amt };
  },
  'POST /levelup': async u => {
    const row = await userById(u.id);
    needWager(row);
    const v = vipInfo(row); if (!v.levelUp) throw new Err('Reach the next rank to unlock a bonus');
    await db.tx(async t => {
      const ok = await t.one('update users set balance=balance+$1, vip_claimed=$2 where id=$3 and vip_claimed=$4 returning id', [v.levelUp, v.tier, u.id, row.vip_claimed]);
      if (!ok) throw new Err('Reach the next rank to unlock a bonus');
      await addTx(t, u.id, 'Level-up', v.levelUp, 'Reached ' + v.name);
    });
    return { ...await profileOf(u.id), amount: v.levelUp };
  },
  'POST /spin': async u => {
    const row = await userById(u.id), now = Date.now();
    needWager(row);
    if (row.spin_at + DAY > now) throw new Err('Your next free spin is not ready yet');
    let r = crypto.randomInt(100), i = 0; while (r >= SPIN[i][1]) { r -= SPIN[i][1]; i++; }
    await db.tx(async t => {
      const ok = await t.one('update users set balance=balance+$1, spin_at=$2 where id=$3 and spin_at+$4<=$2 returning id', [SPIN[i][0], now, u.id, DAY]);
      if (!ok) throw new Err('Your next free spin is not ready yet');
      await addTx(t, u.id, 'Lucky spin', SPIN[i][0], 'Daily lucky spin');
    });
    return { ...await profileOf(u.id), amount: SPIN[i][0], index: i, prizes: SPIN.map(p => p[0]) };
  },
  'GET /transactions': async u => ({ rows: await db.all('select id, type, amount, currency, note, at from transactions where user_id=$1 order by id desc limit 60', [u.id]) }),
  'POST /profile/username': async (u, b) => {
    const name = String(b.username || '').trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Err('Username: 3-16 letters, numbers or _');
    const ex = await userByName(name);
    if (ex && ex.id !== u.id) throw new Err('Username taken', 409);
    try { await db.query('update users set username=$1 where id=$2', [name, u.id]); } catch (e) { if (isUnique(e)) throw new Err('Username taken', 409); throw e; }
    return profileOf(u.id);
  },
  'POST /profile/email': async (u, b) => {
    const email = String(b.email || '').trim().slice(0, 120);
    if (!email || !validEmail(email)) throw new Err('Enter a valid email address');
    if ((u.email || '').toLowerCase() !== email.toLowerCase()) await db.query('update users set email=$1, email_verified=0 where id=$2', [email, u.id]);
    return profileOf(u.id);
  },
  'POST /profile/ref': async (u, b) => {
    const ref = String(b.ref || '').trim();
    if (!ref) throw new Err('Enter a referral username');
    if (u.ref) throw new Err('Referral is already set');
    if (ref.toLowerCase() === u.username.toLowerCase()) throw new Err('You cannot refer yourself');
    const target = await userByName(ref);
    if (!target) throw new Err('Referral user not found');
    await db.query('update users set ref=$1 where id=$2', [target.username, u.id]);
    return profileOf(u.id);
  },
  'GET /admin/users': async u => { needAdmin(u); return { rows: await db.all('select id, username, email, email_verified, balance, net, wagered, is_admin, ref, created from users order by id desc') }; },
  'POST /admin/user/balance': async (u, b) => {
    needAdmin(u);
    const id = Number(b.userId), bal = Number(b.balance);
    if (!Number.isInteger(id) || !Number.isFinite(bal) || bal < 0) throw new Err('Invalid user or balance');
    await db.tx(async t => {
      const target = await t.one('select balance from users where id=$1 for update', [id]); if (!target) throw new Err('User not found', 404);
      const diff = bal - target.balance;
      await t.query('update users set balance=$1 where id=$2', [bal, id]);
      if (diff !== 0) await addTx(t, id, diff > 0 ? 'Deposit' : 'Withdrawal', Math.abs(diff), 'Admin balance update');
    });
    return { ok: true, user: await db.one('select id, username, email, email_verified, balance, net, wagered, is_admin, ref, created from users where id=$1', [id]) };
  },
  'POST /admin/user/password': async (u, b) => {
    needAdmin(u);
    const id = Number(b.userId), pw = String(b.password || '');
    if (!Number.isInteger(id) || pw.length < 8 || pw.length > 200) throw new Err('Password must be 8+ characters');
    if (!await userById(id)) throw new Err('User not found', 404);
    const salt = crypto.randomBytes(16);
    await db.query('update users set salt=$1, hash=$2 where id=$3', [salt, await hashPw(pw, salt), id]);
    return { ok: true };
  },
  'POST /admin/user/verify': async (u, b) => {
    needAdmin(u);
    const id = Number(b.userId), v = b.verified ? 1 : 0;
    if (!Number.isInteger(id) || !await userById(id)) throw new Err('User not found', 404);
    await db.query('update users set email_verified=$1 where id=$2', [v, id]);
    return { ok: true, verified: !!v };
  },
  'GET /admin/tickets': async u => { needAdmin(u); return { rows: await db.all('select t.id, t.user_id, u.username, u.email, t.cat, t.sub, t.msg, t.status, t.reply, t.replied_at, t.at from tickets t left join users u on u.id=t.user_id order by t.id desc limit 100') }; },
  'POST /admin/ticket/reply': async (u, b) => {
    needAdmin(u);
    const id = Number(b.id), reply = String(b.reply || '').trim().slice(0, 1000), status = String(b.status || 'Answered').slice(0, 20);
    if (!Number.isInteger(id) || !reply) throw new Err('Enter a reply message');
    await db.query('update tickets set reply=$1, replied_at=$2, status=$3 where id=$4', [reply, Date.now(), status, id]);
    return { ok: true };
  },
  'GET /tickets': async u => ({ rows: await db.all('select id, cat, sub, msg, status, reply, replied_at, at from tickets where user_id=$1 order by id desc limit 30', [u.id]) }),
  'POST /tickets': async (u, b) => {
    const cat = String(b.cat || '').slice(0, 40), sub = String(b.sub || '').trim().slice(0, 80), msg = String(b.msg || '').trim().slice(0, 1000);
    if (!cat || !sub || !msg) throw new Err('Fill in a topic, subject and message');
    const k = 'tk|' + u.id; if (await blocked(k, 5)) throw new Err('Too many tickets, try again later'); await strike(k);
    return { id: (await db.one('insert into tickets(user_id,cat,sub,msg,at) values($1,$2,$3,$4,$5) returning id', [u.id, cat, sub, msg, Date.now()])).id };
  },
  'GET /slots': async () => SLOTS,
  'GET /chat': async (u, b, c) => ({ rows: (await db.all('select id, name n, text t, at from chat where id > $1 order by id desc limit 60', [Math.max(0, +c.url.searchParams.get('after') || 0)])).reverse() }),
  'POST /chat': async (u, b) => {
    const t = String(b.text || '').replace(/\s+/g, ' ').trim();
    if (!t || t.length > 200) throw new Err('Messages are 1-200 characters');
    const k = 'chat|' + u.id; if (await blocked(k, 1, 1500)) throw new Err('Slow down a little'); await strike(k); // one message every 1.5s
    const id = (await db.one('insert into chat(name,text,at) values($1,$2,$3) returning id', [u.username, t, Date.now()])).id;
    await maybeClean();
    return { id };
  },
  'GET /leaderboard': async (u, b, c) => {
    const sort = c.url.searchParams.get('sort') === 'balance' ? 'balance' : 'net';
    const [rows, total] = await Promise.all([
      db.all(`select username handle, trunc(net)::bigint net, trunc(balance)::bigint balance from users order by ${sort} desc, id limit 50`),
      db.one('select count(*) n from users')]);
    const out = { rows, total: total.n };
    if (u) { const me = await userById(u.id); out.me = { handle: me.username, net: Math.trunc(me.net), balance: Math.trunc(me.balance), rank: (await db.one(`select count(*)+1 n from users where ${sort} > $1`, [me[sort]])).n }; }
    return out;
  },
  'POST /reset': async u => {
    await db.tx(async t => {
      await t.query('update users set balance=$1, net=0, ld_net=0, lw_net=0, crash_auto=0 where id=$2', [START_COINS, u.id]);
      await t.query('delete from games where user_id=$1', [u.id]);
      await t.query('delete from crash_positions where user_id=$1', [u.id]);
    });
    return wallet(u.id);
  },
  'GET /active': async u => {
    const [b, c] = await Promise.all([gameGet(db, u.id, 'bbc'), gameGet(db, u.id, 'clu')]);
    return { bbc: b && { off: b.off, elapsed: Date.now() - b.t0 }, clu: c && { open: c.open, k: c.k, a: c.a } };
  },

  'GET /std/state': async u => crash.state(u),
  'POST /std/buy': async (u, b) => crash.buy(u, b.bet),
  'POST /std/sell': async (u, b) => crash.sell(u, b.pct),
  'POST /std/auto': async (u, b) => crash.setAuto(u, b.target),

  'POST /dice': async (u, b) => {
    const t = +b.target, over = !!b.over;
    if (!(Number.isInteger(t) && t >= 2 && t <= 98)) throw new Err('Target must be 2-98');
    const mult = +(99 / (over ? 100 - t : t)).toFixed(4), a = checkBet(b.bet), roll = crypto.randomInt(10000) / 100;
    const win = over ? roll > t : roll < t;
    return { ...await play(u, a, win ? a * mult : 0, 'dice', roll), roll, win, mult, amount: a };
  },
  'POST /wheel': async (u, b) => {
    const segs = WHEEL[b.risk]; if (!segs) throw new Err('Pick a risk level');
    const a = checkBet(b.bet), i = crypto.randomInt(segs.length), m = segs[i];
    return { ...await play(u, a, a * m, 'wheel', i), i, m, amount: a };
  },
  'POST /moles': async (u, b) => {
    const h = Array.isArray(b.holes) ? b.holes : [];
    if (!h.length || h.length > 5 || new Set(h).size !== h.length || !h.every(x => Number.isInteger(x) && x >= 0 && x <= 8)) throw new Err('Pick 1-5 holes');
    const a = checkBet(b.bet), moles = new Set(); while (moles.size < 3) moles.add(crypto.randomInt(9));
    const hits = h.filter(x => moles.has(x)).length, m = MOLES[h.length][hits];
    return { ...await play(u, a, a * m, 'moles', hits), moles: [...moles], hits, m, amount: a };
  },
  'POST /tot': async (u, b) => {
    if (![0, 1, 2].includes(b.door)) throw new Err('Pick a door');
    const a = checkBet(b.bet), w = crypto.randomInt(3), win = b.door === w;
    return { ...await play(u, a, win ? a * 2.85 : 0, 'tot', win ? 'treat' : 'trick'), winner: w, win, amount: a };
  },

  'POST /bbc/start': async (u, b) => {
    const a = checkBet(b.bet), off = R() * 2;
    const w = await db.tx(async t => {
      const ins = await t.query(`insert into games(user_id,kind,state) values($1,'bbc',$2) on conflict do nothing`, [u.id, JSON.stringify({ a, off, t0: Date.now() })]);
      if (!ins.rowCount) throw new Err('Round already running');
      return takeBet(t, u.id, a);
    });
    return { ...pub(w), off };
  },
  'POST /bbc/stop': async (u, b) => {
    const w = await db.tx(async t => {
      const r = await t.one(`delete from games where user_id=$1 and kind='bbc' returning state`, [u.id]);
      if (!r) throw new Err('No round running');
      const g = JSON.parse(r.state);
      // The client reports how long its marker had run when the player clicked, so the result is exactly what they saw.
      // Its clock starts after ours, so a genuine report is never ahead of the server's elapsed time;
      // anything implausible falls back to the server's own timing.
      const se = Date.now() - g.t0, at = +b.at;
      const ms = Number.isFinite(at) && at >= 0 && at <= se && at >= se - 5000 ? at : se;
      const p = tri(g.off + ms / BBC_UNIT_MS), d = Math.abs(p - .5);
      const m = d <= .04 ? 5 : d <= .1 ? 2 : d <= .2 ? 1 : 0;
      const wl = await payTx(t, u.id, g.a * m); await crash.record(t, u.username, 'bbc', g.a, g.a * m);
      return { ...pub(wl), mult: m, pos: p, amount: g.a };
    });
    return w;
  },

  'POST /clu/start': async (u, b) => {
    const k = b.mines === undefined ? 5 : b.mines;
    if (!Number.isInteger(k) || k < 1 || k > 20) throw new Err('Rugs must be 1-20');
    const a = checkBet(b.bet), m = new Set();
    while (m.size < k) m.add(crypto.randomInt(25));
    const w = await db.tx(async t => {
      const ins = await t.query(`insert into games(user_id,kind,state) values($1,'clu',$2) on conflict do nothing`, [u.id, JSON.stringify({ a, k, m: [...m], open: [] })]);
      if (!ins.rowCount) throw new Err('Round already running');
      return takeBet(t, u.id, a);
    });
    return { ...pub(w), k, next: cmul(1, k) };
  },
  'POST /clu/pick': async (u, b) => db.tx(async t => {
    const g = await gameGet(t, u.id, 'clu', true);
    if (!g) throw new Err('No round running');
    if (!Number.isInteger(b.i) || b.i < 0 || b.i > 24 || g.open.includes(b.i)) throw new Err('Bad tile');
    if (g.m.includes(b.i)) {
      await t.query(`delete from games where user_id=$1 and kind='clu'`, [u.id]); await crash.record(t, u.username, 'clu', g.a, 0);
      return { ...pub(await t.one('select username, balance, net from users where id=$1', [u.id])), mine: true, mines: g.m, amount: g.a };
    }
    g.open.push(b.i); await t.query(`update games set state=$1 where user_id=$2 and kind='clu'`, [JSON.stringify(g), u.id]);
    const n = g.open.length;
    return { mine: false, n, mult: cmul(n, g.k), next: n < 25 - g.k ? cmul(n + 1, g.k) : null, safeLeft: 25 - g.k - n };
  }),
  'POST /clu/cash': async u => db.tx(async t => {
    const g = await gameGet(t, u.id, 'clu', true);
    if (!g || !g.open.length) throw new Err('Nothing to cash out');
    await t.query(`delete from games where user_id=$1 and kind='clu'`, [u.id]);
    const v = g.a * cmul(g.open.length, g.k), w = await payTx(t, u.id, v); await crash.record(t, u.username, 'clu', g.a, v);
    return { ...pub(w), value: v, mines: g.m };
  }),

  'POST /cf': async (u, b) => {
    if (b.pick !== 'g' && b.pick !== 'r') throw new Err('Pick a color');
    const a = checkBet(b.bet), green = R() < .5, win = (b.pick === 'g') === green;
    return { ...await play(u, a, win ? a * 1.95 : 0, 'cf', green ? 'g' : 'r'), green, win, amount: a };
  },

  // Breakout / Straddle: the whole run is decided on the server; the path is sent so the client can animate it.
  'POST /bo': async (u, b) => {
    const t = Math.min(100, Math.max(1.1, +b.target || 2));
    const a = checkBet(b.bet), path = [];
    let p = 1, win = false;
    for (let i = 0; i < 5000; i++) {
      if (rugAt(p)) { path.push(0); break; }
      p = walk(p); path.push(+p.toFixed(4));
      if (p >= t) { win = true; break; }
    }
    return { ...await play(u, a, win ? a * t : 0, 'bo', +t.toFixed(2)), path, target: t, win, amount: a };
  },
  'POST /str': async (u, b) => {
    const a = checkBet(b.bet), path = [];
    let p = 1;
    for (let n = 0; n < 12; n++) { p = Math.max(.3, p * (1 + (R() - .5) * .14)); path.push(+p.toFixed(4)); }
    const win = Math.abs(p - 1) >= .1;
    return { ...await play(u, a, win ? a * 2 : 0, 'str'), path, win, amount: a };
  },
};
const open = new Set(['GET /slots', 'GET /stats', 'GET /chat', 'GET /health', 'GET /odds', 'POST /signup', 'POST /login', 'POST /logout', 'GET /me', 'GET /leaderboard', 'GET /feed', 'GET /std/state']);

/* ---------- http ---------- */
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-store',
};
const send = (res, code, obj) => {
  for (const [k, v] of Object.entries(HEADERS)) res.setHeader(k, v);
  res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj));
};
async function readBody(req) {
  if (req.body !== undefined) {                              // on Vercel the body has already been parsed for us
    if (typeof req.body === 'string') { try { return req.body ? JSON.parse(req.body) : {}; } catch { throw new Err('Bad JSON'); } }
    return req.body;
  }
  return new Promise((ok, no) => {                           // local server: read the stream ourselves
    let s = ''; req.on('data', c => { s += c; if (s.length > 10000) { no(new Err('Too large', 413)); req.destroy(); } });
    req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch { no(new Err('Bad JSON')); } });
    req.on('error', no);
  });
}

async function handle(req, res) {
  try {
    const url = new URL(req.url, 'http://x');
    let sub = url.pathname.startsWith('/api/') ? url.pathname.slice(4) : null;
    if (sub === null && req.query && req.query.path) sub = '/' + [].concat(req.query.path).join('/');
    if (sub === null) return send(res, 404, { error: 'Not found' });
    const key = req.method + ' ' + sub, fn = routes[key];
    if (!fn) return send(res, 404, { error: 'Not found' });
    let body = {};
    if (req.method === 'POST') {
      if (!(req.headers['content-type'] || '').startsWith('application/json')) throw new Err('JSON only', 415);
      try { body = await readBody(req); } catch (e) { throw e instanceof Err ? e : new Err('Bad JSON'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Err('Bad JSON');
      if (JSON.stringify(body).length > 10000) throw new Err('Too large', 413);
    }
    await ensureAdmin();
    const u = await userFrom(req);
    if (!open.has(key) && !u) throw new Err('Not signed in', 401);
    return send(res, 200, await fn(u, body, { req, res, url, ip: ipOf(req) }));
  } catch (e) {
    if (!(e instanceof Err)) console.error(e);
    send(res, e instanceof Err ? e.code : 500, { error: e instanceof Err ? e.message : 'Server error' });
  }
}
module.exports = { handle };
