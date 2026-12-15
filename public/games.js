'use strict';
/* Games: artwork, the live Crash engine, the shared game page (manual + auto), and every game. */
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const UP = '#00e701', DN = '#ed4163', AC = '#ff6b5e', GRID = 'rgba(255,255,255,.06)';

/* ---------- artwork (drawn, so it stays crisp at any size) ---------- */
const svgWrap = b => `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="100" fill="#101318"/>${b}</svg>`;
const wedges = (cx, cy, r, cols) => cols.map((c, i) => { const a0 = i / cols.length * 6.2832 - 1.5708, a1 = (i + 1) / cols.length * 6.2832 - 1.5708;
  return `<path d="M${cx} ${cy}L${(cx + r * Math.cos(a0)).toFixed(1)} ${(cy + r * Math.sin(a0)).toFixed(1)}A${r} ${r} 0 0 1 ${(cx + r * Math.cos(a1)).toFixed(1)} ${(cy + r * Math.sin(a1)).toFixed(1)}Z" fill="${c}"/>`; }).join('');
const pips = (x, y, n, s) => ({ 1: [[.5, .5]], 2: [[.27, .27], [.73, .73]], 3: [[.25, .25], [.5, .5], [.75, .75]], 4: [[.27, .27], [.73, .27], [.27, .73], [.73, .73]], 5: [[.27, .27], [.73, .27], [.5, .5], [.27, .73], [.73, .73]], 6: [[.27, .25], [.73, .25], [.27, .5], [.73, .5], [.27, .75], [.73, .75]] }[n]).map(([a, b]) => `<circle cx="${x + a * s}" cy="${y + b * s}" r="${s * .08}" fill="#14171c"/>`).join('');
const DIA = '<svg viewBox="0 0 24 24"><polygon points="12,2 21,9 12,22 3,9" fill="#38bdf8"/><polygon points="12,2 16.5,9 12,22 7.5,9" fill="#a5e8ff"/><polygon points="3,9 21,9 12,2" fill="#7dd3fc" opacity=".6"/></svg>';
const BURST = '<svg viewBox="0 0 24 24"><polygon points="12,1 14.5,8 21.5,5 17,11 23,14 15.5,15 16,22 12,17 8,22 8.5,15 1,14 7,11 2.5,5 9.5,8" fill="#ef4444"/><circle cx="12" cy="12" r="3.2" fill="#fca5a5"/></svg>';
const MOLE = `<g class="mole"><ellipse cx="50" cy="62" rx="22" ry="25" fill="#8a5a3b"/><ellipse cx="50" cy="70" rx="13" ry="13" fill="#b07a54"/><circle cx="42" cy="54" r="3.4" fill="#111"/><circle cx="58" cy="54" r="3.4" fill="#111"/><circle cx="43" cy="53" r="1" fill="#fff"/><circle cx="59" cy="53" r="1" fill="#fff"/><ellipse cx="50" cy="63" rx="5" ry="3.6" fill="#f2a5a5"/><rect x="45" y="68" width="4" height="5" rx="1" fill="#fff"/><rect x="51" y="68" width="4" height="5" rx="1" fill="#fff"/></g>`;
const ART = {
  crash: svgWrap(`<g stroke="#1b1f27"><path d="M0 25h160M0 50h160M0 75h160"/></g>${[[14, 70, 8, 1], [24, 66, 10, 0], [34, 62, 9, 1], [44, 60, 12, 1], [54, 54, 8, 0], [64, 50, 14, 1], [74, 44, 10, 1], [84, 40, 8, 0], [94, 32, 16, 1], [104, 26, 12, 1]].map(([x, y, h, u]) => `<rect x="${x}" y="${y}" width="6" height="${h}" rx="1.5" fill="${u ? UP : DN}"/><rect x="${x + 2.4}" y="${y - 4}" width="1.2" height="${h + 8}" fill="${u ? UP : DN}"/>`).join('')}<path d="M8 82 C50 78 80 60 112 28 S140 12 150 10" fill="none" stroke="${AC}" stroke-width="3" stroke-linecap="round"/><circle cx="150" cy="10" r="5" fill="${AC}"/><circle cx="150" cy="10" r="10" fill="${AC}" opacity=".2"/>`),
  mines: svgWrap([...Array(15)].map((_, i) => { const x = 22 + (i % 5) * 24, y = 14 + Math.floor(i / 5) * 25, k = i === 7 ? 'b' : [1, 3, 8, 11, 13].includes(i) ? 'd' : '';
    return `<rect x="${x}" y="${y}" width="20" height="21" rx="5" fill="${k === 'd' ? '#123222' : k === 'b' ? '#3a1416' : '#1c2028'}"/>` + (k === 'd' ? `<polygon points="${x + 10},${y + 4} ${x + 16},${y + 9} ${x + 10},${y + 17} ${x + 4},${y + 9}" fill="#38bdf8"/>` : k === 'b' ? `<circle cx="${x + 10}" cy="${y + 10.5}" r="6" fill="#ef4444"/><circle cx="${x + 10}" cy="${y + 10.5}" r="2.4" fill="#fca5a5"/>` : `<rect x="${x + 8}" y="${y + 8.5}" width="4" height="4" rx="1" fill="#2c313b"/>`); }).join('')),
  dice: svgWrap(`<ellipse cx="80" cy="84" rx="54" ry="7" fill="#000" opacity=".35"/><g transform="rotate(-14 56 52)"><rect x="32" y="28" width="46" height="46" rx="10" fill="#f2b33d"/>${pips(32, 28, 5, 46)}</g><g transform="rotate(10 106 50)"><rect x="84" y="28" width="44" height="44" rx="10" fill="#e8eaee"/>${pips(84, 28, 3, 44)}</g>`),
  wheel: svgWrap(`<circle cx="80" cy="54" r="40" fill="#0b0d10"/>${wedges(80, 54, 37, ['#2a2f38', UP, '#2a2f38', '#94a3b8', '#2a2f38', AC, '#2a2f38', '#2dd4bf', '#2a2f38', UP, '#2a2f38', '#94a3b8'])}<circle cx="80" cy="54" r="11" fill="#14171c"/><circle cx="80" cy="54" r="4" fill="${AC}"/><path d="M73 6h14l-7 12z" fill="#e8eaee"/>`),
  moles: svgWrap(`<rect y="60" width="160" height="40" fill="#14181f"/>${[30, 80, 130].map(x => `<ellipse cx="${x}" cy="70" rx="20" ry="6" fill="#050608"/>`).join('')}<g transform="translate(30 6) scale(.62)">${MOLE.replace('class="mole"', '')}</g><rect x="58" y="70" width="44" height="12" fill="#14181f"/><ellipse cx="80" cy="70" rx="20" ry="6" fill="none" stroke="#2a303a" stroke-width="2"/>`),
  candleflip: svgWrap(`<path d="M0 50h160" stroke="#1d2129"/><rect x="56" y="18" width="3" height="66" fill="${UP}"/><rect x="46" y="28" width="23" height="44" rx="4" fill="${UP}"/><rect x="100" y="24" width="3" height="62" fill="${DN}"/><rect x="90" y="40" width="23" height="38" rx="4" fill="${DN}"/>`),
  tot: svgWrap([30, 80, 130].map((x, i) => `<rect x="${x - 17}" y="22" width="34" height="62" rx="6" fill="${i === 1 ? '#2a1f0a' : '#1c2028'}" stroke="${i === 1 ? AC : '#2c313b'}" stroke-width="2"/>${i === 1 ? `<rect x="${x - 11}" y="28" width="22" height="50" rx="3" fill="${AC}" opacity=".85"/>` : `<circle cx="${x + 9}" cy="54" r="2.2" fill="#6c7380"/>`}`).join('')),
  bbc: svgWrap(`<rect x="14" y="38" width="132" height="26" rx="8" fill="#0b0d10"/><rect x="54" y="38" width="52" height="26" fill="#3a2a10"/><rect x="67" y="38" width="26" height="26" fill="#7a5a1c"/><rect x="75" y="38" width="10" height="26" fill="${AC}"/><rect x="88" y="33" width="4" height="36" rx="2" fill="#fff"/>`),
  breakout: svgWrap(`<path d="M0 30h160" stroke="${AC}" stroke-dasharray="5 4"/><path d="M10 80 L30 74 L46 78 L62 64 L80 66 L96 50 L112 46 L128 32 L140 22" fill="none" stroke="${UP}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="140" cy="22" r="5" fill="${UP}"/>`),
  straddle: svgWrap(`<rect y="0" width="160" height="34" fill="#11281b"/><rect y="66" width="160" height="34" fill="#2a1214"/><path d="M0 50h160" stroke="#2c313b"/><path d="M10 50 L30 46 L46 56 L62 48 L80 58 L96 44 L112 40 L128 30 L144 22" fill="none" stroke="#e8eaee" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="144" cy="22" r="5" fill="${UP}"/>`),
};

