'use strict';
// Re-creates lib/odds.json (the Monte Carlo odds shown on the Breakout and Straddle pages).
// The old server computed this every start-up; on Vercel it is computed once, here.   Run: node scripts/gen-odds.js
const fs = require('fs'), path = require('path');
const { R, walk, rugAt, WHEEL, MOLES, BO_T } = require('../lib/util');
const N = 20000, hit = BO_T.map(() => 0); let str = 0;
for (let i = 0; i < N; i++) {
  let p = 1, pk = 1;
  for (let n = 0; n < 5000 && !rugAt(p); n++) { p = walk(p); if (p > pk) pk = p; }
  BO_T.forEach((t, j) => { if (pk >= t) hit[j]++; });
  p = 1; for (let n = 0; n < 12; n++) p = Math.max(.3, p * (1 + (R() - .5) * .14));
  if (Math.abs(p - 1) >= .1) str++;
}
const out = { bo: BO_T.map((t, j) => [t, hit[j] / N]), str: str / N, wheel: WHEEL, moles: MOLES };
fs.writeFileSync(path.join(__dirname, '..', 'lib', 'odds.json'), JSON.stringify(out));
console.log('wrote lib/odds.json');
