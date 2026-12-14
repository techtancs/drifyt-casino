'use strict';
/* App shell: state, money formatting, API, toasts, menus, sidebar, wallet, search, chat, support, auth, router. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const S = { me: null, bal: 0, net: 0, cur: 'COIN', bet: 10, odds: null, slots: {} };
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

/* ---------- currencies: ways to show the same RUG coin balance ---------- */
const CUR = {
  COIN: { name: 'DRIFT Coin', rate: 1, dp: 0, color: '#1475e1', glyph: 'D' },
  USDT: { name: 'Tether', rate: 100, dp: 2, color: '#26a17b', glyph: '₮' },
  BTC: { name: 'Bitcoin', rate: 1e7, dp: 8, color: '#f7931a', glyph: '₿' },
  ETH: { name: 'Ethereum', rate: 4e5, dp: 6, color: '#7d8597', glyph: 'Ξ' },
  SOL: { name: 'Solana', rate: 2e4, dp: 4, color: '#14b8a6', glyph: '◎' },
  USDC: { name: 'USD Coin', rate: 100, dp: 2, color: '#2775ca', glyph: '$' },
  LTC: { name: 'Litecoin', rate: 1e4, dp: 4, color: '#345d9d', glyph: 'Ł' },
  TRX: { name: 'Tron', rate: 25, dp: 2, color: '#d9293e', glyph: 'T' },
  BNB: { name: 'BNB', rate: 6e4, dp: 5, color: '#e0a92a', glyph: 'B' },
  DOGE: { name: 'Dogecoin', rate: 20, dp: 2, color: '#b8a03a', glyph: 'Ð' },
  XRP: { name: 'XRP', rate: 60, dp: 2, color: '#5b6573', glyph: 'X' },
};
try { const c = localStorage.getItem('rug_cur'); if (CUR[c]) S.cur = c; const b = +localStorage.getItem('rug_bet'); if (b >= 1) S.bet = b; } catch {}
const coinIco = (c = S.cur, sz = 18) => `<svg class="cico" width="${sz}" height="${sz}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${CUR[c].color}"/><circle cx="12" cy="12" r="8.6" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="1"/><text x="12" y="16.4" text-anchor="middle" font-size="12.5" font-weight="800" fill="#fff" font-family="system-ui,sans-serif">${CUR[c].glyph}</text></svg>`;
const fmtCur = (coins, c = S.cur) => (coins / CUR[c].rate).toLocaleString(undefined, { minimumFractionDigits: CUR[c].dp, maximumFractionDigits: CUR[c].dp });
const money = (coins, sign) => { const s = fmtCur(Math.abs(coins)), zero = !/[1-9]/.test(s); return (zero ? '' : coins < 0 ? '−' : sign && coins > 0 ? '+' : '') + s; };
const moneyH = (coins, sign, cls = '') => `<span class="money ${cls}">${coinIco(S.cur, 15)}<span>${money(coins, sign)}</span></span>`;
const hue = n => { let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const avatar = (n, cls = 'av') => `<span class="${cls}" style="background:hsl(${hue(n)},34%,36%)">${n[0].toUpperCase()}</span>`;
const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), p = n => String(n).padStart(2, '0'); return (d ? d + 'd ' : '') + p(Math.floor(s % 86400 / 3600)) + ':' + p(Math.floor(s % 3600 / 60)) + ':' + p(s % 60); };
const left = at => Math.max(0, at - Date.now());