/* portrait cards for the Originals rows */
const OCOL = { crash: ['#b3262f', '#7d1a21'], mines: ['#178a55', '#0f5c39'], dice: ['#c2353f', '#86202a'], wheel: ['#1e7a52', '#13563a'], moles: ['#a33b2a', '#6e2419'], cf: ['#1f9d63', '#136840'], tot: ['#b8323d', '#7e1f28'], bo: ['#168058', '#0d543a'], str: ['#a52a3a', '#6b1824'] };
const ORIG_IMG = { crash: 'img/crash.svg', mines: 'assets/images/mines.jpg', dice: 'img/dice.svg', wheel: 'assets/images/wheel.jpg', moles: 'assets/images/moles.jpg', cf: 'img/cf.svg', tot: 'assets/images/tot.jpg', bo: 'assets/images/bo.jpg', str: 'img/str.svg' };
const origImg = id => ORIG_IMG[id] || ORIG_IMG[id === 'clu' ? 'mines' : 'crash'];
function origArt(id) {
  const g = Games[id], [c1, c2] = OCOL[id] || ['#1f9d63', '#136840'];
  return `<div class="oart" style="background:linear-gradient(155deg,${c1},${c2})"><img src="${origImg(id)}" alt="${esc(g.name)}" loading="lazy" decoding="async"><span class="oart-scrim"></span><span class="oart-lbl"><b>${esc(g.name)}</b><small>DRIFT ORIGINAL</small></span></div>`;
}

/* ---------- live Crash engine (one shared round, polled) ---------- */
const Crash = {
  st: null, gen: 0, timer: 0, subs: new Set(), hadPos: false, waiter: null,
  /* The server no longer keeps a live connection open (it runs on Vercel serverless functions), so the shared round
     is polled a few times a second instead. The server works out the exact state from the clock. */
  onState(s) {
    const prev = this.st; this.st = s;
    if (s.bal !== undefined) setW(s);
    if (s.sold) this.closed(s.sold.value, s.sold.cost, 'auto');
    if (s.lost && this.hadPos) this.closed(0, s.pos.cost, 'rug');
    this.hadPos = !!s.pos && !s.lost;
    this.subs.forEach(f => f(s, prev));
  },
  connect() {
    clearTimeout(this.timer); const id = ++this.gen;
    const tick = async () => {
      if (id !== this.gen) return; let wait = 400;
      try {
        if (document.hidden) wait = 2000;
        else { const r = await fetch('/api/std/state', { cache: 'no-store' }); if (r.ok) { const s = await r.json(); if (id === this.gen) this.onState(s); } else wait = 2000; }
      } catch { wait = 2000; }
      if (id === this.gen) this.timer = setTimeout(tick, wait);
    };
    tick();
  },
  reconnect() { this.connect(); },
  closed(value, cost, how) {
    const w = this.waiter, r = { amount: cost, payout: value, how }; this.waiter = null;
    if (w) w(r); else if (Crash.onClosed) Crash.onClosed(r);
    else if (how === 'rug') { FX.lose(); toast('Crash rugged: −' + money(cost), 'dn'); } else { FX.win(); toast('Crash auto cash out: ' + money(value - cost, true), 'up'); }
  },
  waitClose() { return new Promise(r => { this.waiter = r; }); },
  /* attach an animated chart to a canvas; returns a stop function */
  view(cv, opt = {}) {
    const cx = cv.getContext('2d'); let vh = null, vl = null, dp = 1, dph = '', easing = false, dirty = true, raf = 0, alive = true;
    const onMsg = () => { dirty = true; };
    this.subs.add(onMsg); const onR = () => { dirty = true; }; addEventListener('resize', onR);
    const frame = () => {
      if (!alive) return; raf = requestAnimationFrame(frame); const s = this.st; if (!s) return;
      const moving = Math.abs(dp - s.p) > 1e-4 || easing; if (!dirty && !moving) return; dirty = false;
      if (s.ph !== dph || s.ph !== 'run' || Math.abs(dp - s.p) > 1) { dp = s.p; dph = s.ph; } else dp += (s.p - dp) * .25;
      let cs = s.cs; if (s.ph === 'run' && cs.length) { const l = cs[cs.length - 1]; cs = cs.slice(0, -1).concat([{ o: l.o, c: dp, h: Math.max(l.h, dp), l: Math.min(l.l, dp) }]); }
      const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; if (!r.width) return;
      if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = r.width * d; cv.height = r.height * d; }
      cx.setTransform(d, 0, 0, d, 0, 0); const W = r.width, H = r.height, PX = opt.mini ? 40 : 52; cx.clearRect(0, 0, W, H);
      const pos = !opt.mini && s.pos && !s.lost ? s.pos : null, pl = opt.plist, ovl = pl && s.players.length && getComputedStyle(pl).display !== 'none', ob = ovl ? pl.offsetTop + pl.offsetHeight + 12 : 0, ox = ovl ? W - pl.offsetWidth - 16 : W;
      cx.textBaseline = 'middle'; cx.textAlign = 'left';
      const centre = (t, c, sz) => { cx.fillStyle = c; cx.font = '800 ' + sz + 'px system-ui'; cx.textAlign = 'center'; cx.fillText(t, (ovl ? ox : W) / 2 + PX / 2, H * .45); cx.textAlign = 'left'; };
      const grid = (hi, lo) => { const y = a => H - 16 - (a - lo) / (hi - lo) * (H - 32), rough = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(rough))), stp = [1, 2, 2.5, 5, 10].map(m => m * mag).find(m => m >= rough);
        cx.font = '700 12px system-ui'; for (let g = Math.ceil(lo / stp) * stp; g <= hi; g += stp) { cx.strokeStyle = GRID; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(PX, y(g)); cx.lineTo(W, y(g)); cx.stroke(); cx.fillStyle = '#6c7380'; cx.fillText(+g.toFixed(2) + '×', 10, y(g)); } return y; };
      if (!cs.length) { easing = false; grid(1.25, .75); if (s.ph === 'wait') { centre('Next round in ' + Math.ceil(s.t) + 's', '#e8eaee', opt.mini ? 22 : 30); } return; }
      const VIS = W > 700 ? 18 : opt.mini ? 12 : 9, sp = (W - PX - 40) / VIS, anchor = Math.floor(VIS * .62), start = Math.max(0, cs.length - (anchor + 1)), vis = cs.slice(start);
      let hi = Math.max(...vis.map(c => c.h), 1.25), lo = Math.min(...vis.map(c => c.l), .75); const pad = (hi - lo) * .1; hi += pad; lo = Math.max(0, lo - pad);
      if (vh === null || s.ph === 'wait' || cs.length < 3) { vh = hi; vl = lo; } else { vh += (hi - vh) * .14; vl += (lo - vl) * .14; }
      easing = Math.abs(hi - vh) > 1e-3 || Math.abs(lo - vl) > 1e-3; hi = vh; lo = vl;
      const y = grid(hi, lo), cw = sp * .52, X = i => PX + 30 + i * sp + sp / 2;
      vis.forEach((c, i) => { const col = c.c >= c.o ? UP : DN, x = X(i); cx.strokeStyle = cx.fillStyle = col; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x, y(c.h)); cx.lineTo(x, y(c.l)); cx.stroke();
        const a = y(Math.max(c.o, c.c)), b = y(Math.min(c.o, c.c)), hh = Math.max(3, b - a); cx.beginPath(); cx.roundRect(x - cw / 2, a, cw, hh, Math.min(3, hh / 2)); cx.fill(); });
      const last = cs[cs.length - 1].c, ly = y(last), lx = X(vis.length - 1);
      cx.setLineDash([6, 6]); cx.strokeStyle = 'rgba(255,255,255,.45)'; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(PX, ly); cx.lineTo(W, ly); cx.stroke(); cx.setLineDash([]);
      const big = opt.mini ? 22 : W < 500 ? 24 : 34; cx.font = '850 ' + big + 'px system-ui'; const pt = last.toFixed(opt.mini ? 2 : 3) + '×', tw = cx.measureText(pt).width;
      let tx = Math.min(lx + 20, W - tw - 12), ty = ly - big * .8; if (ovl && tx + tw > ox - 6 && ty - big / 2 < ob) ty = Math.max(ly + big, ob + big);
      cx.fillStyle = s.ph === 'rug' ? DN : '#fff'; cx.fillText(pt, tx, Math.max(big / 2 + 6, ty));
      if (pos) { const m = pos.sh * s.p / pos.cost; cx.font = '800 12px system-ui'; const t = 'You ' + m.toFixed(2) + '×', w = cx.measureText(t).width + 18;
        cx.fillStyle = m >= 1 ? 'rgba(34,197,94,.16)' : 'rgba(239,68,68,.16)'; cx.beginPath(); cx.roundRect(PX + 6, Math.min(Math.max(ly - 13, 6), H - 32), w, 26, 7); cx.fill(); cx.fillStyle = m >= 1 ? UP : DN; cx.fillText(t, PX + 15, Math.min(Math.max(ly, 19), H - 19));
        (pos.buys || []).forEach(b => { const i = b.i - s.off - start; if (i < 0) return; const x = X(i), yy = y(b.p); cx.fillStyle = AC; cx.beginPath(); cx.arc(x, yy, 5, 0, 7); cx.fill(); cx.strokeStyle = '#0d0f13'; cx.lineWidth = 2; cx.stroke(); }); }
      if (s.ph === 'rug') centre('RUGGED', DN, opt.mini ? 30 : 46);
    };
    raf = requestAnimationFrame(frame);
    return () => { alive = false; cancelAnimationFrame(raf); this.subs.delete(onMsg); removeEventListener('resize', onR); };
  },
};

