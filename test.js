'use strict';
// Integration tests. They need a PostgreSQL database: set TEST_DATABASE_URL (or DATABASE_URL) in .env or the shell.
// Everything runs inside a throw-away schema that is dropped at the end, so no real data is touched.
const assert = require('assert');
const crypto = require('crypto');
const { Client } = require('pg');

const url = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
if (!url) { console.error('Set TEST_DATABASE_URL (a PostgreSQL connection string) to run the tests.'); process.exit(1); }
const SCHEMA = 't_' + crypto.randomBytes(5).toString('hex');
process.env.DATABASE_URL = url; process.env.PG_SCHEMA = SCHEMA;
process.env.ADMIN_USERNAME = 'adminuser'; process.env.ADMIN_PASSWORD = 'admin-pass-123';
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || /host=\/|%2F/.test(url);
const sslOpt = local ? false : { rejectUnauthorized: false };

let db, crash, server, base, cookie = '';
async function call(p, body, ck = cookie, headers = {}) {
  const r = await fetch(base + '/api/' + p, body === undefined ? { headers: { cookie: ck, ...headers } } :
    { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ck, ...headers }, body: JSON.stringify(body) });
  const sc = r.headers.get('set-cookie'); if (sc && ck === cookie) cookie = sc.split(';')[0];
  return { status: r.status, j: await r.json(), headers: r.headers };
}
const q = (s, p) => db.query(s, p);
const t = (name, fn) => fn().then(() => console.log('ok  ' + name), e => { console.error('FAIL ' + name + '\n', e); process.exitCode = 1; });
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* move the live Crash round so that "now" falls where we want, using a seed whose path we know */
async function setRound(want) {
  const cur = await db.one('select * from crash_rounds order by id desc limit 1');
  let seed, path;
  for (let i = 0; ; i++) { seed = 'seed' + i; path = crash._test.genPath(seed); if (want.accept(path)) break; }
  const now = Date.now(), runAt = now - want.elapsedSteps(path) * 250 - 20 + (want.waitMs || 0), rug = runAt + path.cs.length * 250;
  await q('update crash_rounds set seed=$1, created=$2, run_at=$3, rug_at=$4, ends_at=$5, peak=$6, steps=$7 where id=$8', [seed, runAt - 5000, runAt, rug, rug + 3000, path.peak, path.cs.length, cur.id]);
  crash._test.clearCache();
  return { id: cur.id, path, runAt };
}