/* ---------- API ---------- */
const OPEN = /^(me|login|signup|logout|odds|feed|leaderboard|stats|chat|slots)\b/;
async function api(p, body) {
  if (!S.me && !OPEN.test(p)) { Auth.open('signup'); const e = new Error('Sign in to play'); e.auth = true; throw e; }
  const r = await fetch('/api/' + p, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Something went wrong'); if (r.status === 401 && !/^(login|me)/.test(p)) { S.me = null; setGuest(); Auth.open('login'); e.auth = true; } throw e; }
  return j;
}

/* ---------- toasts ---------- */
function toast(text, kind, title) {
  const e = document.createElement('div'); e.className = 'toast ' + (kind || '');
  if (title) { const b = document.createElement('b'); b.textContent = title; e.appendChild(b); }
  const s = document.createElement('span'); s.textContent = text; e.appendChild(s); $('#toasts').appendChild(e);
  requestAnimationFrame(() => e.classList.add('in'));
  setTimeout(() => { e.classList.remove('in'); setTimeout(() => e.remove(), 300); }, 3400);
  while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
}
const oops = e => { if (e && e.auth) return; FX.error(); toast(e.message || String(e), 'dn'); };
const act = fn => async (...a) => { try { return await fn(...a); } catch (e) { oops(e); } };

/* ---------- wallet ---------- */
function setW(j) { if (!j || j.bal === undefined) return; const was = S.bal; S.bal = j.bal; S.net = j.net; if (j.vip && S.me) { S.me = { ...S.me, ...j }; } renderWallet(was); }
function renderWallet(was) {
  $('#walIco').innerHTML = coinIco(); $('#walBal').textContent = S.me ? fmtCur(Math.floor(S.bal)) : '–';
  if (was != null && Math.floor(was) !== Math.floor(S.bal)) FX.bump($('#walBtn'), S.bal > was);
  $('#curList').innerHTML = Object.entries(CUR).map(([k, c]) => `<button class="mi${k === S.cur ? ' on' : ''}" data-cur="${k}" role="menuitemradio" aria-checked="${k === S.cur}">${coinIco(k, 22)}<span><b>${k === 'COIN' ? 'DRIFT' : k}</b><br><small>${c.name}</small></span><span class="r">${S.me ? fmtCur(Math.floor(S.bal), k) : '–'}</span></button>`).join('');
  if ($('#walModal').classList.contains('open')) Wallet.render();
  rewardsDot(); document.dispatchEvent(new Event('wallet'));
}
const setCur = c => { S.cur = c; try { localStorage.setItem('rug_cur', c); } catch {} renderWallet(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-cur]'); if (!b) return; setCur(b.dataset.cur); closeMenus(); });
const NETS = {
  USDT: ['Tron (TRC-20)', 'Ethereum (ERC-20)', 'BNB Smart Chain (BEP-20)', 'Polygon', 'Solana', 'Arbitrum'],
  USDC: ['Ethereum (ERC-20)', 'Solana', 'Polygon', 'Base', 'BNB Smart Chain (BEP-20)', 'Arbitrum'],
  BTC: ['Bitcoin'], ETH: ['Ethereum (ERC-20)', 'Arbitrum', 'Optimism', 'Base'], SOL: ['Solana'], LTC: ['Litecoin'],
  TRX: ['Tron (TRC-20)'], BNB: ['BNB Smart Chain (BEP-20)'], DOGE: ['Dogecoin'], XRP: ['XRP Ledger'],
};
/* ---------- placeholder deposit addresses (replace with your real addresses later) ---------- */
const DEP_ADDR = {
  BTC:  { 'Bitcoin': 'bc1qplaceholderdriftbtc0000000000000000000000' },
  ETH:  { 'Ethereum (ERC-20)': '0x000000000000000000000000000000dR1fT0eTh1', 'Arbitrum': '0x000000000000000000000000000000dR1fT0aRb1', 'Optimism': '0x000000000000000000000000000000dR1fT0oPt1', 'Base': '0x000000000000000000000000000000dR1fT0bAs1' },
  SOL:  { 'Solana': 'DRiFtSoL00000000000000000000000000000000000' },
  USDT: { 'Tron (TRC-20)': 'TDRiFtUSDT000000000000000000000000', 'Ethereum (ERC-20)': '0x000000000000000000000000000000dR1fTuSdT1', 'BNB Smart Chain (BEP-20)': '0x000000000000000000000000000000dR1fTbSc01', 'Polygon': '0x000000000000000000000000000000dR1fTp0Ly1', 'Solana': 'DRiFtUSDTSoL000000000000000000000000000000', 'Arbitrum': '0x000000000000000000000000000000dR1fTaRbU1' },
  USDC: { 'Ethereum (ERC-20)': '0x000000000000000000000000000000dR1fTuSdC1', 'Solana': 'DRiFtUSDCSoL000000000000000000000000000000', 'Polygon': '0x000000000000000000000000000000dR1fTpLyC1', 'Base': '0x000000000000000000000000000000dR1fTbAsC1', 'BNB Smart Chain (BEP-20)': '0x000000000000000000000000000000dR1fTbScC1', 'Arbitrum': '0x000000000000000000000000000000dR1fTaRbC1' },
  LTC:  { 'Litecoin': 'ltc1qplaceholderdriftltc00000000000000000000' },
  TRX:  { 'Tron (TRC-20)': 'TDRiFtTRX0000000000000000000000000' },
  BNB:  { 'BNB Smart Chain (BEP-20)': '0x000000000000000000000000000000dR1fTbNb01' },
  DOGE: { 'Dogecoin': 'DPlaceholderDRiFtDoge0000000000000' },
  XRP:  { 'XRP Ledger': 'rPlaceholderDRiFtXRP0000000000000' },
};
const DEP_MIN = { BTC: '0.0001 BTC', ETH: '0.002 ETH', SOL: '0.05 SOL', USDT: '5 USDT', USDC: '5 USDC', LTC: '0.05 LTC', TRX: '20 TRX', BNB: '0.01 BNB', DOGE: '25 DOGE', XRP: '5 XRP' };
const DEP_CONF = { BTC: '1 confirmation', ETH: '12 confirmations', SOL: 'Instant', USDT: '1–12 confirmations', USDC: '1–12 confirmations', LTC: '3 confirmations', TRX: '20 confirmations', BNB: '15 confirmations', DOGE: '6 confirmations', XRP: 'Instant' };
const getAddr = (coin, net) => (DEP_ADDR[coin] && DEP_ADDR[coin][net]) || 'PLACEHOLDER_' + coin + '_ADDRESS';
/* deterministic inline SVG QR visual (offline, CSP-safe) */
function makeQR(text, size = 168) {
  const N = 25, cell = size / N;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const next = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
  const inFinder = (r, c, fr, fc) => r >= fr && r < fr + 7 && c >= fc && c < fc + 7;
  const finderBit = (r, c) => r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
  let rects = '';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    let on = false;
    if (inFinder(r, c, 0, 0)) on = finderBit(r, c);
    else if (inFinder(r, c, 0, N - 7)) on = finderBit(r, c - (N - 7));
    else if (inFinder(r, c, N - 7, 0)) on = finderBit(r - (N - 7), c);
    else if ((r === 7 && (c < 8 || c >= N - 8)) || (c === 7 && (r < 8 || r >= N - 8)) || (r === N - 8 && c < 8) || (c === N - 8 && r < 8)) on = false;
    else if (r === 6 || c === 6) on = (r + c) % 2 === 0;
    else on = next() > 0.48;
    if (on) rects += `<rect x="${(c * cell).toFixed(1)}" y="${(r * cell).toFixed(1)}" width="${(cell + 0.15).toFixed(1)}" height="${(cell + 0.15).toFixed(1)}" rx="1"/>`;
  }
  return `<svg class="qr-svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="QR code for deposit address"><rect width="${size}" height="${size}" fill="#fff"/>${rects}</svg>`;
}
const Wallet = {
  tab: 'dep', dep: { coin: 'USDT', net: 0 }, wd: { coin: 'USDT', net: 0 }, hist: [],
  open(tab) { if (!S.me) return Auth.open('signup'); this.tab = tab || this.tab; $$('#walTabs button').forEach(b => b.classList.toggle('on', b.dataset.v === this.tab)); this.render(); Modal.open('walModal'); },
  render() {
    if (this.tab === 'dep') {
      const d = this.dep, nets = NETS[d.coin], net = nets[d.net], addr = getAddr(d.coin, net);
      $('#walBody').innerHTML = `<label class="fl">Currency</label><div class="coins">${Object.keys(NETS).map(c => `<button class="coin${c === d.coin ? ' on' : ''}" data-dc="${c}">${coinIco(c, 22)}<b>${c}</b></button>`).join('')}</div>
        <label class="fl">Network</label><div class="nets">${nets.map((n, i) => `<button class="net${i === d.net ? ' on' : ''}" data-dn="${i}">${n}</button>`).join('')}</div>
        <div class="depcard">
          <div class="qrbox">${makeQR(addr, 152)}</div>
          <div class="depinfo">
            <div class="dep-meta"><span class="tag">${CUR[d.coin].name}</span><span class="tag ac">${net}</span></div>
            <label class="fl" style="margin-top:10px">Deposit address</label>
            <div class="addrbox"><code id="depAddr">${addr}</code><button class="btn primary sm" id="depCopy" type="button">Copy</button></div>
            <div class="dep-stats"><div><small>Minimum</small><b>${DEP_MIN[d.coin] || '—'}</b></div><div><small>Confirmations</small><b>${DEP_CONF[d.coin] || '—'}</b></div></div>
          </div>
        </div>
        <p class="depnote">Send only <b>${d.coin}</b> on the <b>${net}</b> network to this address. Sending other assets may result in loss of funds.</p>`;
      $('#depCopy').onclick = async () => {
        try { await navigator.clipboard.writeText(addr); } catch { const r = document.createRange(); r.selectNode($('#depAddr')); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand('copy'); getSelection().removeAllRanges(); }
        $('#depCopy').textContent = 'Copied!'; toast(d.coin + ' (' + net + ') address copied.', 'up', 'Address copied');
        setTimeout(() => { const b = $('#depCopy'); if (b) b.textContent = 'Copy'; }, 1600);
      };
    } else if (this.tab === 'wd') {
      const w = this.wd, nets = NETS[w.coin], net = nets[w.net];
      $('#walBody').innerHTML = `<label class="fl">Currency</label><div class="coins">${Object.keys(NETS).map(c => `<button class="coin${c === w.coin ? ' on' : ''}" data-wc="${c}">${coinIco(c, 22)}<b>${c}</b></button>`).join('')}</div>
        <label class="fl">Network</label><div class="nets">${nets.map((n, i) => `<button class="net${i === w.net ? ' on' : ''}" data-wn="${i}">${n}</button>`).join('')}</div>
        <label class="fl" for="wdAddr">Destination address</label><input class="inp" id="wdAddr" placeholder="Paste your ${w.coin} (${net}) address" autocomplete="off">
        <label class="fl" for="wdAmt">Amount <span class="hint">Available: ${fmtCur(Math.floor(S.bal))}</span></label>
        <div class="betbox"><input id="wdAmt" inputmode="decimal" placeholder="0.00"><button type="button" id="wdMax">Max</button></div>
        <button class="btn primary big" id="wdGo" style="margin-top:14px">Request withdrawal</button>
        <p class="depnote">Withdrawals are reviewed before sending. Double-check the <b>${net}</b> network and address.</p>`;
      $('#wdMax').onclick = () => { $('#wdAmt').value = fmtCur(Math.floor(S.bal)).replace(/,/g, ''); };
      $('#wdGo').onclick = () => {
        const a = $('#wdAddr').value.trim(), amt = parseFloat($('#wdAmt').value);
        if (!a) return toast('Enter a destination address.', 'dn', 'Missing address');
        if (!amt || amt <= 0) return toast('Enter a valid amount.', 'dn', 'Invalid amount');
        FX.error(); toast('Withdrawals are currently offline. Your request was not submitted.', 'dn', 'Withdraw ' + w.coin);
      };
    } else if (this.tab === 'bal') {
      $('#walBody').innerHTML = `<div class="wtot"><small>Total balance</small><b>${moneyH(Math.floor(S.bal))}</b></div>` + Object.entries(CUR).map(([k, c]) =>
        `<button class="wrow${k === S.cur ? ' on' : ''}" data-cur="${k}">${coinIco(k, 30)}<span><b>${k === 'COIN' ? 'DRIFT' : k}</b><small>${c.name}</small></span><span class="r"><b>${fmtCur(Math.floor(S.bal), k)}</b><small>${k === S.cur ? 'Shown in header' : 'Show in header'}</small></span></button>`).join('');
    } else if (this.tab === 'rw') {
      const items = Rewards.list();
      $('#walBody').innerHTML = items.map(r => `<div class="wrow"><span class="rwi">${r.icon}</span><span><b>${r.name}</b><small>${r.sub}</small></span><span class="r">${r.ready ? `<button class="btn primary sm" data-claim="${r.id}">Claim ${r.amount ? money(r.amount) : ''}</button>` : `<small>${r.wait}</small>`}</span></div>`).join('') +
        `<button class="btn big" data-go="#/rewards" style="margin-top:12px">Open rewards</button>`;
    } else {
      $('#walBody').innerHTML = '<div class="empty">Loading…</div>';
      api('transactions').then(({ rows }) => {
        if (this.tab !== 'hist') return;
        $('#walBody').innerHTML = rows.length ? `<table class="tbl"><tr><th>Type</th><th>Note</th><th>Amount</th></tr>${rows.slice(0, 12).map(t => `<tr><td><b>${esc(t.type)}</b></td><td><small>${esc(t.note)}</small></td><td>${moneyH(t.amount, t.type !== 'Withdrawal', t.type === 'Withdrawal' ? 'dn' : 'up')}</td></tr>`).join('')}</table><button class="btn big" data-go="#/profile/tx" style="margin-top:10px">View all transactions</button>` : '<div class="empty">No transactions yet.<br><small>Select Deposit to get your crypto address and QR code.</small></div>';
      }).catch(() => { $('#walBody').innerHTML = '<div class="empty">Could not load transactions.</div>'; });
    }
  },
};
$('#walTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; Wallet.tab = b.dataset.v; $$('#walTabs button').forEach(x => x.classList.toggle('on', x === b)); Wallet.render(); });
$('#walBody').addEventListener('click', e => {
  const c = e.target.closest('[data-dc]'), n = e.target.closest('[data-dn]'), wc = e.target.closest('[data-wc]'), wn = e.target.closest('[data-wn]');
  if (c) { Wallet.dep.coin = c.dataset.dc; Wallet.dep.net = 0; }
  else if (n) Wallet.dep.net = +n.dataset.dn;
  else if (wc) { Wallet.wd.coin = wc.dataset.wc; Wallet.wd.net = 0; }
  else if (wn) Wallet.wd.net = +wn.dataset.wn;
  else return;
  Wallet.render();
});
$('#walOpen').onclick = () => Wallet.open('dep');

/* ---------- rewards: shared by the wallet, the rewards page and the home page ---------- */
const RICON = {
  daily: '<svg viewBox="0 0 24 24" fill="none" stroke="#1fb86b" stroke-width="2" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-1.5-4-6-4-6-1.5S10 9 12 9c2 0 6 0 6-1.5S13.5 5 12 9z"/></svg>',
  spin: '<svg viewBox="0 0 24 24" fill="none" stroke="#e0434b" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></svg>',
  rake: '<svg viewBox="0 0 24 24" fill="none" stroke="#1fb86b" stroke-width="2" stroke-linecap="round"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/></svg>',
  loss: '<svg viewBox="0 0 24 24" fill="none" stroke="#e0434b" stroke-width="2" stroke-linejoin="round"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="M9 12a3 3 0 1 0 3-3H9m0 0 2-2m-2 2 2 2" stroke-linecap="round"/></svg>',
  level: '<svg viewBox="0 0 24 24" fill="none" stroke="#1fb86b" stroke-width="2" stroke-linejoin="round"><path d="m3 8 4 3 5-6 5 6 4-3-2 11H5z"/></svg>',
};
const Rewards = {
  list() {
    const m = S.me, v = m && m.vip; if (!v) return [];
    const req = v.rewardWager || 10000, locked = v.wagered < req, lockTxt = 'Wager ' + fmtCur(Math.ceil(req - v.wagered)) + ' more';
    return [
      { id: 'daily', icon: RICON.daily, name: 'Daily drop', sub: '100 coins every 24 hours', amount: 100, ready: !locked && left(m.bonusAt) <= 0, wait: locked ? lockTxt : hms(left(m.bonusAt)) },
      { id: 'spin', icon: RICON.spin, name: 'Lucky spin', sub: 'One free spin a day, up to 1,000 coins', amount: 0, ready: !locked && left(v.spinAt) <= 0, wait: locked ? lockTxt : hms(left(v.spinAt)) },
      { id: 'rake', icon: RICON.rake, name: 'Rakeback', sub: v.rbRate ? (v.rbRate * 100).toFixed(0) + '% of the house edge on every bet' : 'Unlocks at Bronze', amount: v.rakeback, ready: !locked && v.rakeback >= 1, wait: locked ? lockTxt : (v.rbRate ? 'Keep playing' : 'Bronze rank') },
      { id: 'lossDay', icon: RICON.loss, name: 'Daily loss-back', sub: '5% of today\'s net losses', amount: v.lossDay, ready: !locked && v.lossDay >= 1 && left(v.lossDayAt) <= 0, wait: locked ? lockTxt : (left(v.lossDayAt) > 0 ? hms(left(v.lossDayAt)) : 'No losses yet') },
      { id: 'lossWeek', icon: RICON.loss, name: 'Weekly loss-back', sub: '10% of this week\'s net losses', amount: v.lossWeek, ready: !locked && v.lossWeek >= 1 && left(v.lossWeekAt) <= 0, wait: locked ? lockTxt : (left(v.lossWeekAt) > 0 ? hms(left(v.lossWeekAt)) : 'No losses yet') },
      { id: 'level', icon: RICON.level, name: 'Level-up bonus', sub: v.nextName ? 'Next: ' + v.nextName + ' bonus' : 'Top rank reached', amount: v.levelUp, ready: !locked && v.levelUp > 0, wait: locked ? lockTxt : (v.nextName ? 'Reach ' + v.nextName : '—') },
    ];
  },
  async claim(id) {
    const path = { daily: ['bonus', {}], spin: ['spin', {}], rake: ['rakeback', {}], lossDay: ['lossback', { period: 'day' }], lossWeek: ['lossback', { period: 'week' }], level: ['levelup', {}] }[id];
    const j = await api(path[0], path[1]); S.me = { ...S.me, ...j }; setW(j); FX.win();
    toast('+' + money(j.amount) + ' added to your balance', 'up', { daily: 'Daily drop', spin: 'Lucky spin', rake: 'Rakeback', lossDay: 'Loss-back', lossWeek: 'Loss-back', level: 'Level-up bonus' }[id]);
    document.dispatchEvent(new Event('rewards')); return j;
  },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-claim]'); if (!b) return; b.disabled = true; act(() => Rewards.claim(b.dataset.claim))().finally(() => { b.disabled = false; Wallet.render(); }); });
const rewardsDot = () => { const d = $('#rwDot'); if (d) d.hidden = !Rewards.list().some(r => r.ready); };
async function refreshMe() { if (!S.me) return; try { const u = await api('me'); if (u.username) { S.me = u; setW(u); document.dispatchEvent(new Event('rewards')); } } catch {} }
setInterval(refreshMe, 15000);

/* ---------- menus ---------- */
function closeMenus(except) { $$('.wallet.open').forEach(m => { if (m !== except) { m.classList.remove('open'); const b = m.querySelector('button'); b && b.setAttribute('aria-expanded', 'false'); } }); }
$('#walBtn').addEventListener('click', e => { e.stopPropagation(); const w = $('#wallet'), o = !w.classList.contains('open'); closeMenus(w); w.classList.toggle('open', o); e.currentTarget.setAttribute('aria-expanded', o); });
document.addEventListener('click', e => { if (!e.target.closest('.menu')) closeMenus(); });

/* ---------- modals ---------- */
const Modal = {
  open(id) { $$('.modal.open').forEach(m => m.id !== id && m.classList.remove('open')); $('#' + id).classList.add('open'); },
  close(id) { (id ? [$('#' + id)] : $$('.modal.open')).forEach(m => m.classList.remove('open')); },
};
$$('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) m.classList.remove('open'); }));

/* ---------- sidebar: pinned on desktop (pushes the page), slides over on phones ---------- */
const mobile = () => innerWidth < 1000;
try { if (localStorage.getItem('rug_side') === '0') document.body.classList.add('side-off'); } catch {}
const sideSync = () => $('#menuBtn').setAttribute('aria-expanded', mobile() ? document.body.classList.contains('side-on') : !document.body.classList.contains('side-off'));
$('#menuBtn').onclick = () => {
  if (mobile()) document.body.classList.toggle('side-on');
  else { const off = document.body.classList.toggle('side-off'); try { localStorage.setItem('rug_side', off ? '0' : '1'); } catch {} }
  sideSync();
};
$('#scrim').onclick = () => { document.body.classList.remove('side-on'); sideSync(); };
addEventListener('resize', sideSync); sideSync();

/* [data-go] navigates, [data-win] opens a floating window, [data-auth] opens sign in */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); closeMenus(); Modal.close(); location.hash = g.dataset.go; if (mobile()) { document.body.classList.remove('side-on'); sideSync(); } }
  const w = e.target.closest('[data-win]'); if (w) { e.preventDefault(); closeMenus(); if (mobile()) document.body.classList.remove('side-on'); Win.toggle(w.dataset.win); }
  const a = e.target.closest('[data-auth]'); if (a) { e.preventDefault(); Auth.open(a.dataset.auth); }
  const b = e.target.closest('button'); if (b && !b.disabled && !b.dataset.noclick) FX.click();
});