/* ---------- small helpers ---------- */
const Games = {}, ORDER = [];
const game = d => { Games[d.id] = d; ORDER.push(d.id); };
const segVal = el => (el.querySelector('.on') || el.querySelector('button')).dataset.v;
const segOn = el => el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; $$('button', el).forEach(x => x.classList.toggle('on', x === b)); el.dispatchEvent(new Event('change')); });
const parseCur = v => Math.round((parseFloat(String(v).replace(',', '.')) || 0) * CUR[S.cur].rate);
const plainCur = coins => (coins / CUR[S.cur].rate).toFixed(CUR[S.cur].dp);
function plot(el, pts, o) {
  const r = el.getBoundingClientRect(), d = devicePixelRatio || 1; el.width = r.width * d; el.height = r.height * d; const c = el.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
  const W = r.width, H = r.height, PX = 46, y = v => H - 14 - (v - o.lo) / (o.hi - o.lo) * (H - 28), x = i => PX + i / (o.n - 1) * (W - PX - 14); c.font = '700 12px system-ui'; c.textBaseline = 'middle';
  (o.bands || []).forEach(b => { c.fillStyle = b.c; c.fillRect(PX, y(b.to), W - PX, y(b.from) - y(b.to)); });
  (o.lines || []).forEach(l => { c.setLineDash(l.dash ? [6, 5] : []); c.strokeStyle = l.c || GRID; c.lineWidth = 1.2; c.beginPath(); c.moveTo(PX, y(l.v)); c.lineTo(W, y(l.v)); c.stroke(); c.setLineDash([]); c.fillStyle = l.c || '#6c7380'; c.fillText(l.t, 8, y(l.v)); });
  if (pts.length) { c.strokeStyle = o.color || UP; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); pts.forEach((v, i) => i ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v))); c.stroke();
    const l = pts.length - 1; c.fillStyle = o.color || UP; c.beginPath(); c.arc(x(l), y(pts[l]), 5, 0, 7); c.fill(); c.globalAlpha = .2; c.beginPath(); c.arc(x(l), y(pts[l]), 11, 0, 7); c.fill(); c.globalAlpha = 1; }
}
const GNAME = { crash: 'Crash', mines: 'Mines', dice: 'Dice', wheel: 'Wheel', moles: 'Moles', cf: 'Candleflip', tot: 'Trick or Treat', bbc: 'BBC', bo: 'Breakout', str: 'Straddle' };
const GART = { crash: 'crash', mines: 'mines', clu: 'mines', dice: 'dice', wheel: 'wheel', moles: 'moles', cf: 'candleflip', tot: 'tot', bbc: 'bbc', bo: 'breakout', str: 'straddle' };
const feedId = id => id === 'mines' ? 'clu' : id; // the server still calls Mines "clu"
function betRows(rows, showGame) {
  if (!rows.length) return `<tr><td class="empty" colspan="${showGame ? 5 : 4}">No bets yet</td></tr>`;
  return `<tr>${showGame ? '<th>Game</th>' : ''}<th>Player</th><th class="hide-s">Bet</th><th>Multiplier</th><th>Payout</th></tr>` + rows.map(r => {
    const g = r.g === 'clu' ? 'mines' : r.g;
    return `<tr>${showGame ? `<td><span class="gname"><i><img src="${origImg(g)}" alt=""></i><span class="gn-t">${esc(GNAME[g] || g)}</span></span></td>` : ''}<td><span class="pl">${avatar(r.n)}${esc(r.n)}</span></td><td class="hide-s">${moneyH(r.a)}</td><td><span class="tag ${r.m > 1 ? 'up' : ''}">${r.m.toFixed(2)}×</span></td><td>${moneyH(r.p + r.a, false, r.p > 0 ? 'up' : r.p < 0 ? '' : '')}</td></tr>`; }).join('');
}

