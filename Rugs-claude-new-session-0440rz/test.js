'use strict';
process.env.DB_FILE = ':memory:';
const assert = require('assert');
const { server, db } = require('./server');

let base, cookie = '';
async function call(p, body, ck = cookie) {
  const r = await fetch(base + '/api/' + p, body === undefined ? { headers: { cookie: ck } } :
    { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ck }, body: JSON.stringify(body) });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  return { status: r.status, j: await r.json() };
}
const t = (name, fn) => fn().then(() => console.log('ok  ' + name), e => { console.error('FAIL ' + name + '\n', e); process.exitCode = 1; });

server.listen(0, async () => {
  base = 'http://localhost:' + server.address().port;
  await t('health + static', async () => {
    assert.equal((await call('health')).j.ok, true);
    assert.equal((await fetch(base + '/')).status, 200);
    assert.equal((await fetch(base + '/..%2fserver.js')).status, 404);
  });
  await t('auth required', async () => {
    assert.equal((await call('cf', { bet: 1, pick: 'g' }, '')).status, 401);
    assert.equal((await call('me', undefined, '')).j.guest, true);
  });
  await t('signup/login/validation', async () => {
    assert.equal((await call('signup', { username: 'a', password: 'longenough' })).status, 400);
    assert.equal((await call('signup', { username: 'alice', password: 'short' })).status, 400);
    const s = await call('signup', { username: 'alice', password: 'password123' });
    assert.equal(s.status, 200); assert.equal(s.j.bal, 0);
    db.prepare('UPDATE users SET balance=1000 WHERE username=?').run('alice');
    assert.equal((await call('signup', { username: 'ALICE', password: 'password123' })).status, 409);
    assert.equal((await call('login', { username: 'alice', password: 'wrongpass1' })).status, 401);
    assert.equal((await call('login', { username: 'alice', password: 'password123' })).status, 200);
    assert.equal((await call('me')).j.username, 'alice');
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
  await t('spectators can watch the live round', async () => {
    const r = await fetch(base + '/api/std/stream'); assert.equal(r.status, 200);
    assert.ok((r.headers.get('content-type') || '').startsWith('text/event-stream')); await r.body.cancel();
  });
  await t('standard buy/sell', async () => {
    const b = await call('std/buy', { bet: 1 });
    if (b.status === 200) assert.ok([200, 400].includes((await call('std/sell', {})).status));
  });
  await t('standard partial sell + auto-sell validation', async () => {
    assert.equal((await call('std/sell', { pct: 0 })).status, 400);
    assert.equal((await call('std/sell', { pct: 50.5 })).status, 400);
    assert.equal((await call('std/auto', { target: 1.05 })).status, 400);
    assert.equal((await call('std/auto', { target: 2 })).j.auto, 2);
    assert.equal((await call('std/auto', { target: 0 })).j.auto, 0);
    assert.equal((await call('std/sell', { pct: 50 })).status, 400); // nothing held
  });
  await t('odds, feed and cluster rug count', async () => {
    const o = (await call('odds')).j; assert.ok(o.str > 0 && o.str < 1); assert.ok(o.bo[0][1] > o.bo[o.bo.length - 1][1]);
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
    db.prepare('UPDATE users SET balance=1000 WHERE username=?').run('carol');
    assert.equal((await call('login', { username: 'carol', password: 'password123' })).status, 200);
    for (let i = 0; i < 12; i++) assert.equal((await call('login', { username: 'carol', password: 'password123' })).status, 200);
  });
  await t('bbc scores the moment the player clicked', async () => {
    const tri = x => Math.abs(((x % 2) + 2) % 2 - 1);
    let s = await call('bbc/start', { bet: 1 }); await new Promise(r => setTimeout(r, 300));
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
    db.prepare('UPDATE users SET wagered=10000 WHERE username=?').run(before.username);
    const b1 = await call('bonus', {}); assert.equal(b1.j.bal, before.bal + 100); assert.equal(b1.j.net, before.net);
    assert.equal((await call('bonus', {})).status, 400);
    const keep = cookie; await call('signup', { username: 'refkid', password: 'password123', ref: before.username }); cookie = keep;
    assert.equal((await call('me')).j.refs, 1);
    const st = (await call('stats', undefined, '')).j; assert.ok(st.players >= 2 && st.bets > 0 && st.wagered > 0);
  });
  await t('vip, rakeback, loss-back, level-up, spin, tickets, slots', async () => {
    const keep = cookie; await call('signup', { username: 'vipper', password: 'password123' });
    db.prepare('UPDATE users SET balance=1000 WHERE username=?').run('vipper');
    let me = (await call('me')).j; assert.equal(me.vip.tier, 0); assert.equal(me.vip.rakeback, 0);
    for (const b of [300, 300, 400]) await call('dice', { bet: b, target: 2, over: false }); // 1000 wagered, almost surely lost
    me = (await call('me')).j; assert.equal(me.vip.wagered, 1000); assert.equal(me.vip.tier, 1); assert.equal(me.vip.levelUp, 50);
    assert.equal((await call('levelup', {})).status, 400); // locked below rewardWager
    assert.equal((await call('lossback', { period: 'day' })).status, 400);
    assert.equal((await call('spin', {})).status, 400);
    assert.equal((await call('rakeback', {})).status, 400);
    db.prepare('UPDATE users SET wagered=10000 WHERE username=?').run('vipper');
    me = (await call('me')).j;
    let r = await call('levelup', {}); assert.equal(r.j.amount, me.vip.levelUp); assert.equal((await call('levelup', {})).status, 400);
    assert.equal(r.j.net, me.net); // bonuses are not profit
    const loss = (await call('me')).j.vip.lossDay; assert.ok(loss > 0);
    r = await call('lossback', { period: 'day' }); assert.equal(r.j.amount, loss); assert.equal((await call('lossback', { period: 'day' })).status, 400);
    for (let i = 0; i < 3; i++) await call('dice', { bet: 10, target: 2 }); // rakeback accrues at Bronze
    assert.equal((await call('rakeback', {})).status, 400); // 30 * 1% * 5%, not a whole coin yet
    r = await call('spin', {}); assert.ok(r.j.prizes.includes(r.j.amount)); assert.equal((await call('spin', {})).status, 400);
    assert.equal((await call('tickets', { cat: 'Games', sub: '', msg: 'x' })).status, 400);
    assert.equal((await call('tickets', { cat: 'Games', sub: 'Hello', msg: 'It works' })).status, 200);
    assert.equal((await call('tickets')).j.rows[0].sub, 'Hello');
    assert.ok(typeof (await call('slots', undefined, '')).j.files === 'object');
    cookie = keep;
  });
  await t('leaderboard', async () => {
    await call('signup', { username: 'bob', password: 'password123' });
    const r = await call('leaderboard?sort=balance'); assert.equal(r.j.rows.length, 6);
    assert.ok(r.j.rows[0].balance >= r.j.rows[1].balance);
    assert.equal(r.j.total, 6); assert.ok(r.j.me.rank >= 1 && r.j.me.rank <= 6);
    assert.equal((await call('leaderboard', undefined, '')).j.me, undefined);
  });
  await t('reset + logout', async () => {
    const r = await call('reset', {}); assert.equal(r.j.bal, 0); assert.equal(r.j.net, 0);
    await call('logout', {}); assert.equal((await call('me')).j.guest, true);
  });
  server.close(); process.exit(process.exitCode || 0);
});