/* ---------- floating windows ---------- */
const Win = {
  toggle(id, on) { const w = $('#win-' + id); const o = on ?? !w.classList.contains('open'); $$('.fwin.open').forEach(x => x !== w && x.classList.remove('open')); w.classList.toggle('open', o); if (id === 'chat') Chat.opened(o); if (id === 'support' && o) Support.render(); },
};
$$('.fwin [data-close]').forEach(b => b.onclick = () => b.closest('.fwin').classList.remove('open'));
$$('.fwh').forEach(h => h.addEventListener('pointerdown', e => {
  if (e.target.closest('button') || innerWidth < 700) return; const w = h.parentElement, r = w.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
  const mv = ev => { w.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, ev.clientX - dx)) + 'px'; w.style.top = Math.max(70, Math.min(innerHeight - 80, ev.clientY - dy)) + 'px'; w.style.right = 'auto'; w.style.bottom = 'auto'; };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}));

/* ---------- search ---------- */
const Search = {
  open(q = '') { Modal.open('searchModal'); $('#sq').value = q; this.run(); setTimeout(() => $('#sq').focus(), 40); },
  run() {
    const q = $('#sq').value.trim().toLowerCase(), games = ORDER.filter(id => !q || (Games[id].name + ' ' + Games[id].tag + ' original').toLowerCase().includes(q));
    const slots = SLOTS.filter(n => !q || slotName(n).toLowerCase().includes(q) || 'slots'.includes(q)).slice(0, q ? 24 : 12);
    $('#sres').innerHTML = (games.length ? `<h4>DRIFT Originals</h4><div class="srow">${games.map(id => `<a class="sitem" href="#/game/${id}" data-go="#/game/${id}"><i><img src="${origImg(id)}" alt=""></i><span><b>${Games[id].name}</b><small>${Games[id].tag}</small></span></a>`).join('')}</div>` : '') +
      (slots.length ? `<h4>Slots</h4><div class="sgrid">${slots.map(slotTile).join('')}</div>` : '') + (!games.length && !slots.length ? '<div class="empty">No games match that search.</div>' : '');
  },
};
$('#sq').addEventListener('input', () => Search.run());
$('#searchBtn').onclick = () => Search.open();
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); Search.open(); }
  if (e.key === 'Escape') { Modal.close(); closeMenus(); }
});