/* ---------- the shared game page: controls on the left, stage on the right, manual + auto ---------- */
function GamePage(id) {
  const g = Games[id], v = $('#view');
  v.innerHTML = `<div class="wrap">
  <div class="gp-head reveal"><div class="gp-title"><span class="ga"><img src="${origImg(id)}" alt="${esc(g.name)}"></span><div><h1>${g.name}</h1><p>${g.tag}</p></div></div><div class="hist" id="gHist"></div></div>
  <div class="gp-main">
    <aside class="card ctrl reveal">
      <div class="seg modes" id="gMode"><button data-v="manual" class="on">Manual</button><button data-v="auto">Auto</button></div>
      <label class="fl" for="gBet">Bet amount <span class="hint" id="gBetHint"></span></label>
      <div class="betbox"><span class="bico" id="gBetIco"></span><input id="gBet" class="lock" inputmode="decimal" autocomplete="off" aria-label="Bet amount"><button class="lock" data-bx="half">½</button><button class="lock" data-bx="dbl">2×</button><button class="lock" data-bx="max">Max</button></div>
      <div id="gSet">${g.controls || ''}</div>
      <div id="gAuto" hidden>
        <label class="fl" for="aN">Number of bets <span class="hint">0 = until you stop</span></label><input class="inp lock" id="aN" type="number" min="0" value="10">
        <div class="two"><div><label class="fl" for="aW">On win</label><div class="betbox"><input id="aW" class="lock" type="number" min="0" max="1000" value="0"><span class="hint" style="padding-right:8px">%</span></div></div>
        <div><label class="fl" for="aL">On loss</label><div class="betbox"><input id="aL" class="lock" type="number" min="0" max="1000" value="0"><span class="hint" style="padding-right:8px">%</span></div></div></div>
        <p class="hint" style="margin-top:6px">Raise the bet by this much after a win or loss. 0 goes back to your starting bet.</p>
        <div class="two"><div><label class="fl" for="aSP">Stop on profit</label><input class="inp lock" id="aSP" inputmode="decimal" placeholder="0"></div><div><label class="fl" for="aSL">Stop on loss</label><input class="inp lock" id="aSL" inputmode="decimal" placeholder="0"></div></div>
        ${g.autoControls || ''}
        <div class="auto-sum" id="aSum" hidden></div>
      </div>
      <button class="btn primary big" id="gMain">Bet</button>
      <div class="ctrl-foot" id="gFoot">${g.foot || ''}</div>
    </aside>
    <section class="card stage reveal" id="gStage">${g.stage}<div class="res-pop" id="gPop"><b></b><small></small></div></section>
  </div>
  <div class="gp-lower">
    <section class="card reveal"><div class="sh" style="margin-bottom:6px"><h2>Recent bets</h2><div class="seg small" id="gF"><button data-v="all" class="on">Everyone</button><button data-v="mine">Mine</button></div></div><table class="tbl" id="gBets"></table></section>
    <section class="card reveal"><h2>This session</h2><div class="two" style="margin-top:12px"><div class="ro"><small>Bets</small><br><span id="ssN">0</span></div><div class="ro"><small>Wagered</small><br><span id="ssW">–</span></div><div class="ro"><small>Profit</small><br><span id="ssP">–</span></div><div class="ro"><small>Best</small><br><span id="ssB">–</span></div></div>
      <h2 style="margin-top:22px">How to play</h2><p style="margin-top:8px">${g.how}</p></section>
  </div></div>`;

  const sess = { n: 0, w: 0, p: 0, b: 0 }, timers = [];
  const ui = {
    id, mode: 'manual', busy: false, auto: null, handler: null, main: $('#gMain'), stage: $('#gStage'),
    setMain(label, style = 'primary', handler = null, disabled = false) { if (ui.auto || ui.mode === 'auto') return; ui.main.textContent = label; ui.main.className = 'btn big ' + style; ui.main.disabled = disabled; ui.handler = handler; },
    lock(on) { ui.busy = on; $$('.lock', v).forEach(x => { x.disabled = on; }); $$('#gMode button').forEach(x => { x.disabled = on; }); },
    bet() { if (!S.me) { Auth.open('signup'); const e = new Error('Sign in to play'); e.auth = true; throw e; } if (S.bet < 1) throw new Error('The minimum bet is 1 coin'); if (S.bet > S.bal) throw new Error('Not enough balance'); return S.bet; },
    pop(win, big, small) { const p = $('#gPop'); p.className = 'res-pop on ' + (win ? 'w' : 'l'); p.querySelector('b').textContent = big; p.querySelector('small').textContent = small || ''; clearTimeout(p._t); p._t = setTimeout(() => p.classList.remove('on'), 1400); },
    /* record a finished round: session stats, sound, toast, refresh the table */
    done(amount, payout, auto) {
      const prof = payout - amount, m = amount ? payout / amount : 0; sess.n++; sess.w += amount; sess.p += prof; sess.b = Math.max(sess.b, m); stats();
      if (prof > 0) { FX.win(auto); if (!auto) toast('Won ' + money(prof, true) + ' at ' + m.toFixed(2) + '×', 'up'); }
      else if (prof < 0) { FX.lose(); if (!auto) toast('Lost ' + money(-prof), 'dn'); }
      setTimeout(loadBets, 400); return { amount, payout };
    },
    later(fn, ms) { const t = setTimeout(fn, ms); timers.push(t); return t; },
  };
  const stats = () => { $('#ssN').textContent = sess.n; $('#ssW').innerHTML = sess.n ? moneyH(sess.w) : '–'; $('#ssP').innerHTML = sess.n ? moneyH(sess.p, true, sess.p >= 0 ? 'up' : 'dn') : '–'; $('#ssB').textContent = sess.n ? sess.b.toFixed(2) + '×' : '–'; };

  /* bet amount, shown in the chosen currency */
  const betIn = $('#gBet');
  const showBet = () => { betIn.value = plainCur(S.bet); $('#gBetIco').innerHTML = coinIco(); $('#gBetHint').textContent = S.cur === 'COIN' ? '' : '≈ ' + S.bet.toLocaleString() + ' coins'; };
  const saveBet = () => { try { localStorage.setItem('rug_bet', S.bet); } catch {} };
  betIn.addEventListener('input', () => { S.bet = Math.max(0, parseCur(betIn.value)); $('#gBetHint').textContent = S.bet < 1 ? 'Minimum 1 coin' : S.cur === 'COIN' ? '' : '≈ ' + S.bet.toLocaleString() + ' coins'; saveBet(); });
  betIn.addEventListener('blur', showBet);
  $$('[data-bx]', v).forEach(b => b.onclick = () => { const k = b.dataset.bx; S.bet = Math.max(1, k === 'half' ? Math.floor(S.bet / 2) : k === 'dbl' ? S.bet * 2 : Math.floor(S.bal)); showBet(); saveBet(); });
  const onWallet = () => { showBet(); stats(); loadBets(); g.onWallet && g.onWallet(ui); };
  document.addEventListener('wallet', onWallet); showBet();

  /* bets table + header history */
  let filt = 'all';
  async function loadBets() {
    try {
      const { rows } = await api('feed?game=' + feedId(id) + (filt === 'mine' ? '&mine=1' : ''));
      $('#gBets').innerHTML = betRows(rows.slice(0, 10), false);
      if (filt === 'all' && !g.ownHist) $('#gHist').innerHTML = rows.slice(0, 14).map(r => `<span class="hc ${r.m > 1 ? 'w' : ''}">${r.m.toFixed(2)}×</span>`).join('');
    } catch {}
  }
  segOn($('#gF')); $('#gF').addEventListener('change', () => { filt = segVal($('#gF')); loadBets(); });
  const poll = setInterval(loadBets, 4000); loadBets();

  /* manual / auto */
  const idle = () => g.idle ? g.idle(ui) : ui.setMain('Bet', 'primary', async () => { ui.lock(true); ui.main.disabled = true; try { await g.play(ui, ui.bet(), false); } finally { ui.lock(false); ui.main.disabled = false; } });
  segOn($('#gMode'));
  $('#gMode').addEventListener('change', () => {
    ui.mode = segVal($('#gMode')); $('#gAuto').hidden = ui.mode !== 'auto'; $$('.manual-only', v).forEach(x => { x.hidden = ui.mode === 'auto'; });
    if (ui.mode === 'auto') { ui.main.textContent = 'Start autobet'; ui.main.className = 'btn big primary'; ui.main.disabled = false; } else idle();
  });
  async function runAuto() {
    const n = Math.max(0, Math.floor(+$('#aN').value || 0)), wp = Math.max(0, +$('#aW').value || 0), lp = Math.max(0, +$('#aL').value || 0), sp = parseCur($('#aSP').value), sl = parseCur($('#aSL').value);
    if (g.autoCheck) g.autoCheck(ui); const base = ui.bet(); let cur = base, profit = 0, i = 0;
    ui.auto = { stop: false }; ui.lock(true); ui.main.disabled = false; ui.main.textContent = 'Stop autobet'; ui.main.className = 'btn big danger'; const sum = $('#aSum'); sum.hidden = false;
    const show = () => { sum.innerHTML = `<span>${i} bet${i === 1 ? '' : 's'}</span><span>Profit ${moneyH(profit, true, profit >= 0 ? 'up' : 'dn')}</span>`; }; show();
    try {
      while (!ui.auto.stop && (!n || i < n)) {
        if (cur > S.bal) { toast('Not enough balance for the next bet', 'dn'); break; }
        const r = await g.play(ui, cur, true); if (!r) break; i++; const p = r.payout - r.amount; profit += p; show();
        cur = p > 0 ? (wp ? Math.max(1, Math.round(cur * (1 + wp / 100))) : base) : p < 0 ? (lp ? Math.max(1, Math.round(cur * (1 + lp / 100))) : base) : cur;
        S.bet = cur; showBet();
        if (sp && profit >= sp) { toast('Stop on profit reached', 'up'); break; }
        if (sl && -profit >= sl) { toast('Stop on loss reached', 'dn'); break; }
        if (!ui.auto.stop) await sleep(g.gap ?? 450);
      }
      if (n && i >= n) toast('Autobet finished: ' + money(profit, true), profit >= 0 ? 'up' : 'dn');
    } catch (e) { oops(e); }
    finally { const was = ui.auto; ui.auto = null; S.bet = base; showBet(); ui.lock(false); if (was && ui.mode === 'auto') { ui.main.textContent = 'Start autobet'; ui.main.className = 'btn big primary'; ui.main.disabled = false; } g.afterAuto && g.afterAuto(ui); }
  }
  ui.main.onclick = act(async () => {
    if (ui.mode === 'auto') { if (ui.auto) { ui.auto.stop = true; ui.main.textContent = 'Stopping…'; ui.main.disabled = true; } else await runAuto(); return; }
    if (ui.handler) await ui.handler();
  });

  g.mount(ui); idle(); stats(); scrollTo(0, 0);
  return { unmount() { if (ui.auto) ui.auto.stop = true; clearInterval(poll); timers.forEach(clearTimeout); document.removeEventListener('wallet', onWallet); g.unmount && g.unmount(ui); } };
}

/* =====================================================================
   Crash
   ===================================================================== */
