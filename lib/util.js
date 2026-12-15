'use strict';
const crypto = require('crypto');

class Err extends Error { constructor(m, c = 400) { super(m); this.code = c; } }
const R = () => crypto.randomInt(0, 2 ** 32) / 2 ** 32;

/* the Crash price model (r is a uniform random number in [0,1)) */
const walk = (p, r = R()) => Math.max(.2, p * (1 + (r - .46) * .09 * Math.min(2, Math.sqrt(p))));
const rugAt = (p, r = R()) => r < .006 + Math.max(0, p - 1) * .0015;

/* Wheel: 20 segments per risk level, each about 99% return */
const WHEEL = {
  low: [1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0, 1.5, 1.2, 1.2, 1.2, 0, 1.2, 1.2, 1.2, 1.2, 0],
  medium: [0, 1.9, 0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.9, 0, 1.5, 0, 2, 0, 1.5, 0, 3],
  high: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 19.8],
};
/* Moles: pick 1-5 of 9 holes, 3 moles pop up; pay by hits (about 96% return) */
const MOLES = { 1: [0, 2.9], 2: [0, 1.2, 4.4], 3: [0, 0, 3.5, 18], 4: [0, .5, 1.5, 4], 5: [0, .3, 1.2, 2.4] };
const BO_T = [1.1, 1.2, 1.3, 1.5, 1.75, 2, 2.5, 3, 4, 5, 7.5, 10, 15, 20, 30, 50, 75, 100];

/* VIP: ranks by total wagered. Rakeback is a share of the ~1% house edge on every bet. */
const VIP = [
  { name: 'Unranked', w: 0, rb: 0, up: 0 }, { name: 'Bronze', w: 1e3, rb: .05, up: 50 }, { name: 'Silver', w: 1e4, rb: .08, up: 250 },
  { name: 'Gold', w: 5e4, rb: .1, up: 1000 }, { name: 'Platinum', w: 2.5e5, rb: .15, up: 5000 }, { name: 'Diamond', w: 1e6, rb: .2, up: 20000 },
];
const tierOf = w => { let t = 0; VIP.forEach((v, i) => { if (w >= v.w) t = i; }); return t; };

module.exports = { Err, R, walk, rugAt, WHEEL, MOLES, BO_T, VIP, tierOf };