/* ---------- chat ---------- */
const Chat = {
  last: 0, open: false, unread: 0, timer: 0,
  opened(o) { this.open = o; if (o) { this.unread = 0; this.badge(); this.poll(); setTimeout(() => $('#chatText').focus(), 200); } },
  badge() { const b = $('#chatBadge'); b.hidden = !this.unread; b.textContent = this.unread > 9 ? '9+' : this.unread; },
  async poll() {
    clearTimeout(this.timer);
    try {
      const { rows } = await api('chat?after=' + this.last), log = $('#chatLog'), stick = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
      for (const m of rows) {
        this.last = Math.max(this.last, m.id); if (!this.open && this.ready && (!S.me || m.n !== S.me.username)) this.unread++;
        const d = document.createElement('div'); d.className = 'cm' + (S.me && m.n === S.me.username ? ' me' : '');
        d.innerHTML = avatar(m.n) + '<div class="bd"><div class="nm"></div><div class="tx"></div></div>';
        d.querySelector('.nm').textContent = m.n; const sm = document.createElement('small'); sm.textContent = new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); d.querySelector('.nm').appendChild(sm);
        d.querySelector('.tx').textContent = m.t; log.appendChild(d);
      }
      while (log.children.length > 120) log.firstChild.remove();
      if (rows.length && (stick || !this.ready)) log.scrollTop = log.scrollHeight;
      if (!log.children.length) log.innerHTML = '<div class="empty">No messages yet. Say hello.</div>'; else { const em = log.querySelector('.empty'); em && em.remove(); }
      this.ready = true; this.badge();
    } catch {}
    this.timer = setTimeout(() => this.poll(), this.open ? 2500 : 8000);
  },
};
$('#chatForm').addEventListener('submit', act(async e => {
  e.preventDefault(); const t = $('#chatText').value.trim(); if (!t) return;
  if (!S.me) { Auth.open('signup'); return; }
  await api('chat', { text: t }); $('#chatText').value = ''; Chat.poll();
}));