game({
  id: 'crash', name: 'Crash', tag: 'One live round for everyone. Cash out before the rug pull.', gap: 0, ownHist: true,
  how: 'Every round starts at 1.00× and climbs until it crashes at a random moment. Bet before or during a round, then cash out while the price is above what you paid. Set an auto cash out and DRIFT sells for you the moment the price reaches it. In Auto mode DRIFT bets every round and cashes out at your target.',
  controls: `<label class="fl" for="crAuto">Auto cash out <span class="hint">× · 0 = off</span></label><div class="betbox"><input id="crAuto" inputmode="decimal" value="2.00" aria-label="Auto cash out multiplier"><span class="hint" style="padding-right:8px">×</span></div>
    <div class="manual-only"><label class="fl">Cash out</label><div class="seg small" id="crPct"><button data-v="25">25%</button><button data-v="50">50%</button><button data-v="100" class="on">All</button></div></div>
    <div class="ro" id="crPos" style="margin-top:14px">No open bet</div>`,
  stage: `<div class="crash-top"><div class="l100"><span class="tag">2×+<b id="n2">0</b></span><span class="tag ac">10×+<b id="n10">0</b></span><span class="tag up">Best<b id="nb">–</b></span></div><div class="hist" id="crHist"></div></div>
    <div class="chartbox" id="crBox"><canvas id="crC"></canvas><div class="plist" id="crPl"></div></div>`,
  mount(ui) {
    segOn($('#crPct')); const box = $('#crBox');
    this.stopView = Crash.view($('#crC'), { plist: $('#crPl') });
    const target = () => { const t = parseFloat($('#crAuto').value); return t >= 1.1 ? Math.min(1000, +t.toFixed(2)) : 0; };
    let sendT = 0; const pushAuto = () => { clearTimeout(sendT); if (!S.me) return; sendT = setTimeout(() => api('std/auto', { target: target() }).catch(() => {}), 300); };
    $('#crAuto').addEventListener('input', pushAuto); pushAuto();
    this.target = target;
    let histKey = '';
    this.onMsg = (s, prev) => {
      const pos = s.pos && !s.lost ? s.pos : null;
      $('#n2').textContent = s.stats.n2; $('#n10').textContent = s.stats.n10; $('#nb').textContent = s.stats.best ? s.stats.best.toFixed(2) + '×' : '–';
      const k = s.h.map(r => r.pk).join(); if (k !== histKey) { histKey = k; $('#crHist').innerHTML = s.h.slice(0, 12).map(r => `<span class="hc ${r.pk >= 2 ? 'w' : ''}">${r.pk.toFixed(2)}×</span>`).join(''); $('#gHist').innerHTML = ''; }
      $('#crPos').innerHTML = pos ? `Bet ${moneyH(pos.cost)} · now ${moneyH(pos.sh * s.p, false, pos.sh * s.p >= pos.cost ? 'up' : 'dn')}` : 'No open bet';
      $('#crPl').innerHTML = s.players.slice(0, 7).map(p => `<div class="pr">${avatar(p.n)}<span class="nm">${esc(p.n)}</span><span class="${p.pnl >= 0 ? 'up' : 'dn'}">${p.pct >= 0 ? '+' : ''}${p.pct.toFixed(0)}%</span></div>`).join('');
      if (prev && prev.ph === 'run' && s.ph === 'rug') { FX.rug(); FX.shake(box); FX.flash('#ef4444'); }
      if (prev && prev.ph === 'wait' && s.ph === 'run') FX.start();
      if (s.ph === 'wait' && prev && Math.ceil(s.t) !== Math.ceil(prev.t) && s.t <= 3) FX.count(Math.ceil(s.t));
      if (s.ph === 'run' && prev && prev.ph === 'run') { if (pos) FX.tick(s.p); [2, 5, 10, 25, 50, 100].forEach((m, i) => { if (prev.p < m && s.p >= m) { FX.milestone(i); FX.pop(m + '×', AC, box); } }); }
      if (!ui.auto && ui.mode === 'manual') this.idle(ui);
    };
    Crash.subs.add(this.onMsg); if (Crash.st) this.onMsg(Crash.st, null);
    Crash.onClosed = r => { if (!ui.auto) { ui.done(r.amount, r.payout, false); if (r.how === 'rug') ui.pop(false, 'RUGGED', '−' + money(r.amount)); else ui.pop(true, '+' + money(r.payout - r.amount), 'Auto cash out'); } };
  },
  idle(ui) {
    const s = Crash.st; if (!s) return ui.setMain('Connecting…', 'primary', null, true);
    const pos = s.pos && !s.lost ? s.pos : null;
    if (pos && s.ph === 'run') ui.setMain('Cash out ' + money(pos.sh * s.p * (+segVal($('#crPct')) / 100)), 'win', async () => {
      const pct = +segVal($('#crPct')); const j = await api('std/sell', { pct }); setW(j);
      ui.done(Math.round(j.cost), j.value, false); ui.pop(j.value >= j.cost, money(j.value - j.cost, true), 'Cashed out ' + pct + '%');
    });
    else if (pos) ui.setMain('Bet placed · round starts in ' + Math.ceil(s.t) + 's', 'primary', null, true);
    else if (s.ph === 'rug') ui.setMain('Round over', 'primary', null, true);
    else ui.setMain(s.ph === 'wait' ? 'Bet · starts in ' + Math.ceil(s.t) + 's' : 'Bet now at ' + s.p.toFixed(2) + '×', 'primary', async () => { setW(await api('std/buy', { bet: ui.bet() })); FX.buy(); });
  },
  autoCheck() { if (!this.target()) throw new Error('Set an auto cash out of at least 1.10× for autobet'); },
  async play(ui, bet, auto) {
    // join at the start of the next round, let the auto cash out sell, report what happened
    await api('std/auto', { target: this.target() });
    while (Crash.st && Crash.st.ph !== 'wait') { if (ui.auto && ui.auto.stop) return null; await sleep(200); }
    if (ui.auto && ui.auto.stop) return null;
    setW(await api('std/buy', { bet })); FX.buy();
    const r = await Crash.waitClose(); ui.done(r.amount, r.payout, auto);
    return { amount: r.amount, payout: r.payout };
  },
  unmount() { this.stopView && this.stopView(); Crash.subs.delete(this.onMsg); Crash.onClosed = null; Crash.waiter = null; },
});

/* =====================================================================
   Mines
   ===================================================================== */