(async () => {
  const admin = new Client({ connectionString: url, ssl: sslOpt }); await admin.connect();
  await admin.query(`create schema ${SCHEMA}`); await admin.query(`set search_path to ${SCHEMA}`);
  await admin.query(require('fs').readFileSync(require('path').join(__dirname, 'supabase', 'schema.sql'), 'utf8'));
  db = require('./lib/db'); crash = require('./lib/crash');
  ({ server } = require('./server'));
  await new Promise(r => server.listen(0, r)); base = 'http://localhost:' + server.address().port;
  const cleanup = async () => { server.close(); await db.end(); await admin.query(`drop schema ${SCHEMA} cascade`); await admin.end(); };

  await t('health + static', async () => {
    assert.equal((await call('health')).j.ok, true);
    assert.equal((await fetch(base + '/')).status, 200);
    assert.equal((await fetch(base + '/..%2fserver.js')).status, 404);
    assert.equal((await call('nope')).status, 404);
  });
  await t('auth required', async () => {
    assert.equal((await call('cf', { bet: 1, pick: 'g' }, '')).status, 401);
    assert.equal((await call('me', undefined, '')).j.guest, true);
    assert.equal((await fetch(base + '/api/cf', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'x' })).status, 415);
  });
  await t('signup/login/validation', async () => {
    assert.equal((await call('signup', { username: 'a', password: 'longenough' })).status, 400);
    assert.equal((await call('signup', { username: 'alice', password: 'short' })).status, 400);
    assert.equal((await call('signup', { username: 'alice', password: 'password123', email: 'bad' })).status, 400);
    const s = await call('signup', { username: 'alice', password: 'password123' });
    assert.equal(s.status, 200); assert.equal(s.j.bal, 0);
    const ck = s.headers.get('set-cookie'); assert.ok(/HttpOnly/.test(ck) && /SameSite=Lax/.test(ck));
    const row = await db.one("select * from users where username='alice'");
    assert.ok(Buffer.isBuffer(row.hash) && row.hash.length === 64 && row.salt.length === 16, 'password stored only as a salted scrypt hash');
    assert.notEqual(row.hash.toString('utf8'), 'password123');
    await q("UPDATE users SET balance=1000 WHERE username='alice'");
    assert.equal((await call('signup', { username: 'ALICE', password: 'password123' })).status, 409);
    assert.equal((await call('login', { username: 'alice', password: 'wrongpass1' })).status, 401);
    assert.equal((await call('login', { username: 'nobody', password: 'wrongpass1' })).status, 401);
    assert.equal((await call('login', { username: 'alice', password: 'password123' })).status, 200);
    assert.equal((await call('me')).j.username, 'alice');
    assert.equal((await db.one("select count(*) n from sessions")).n >= 2, true);
  });
  await t('bet validation', async () => {
    for (const bet of [0, -5, 1.5, '10', 5000, null]) assert.equal((await call('cf', { bet, pick: 'g' })).status, 400, String(bet));
    assert.equal((await call('me')).j.bal, 1000);
  });
  await t('coin conservation across games', async () => {
    let r = await call('cf', { bet: 100, pick: 'g' });
    assert.equal(r.j.bal, r.j.win ? 1095 : 900);
    r = await call('tot', { bet: 10, door: 1 }); assert.equal(r.status, 200);
    r = await call('str', { bet: 10 }); assert.equal(r.j.path.length, 12);
    r = await call('bo', { bet: 10, target: 1.5 }); assert.ok(r.j.path.length > 0);
    const me = (await call('me')).j; assert.ok(me.bal >= 0);
  });
  await t('bbc round', async () => {
    assert.equal((await call('bbc/stop', {})).status, 400);
    await call('bbc/start', { bet: 1 });
    assert.equal((await call('bbc/start', { bet: 1 })).status, 400);
    assert.ok((await call('active')).j.bbc);
    const r = await call('bbc/stop', {}); assert.ok([0, 1, 2, 5].includes(r.j.mult));
    assert.equal((await call('active')).j.bbc, null);
  });
  await t('clusters round', async () => {
    await call('clu/start', { bet: 1 });
    assert.equal((await call('clu/cash', {})).status, 400);
    let a = (await call('active')).j.clu; assert.deepEqual(a.open, []);
    let hit = false;
    for (let i = 0; i < 25 && !hit; i++) { const r = await call('clu/pick', { i }); hit = r.j.mine; if (hit) assert.equal(r.j.mines.length, 5); }
    assert.ok(hit); assert.equal((await call('active')).j.clu, null);
  });
  await t('concurrent bets cannot overspend', async () => {
    await call('signup', { username: 'racer', password: 'password123' }, '');   // (own cookie jar below)
    const keep = cookie; const s = await call('login', { username: 'racer', password: 'password123' }); const rc = cookie; cookie = keep;
    await q("UPDATE users SET balance=100 WHERE username='racer'");
    const rs = await Promise.all(Array.from({ length: 8 }, () => call('cf', { bet: 60, pick: 'g' }, rc)));
    const good = rs.filter(r => r.status === 200), bad = rs.filter(r => r.status === 400);
    assert.equal(good.length + bad.length, 8);
    const expected = 100 + good.reduce((a, r) => a + (r.j.win ? 60 * 0.95 : -60), 0);     // every accepted bet is accounted for exactly once
    const bal = (await db.one("select balance from users where username='racer'")).balance;
    assert.ok(bal >= 0 && Math.abs(bal - expected) < 1e-6, `balance ${bal} vs expected ${expected}`);
    // double-cash race on Mines
    await q("UPDATE users SET balance=100 WHERE username='racer'");
    await call('clu/start', { bet: 10, mines: 1 }, rc); let opened = 0;
    for (let i = 0; i < 25 && !opened; i++) { const r = await call('clu/pick', { i }, rc); if (r.j.mine === false) opened = 1; else { await call('clu/start', { bet: 10, mines: 1 }, rc); } }
    const before = (await db.one("select balance from users where username='racer'")).balance;
    const cs = await Promise.all([1, 2, 3, 4].map(() => call('clu/cash', {}, rc)));
    assert.equal(cs.filter(r => r.status === 200).length, 1, 'cash-out pays exactly once');
    assert.ok((await db.one("select balance from users where username='racer'")).balance > before);
  });

  /* ---- the shared Crash round ---- */
  await t('crash: state is public and well-formed', async () => {
    const r = await call('std/state', undefined, ''); assert.equal(r.status, 200);
    for (const k of ['ph', 't', 'p', 'pk', 'h', 'stats', 'cs', 'off', 'players', 'pos', 'lost', 'auto']) assert.ok(k in r.j, k);
    assert.ok(['wait', 'run', 'rug'].includes(r.j.ph)); assert.equal(r.j.pos, null);
    assert.equal(JSON.stringify(r.j).includes('seed'), false, 'seed never leaves the server');
    assert.equal((await db.one('select count(*) n from crash_rounds')).n >= 1, true);
    const a = (await call('std/state', undefined, '')).j; assert.equal((await db.one('select count(*) n from crash_rounds')).n, 1, 'one shared round, not one per request');
  });
  await t('crash: buy, manual partial + full sell', async () => {
    const { id } = await setRound({ accept: p => p.cs.length > 200 && p.pkAt[40] > 1, elapsedSteps: () => 5 });
    const before = (await call('me')).j.bal;
    assert.equal((await call('std/buy', { bet: 0 })).status, 400);
    const b = await call('std/buy', { bet: 100 }); assert.equal(b.status, 200); assert.equal(b.j.bal, before - 100);
    let s = (await call('std/state')).j; assert.equal(s.ph, 'run'); assert.equal(s.pos.cost, 100); assert.ok(s.players.some(p => p.n === 'alice'));
    assert.equal((await call('std/sell', { pct: 0 })).status, 400);
    const h = await call('std/sell', { pct: 50 }); assert.equal(h.status, 200); assert.ok(Math.abs(h.j.cost - 50) < 1e-9);
    s = (await call('std/state')).j; assert.ok(Math.abs(s.pos.cost - 50) < 1e-9);
    const f = await call('std/sell', {}); assert.equal(f.status, 200);
    assert.equal((await call('std/sell', {})).status, 400, 'nothing left to sell');
    s = (await call('std/state')).j; assert.equal(s.pos, null);
    const bal = (await call('me')).j.bal; assert.ok(Math.abs(bal - (before - 100 + h.j.value + f.j.value)) < 1e-6);
    assert.ok((await call('feed?game=crash')).j.rows.length >= 2);
  });
  await t('crash: auto cash-out settles exactly once, at the first price over the target', async () => {
    const wantStep = p => p.cs.findIndex(c => c.c >= 1.1);
    const { path } = await setRound({ accept: p => { const j = wantStep(p); return j >= 1 && j < p.cs.length - 8 && p.cs.length > j + 20; }, elapsedSteps: () => 0, waitMs: 3000 });
    const j = wantStep(path);
    await q("UPDATE users SET balance=1000 WHERE username='alice'");
    assert.equal((await call('std/auto', { target: 1.05 })).status, 400);
    assert.equal((await call('std/auto', { target: 1.1 })).j.auto, 1.1);
    assert.equal((await call('std/buy', { bet: 100 })).status, 200);
    const row = await db.one('select * from crash_rounds order by id desc limit 1');
    await q('update crash_rounds set created=created-$1, run_at=run_at-$1, rug_at=rug_at-$1, ends_at=ends_at-$1 where id=$2', [3000 + (j + 3) * 250, row.id]); crash._test.clearCache();
    const [s1, s2] = await Promise.all([call('std/state'), call('std/state')]);            // two pollers at once
    const sold = [s1.j, s2.j].filter(x => x.sold); assert.equal(sold.length, 1, 'notified once');
    const expect = 100 * path.cs[j].c; assert.ok(Math.abs(sold[0].sold.value - expect) < 1e-6, `${sold[0].sold.value} vs ${expect}`);
    assert.ok(Math.abs((await call('me')).j.bal - (900 + expect)) < 1e-6, 'credited once');
    assert.equal((await call('std/state')).j.pos, null);
    await call('std/auto', { target: 0 });
  });
  await t('crash: rug loses the position, history is recorded, next round starts', async () => {
    const { id, path } = await setRound({ accept: p => p.cs.length > 30, elapsedSteps: () => 3 });
    const bal0 = (await call('me')).j.bal;
    assert.equal((await call('std/buy', { bet: 50 })).status, 200);
    await q('update crash_rounds set created=created-$1, run_at=run_at-$1, rug_at=rug_at-$1, ends_at=ends_at-$1 where id=$2', [(path.cs.length - 3) * 250 + 500, id]); crash._test.clearCache();
    let s = (await call('std/state')).j; assert.equal(s.ph, 'rug'); assert.equal(s.lost, true); assert.equal(s.p, 0); assert.equal(s.pos.cost, 50);
    assert.equal((await call('std/buy', { bet: 5 })).status, 400, 'no buying after the rug');
    assert.equal((await call('me')).j.bal, bal0 - 50);
    assert.equal((await db.one('select count(*) n from rounds where crash_id=$1', [id])).n, 1);
    await q('update crash_rounds set created=created-5000, run_at=run_at-5000, rug_at=rug_at-5000, ends_at=ends_at-5000 where id=$1', [id]); crash._test.clearCache();
    s = (await call('std/state')).j; assert.equal(s.ph, 'wait'); assert.equal(s.pos, null);
    assert.equal((await db.one('select count(*) n from crash_rounds')).n, 2);
    assert.equal((await db.one('select count(*) n from rounds where crash_id=$1', [id])).n, 1, 'history recorded once');
    assert.equal((await db.one("select status from crash_positions where round_id=$1", [id])).status, 'lost');
  });
  await t('odds, feed and cluster rug count', async () => {
    const o = (await call('odds')).j; assert.ok(o.str > 0 && o.str < 1); assert.ok(o.bo[0][1] > o.bo[o.bo.length - 1][1]);
    await q("UPDATE users SET balance=1000 WHERE username='alice'");
    assert.equal((await call('clu/start', { bet: 1, mines: 0 })).status, 400);
    assert.equal((await call('clu/start', { bet: 1, mines: 21 })).status, 400);
    const s = await call('clu/start', { bet: 10, mines: 20 }); assert.equal(s.j.k, 20);
    assert.ok(s.j.next > 3);
    for (let i = 0; i < 25; i++) { const r = await call('clu/pick', { i }); if (r.j.mine) break; }
    await call('cf', { bet: 1, pick: 'r' });
    const f = (await call('feed?game=cf')).j.rows; assert.ok(f.length > 0 && f.every(r => r.g === 'cf' && 'x' in r));
    assert.ok((await call('feed?mine=1')).j.rows.every(r => r.n === 'alice'));
  });
  await t('login limit counts only failures, per username', async () => {
    let n = 0; while ((await call('login', { username: 'alice', password: 'nope-nope' })).status === 401) n++;
    assert.ok(n >= 6 && n <= 8, 'blocked after ' + n);
    assert.equal((await call('signup', { username: 'carol', password: 'password123' })).status, 200);
    await q("UPDATE users SET balance=1000 WHERE username='carol'");
    assert.equal((await call('login', { username: 'carol', password: 'password123' })).status, 200);
    for (let i = 0; i < 12; i++) assert.equal((await call('login', { username: 'carol', password: 'password123' })).status, 200);
  });
  await t('bbc scores the moment the player clicked', async () => {
    const tri = x => Math.abs(((x % 2) + 2) % 2 - 1);
    let s = await call('bbc/start', { bet: 1 }); await sleep(300);
    let r = await call('bbc/stop', { at: 120 }); assert.ok(Math.abs(r.j.pos - tri(s.j.off + 120 / 900)) < 1e-9);
    s = await call('bbc/start', { bet: 1 });
    r = await call('bbc/stop', { at: 999999 }); assert.ok(r.j.pos >= 0 && r.j.pos <= 1); // future time is ignored
  });
  await t('dice, wheel and moles', async () => {
    assert.equal((await call('dice', { bet: 1, target: 1 })).status, 400);
    let r = await call('dice', { bet: 5, target: 50, over: true }); assert.equal(r.status, 200);
    assert.ok(r.j.roll >= 0 && r.j.roll < 100); assert.equal(r.j.win, r.j.roll > 50); assert.equal(r.j.mult, 1.98);
    assert.equal((await call('wheel', { bet: 1, risk: 'insane' })).status, 400);
    r = await call('wheel', { bet: 5, risk: 'medium' }); assert.equal(r.j.m, (await call('odds')).j.wheel.medium[r.j.i]);
    for (const holes of [[], [1, 1], [0, 1, 2, 3, 4, 5], [9]]) assert.equal((await call('moles', { bet: 1, holes })).status, 400);
    r = await call('moles', { bet: 5, holes: [0, 4, 8] }); assert.equal(r.j.moles.length, 3);
    assert.equal(r.j.hits, [0, 4, 8].filter(x => r.j.moles.includes(x)).length);
  });
  await t('chat, daily reward, referrals, stats', async () => {
    assert.equal((await call('chat', { text: 'hi' }, '')).status, 401);
    assert.equal((await call('chat', { text: '   ' })).status, 400);
    assert.equal((await call('chat', { text: 'hello <b>all</b>' })).status, 200);
    assert.equal((await call('chat', { text: 'again' })).status, 400); // too soon
    const c = (await call('chat?after=0', undefined, '')).j.rows; assert.equal(c[c.length - 1].t, 'hello <b>all</b>');
    const before = (await call('me')).j;
    assert.equal((await call('bonus', {})).status, 400); // locked until wager requirement is met
    assert.equal((await call('spin', {})).status, 400);
    await q('UPDATE users SET wagered=10000 WHERE username=$1', [before.username]);
    const b1 = await call('bonus', {}); assert.equal(b1.j.bal, before.bal + 100); assert.equal(b1.j.net, before.net);
    assert.equal((await call('bonus', {})).status, 400);
    const keep = cookie; await call('signup', { username: 'refkid', password: 'password123', ref: before.username }); cookie = keep;
    assert.equal((await call('me')).j.refs, 1);
    const st = (await call('stats', undefined, '')).j; assert.ok(st.players >= 2 && st.bets > 0 && st.wagered > 0);
  });
  await t('vip, rakeback, loss-back, level-up, spin, tickets, slots', async () => {
    const keep = cookie; await call('signup', { username: 'vipper', password: 'password123' });
    await q("UPDATE users SET balance=1000 WHERE username='vipper'");
    let me = (await call('me')).j; assert.equal(me.vip.tier, 0); assert.equal(me.vip.rakeback, 0);
    for (const b of [300, 300, 400]) await call('dice', { bet: b, target: 2, over: false }); // 1000 wagered, almost surely lost
    me = (await call('me')).j; assert.equal(me.vip.wagered, 1000); assert.equal(me.vip.tier, 1); assert.equal(me.vip.levelUp, 50);
    assert.equal((await call('levelup', {})).status, 400); // locked below rewardWager
    assert.equal((await call('lossback', { period: 'day' })).status, 400);
    assert.equal((await call('spin', {})).status, 400);
    assert.equal((await call('rakeback', {})).status, 400);
    await q("UPDATE users SET wagered=10000 WHERE username='vipper'");
    me = (await call('me')).j;
    let r = await call('levelup', {}); assert.equal(r.j.amount, me.vip.levelUp); assert.equal((await call('levelup', {})).status, 400);
    assert.equal(r.j.net, me.net); // bonuses are not profit
    const dbg = await db.one("select net, ld_net, wagered from users where username='vipper'"); const loss = (await call('me')).j.vip.lossDay; assert.ok(loss > 0, JSON.stringify(dbg));
    r = await call('lossback', { period: 'day' }); assert.equal(r.j.amount, loss); assert.equal((await call('lossback', { period: 'day' })).status, 400);
    for (let i = 0; i < 3; i++) await call('dice', { bet: 10, target: 2 }); // rakeback accrues at Silver now
    r = await call('spin', {}); assert.ok(r.j.prizes.includes(r.j.amount)); assert.equal((await call('spin', {})).status, 400);
    assert.equal((await call('tickets', { cat: 'Games', sub: '', msg: 'x' })).status, 400);
    assert.equal((await call('tickets', { cat: 'Games', sub: 'Hello', msg: 'It works' })).status, 200);
    assert.equal((await call('tickets')).j.rows[0].sub, 'Hello');
    assert.ok(Object.keys((await call('slots', undefined, '')).j.files).length > 0);
    const tx = (await call('transactions')).j.rows; assert.ok(tx.length >= 3 && tx[0].at > 0);
    cookie = keep;
  });
  await t('profile updates + admin tools', async () => {
    assert.equal((await call('profile/email', { email: 'nope' })).status, 400);
    assert.equal((await call('profile/email', { email: 'a@b.co' })).j.email, 'a@b.co');
    assert.equal((await call('profile/username', { username: 'vipper' })).status, 409);
    assert.equal((await call('admin/users')).status, 403, 'normal users are not admins');
    const keep = cookie; assert.equal((await call('login', { username: 'adminuser', password: 'admin-pass-123' })).status, 200);
    const users = (await call('admin/users')).j.rows; const alice = users.find(x => x.username === 'alice');
    assert.equal((await call('admin/user/balance', { userId: alice.id, balance: 777 })).j.user.balance, 777);
    assert.equal((await call('admin/user/verify', { userId: alice.id, verified: true })).j.verified, true);
    assert.equal((await call('admin/user/password', { userId: alice.id, password: 'newpassword9' })).j.ok, true);
    assert.equal((await call('admin/tickets')).j.rows.length >= 1, true);
    cookie = keep; assert.equal((await call('login', { username: 'carol', password: 'password123' })).status, 200);
    await q('delete from rate_hits'); cookie = ''; assert.equal((await call('login', { username: 'alice', password: 'newpassword9' })).status, 200);
  });
  await t('leaderboard', async () => {
    await call('signup', { username: 'bob', password: 'password123' });
    const r = await call('leaderboard?sort=balance'); assert.equal(r.j.rows.length, 7);
    assert.ok(r.j.rows[0].balance >= r.j.rows[1].balance);
    assert.equal(r.j.total, 7); assert.ok(r.j.me.rank >= 1 && r.j.me.rank <= 7);
    assert.equal((await call('leaderboard', undefined, '')).j.me, undefined);
  });
  await t('reset + logout', async () => {
    const r = await call('reset', {}); assert.equal(r.j.bal, 0); assert.equal(r.j.net, 0);
    await call('logout', {}); assert.equal((await call('me')).j.guest, true);
  });
  await cleanup();
  process.exit(process.exitCode || 0);
})().catch(e => { console.error(e); process.exit(1); });