/* ---------- support tickets ---------- */
const Support = {
  async render() {
    const el = $('#supList');
    if (!S.me) { el.innerHTML = '<div class="empty">Sign in to see your tickets.</div>'; return; }
    try {
      const { rows } = await api('tickets'); el.textContent = '';
      if (!rows.length) { el.innerHTML = '<div class="empty">No tickets yet.</div>'; return; }
      for (const t of rows) {
        const d = document.createElement('div'); d.className = 'ticket';
        d.innerHTML = '<div class="t1"><span class="s"></span><span class="tag up"></span></div><small class="m"></small><p class="b"></p>' + (t.reply ? '<div class="treply"><b>Admin reply</b><p class="rp"></p></div>' : '');
        d.querySelector('.s').textContent = t.sub; d.querySelector('.tag').textContent = t.status; d.querySelector('.m').textContent = '#' + (10000 + t.id) + ' · ' + t.cat + ' · ' + new Date(t.at).toLocaleString();
        d.querySelector('.b').textContent = t.msg; if (t.reply) d.querySelector('.rp').textContent = t.reply; el.appendChild(d);
      }
    } catch {}
  },
};
$('#supTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#supTabs button').forEach(x => x.classList.toggle('on', x === b)); $('#supNew').hidden = b.dataset.t !== 'new'; $('#supList').hidden = b.dataset.t !== 'list'; Support.render(); });
$('#ticketForm').addEventListener('submit', act(async e => {
  e.preventDefault(); if (!S.me) return Auth.open('signup');
  const j = await api('tickets', { cat: $('#tkCat').value, sub: $('#tkSub').value, msg: $('#tkMsg').value });
  $('#tkSub').value = ''; $('#tkMsg').value = ''; toast('We\'ll get back to you here.', 'up', 'Ticket #' + (10000 + j.id) + ' created'); FX.reveal();
  $('#supTabs [data-t=list]').click();
}));