game({
  id: 'mines', name: 'Mines', tag: 'Find diamonds, avoid the rugs, cash out any time.', gap: 300,
  how: 'Choose how many rugs hide among 25 tiles, place a bet and open tiles one at a time. Every diamond raises your multiplier; hit a rug and the bet is lost. Cash out whenever you like. In Auto mode DRIFT opens the number of tiles you choose, then cashes out.',
  controls: `<label class="fl">Rugs</label><div class="seg small" id="mK"><button class="lock" data-v="1">1</button><button class="lock" data-v="3">3</button><button class="lock on" data-v="5">5</button><button class="lock" data-v="10">10</button><button class="lock" data-v="15">15</button><button class="lock" data-v="20">20</button></div>
    <div class="two" style="margin-top:12px"><div class="ro"><small>Multiplier</small><br><span id="mM">1.00×</span></div><div class="ro"><small>Next tile</small><br><span id="mN">–</span></div></div>`,
  autoControls: `<label class="fl" for="mT">Tiles to open each bet</label><input class="inp lock" id="mT" type="number" min="1" max="24" value="3">`,
  foot: `<button class="btn sm manual-only" id="mRand" disabled>Pick a random tile</button>`,
  stage: `<div class="ladder" id="mLad"></div><div class="stage-in"><div class="mgrid" id="mGrid"></div></div>`,
  mult: (n, k) => { let m = .97; for (let i = 0; i < n; i++) m *= (25 - i) / (25 - k - i); return m; },
  mount(ui) {
    const grid = $('#mGrid'); segOn($('#mK')); this.r = null; this.ui = ui;
    for (let i = 0; i < 25; i++) { const b = document.createElement('button'); b.className = 'tile'; b.innerHTML = '<span class="td"></span>'; b.disabled = true; b.setAttribute('aria-label', 'Tile ' + (i + 1)); b.onclick = act(() => this.pick(i)); grid.appendChild(b); }
    $('#mK').addEventListener('change', () => this.paint()); $('#mRand').onclick = act(() => this.pick(this.randomTile()));
    this.paint();
    if (S.me) api('active').then(a => { if (a.clu && !this.r) { this.r = { k: a.clu.k, a: a.clu.a, open: a.clu.open.slice() }; $$('#mK button').forEach(b => b.classList.toggle('on', +b.dataset.v === a.clu.k)); this.board(); ui.lock(true); this.idle(ui); } }).catch(() => {});
  },
  k() { return this.r ? this.r.k : +segVal($('#mK')); },
  randomTile() { const free = [...Array(25).keys()].filter(i => !this.r.open.includes(i) && !$('#mGrid').children[i].dataset.wait); return free[Math.floor(Math.random() * free.length)]; },
  paint() {
    const k = this.k(), n = this.r ? this.r.open.length : 0, el = $('#mLad'); el.innerHTML = '';
    for (let i = 1; i <= 25 - k; i++) { const s = document.createElement('span'); s.className = 'lst' + (this.r && i <= n ? ' done' : '') + (this.r && i === n + 1 ? ' next' : ''); s.textContent = this.mult(i, k).toFixed(2) + '×'; el.appendChild(s); }
    const nx = el.querySelector('.next'); el.scrollLeft = nx ? nx.offsetLeft - el.clientWidth / 2 : 0;
    $('#mM').textContent = (this.r && n ? this.mult(n, k) : 1).toFixed(2) + '×'; $('#mN').textContent = n < 25 - k ? this.mult(n + 1, k).toFixed(2) + '×' : '–';
  },
  board(end) {
    $$('#mGrid .tile').forEach((b, i) => {
      const opened = this.r && this.r.open.includes(i);
      if (end) { if (b.classList.contains('safe') || b.classList.contains('rug')) { b.disabled = true; return; } b.innerHTML = end.includes(i) ? BURST : DIA; b.className = 'tile dim ' + (end.includes(i) ? 'rug' : 'safe'); b.disabled = true; return; }
      b.className = 'tile' + (opened ? ' safe' : ''); b.innerHTML = opened ? DIA : '<span class="td"></span>'; b.disabled = !this.r || opened;
    });
    $('#mRand').disabled = !this.r; this.paint();
  },
  idle(ui) {
    if (!this.r) return ui.setMain('Bet', 'primary', () => this.start(ui, ui.bet()));
    const n = this.r.open.length; ui.setMain(n ? 'Cash out ' + money(this.r.a * this.mult(n, this.r.k)) : 'Open a tile', n ? 'win' : 'primary', n ? () => this.cash(ui, false) : null, !n);
  },
  async start(ui, bet) {
    ui.lock(true); let j; try { j = await api('clu/start', { bet, mines: this.k() }); } catch (e) { ui.lock(false); throw e; }
    setW(j); this.r = { k: j.k, a: bet, open: [] }; this.board(); if (ui.mode === 'manual') this.idle(ui);
  },
  async pick(i, auto) {
    const r = this.r, b = $('#mGrid').children[i]; if (!r || r.busy || r.open.includes(i) || b.dataset.wait) return;
    b.dataset.wait = 1; b.disabled = true; let j;
    try { j = await api('clu/pick', { i }); } catch (e) { if (this.r) b.disabled = false; throw e; } finally { delete b.dataset.wait; }
    if (j.mine) { FX.boom(); FX.shake($('#gStage')); b.innerHTML = BURST; b.className = 'tile rug flip'; setW(j); this.r = null; this.board(j.mines); this.ui.lock(false); this.ui.pop(false, 'RUGGED', '−' + money(j.amount)); this.ui.done(j.amount, 0, auto); if (!auto) this.idle(this.ui); return 'rug'; }
    FX.gem(j.n); r.open.push(i); b.innerHTML = DIA; b.className = 'tile safe flip'; b.disabled = true; this.paint();
    if (j.safeLeft === 0) return this.cash(this.ui, auto);
    if (!auto) this.idle(this.ui);
  },
  async cash(ui, auto) {
    const r = this.r; if (!r || r.busy) return; r.busy = true; ui.main.disabled = true; let j;
    try { j = await api('clu/cash', {}); } catch (e) { r.busy = false; ui.main.disabled = false; throw e; }
    setW(j); this.r = null; this.board(j.mines); ui.lock(false); ui.pop(true, '+' + money(j.value - r.a), (j.value / r.a).toFixed(2) + '×'); ui.done(r.a, j.value, auto); if (!auto) this.idle(ui); return 'cash';
  },
  async play(ui, bet, auto) {
    const want = Math.max(1, Math.min(25 - this.k(), Math.floor(+$('#mT').value || 1)));
    if (!this.r) await this.start(ui, bet); const a = this.r.a;
    for (let t = 0; t < want; t++) { await sleep(auto ? 160 : 300); const r = await this.pick(this.randomTile(), true); if (r === 'rug') return { amount: a, payout: 0 }; if (r === 'cash') return { amount: a, payout: a * this.mult(25 - this.k(), this.k()) }; }
    const before = this.r ? this.mult(this.r.open.length, this.r.k) : 0; await sleep(150); await this.cash(ui, true); return { amount: a, payout: a * before };
  },
  afterAuto(ui) { if (this.r) ui.lock(true); },
});

/* =====================================================================
   Dice
   ===================================================================== */
game({
  id: 'dice', name: 'Dice', tag: 'Pick your odds, roll 0 to 100.', gap: 250,
  how: 'Drag the slider to set a target, then choose to roll under or over it. A smaller chance pays a bigger multiplier (99 ÷ chance). The roll is decided on the server with two decimals.',
  controls: `<label class="fl">Direction</label><div class="seg small" id="dDir"><button class="lock on" data-v="under">Roll under</button><button class="lock" data-v="over">Roll over</button></div>
    <div class="two" style="margin-top:12px"><div class="ro"><small>Multiplier</small><br><span id="dMul"></span></div><div class="ro"><small>Win chance</small><br><span id="dCh"></span></div></div>`,
  stage: `<div class="stage-in dice-stage"><div class="dnum" id="dNum">50.00</div>
    <div class="dtrack" id="dTr"><div class="dmark" id="dMark"></div><div class="dthumb" id="dTh"></div><input type="range" class="lock" id="dT" min="2" max="98" step="1" value="50" aria-label="Target"></div>
    <div class="dscale"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div></div>`,
  mount() {
    segOn($('#dDir')); const upd = () => { const t = +$('#dT').value, over = segVal($('#dDir')) === 'over', ch = over ? 100 - t : t;
      $('#dMul').textContent = (99 / ch).toFixed(4) + '×'; $('#dCh').textContent = ch.toFixed(0) + '%'; $('#dTh').style.left = t + '%';
      $('#dTr').style.background = over ? `linear-gradient(90deg,${DN} 0 ${t}%,${UP} ${t}% 100%)` : `linear-gradient(90deg,${UP} 0 ${t}%,${DN} ${t}% 100%)`; };
    $('#dT').addEventListener('input', upd); $('#dDir').addEventListener('change', upd); upd();
  },
  async play(ui, bet, auto) {
    const t = +$('#dT').value, over = segVal($('#dDir')) === 'over'; const j = await api('dice', { bet, target: t, over });
    const n = $('#dNum'), mk = $('#dMark'); n.className = 'dnum'; mk.className = 'dmark'; const end = performance.now() + (auto ? 280 : 600);
    while (performance.now() < end) { n.textContent = (Math.random() * 100).toFixed(2); await sleep(45); }
    n.textContent = j.roll.toFixed(2); n.className = 'dnum ' + (j.win ? 'w' : 'l'); mk.style.left = j.roll + '%'; mk.textContent = j.roll.toFixed(2); mk.className = 'dmark on ' + (j.win ? 'w' : 'l');
    setW(j); return ui.done(j.amount, j.win ? j.amount * j.mult : 0, auto);
  },
});

/* =====================================================================
   Wheel
   ===================================================================== */
