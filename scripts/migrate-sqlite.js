'use strict';
// One-time copy of the old SQLite database (data/rug.db) into Supabase PostgreSQL.
//   1. Run supabase/schema.sql in the Supabase SQL Editor first.
//   2. Put DATABASE_URL in .env (see .env.example), then:   npm run migrate:sqlite  [path/to/rug.db]
// Copies users (with their ORIGINAL password hashes, so everybody can still log in), tickets, transactions, chat and
// Crash history. Login sessions and half-finished Mines rounds are not copied (everyone just signs in again).
// It refuses to run if the users table in Supabase already has rows, so it can't create duplicates.
const path = require('path');
const fs = require('fs');
const db = require('../lib/db');

(async () => {
  const file = path.resolve(process.argv[2] || path.join(__dirname, '..', 'data', 'rug.db'));
  if (!fs.existsSync(file)) { console.error('SQLite file not found: ' + file); process.exit(1); }
  const { DatabaseSync } = require('node:sqlite');
  const lite = new DatabaseSync(file, { readOnly: true });
  const rows = sql => lite.prepare(sql).all();

  const existing = (await db.one('select count(*) n from users')).n;
  if (existing > 0) { console.error(`Supabase already has ${existing} user(s) - not importing again (that would create duplicates).`); process.exit(1); }

  const users = rows('select * from users order by id'), tickets = rows('select * from tickets order by id'),
    txs = rows('select * from transactions order by id'), chat = rows('select * from chat order by id'), rounds = rows('select * from rounds order by id');
  const buf = b => Buffer.from(b), n = v => (v === undefined ? null : v);

  await db.tx(async t => {
    for (const u of users) await t.query(
      `insert into users(id,username,salt,hash,balance,net,created,last_bonus,ref,wagered,rb_pending,vip_claimed,ld_net,ld_at,lw_net,lw_at,spin_at,email,email_verified,is_admin)
       overriding system value values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
      [u.id, u.username, buf(u.salt), buf(u.hash), u.balance, u.net, u.created, n(u.last_bonus), n(u.ref), u.wagered, u.rb_pending, u.vip_claimed, u.ld_net, u.ld_at, u.lw_net, u.lw_at, u.spin_at, n(u.email), u.email_verified, u.is_admin]);
    for (const x of tickets) await t.query('insert into tickets(id,user_id,cat,sub,msg,status,at,reply,replied_at) overriding system value values($1,$2,$3,$4,$5,$6,$7,$8,$9)', [x.id, x.user_id, x.cat, x.sub, x.msg, x.status, x.at, n(x.reply), n(x.replied_at)]);
    for (const x of txs) await t.query('insert into transactions(id,user_id,type,amount,currency,note,at) overriding system value values($1,$2,$3,$4,$5,$6,$7)', [x.id, x.user_id, x.type, x.amount, x.currency, x.note, x.at]);
    for (const x of chat) await t.query('insert into chat(id,name,text,at) overriding system value values($1,$2,$3,$4)', [x.id, x.name, x.text, x.at]);
    for (const x of rounds) await t.query('insert into rounds(id,peak,closes,ts) overriding system value values($1,$2,$3,$4)', [x.id, x.peak, x.closes, x.ts]);
    for (const [tbl, col] of [['users', 'id'], ['tickets', 'id'], ['transactions', 'id'], ['chat', 'id'], ['rounds', 'id']])
      await t.query(`select setval(pg_get_serial_sequence('${tbl}','${col}'), greatest((select coalesce(max(${col}),0) from ${tbl}),1), (select count(*)>0 from ${tbl}))`);
  });
  console.log(`Imported: ${users.length} users, ${tickets.length} tickets, ${txs.length} transactions, ${chat.length} chat messages, ${rounds.length} crash rounds.`);
  console.log('Users:', users.map(u => u.username + (u.is_admin ? ' (admin)' : '')).join(', '));
  await db.end();
})().catch(e => { console.error(e.message); process.exit(1); });