/* ---------- auth ---------- */
const REF = new URLSearchParams(location.search).get('ref') || '';
const Auth = {
  mode: 'login',
  open(m = 'login') { this.set(m); Modal.open('authModal'); setTimeout(() => $('#au').focus(), 60); },
  close() { Modal.close('authModal'); },
  set(m) {
    this.mode = m; $$('#authTabs button').forEach(b => b.classList.toggle('on', b.dataset.a === m));
    $('#authTitle').textContent = m === 'login' ? 'Welcome back' : 'Create your account';
    $('#authSub').textContent = m === 'login' ? 'Sign in to your DRIFT account.' : 'Create your DRIFT account to get started.' + (REF ? ' Invited by ' + REF + '.' : '');
    $('#authGo').textContent = m === 'login' ? 'Sign in' : 'Register'; $('#ap').autocomplete = m === 'login' ? 'current-password' : 'new-password'; $('#aemWrap').hidden = m !== 'signup'; $('#ae').textContent = '';
  },
};
$('#authTabs').addEventListener('click', e => { const b = e.target.closest('button'); b && Auth.set(b.dataset.a); });
$('#authForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#authGo').disabled = true;
  try { const payload = { username: $('#au').value, password: $('#ap').value, ref: REF }; if (Auth.mode === 'signup') payload.email = $('#aem').value.trim(); const u = await api(Auth.mode, payload); $('#ap').value = ''; Auth.close(); signedIn(await api('me')); toast(Auth.mode === 'signup' ? 'Your account is ready.' : 'Good to see you again.', 'up', 'Welcome, ' + u.username); }
  catch (er) { $('#ae').textContent = er.message; }
  finally { $('#authGo').disabled = false; }
});
function setGuest() { document.body.classList.add('guest'); renderWallet(); document.dispatchEvent(new Event('session')); }
function signedIn(u) {
  S.me = u; document.body.classList.remove('guest'); setW(u);
  const av = $('#avBtn'); av.style.background = `hsl(${hue(u.username)},34%,36%)`; av.textContent = u.username[0].toUpperCase();
  $('#acctName').textContent = 'Signed in as ' + u.username; $('#refCountM').textContent = (u.refs || 0) + ' joined'; $('#vipM').textContent = u.vip ? u.vip.name : '';
  const ab = $('#adminMenuBtn'); if (ab) ab.hidden = !u.isAdmin;
  Crash.reconnect(); document.dispatchEvent(new Event('session'));
}
$('#avBtn').addEventListener('click', e => { e.stopPropagation(); const w = $('#acctMenu'), o = !w.classList.contains('open'); closeMenus(w); w.classList.toggle('open', o); });
$('#logoutBtn').onclick = act(async () => { await api('logout', {}); location.hash = '#/'; location.reload(); });
$('#resetBtn').onclick = act(async () => { if (!confirm('Reset your balance to 0? Your profit on the leaderboard resets too.')) return; setW(await api('reset', {})); refreshMe(); toast('Your balance has been reset.', '', 'Balance reset'); });