const wcol = m => m === 0 ? '#262a33' : m < 1.5 ? '#94a3b8' : m < 1.8 ? '#2dd4bf' : m < 2.5 ? UP : m < 10 ? AC : '#fbbf24';
game({
  id: 'wheel', name: 'Wheel', tag: 'Spin twenty segments. Choose your risk.', gap: 350,
  how: 'Pick a risk level and spin. The wheel has 20 segments; the one under the pointer sets your multiplier. Low risk pays small amounts often, high risk has a single 19.8× segment.',
  controls: `<label class="fl">Risk</label><div class="seg small" id="wR"><button class="lock on" data-v="low">Low</button><button class="lock" data-v="medium">Medium</button><button class="lock" data-v="high">High</button></div>`,
  stage: `<div class="stage-in"><div class="wheel-wrap"><svg class="wptr" viewBox="0 0 30 36"><path d="M2 2h26L15 34z" fill="#e8eaee" stroke="#0b0d10" stroke-width="2" stroke-linejoin="round"/></svg><canvas id="wC"></canvas><div class="whub" id="wHub">–</div></div><div class="legend" id="wL"></div></div>`,
  rot: 0,
  segs() { return (S.odds && S.odds.wheel[segVal($('#wR'))]) || Array(20).fill(0); },
  draw() {
    const cv = $('#wC'); if (!cv) return; const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; cv.width = r.width * d; cv.height = r.height * d;
    const c = cv.getContext('2d'), R = r.width / 2, seg = this.segs(), a = Math.PI * 2 / seg.length; c.setTransform(d, 0, 0, d, 0, 0); c.translate(R, R);
    c.beginPath(); c.arc(0, 0, R - 2, 0, 7); c.fillStyle = '#0b0d10'; c.fill();
    seg.forEach((m, i) => { const s = this.rot + i * a - Math.PI / 2; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R - 10, s + .012, s + a - .012); c.closePath(); c.fillStyle = wcol(m); c.fill(); });
    c.beginPath(); c.arc(0, 0, R * .62, 0, 7); c.fillStyle = 'rgba(11,13,16,.55)'; c.fill();
  },
  legend() { const seg = this.segs(), u = [...new Set(seg)].sort((a, b) => a - b); $('#wL').innerHTML = u.map(m => `<span><i style="background:${wcol(m)}"></i>${m.toFixed(2)}× <small>${seg.filter(x => x === m).length}/20</small></span>`).join(''); },
  mount() { segOn($('#wR')); $('#wR').addEventListener('change', () => { this.draw(); this.legend(); }); this.onR = () => this.draw(); addEventListener('resize', this.onR); this.draw(); this.legend(); },
  async play(ui, bet, auto) {
    const j = await api('wheel', { bet, risk: segVal($('#wR')) }); const n = 20, a = Math.PI * 2 / n, T = Math.PI * 2;
    const from = this.rot, delta = (((-(j.i + .5) * a - from) % T) + T) % T, to = from + delta + T * (auto ? 2 : 4), dur = auto ? 1100 : 2600, t0 = performance.now(); $('#wHub').textContent = '…';
    let lastSeg = -1;
    await new Promise(res => { const f = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4); this.rot = from + (to - from) * e; this.draw();
      const sg = Math.floor(((((-this.rot) % T) + T) % T) / a); if (sg !== lastSeg) { lastSeg = sg; if (!auto) FX.tickSoft(); }
      p < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
    this.rot %= T; $('#wHub').textContent = j.m.toFixed(2) + '×'; $('#wHub').style.color = j.m > 1 ? UP : j.m ? '#e8eaee' : DN;
    setW(j); return ui.done(j.amount, j.amount * j.m, auto);
  },
  unmount() { removeEventListener('resize', this.onR); },
});

/* =====================================================================
   Moles
   ===================================================================== */
game({
  id: 'moles', name: 'Moles', tag: 'Pick holes. Three moles pop up. Count your hits.', gap: 450,
  how: 'Choose 1 to 5 of the 9 holes, then bet. Three moles pop out of random holes; your payout depends on how many of your holes they came out of. The table shows what each number of hits pays for the holes you picked.',
  controls: `<label class="fl">Your holes <span class="hint" id="moC">0 of 5</span></label><div class="paytab" id="moPay"></div>
    <div class="row" style="display:flex;gap:8px;margin-top:10px"><button class="btn sm lock" id="moRand">Random pick</button><button class="btn sm ghost lock" id="moClr">Clear</button></div>`,
  autoControls: `<label class="fl" style="gap:10px;justify-content:flex-start"><input type="checkbox" id="moAR" class="lock"> New random holes every bet</label>`,
  stage: `<div class="stage-in"><div class="mholes" id="moH"></div></div>`,
  sel: [],
  mount() {
    this.sel = []; const h = $('#moH');
    for (let i = 0; i < 9; i++) { const b = document.createElement('button'); b.className = 'hole lock'; b.setAttribute('aria-label', 'Hole ' + (i + 1));
      b.innerHTML = `<svg viewBox="0 0 100 100"><defs><clipPath id="mc${i}"><rect x="0" y="0" width="100" height="80"/></clipPath></defs><ellipse cx="50" cy="80" rx="36" ry="11" fill="#050608"/><g clip-path="url(#mc${i})">${MOLE}</g><path d="M14 80a36 11 0 0 0 72 0" fill="none" stroke="#2c313b" stroke-width="3"/></svg>`;
      b.onclick = () => { if (this.busy) return; const k = this.sel.indexOf(i); if (k >= 0) this.sel.splice(k, 1); else if (this.sel.length < 5) this.sel.push(i); else { toast('Pick up to 5 holes'); return; } this.paint(); };
      h.appendChild(b); }
    $('#moRand').onclick = () => this.random(); $('#moClr').onclick = () => { this.sel = []; this.paint(); }; this.random(3);
  },
  random(n) { n = n || this.sel.length || 3; const p = [...Array(9).keys()].sort(() => Math.random() - .5); this.sel = p.slice(0, n); this.paint(); },
  paint() {
    $$('#moH .hole').forEach((b, i) => { b.classList.toggle('sel', this.sel.includes(i)); b.classList.remove('up', 'hit'); });
    $('#moC').textContent = this.sel.length + ' of 5'; const pay = S.odds && S.odds.moles[this.sel.length];
    $('#moPay').innerHTML = pay ? pay.map((m, h) => `<div><small>${h} hit${h === 1 ? '' : 's'}</small><b class="${m > 1 ? 'up' : ''}">${m}×</b></div>`).join('') : '<div><small>Pick at least one hole</small></div>';
  },
  autoCheck() { if (!this.sel.length && !$('#moAR').checked) throw new Error('Pick at least one hole first'); },
  async play(ui, bet, auto) {
    if (auto && $('#moAR').checked) this.random(); if (!this.sel.length) throw new Error('Pick at least one hole first');
    this.busy = true; this.paint();
    try {
      const j = await api('moles', { bet, holes: this.sel }); const hs = $$('#moH .hole');
      for (const m of j.moles) { hs[m].classList.add('up'); if (this.sel.includes(m)) { hs[m].classList.add('hit'); FX.gem(2); } else FX.reveal(); await sleep(auto ? 90 : 200); }
      setW(j); const r = ui.done(j.amount, j.amount * j.m, auto); if (!auto) ui.pop(j.m > 1, j.hits + ' hit' + (j.hits === 1 ? '' : 's'), j.m + '×'); await sleep(auto ? 350 : 0); return r;
    } finally { this.busy = false; }
  },
});

/* =====================================================================
   Candleflip, Trick or Treat, BBC, Breakout, Straddle
   ===================================================================== */
function drawCandle(cv, col, p) {
  const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; cv.width = r.width * d; cv.height = r.height * d; const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
  const W = r.width, H = r.height, m = H / 2; c.strokeStyle = 'rgba(255,255,255,.08)'; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(0, m); c.lineTo(W, m); c.stroke(); c.setLineDash([]);
  if (!col) { c.fillStyle = '#2a2f38'; c.beginPath(); c.roundRect(W / 2 - 36, m - 4, 72, 8, 4); c.fill(); return; }
  const bh = H * .32 * p, x = W / 2, color = col === 'g' ? UP : DN, top = col === 'g' ? m - bh : m, wick = H * .1 * p;
  c.fillStyle = c.strokeStyle = color; c.lineWidth = 4; c.beginPath(); c.moveTo(x, top - wick); c.lineTo(x, top + bh + wick); c.stroke(); c.beginPath(); c.roundRect(x - 36, top, 72, Math.max(4, bh), 6); c.fill();
}
game({
  id: 'cf', name: 'Candleflip', art: 'candleflip', tag: 'Green or red. Call the next candle.', gap: 300,
  how: 'Call whether the next candle closes green or red. A correct call pays 1.95×. Pick "Random" to let RUG choose for you each bet.',
  controls: `<label class="fl">Your call</label><div class="seg" id="cfP"><button class="lock on" data-v="g">Green</button><button class="lock" data-v="r">Red</button><button class="lock" data-v="x">Random</button></div>`,
  stage: `<div class="stage-in"><canvas class="plot" id="cfC" style="height:340px"></canvas><p style="text-align:center;margin-top:12px" id="cfS"></p></div>`,
  mount() { segOn($('#cfP')); this.streak = { c: '', n: 0 }; requestAnimationFrame(() => drawCandle($('#cfC'), '', 0)); },
  async play(ui, bet, auto) {
    let pick = segVal($('#cfP')); if (pick === 'x') pick = Math.random() < .5 ? 'g' : 'r';
    const j = await api('cf', { bet, pick }), col = j.green ? 'g' : 'r'; FX.reveal();
    await new Promise(res => { const t0 = performance.now(), d = auto ? 250 : 520, f = t => { const p = Math.min(1, (t - t0) / d); drawCandle($('#cfC'), col, 1 - Math.pow(1 - p, 3)); p < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
    const s = this.streak; this.streak = j.win ? { c: 'w', n: s.c === 'w' ? s.n + 1 : 1 } : { c: 'l', n: s.c === 'l' ? s.n + 1 : 1 };
    $('#cfS').textContent = (j.green ? 'Green' : 'Red') + ' candle' + (this.streak.n > 1 ? ' · ' + this.streak.n + (this.streak.c === 'w' ? ' wins' : ' losses') + ' in a row' : '');
    setW(j); return ui.done(j.amount, j.win ? j.amount * 1.95 : 0, auto);
  },
});

const DOOR = '<svg viewBox="0 0 48 64" fill="none"><rect x="6" y="3" width="36" height="58" rx="5" stroke="currentColor" stroke-width="3"/><rect x="12" y="10" width="24" height="18" rx="3" stroke="currentColor" stroke-width="2" opacity=".5"/><circle cx="34" cy="36" r="2.6" fill="currentColor"/></svg>';
game({
  id: 'tot', name: 'Trick or Treat', tag: 'Three doors. One treat pays 2.85×.', gap: 350,
  how: 'Pick one of three doors. Behind one of them is a treat worth 2.85× your bet; the other two are tricks. Click a door to choose it, then bet. Random lets RUG pick for you.',
  controls: `<label class="fl">Your door</label><div class="seg" id="tP"><button class="lock on" data-v="0">1</button><button class="lock" data-v="1">2</button><button class="lock" data-v="2">3</button><button class="lock" data-v="x">Random</button></div>`,
  stage: `<div class="stage-in"><div class="doors" id="tD"></div></div>`,
  mount() {
    segOn($('#tP')); const d = $('#tD');
    for (let i = 0; i < 3; i++) { const b = document.createElement('button'); b.className = 'door lock'; b.innerHTML = DOOR + '<span>Door ' + (i + 1) + '</span>'; b.onclick = () => { $$('#tP button').forEach(x => x.classList.toggle('on', x.dataset.v === String(i))); this.mark(); }; d.appendChild(b); }
    $('#tP').addEventListener('change', () => this.mark()); this.mark();
  },
  mark() { const v = segVal($('#tP')); $$('#tD .door').forEach((b, i) => { b.className = 'door lock' + (String(i) === v ? ' sel' : ''); b.innerHTML = DOOR + '<span>Door ' + (i + 1) + '</span>'; }); },
  async play(ui, bet, auto) {
    let v = segVal($('#tP')); const door = v === 'x' ? Math.floor(Math.random() * 3) : +v; this.mark();
    const j = await api('tot', { bet, door }); FX.reveal();
    $$('#tD .door').forEach((b, i) => { b.className = 'door lock open ' + (i === j.winner ? 'win' : 'lose') + (i === door ? ' sel' : ''); b.innerHTML = (i === j.winner ? '<svg viewBox="0 0 48 64"><circle cx="24" cy="30" r="15" fill="#f2b33d"/><path d="M9 30 1 24v12zM39 30l8-6v12z" fill="#f2b33d"/><circle cx="24" cy="30" r="7" fill="#ffd27a"/></svg>Treat' : '<svg viewBox="0 0 48 64"><circle cx="24" cy="28" r="15" fill="#2a2f38"/><circle cx="18" cy="26" r="3.4" fill="#ef4444"/><circle cx="30" cy="26" r="3.4" fill="#ef4444"/><path d="M17 37q7-5 14 0" stroke="#ef4444" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>Trick'); });
    setW(j); const r = ui.done(j.amount, j.win ? j.amount * 2.85 : 0, auto); await sleep(auto ? 450 : 0); if (auto) this.mark(); return r;
  },
});

game({
  id: 'bo', name: 'Breakout', art: 'breakout', tag: 'Will the chart reach your target before it rugs?', gap: 300,
  how: 'Choose a target multiplier. A fresh chart runs on the server; if it reaches your target before rugging, you win bet × target. The win chance is estimated from 20,000 simulated runs.',
  controls: `<label class="fl" for="boT">Target</label><div class="betbox"><input id="boT" class="lock" inputmode="decimal" value="2.00"><button class="lock" data-t="1.5">1.5×</button><button class="lock" data-t="2">2×</button><button class="lock" data-t="5">5×</button><button class="lock" data-t="10">10×</button></div>
    <div class="ro" id="boO" style="margin-top:12px"></div>`,
  stage: `<div class="bigm" id="boM">1.00×</div><canvas class="plot" id="boC" style="flex:1;min-height:320px"></canvas>`,
  t() { return Math.min(100, Math.max(1.1, parseFloat($('#boT').value) || 2)); },
  odds() { const t = this.t(), a = S.odds && S.odds.bo; if (!a) return; let p = a[a.length - 1][1]; if (t <= a[0][0]) p = a[0][1]; else for (let i = 1; i < a.length; i++) if (t <= a[i][0]) { const f = (Math.log(t) - Math.log(a[i - 1][0])) / (Math.log(a[i][0]) - Math.log(a[i - 1][0])); p = a[i - 1][1] + f * (a[i][1] - a[i - 1][1]); break; }
    $('#boO').textContent = 'Win chance ≈ ' + (p * 100).toFixed(p < .1 ? 1 : 0) + '% · pays ' + t.toFixed(2) + '×'; },
  mount() { $('#boT').addEventListener('input', () => this.odds()); $$('#gSet [data-t]').forEach(b => b.onclick = () => { $('#boT').value = (+b.dataset.t).toFixed(2); this.odds(); }); setTimeout(() => { this.odds(); plot($('#boC'), [], { lo: 0, hi: 2.2, n: 40, lines: [{ v: 1, t: '1×' }, { v: 2, t: '2×', c: AC, dash: 1 }] }); }, 50); },
  async play(ui, bet, auto) {
    const t = this.t(), j = await api('bo', { bet, target: t }), n = Math.max(40, j.path.length), hi = Math.max(t, ...j.path) * 1.08, step = auto ? Math.max(6, Math.min(20, 1200 / j.path.length)) : Math.max(15, Math.min(55, 3000 / j.path.length));
    for (let i = 0; i < j.path.length; i++) { const p = j.path[i]; if (p) FX.tick(p); else FX.rug(); $('#boM').textContent = p.toFixed(2) + '×'; $('#boM').style.color = p ? '' : DN;
      plot($('#boC'), j.path.slice(0, i + 1), { lo: 0, hi, n, lines: [{ v: 1, t: '1×' }, { v: t, t: t.toFixed(1) + '×', c: AC, dash: 1 }], color: p === 0 ? DN : UP }); await sleep(step); }
    $('#boM').style.color = j.win ? UP : DN; setW(j); return ui.done(j.amount, j.win ? j.amount * t : 0, auto);
  },
});

game({
  id: 'str', name: 'Straddle', art: 'straddle', tag: 'Win if the price moves 10% either way.', gap: 300,
  how: 'A twelve-step chart runs from 1.00×. If it finishes 10% or more away from where it started, up or down, you win 2×. If it stays inside the band, you lose.',
  controls: `<div class="ro" id="stO" style="margin-top:14px">Pays 2.00×</div>`,
  stage: `<div class="bigm" id="stM">1.00×</div><canvas class="plot" id="stC" style="flex:1;min-height:320px"></canvas>`,
  opt(color) { return { lo: .6, hi: 1.4, n: 12, lines: [{ v: 1.1, t: '1.10×', dash: 1 }, { v: 1, t: '1×' }, { v: .9, t: '0.90×', dash: 1 }], bands: [{ from: 1.1, to: 1.4, c: 'rgba(34,197,94,.08)' }, { from: .6, to: .9, c: 'rgba(34,197,94,.08)' }], color }; },
  mount() { setTimeout(() => { plot($('#stC'), [], this.opt()); if (S.odds) $('#stO').textContent = 'Win chance ≈ ' + (S.odds.str * 100).toFixed(0) + '% · pays 2.00×'; }, 50); },
  async play(ui, bet, auto) {
    const j = await api('str', { bet });
    for (let i = 0; i < j.path.length; i++) { const p = j.path[i]; FX.tick(p); $('#stM').textContent = p.toFixed(2) + '× ' + (p >= 1 ? '▲' : '▼'); plot($('#stC'), j.path.slice(0, i + 1), this.opt(Math.abs(p - 1) >= .1 ? UP : AC)); await sleep(auto ? 60 : 180); }
    $('#stM').style.color = j.win ? UP : DN; setW(j); const r = ui.done(j.amount, j.win ? j.amount * 2 : 0, auto); setTimeout(() => { const e = $('#stM'); if (e) e.style.color = ''; }, 900); return r;
  },
});

/* sidebar game list */
$('#sideGames').innerHTML = ORDER.map(id => `<button class="sl" data-go="#/game/${id}"><span class="gi"><img src="${origImg(id)}" alt=""></span>${Games[id].name}</button>`).join('');