/* ---------- sound & clean UI toggles ---------- */
const sndUI = () => { $('#sndT').textContent = FX.on ? 'Sound on' : 'Sound off'; };
$('#sndSide').onclick = () => { FX.toggle(); sndUI(); }; sndUI();
let hideBal = false, compact = false;
try { hideBal = localStorage.getItem('drift_hide') === '1'; compact = localStorage.getItem('drift_compact') === '1'; } catch {}
const syncPrefs = () => {
  document.body.classList.toggle('hide-bal', hideBal);
  document.body.classList.toggle('compact', compact);
  const hb = $('#hideBalT'), cb = $('#compactT');
  if (hb) hb.textContent = hideBal ? 'On' : 'Off';
  if (cb) cb.textContent = compact ? 'On' : 'Off';
};
$('#hideBalBtn').onclick = () => { hideBal = !hideBal; try { localStorage.setItem('drift_hide', hideBal ? '1' : '0'); } catch {} syncPrefs(); toast(hideBal ? 'Balance hidden in header.' : 'Balance visible again.', '', 'Privacy'); };
$('#compactBtn').onclick = () => { compact = !compact; try { localStorage.setItem('drift_compact', compact ? '1' : '0'); } catch {} syncPrefs(); toast(compact ? 'Compact layout enabled.' : 'Standard layout enabled.', '', 'Layout'); };
syncPrefs();

/* ---------- soft light that follows the pointer ---------- */
(() => {
  if (matchMedia('(pointer: coarse)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const g = $('#glow'); let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, raf = 0;
  const step = () => { x += (tx - x) * .14; y += (ty - y) * .14; g.style.transform = `translate3d(${x}px,${y}px,0)`; raf = Math.abs(tx - x) + Math.abs(ty - y) > .5 ? requestAnimationFrame(step) : 0; };
  addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; document.body.classList.add('pointer'); if (!raf) raf = requestAnimationFrame(step); }, { passive: true });
  document.addEventListener('mouseleave', () => document.body.classList.remove('pointer'));
})();

/* ---------- reveal on scroll ---------- */
const revealer = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' }) : null;
const reveal = root => $$('.reveal', root).forEach((el, i) => { el.style.transitionDelay = Math.min(i % 6, 5) * 50 + 'ms'; revealer ? revealer.observe(el) : el.classList.add('in'); });

/* ---------- router ---------- */
const Router = {
  cur: null,
  render() {
    const [, a = '', b = ''] = (location.hash || '#/').split('/');
    if (this.cur && this.cur.unmount) this.cur.unmount();
    $('#view').innerHTML = ''; scrollTo(0, 0);
    this.cur = a === 'game' && Games[b] ? GamePage(b) : (Pages[a] || Pages[''])(b);
    const here = a === 'game' ? '#/game/' + b : '#/' + (a === 'games' ? 'originals' : a);
    $$('.sl[data-go]').forEach(n => n.classList.toggle('on', n.dataset.go === here || (a === 'game' && n.dataset.go === '#/originals' && false)));
    reveal($('#view'));
  },
};
addEventListener('hashchange', () => Router.render());
