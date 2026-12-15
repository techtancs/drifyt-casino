'use strict';
/* Pages: home lobby, originals, slots, promotions, rewards, VIP, bets, leaderboard. Plus start-up. */

/* ---------- slots: 60 tiles; artwork goes in public/slots as 1.png ... 60.png (or .jpg / .webp) ---------- */
const SLOT_LIST = [
  ['5LionsMegaways2.avif', '5 Lions Megaways 2'],
  ['Abrakadabra.png', 'Abrakadabra'],
  ['betterbarnhousebonanza.png', 'Better Barn House Bonanza'],
  ['BigBassBonanza.avif', 'Big Bass Bonanza'],
  ['BigBassBonanza1000.avif', 'Big Bass Bonanza 1000'],
  ['BigBassMissionFishin.avif', 'Big Bass Mission Fishin'],
  ['BiggerBarnHouseBonanza.png', 'Bigger Barn House Bonanza'],
  ['Bizarre.png', 'Bizarre'],
  ['blackfriday.avif', 'Black Friday'],
  ['BloodyMaryPrayforPrey.png', 'Bloody Mary: Pray for Prey'],
  ['BonanzaBillionMergeUp.png', 'Bonanza Billion Merge Up'],
  ['brainwashed.avif', 'Brainwashed'],
  ['ChaosCrew3.png', 'Chaos Crew 3'],
  ['1793366753999-f57a73e4-57b1-43fe-910e-2199899dbf27.avif', 'Clown Cove'],
  ['ClubTropicanaHappyHour.png', 'Club Tropicana Happy Hour'],
  ['CrownoftheUndying.png', 'Crown of the Undying'],
  ['cryptogenesys.png', 'Crypto Genesys'],
  ['CULT.png', 'CULT'],
  ['DasxBoot2.png', 'Das xBoot 2'],
  ['DinoDrop.png', 'Dino Drop'],
  ['Disorder.png', 'Disorder'],
  ['1794113413340-eab963d5-24e8-4241-a612-2b0068dae78b.avif', 'Divine Queen: Power of Sun'],
  ['Dropem.avif', "Drop'em"],
  ['DuckHunters.avif', 'Duck Hunters'],
  ['EyeofMedusa.png', 'Eye of Medusa'],
  ['FortuneMummy.png', 'Fortune Mummy'],
  ['GatesofHades.avif', 'Gates of Hades'],
  ['gatesofolympus2500.png', 'Gates of Olympus 2500'],
  ['GatesofOlympusSuperScatter.avif', 'Gates of Olympus Super Scatter'],
  ['GemhallaXtreme.png', 'Gemhalla Xtreme'],
  ['1793927104550-abda3d30-c647-48bd-8610-6eb862dd33ed.avif', 'Gorilla on the Move'],
  ['1793536002732-faaf5eb0-bf0c-4d29-a794-268a3a221640.avif', 'Grease Monkey'],
  ['GreedyAlice.png', 'Greedy Alice'],
  ['JawsofJustice.png', 'Jaws of Justice'],
  ['1794840050230-40084e0d-dddd-40ba-98ca-d034a6f2a5e2.avif', 'Kamo Insect Hunter'],
  ['KillerNight.png', 'Killer Night'],
  ['LeKing.png', 'Le King'],
  ['LePharaoh96.avif', 'Le Pharaoh 96'],
  ['LePrechaun.png', 'Le Prechaun'],
  ['LeZeus.png', 'Le Zeus'],
  ['MagicPiggy.avif', 'Magic Piggy'],
  ['1795792522124-b0e20764-1b66-4957-8827-7a65d8aa3443.avif', 'Master Baiter'],
  ['NineToFive.avif', 'Nine To Five'],
  ['OctoAttack96.avif', 'Octo Attack 96'],
  ['officeparty.avif', 'Office Party'],
  ['1786624485348-a172f993-9a51-4437-bea6-c146926be43c.avif', 'Pissed'],
  ['RadMaxx.avif', 'Rad Maxx'],
  ['RainbowPrincess.png', 'Rainbow Princess'],
  ['1793366912897-f776c281-ffab-4641-968e-64ff5b210bb9.avif', 'Ravens Revenge'],
  ['ravsosiris.png', 'Ravs Osiris'],
  ['Seamen.png', 'Seamen'],
  ['snowparty.png', 'Snow Party'],
  ['StarlightPrincessSuperScatter.png', 'Starlight Princess Super Scatter'],
  ['Steamrunners.png', 'Steamrunners'],
  ['1789472031177-a8a63280-a246-491f-9f74-401b8ccfa5c3.avif', 'Strawberry Land'],
  ['suck.avif', 'Suck'],
  ['SugarRush1.avif', 'Sugar Rush'],
  ['SunPrincess.png', 'Sun Princess'],
  ['SuperGummyStrike.png', 'Super Gummy Strike'],
  ['SupremeZeus.png', 'Supreme Zeus'],
  ['sweetbonanza2500.png', 'Sweet Bonanza 2500'],
  ['1793201344508-c84cdce1-ffc3-43e2-8e25-cda5ae2de213.avif', 'Sweet Jar Xmas Combo'],
  ['TheDogHouse.avif', 'The Dog House'],
  ['TheWildwoodCurse.png', 'The Wildwood Curse'],
  ['traintohell.avif', 'Train to Hell'],
  ['truth.avif', 'Truth'],
  ['1793210488759-c76983fe-81a9-4004-ac1c-4d5766f10e15.avif', 'Turkeys Gone Wild'],
  ['ZeusZeZecond.png', 'Zeus Ze Zecond'],
  ['1782499743442-242a9c9d-1a69-4260-a063-a1887d1aa927.avif', 'Zombears'],
  ['ZombieRoad.png', 'Zombie Road'],
];
const SLOTS = Array.from({ length: SLOT_LIST.length }, (_, i) => i + 1);
const slotName = n => (SLOT_LIST[n - 1] && SLOT_LIST[n - 1][1]) || 'Slot ' + n;
const PLAY = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="rgba(255,255,255,.95)"/><path d="M10 8v8l6-4z" fill="#0b1622"/></svg>';
const slotTile = n => { const entry = SLOT_LIST[n - 1], f = entry ? 'slots/' + entry[0] : (S.slots[n] || ''); return `<button class="slot" data-slot="${n}" aria-label="${esc(slotName(n))}"><img src="${f}" alt="${esc(slotName(n))}" loading="lazy" decoding="async"><span class="sov">${PLAY}<b>${esc(slotName(n))}</b></span></button>`; };
document.addEventListener('click', e => { const s = e.target.closest('[data-slot]'); if (!s) return; FX.error(); toast('This slot isn\'t available to play yet.', 'dn', slotName(+s.dataset.slot)); });

/* ---------- small shared pieces ---------- */
const RTP = { crash: 'Live round', mines: 'RTP 97%', dice: 'RTP 99%', wheel: 'RTP 99%', moles: 'RTP 96%', cf: 'RTP 97.5%', tot: 'RTP 95%', bo: 'Pick a target', str: 'RTP 96%' };
const origCard = id => `<a class="ocard" href="#/game/${id}" aria-label="${Games[id].name}">${origArt(id)}<span class="ometa"><i class="dot-live"></i>${RTP[id]}</span></a>`;
const RANKC = ['#8a968f', '#c98a4b', '#c0c7d0', '#f2c14e', '#7fd3c8', '#8ab4ff'];
const rankTag = (t, name) => `<span class="rank" style="--rc:${RANKC[t]}">${name}</span>`;
const arrows = id => `<div class="arw"><button class="ibtn" data-scroll="${id}" data-d="-1" aria-label="Scroll left"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg></button><button class="ibtn" data-scroll="${id}" data-d="1" aria-label="Scroll right"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg></button></div>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-scroll]'); if (!b) return; const el = document.getElementById(b.dataset.scroll); el.scrollBy({ left: +b.dataset.d * el.clientWidth * .8, behavior: 'smooth' }); });
const IC = {
  fire: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3c1 4 6 5 6 10a6 6 0 0 1-12 0c0-2.4 1.3-4 2.6-5 0 2 .9 3.2 2.4 3.4C11 9 10 6 12 3z"/></svg>',
  slot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M9 5v14M15 5v14"/></svg>',
  gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-1.5-4-6-4-6-1.5S10 9 12 9c2 0 6 0 6-1.5S13.5 5 12 9z"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  cup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M8 21h8M12 17v4M6 4h12v4a6 6 0 0 1-12 0zM6 6H3v1a3 3 0 0 0 3 3M18 6h3v1a3 3 0 0 1-3 3"/></svg>',
  crown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m3 8 4 3 5-6 5 6 4-3-2 11H5z"/></svg>',
  mega: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 10v4l12 5V5zM16 9a3 3 0 0 1 0 6"/></svg>',
};
const head = (icon, title, go, extra = '') => `<div class="rowh"><a class="rt" ${go ? `href="${go}"` : ''}>${icon}<h2>${title}</h2>${go ? '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>' : ''}</a>${extra}</div>`;

/* ---------- promotion posters ---------- */
const poster = (bg, body) => `<svg viewBox="0 0 160 160" aria-hidden="true"><rect width="160" height="160" fill="${bg}"/><circle cx="140" cy="18" r="62" fill="rgba(255,255,255,.08)"/><circle cx="10" cy="150" r="50" fill="rgba(0,0,0,.14)"/>${body}</svg>`;
const PROMOS = [
  { tag: 'Free spins', title: 'Daily Lucky Spin', text: 'One free spin every day for up to 1,000 coins.', cta: 'Spin now', go: '#/rewards',
    art: poster('#b3262f', `<g transform="translate(80 84)">${[...Array(10)].map((_, i) => { const a0 = i * .628 - 1.571, a1 = a0 + .628; return `<path d="M0 0L${(46 * Math.cos(a0)).toFixed(1)} ${(46 * Math.sin(a0)).toFixed(1)}A46 46 0 0 1 ${(46 * Math.cos(a1)).toFixed(1)} ${(46 * Math.sin(a1)).toFixed(1)}Z" fill="${['#1fb86b', '#fff', '#0f1714', '#fff'][i % 4]}"/>`; }).join('')}<circle r="12" fill="#b3262f"/><circle r="5" fill="#fff"/></g><path d="M72 28h16l-8 14z" fill="#fff"/><text x="80" y="150" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="15" fill="#fff">FREE SPIN</text>`) },
  { tag: 'Promotion', title: 'Weekly Loss-back', text: 'Get 10% of your weekly net losses back, every week.', cta: 'Claim loss-back', go: '#/rewards',
    art: poster('#178a55', `<path d="M80 26 44 40v28c0 22 15 39 36 46 21-7 36-24 36-46V40z" fill="#0f1714" opacity=".85"/><path d="M80 34 52 45v23c0 17 12 31 28 37 16-6 28-20 28-37V45z" fill="#1fb86b"/><text x="80" y="88" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="30" fill="#fff">10%</text><text x="80" y="146" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="15" fill="#fff">LOSS-BACK</text>`) },
  { tag: 'VIP', title: 'Rakeback up to 20%', text: 'Earn back a share of the house edge on every bet you place.', cta: 'See VIP Club', go: '#/vip',
    art: poster('#7d1a21', [0, 1, 2, 3].map(i => `<ellipse cx="80" cy="${104 - i * 14}" rx="34" ry="11" fill="#1fb86b"/><ellipse cx="80" cy="${100 - i * 14}" rx="34" ry="11" fill="#2ad07f"/>`).join('') + `<text x="80" y="64" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="14" fill="#0f1714">R</text><text x="80" y="146" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="15" fill="#fff">RAKEBACK</text>`) },
  { tag: 'VIP', title: 'Level-up Bonuses', text: 'Up to 20,000 coins every time you reach a new rank.', cta: 'Check progress', go: '#/vip',
    art: poster('#0f5c39', `<path d="M38 96 46 52l20 18 14-28 14 28 20-18 8 44z" fill="#f2c14e"/><rect x="38" y="98" width="84" height="12" rx="3" fill="#d9a73b"/><circle cx="80" cy="40" r="6" fill="#e0434b"/><text x="80" y="146" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="15" fill="#fff">LEVEL UP</text>`) },
  { tag: 'Every day', title: 'Daily Drop', text: '100 coins land in your balance every 24 hours.', cta: 'Claim drop', go: '#/rewards',
    art: poster('#a52a3a', `<rect x="44" y="64" width="72" height="54" rx="6" fill="#1fb86b"/><rect x="40" y="52" width="80" height="16" rx="4" fill="#2ad07f"/><rect x="74" y="52" width="12" height="66" fill="#fff"/><path d="M80 52c-6-16-26-16-24-6 2 8 24 6 24 6zm0 0c6-16 26-16 24-6-2 8-24 6-24 6z" fill="#fff"/><text x="80" y="146" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="15" fill="#fff">DAILY DROP</text>`) },
  { tag: 'Referral', title: 'Invite Friends', text: 'Share your link and see every friend who joins.', cta: 'Get your link', go: '#/rewards',
    art: poster('#136840', `<circle cx="60" cy="66" r="18" fill="#fff"/><path d="M28 116a32 32 0 0 1 64 0z" fill="#fff"/><circle cx="104" cy="70" r="15" fill="#e0434b"/><path d="M78 116a26 26 0 0 1 52 0z" fill="#e0434b"/><text x="80" y="146" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="15" fill="#fff">INVITE</text>`) },
];
const promoCard = (p, big) => `<a class="promo${big ? ' big' : ''}" href="${p.go}"><span class="pa">${p.art}</span><span class="pb"><span class="ptag">${p.tag}</span><b>${p.title}</b><small>${p.text}</small>${big ? `<span class="btn primary sm">${p.cta}</span>` : ''}</span></a>`;

/* ---------- VIP progress box ---------- */
function vipBox() {
  if (!S.me || !S.me.vip) return `<section class="vipbox card guestbox"><div class="vb-user"><span class="vb-ic">${IC.crown}</span><div><b class="vb-name">Welcome to DRIFT</b><small>Rakeback from Bronze, daily spins and loss-back every week.</small></div></div>
    <div class="vb-acts"><button class="btn" data-auth="login">Sign In</button><button class="btn primary" data-auth="signup">Register</button></div></section>`;
  const v = S.me.vip, pct = v.next ? Math.min(100, (v.wagered - v.from) / (v.next - v.from) * 100) : 100, ready = Rewards.list().filter(r => r.ready).length;
  return `<section class="vipbox card"><div class="vb-user">${avatar(S.me.username, 'av vb-av')}<div><b class="vb-name">${esc(S.me.username)}</b>${rankTag(v.tier, v.name)}</div></div>
    <div class="vb-prog"><div class="vb-top"><small>Your VIP progress</small><b>${pct.toFixed(1)}%</b></div><div class="pbar"><i style="width:${pct}%"></i></div>
      <div class="vb-bot"><small>${v.name}</small><small>${v.next ? `Wagered ${moneyH(Math.floor(v.wagered))} of ${moneyH(v.next)} for ${v.nextName}` : 'Top rank reached'}</small></div></div>
    <div class="vb-acts"><button class="vact" data-go="#/rewards"><span>Rakeback</span><b>${moneyH(v.rakeback)}</b></button><button class="vact" data-go="#/rewards"><span>Bonuses</span><b>${ready} ready</b></button><button class="vact" data-go="#/rewards"><span>Loss-back</span><b>${moneyH(v.lossDay + v.lossWeek)}</b></button></div></section>`;
}

/* ---------- bets table + leaderboard (shared by several pages) ---------- */
function betsWidget(el, rowsN) {
  el.innerHTML = `${head(IC.list, 'Latest bets', '', '<div class="seg small" id="bF"><button data-v="all" class="on">All bets</button><button data-v="high">High rollers</button><button data-v="mine">My bets</button></div>')}<div class="card tcard"><table class="tbl" id="bT"></table></div>`;
  let f = location.hash.startsWith('#/bets') && S.me ? 'mine' : 'all', seen = new Set(); $$('#bF button', el).forEach(b => b.classList.toggle('on', b.dataset.v === f));
  async function load() { try {
    if (f === 'mine' && !S.me) { $('#bT', el).innerHTML = '<tr><td class="empty" colspan="5">Sign in to see your bets.</td></tr>'; return; }
    const { rows } = await api('feed' + (f === 'mine' ? '?mine=1' : '')), list = (f === 'high' ? rows.filter(r => r.a >= 100) : rows).slice(0, rowsN);
    $('#bT', el).innerHTML = betRows(list, true); $$('#bT tr', el).forEach((tr, i) => { const r = list[i - 1]; if (r && seen.size && !seen.has(r.t + r.n + r.a)) tr.classList.add('new'); });
    seen = new Set(list.map(r => r.t + r.n + r.a)); } catch {} }
  segOn($('#bF', el)); $('#bF', el).addEventListener('change', () => { f = segVal($('#bF', el)); seen = new Set(); load(); });
  load(); const t = setInterval(load, 3000); document.addEventListener('session', load); return () => { clearInterval(t); document.removeEventListener('session', load); };
}
function boardWidget(el, rowsN, compact) {
  el.innerHTML = `${head(IC.cup, 'Leaderboard', compact ? '#/leaderboard' : '', '<div class="seg small" id="lS"><button data-v="net" class="on">Profit</button><button data-v="balance">Balance</button></div>')}${compact ? '' : '<div class="podium" id="lP"></div>'}<div class="card tcard"><table class="tbl" id="lT"></table></div>`;
  let s = 'net';
  async function load() { try {
    const { rows, me } = await api('leaderboard?sort=' + s), val = r => s === 'net' ? r.net : r.balance, isMe = r => S.me && r.handle.toLowerCase() === S.me.username.toLowerCase();
    const vh = r => moneyH(val(r), s === 'net', s === 'net' ? (r.net >= 0 ? 'up' : 'dn') : '');
    const skip = compact ? 0 : 3;
    if (!compact) $('#lP', el).innerHTML = [1, 0, 2].map(i => rows[i] ? `<div class="card pdc r${i + 1}"><span class="prank">#${i + 1}</span>${avatar(rows[i].handle)}<span class="nm">${esc(rows[i].handle)}</span><span class="vv">${vh(rows[i])}</span></div>` : '<div></div>').join('');
    const row = (r, k) => `<tr class="${isMe(r) ? 'me' : ''}"><td>#${k}</td><td><span class="pl">${avatar(r.handle)}${esc(r.handle)}</span></td><td>${vh(r)}</td></tr>`;
    let h = rows.slice(skip, skip + rowsN).map((r, i) => row(r, i + skip + 1)).join(''); if (me && me.rank > skip + rowsN) h += row(me, me.rank);
    $('#lT', el).innerHTML = h ? '<tr><th>Rank</th><th>Player</th><th>' + (s === 'net' ? 'Profit' : 'Balance') + '</th></tr>' + h : '<tr><td class="empty" colspan="3">No players ranked yet.</td></tr>'; } catch {} }
  segOn($('#lS', el)); $('#lS', el).addEventListener('change', () => { s = segVal($('#lS', el)); load(); });
  load(); const t = setInterval(load, 8000); document.addEventListener('session', load); return () => { clearInterval(t); document.removeEventListener('session', load); };
}
const rwVal = r => r.ready ? (r.amount ? moneyH(r.amount) : 'Ready') : `<span class="mut">${r.wait}</span>`;
const rewardCards = () => S.me ? Rewards.list().map(r => `<div class="card rwc pop" data-rid="${r.id}"><span class="rwi">${r.icon}</span><b>${r.name}</b><small>${r.sub}</small>
  <div class="rwv">${rwVal(r)}</div><button class="btn ${r.ready ? 'primary' : ''} sm" data-claim="${r.id}" ${r.ready ? '' : 'disabled'}>${r.ready ? 'Claim' : 'Not ready'}</button></div>`).join('')
  : PROMOS.slice(0, 4).map(p => `<div class="card rwc pop"><span class="rwi">${RICON.daily}</span><b>${p.title}</b><small>${p.text}</small><button class="btn primary sm" data-auth="signup">Register to claim</button></div>`).join('');

/* refresh countdowns in place so hover animations are not interrupted */
function patchRewards(root) {
  if (!root || !S.me) return; for (const r of Rewards.list()) { const c = root.querySelector(`[data-rid="${r.id}"]`); if (!c) continue; const v = c.querySelector('.rwv'), b = c.querySelector('[data-claim]'), html = rwVal(r);
    if (v.innerHTML !== html) v.innerHTML = html; if (b.disabled === r.ready && !b.dataset.busy) { b.disabled = !r.ready; b.className = 'btn sm' + (r.ready ? ' primary' : ''); b.textContent = r.ready ? 'Claim' : 'Not ready'; } }
}

/* =====================================================================
   Home lobby
   ===================================================================== */
function HomePage() {
  const v = $('#view');
  v.innerHTML = `<div class="wrap">
    <div id="vipSlot">${vipBox()}</div>
    <div class="promos reveal" id="promoRow">${PROMOS.map(p => promoCard(p)).join('')}</div>
    <button class="hsearch reveal" id="hSearch"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>Search DRIFT games</span><kbd>Ctrl + K</kbd></button>
    <nav class="ctabs reveal" aria-label="Lobby"><a class="on" href="#/">${IC.gift}Lobby</a><a href="#/originals">${IC.fire}DRIFT Originals</a><a href="#/slots">${IC.slot}Slots</a><a href="#/promotions">${IC.mega}Promotions</a><a href="#/vip">${IC.crown}VIP Club</a><a href="#/rewards">${IC.gift}Rewards</a></nav>
    <section class="blk reveal">${head(IC.fire, 'DRIFT Originals', '#/originals', arrows('oRow'))}<div class="hscroll" id="oRow">${ORDER.map(origCard).join('')}</div></section>
    <section class="blk reveal">${head(IC.slot, 'Slots', '#/slots', arrows('sRow'))}<div class="hscroll slots-row" id="sRow">${SLOTS.slice(0, 18).map(slotTile).join('')}<a class="slot more" href="#/slots"><span><b>View all</b><small>${SLOTS.length} slots</small></span></a></div></section>
    <section class="blk reveal">${head(IC.gift, 'Rewards', '#/rewards')}<div class="rwgrid" id="rwGrid">${rewardCards()}</div></section>
    <section class="blk reveal" id="hBets"></section>
    <section class="blk duo reveal"><div id="hBoard"></div><div>${head(IC.crown, 'VIP Club', '#/vip')}<div class="card tcard" id="hVip"></div></div></section>
  </div>`;
  $('#hSearch').onclick = () => Search.open();
  const vipT = () => { const tiers = (S.me && S.me.vip && S.me.vip.tiers) || VIP_TIERS, cur = S.me && S.me.vip ? S.me.vip.tier : -1;
    $('#hVip').innerHTML = `<table class="tbl"><tr><th>Rank</th><th>Wager</th><th>Rakeback</th></tr>${tiers.slice(1).map((t, i) => `<tr class="${cur === i + 1 ? 'me' : ''}"><td>${rankTag(i + 1, t.name)}</td><td>${moneyH(t.w)}</td><td>${(t.rb * 100).toFixed(0)}%</td></tr>`).join('')}</table>`; };
  const refresh = () => { $('#vipSlot').innerHTML = vipBox(); $('#rwGrid').innerHTML = rewardCards(); vipT(); };
  vipT();
  const stops = [betsWidget($('#hBets'), 10), boardWidget($('#hBoard'), 5, true)];
  const tick = setInterval(() => patchRewards($('#rwGrid')), 1000);
  document.addEventListener('session', refresh); document.addEventListener('rewards', refresh); document.addEventListener('wallet', refresh);
  return { unmount() { stops.forEach(f => f()); clearInterval(tick); document.removeEventListener('session', refresh); document.removeEventListener('rewards', refresh); document.removeEventListener('wallet', refresh); } };
}
const VIP_TIERS = [{ name: 'Unranked', w: 0, rb: 0, up: 0 }, { name: 'Bronze', w: 1e3, rb: .05, up: 50 }, { name: 'Silver', w: 1e4, rb: .08, up: 250 }, { name: 'Gold', w: 5e4, rb: .1, up: 1000 }, { name: 'Platinum', w: 2.5e5, rb: .15, up: 5000 }, { name: 'Diamond', w: 1e6, rb: .2, up: 20000 }];

/* =====================================================================
   Other pages
   ===================================================================== */
const pageHead = (icon, title, sub, extra = '') => `<div class="phead reveal"><div class="pht"><span class="phi">${icon}</span><div><h1>${title}</h1><p>${sub}</p></div></div>${extra}</div>`;
function OriginalsPage() {
  $('#view').innerHTML = `<div class="wrap">${pageHead(IC.fire, 'DRIFT Originals', 'Games built in-house, with manual and auto play.')}<div class="ogrid">${ORDER.map(id => `<div class="reveal">${origCard(id)}</div>`).join('')}</div></div>`; return {};
}
function SlotsPage() {
  $('#view').innerHTML = `<div class="wrap">${pageHead(IC.slot, 'Slots', SLOTS.length + ' games', '<input class="inp" id="slq" placeholder="Search slots" style="max-width:260px" aria-label="Search slots">')}<div class="sgrid big" id="slG">${SLOTS.map(slotTile).join('')}</div></div>`;
  $('#slq').addEventListener('input', e => { const q = e.target.value.toLowerCase(); $$('#slG .slot').forEach((t, i) => { t.hidden = !slotName(SLOTS[i]).toLowerCase().includes(q); }); });
  return {};
}
function PromotionsPage() {
  $('#view').innerHTML = `<div class="wrap">${pageHead(IC.mega, 'Promotions', 'Free spins, loss-back, rakeback and more.')}<div class="pgrid">${PROMOS.map(p => `<div class="reveal">${promoCard(p, true)}</div>`).join('')}</div></div>`; return {};
}
function RewardsPage() {
  const v = $('#view');
  const draw = () => {
    const link = S.me ? location.origin + '/?ref=' + encodeURIComponent(S.me.username) : '';
    const v = S.me && S.me.vip, req = v && (v.rewardWager || 10000), sub = v && v.wagered < req ? 'Wager ' + fmtCur(Math.ceil(req - v.wagered)) + ' more to unlock all rewards.' : 'Everything you can claim right now.';
    $('#view').innerHTML = `<div class="wrap">${pageHead(IC.gift, 'Rewards', sub)}
      <div class="rwgrid big" id="rwG">${rewardCards()}</div>
      <section class="blk">${head(IC.mega, 'Invite friends')}<div class="card refc"><div><b>Your invite link</b><small>Friends who register with your link show up here.</small></div>
        ${S.me ? `<div class="reflink"><input class="inp" id="refL" readonly aria-label="Invite link"><button class="btn primary" id="refC">Copy</button></div><div class="refn"><b>${S.me.refs || 0}</b><small>joined</small></div>` : '<button class="btn primary" data-auth="signup">Register to get your link</button>'}</div></section></div>`;
    if (S.me) { $('#refL').value = link; $('#refC').onclick = async () => { try { await navigator.clipboard.writeText(link); } catch { $('#refL').select(); document.execCommand('copy'); } toast('Share it with your friends.', 'up', 'Invite link copied'); }; }
    reveal(v);
  };
  draw();
  const tick = setInterval(() => patchRewards($('#rwG')), 1000);
  document.addEventListener('session', draw); document.addEventListener('rewards', draw);
  return { unmount() { clearInterval(tick); document.removeEventListener('session', draw); document.removeEventListener('rewards', draw); } };
}
function VipPage() {
  const v = $('#view');
  const draw = () => {
    const tiers = (S.me && S.me.vip && S.me.vip.tiers) || VIP_TIERS, cur = S.me && S.me.vip ? S.me.vip.tier : -1;
    v.innerHTML = `<div class="wrap">${pageHead(IC.crown, 'VIP Club', 'Every bet counts toward your next rank.')}${vipBox()}
      <div class="tiers">${tiers.slice(1).map((t, i) => `<div class="card tier pop${cur === i + 1 ? ' cur' : ''}${cur > i + 1 ? ' done' : ''}">${rankTag(i + 1, t.name)}<b>${moneyH(t.w)}</b><small>wagered</small>
        <ul><li><span>Rakeback</span><b>${(t.rb * 100).toFixed(0)}%</b></li><li><span>Level-up bonus</span><b>${moneyH(t.up)}</b></li><li><span>Daily loss-back</span><b>5%</b></li><li><span>Weekly loss-back</span><b>10%</b></li></ul></div>`).join('')}</div></div>`;
    reveal(v);
  };
  draw(); document.addEventListener('session', draw); document.addEventListener('rewards', draw);
  return { unmount() { document.removeEventListener('session', draw); document.removeEventListener('rewards', draw); } };
}
function BetsPage() { $('#view').innerHTML = '<div class="wrap"><section id="bp"></section></div>'; return { unmount: betsWidget($('#bp'), 30) }; }
function BoardPage() { $('#view').innerHTML = '<div class="wrap"><section id="lp"></section></div>'; return { unmount: boardWidget($('#lp'), 20, false) }; }

const verifyBadge = ok => ok
  ? '<span class="vbadge ok" title="Email verified"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7"/></svg>Verified</span>'
  : '<span class="vbadge no" title="Email not verified"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 8v5M12 16h.01"/></svg>Not verified</span>';

function ProfilePage(sub) {
  const v = $('#view');
  let tab = sub === 'tx' ? 'tx' : sub === 'stats' ? 'stats' : 'info';
  const draw = async () => {
    if (!S.me) { v.innerHTML = `<div class="wrap"><div class="card empty" style="padding:40px"><h2>Sign in to view your profile</h2><p style="margin:8px 0 16px">Manage your username, email, referral, statistics, and transactions.</p><button class="btn primary" data-auth="login">Sign in</button></div></div>`; return; }
    const u = S.me, vp = u.vip || { wagered: 0, name: 'Unranked', tier: 0 };
    v.innerHTML = `<div class="wrap">${pageHead(IC.crown, 'Profile', 'Manage your account, statistics and transaction history.')}
      <div class="seg small" id="pfTabs" style="max-width:420px;margin-bottom:18px">
        <button data-v="info" class="${tab === 'info' ? 'on' : ''}">Account</button>
        <button data-v="stats" class="${tab === 'stats' ? 'on' : ''}">Statistics</button>
        <button data-v="tx" class="${tab === 'tx' ? 'on' : ''}">Transactions</button>
      </div>
      <div id="pfBody"></div></div>`;
    const body = $('#pfBody');
    if (tab === 'info') {
      const link = location.origin + '/?ref=' + encodeURIComponent(u.username);
      body.innerHTML = `<div class="pf-grid">
        <form class="card pf-card" id="pfUserForm"><h3>Username</h3><small>Change your display username (3–16 letters, numbers, or _).</small>
          <div class="pf-row"><input class="inp" id="pfUser" maxlength="16" value="${esc(u.username)}" required><button class="btn primary" type="submit">Save</button></div></form>
        <form class="card pf-card" id="pfEmailForm"><div class="pf-head-row"><h3>Email address</h3>${u.email ? verifyBadge(u.emailVerified) : '<span class="vbadge no">Not set</span>'}</div>
          <small>Changing your email resets verification until confirmed by an admin.</small>
          <div class="pf-row"><input class="inp" id="pfEmail" type="email" maxlength="120" value="${esc(u.email || '')}" placeholder="you@example.com" required><button class="btn primary" type="submit">Save</button></div></form>
        <div class="card pf-card"><h3>Referral</h3>
          <small>${u.refBy ? 'Referred by <b>' + esc(u.refBy) + '</b>.' : 'Enter the username of the player who invited you.'}</small>
          ${u.refBy ? `<div class="ro" style="margin-top:10px">${esc(u.refBy)}</div>` : `<form class="pf-row" id="pfRefForm"><input class="inp" id="pfRef" maxlength="16" placeholder="Referrer username"><button class="btn primary" type="submit">Apply</button></form>`}
          <label class="fl" style="margin-top:14px">Your invite link <span class="hint">${u.refs || 0} joined</span></label>
          <div class="pf-row"><input class="inp" id="pfLink" readonly value="${esc(link)}"><button class="btn" type="button" id="pfCopy">Copy</button></div>
        </div></div>`;
      $('#pfUserForm').onsubmit = act(async e => { e.preventDefault(); const n = await api('profile/username', { username: $('#pfUser').value.trim() }); signedIn(n); toast('Username updated.', 'up', 'Saved'); draw(); });
      $('#pfEmailForm').onsubmit = act(async e => { e.preventDefault(); const n = await api('profile/email', { email: $('#pfEmail').value.trim() }); signedIn(n); toast('Email saved.', 'up', 'Saved'); draw(); });
      const rf = $('#pfRefForm'); if (rf) rf.onsubmit = act(async e => { e.preventDefault(); const n = await api('profile/ref', { ref: $('#pfRef').value.trim() }); signedIn(n); toast('Referral applied.', 'up', 'Saved'); draw(); });
      $('#pfCopy').onclick = async () => { try { await navigator.clipboard.writeText(link); } catch { $('#pfLink').select(); document.execCommand('copy'); } toast('Invite link copied.', 'up'); };
    } else if (tab === 'stats') {
      const joined = u.created ? new Date(u.created).toLocaleDateString() : '—';
      body.innerHTML = `<div class="st-grid">
        <div class="card st-card"><small>Lifetime wagered</small><b>${moneyH(Math.floor(vp.wagered || 0))}</b></div>
        <div class="card st-card"><small>Current balance</small><b>${moneyH(Math.floor(S.bal))}</b></div>
        <div class="card st-card"><small>Net profit</small><b>${moneyH(Math.floor(S.net), true, S.net >= 0 ? 'up' : 'dn')}</b></div>
        <div class="card st-card"><small>VIP rank</small><b>${rankTag(vp.tier, vp.name)}</b></div>
        <div class="card st-card"><small>Referrals joined</small><b>${u.refs || 0}</b></div>
        <div class="card st-card"><small>Member since</small><b>${joined}</b></div></div>`;
    } else {
      body.innerHTML = '<div class="card tcard"><div class="empty">Loading transactions…</div></div>';
      try {
        const { rows } = await api('transactions');
        body.innerHTML = `<div class="card tcard">${rows.length ? `<table class="tbl"><tr><th>Type</th><th>Note</th><th>Date</th><th>Amount</th></tr>${rows.map(t => `<tr><td><span class="tag ${t.type === 'Withdrawal' ? 'dn' : 'up'}">${esc(t.type)}</span></td><td>${esc(t.note)}</td><td><small>${new Date(t.at).toLocaleString()}</small></td><td>${moneyH(t.amount, true, t.type === 'Withdrawal' ? 'dn' : 'up')}</td></tr>`).join('')}</table>` : '<div class="empty">No transactions yet. Deposits, withdrawals, bonuses and adjustments appear here.</div>'}</div>`;
      } catch (e) { body.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; }
    }
    segOn($('#pfTabs')); $('#pfTabs').addEventListener('change', () => { tab = segVal($('#pfTabs')); draw(); });
    reveal(v);
  };
  draw();
  document.addEventListener('session', draw);
  return { unmount() { document.removeEventListener('session', draw); } };
}

function AdminPage() {
  const v = $('#view');
  let tab = 'users', search = '';
  const draw = async () => {
    if (!S.me || !S.me.isAdmin) { v.innerHTML = '<div class="wrap"><div class="card empty" style="padding:40px"><h2>Admin access required</h2><p>Sign in with an administrator account.</p></div></div>'; return; }
    v.innerHTML = `<div class="wrap">${pageHead(IC.crown, 'Admin Panel', 'Manage registered users, balances, email verification, passwords and tickets.')}
      <div class="ad-bar"><div class="seg small" id="adTabs"><button data-v="users" class="${tab === 'users' ? 'on' : ''}">Users</button><button data-v="tickets" class="${tab === 'tickets' ? 'on' : ''}">Tickets</button></div>
      ${tab === 'users' ? `<input class="inp" id="adQ" placeholder="Search username or email" value="${esc(search)}" style="max-width:280px">` : ''}</div>
      <div id="adBody"><div class="card empty">Loading…</div></div></div>`;
    segOn($('#adTabs')); $('#adTabs').addEventListener('change', () => { tab = segVal($('#adTabs')); draw(); });
    const body = $('#adBody');
    if (tab === 'users') {
      try {
        const { rows } = await api('admin/users');
        const render = () => {
          const q = search.trim().toLowerCase();
          const list = rows.filter(r => !q || (r.username || '').toLowerCase().includes(q) || (r.email || '').toLowerCase().includes(q));
          body.innerHTML = `<div class="card tcard"><table class="tbl"><tr><th>User</th><th>Email</th><th>Balance</th><th>Wagered</th><th>Actions</th></tr>${list.map(u => `<tr>
            <td><b>${esc(u.username)}</b>${u.is_admin ? ' <span class="tag ac">ADMIN</span>' : ''}<br><small>#${u.id} · ${new Date(u.created).toLocaleDateString()}</small></td>
            <td><div>${u.email ? esc(u.email) : '<small>—</small>'}</div><div style="margin-top:4px">${u.email ? verifyBadge(u.email_verified) : ''}</div></td>
            <td><div class="ad-bal"><input class="inp sm-inp" type="number" step="1" min="0" data-bal="${u.id}" value="${Math.floor(u.balance)}"><button class="btn sm primary" data-savebal="${u.id}">Save</button></div></td>
            <td>${moneyH(Math.floor(u.wagered || 0))}</td>
            <td><div class="ad-acts">
              ${u.email ? `<button class="btn sm" data-ver="${u.id}" data-v="${u.email_verified ? 0 : 1}">${u.email_verified ? 'Unverify' : 'Verify'}</button>` : ''}
              <button class="btn sm" data-pw="${u.id}" data-name="${esc(u.username)}">Reset PW</button>
            </div></td></tr>`).join('')}</table></div>`;
        };
        render();
        const qin = $('#adQ'); if (qin) qin.oninput = () => { search = qin.value; render(); };
        body.onclick = act(async e => {
          const sb = e.target.closest('[data-savebal]');
          if (sb) { const id = +sb.dataset.savebal, val = +body.querySelector(`[data-bal="${id}"]`).value; await api('admin/user/balance', { userId: id, balance: val }); toast('Balance updated.', 'up', 'Admin'); return draw(); }
          const vb = e.target.closest('[data-ver]');
          if (vb) { await api('admin/user/verify', { userId: +vb.dataset.ver, verified: +vb.dataset.v === 1 }); toast('Email verification updated.', 'up', 'Admin'); return draw(); }
          const pb = e.target.closest('[data-pw]');
          if (pb) { const np = prompt('New password for ' + pb.dataset.name + ' (8+ characters):'); if (!np) return; await api('admin/user/password', { userId: +pb.dataset.pw, password: np }); toast('Password reset for ' + pb.dataset.name + '.', 'up', 'Admin'); }
        });
      } catch (e) { body.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; }
    } else {
      try {
        const { rows } = await api('admin/tickets');
        body.innerHTML = rows.length ? rows.map(t => `<div class="card ad-tk">
          <div class="t1"><div><b>#${10000 + t.id} · ${esc(t.sub)}</b><br><small>${esc(t.username || 'User #' + t.user_id)}${t.email ? ' (' + esc(t.email) + ')' : ''} · ${esc(t.cat)} · ${new Date(t.at).toLocaleString()}</small></div><span class="tag ${t.status === 'Answered' ? 'up' : 'ac'}">${esc(t.status)}</span></div>
          <p class="tk-msg">${esc(t.msg)}</p>
          ${t.reply ? `<div class="treply"><b>Reply</b><p>${esc(t.reply)}</p></div>` : ''}
          <form class="ad-rp" data-tid="${t.id}"><input class="inp" placeholder="Write a reply to the user…" value="${esc(t.reply || '')}" required><button class="btn primary sm" type="submit">Send reply</button></form>
        </div>`).join('') : '<div class="card empty">No support tickets yet.</div>';
        body.querySelectorAll('.ad-rp').forEach(f => f.onsubmit = act(async e => {
          e.preventDefault();
          const txt = f.querySelector('input').value.trim();
          await api('admin/ticket/reply', { id: +f.dataset.tid, reply: txt, status: 'Answered' });
          toast('Reply sent.', 'up', 'Ticket #' + (10000 + +f.dataset.tid));
          draw();
        }));
      } catch (e) { body.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; }
    }
    reveal(v);
  };
  draw();
  return {};
}

const Pages = { '': HomePage, originals: OriginalsPage, games: OriginalsPage, slots: SlotsPage, promotions: PromotionsPage, rewards: RewardsPage, vip: VipPage, bets: BetsPage, leaderboard: BoardPage, profile: ProfilePage, admin: AdminPage };

/* ---------- start ---------- */
(async () => {
  try { S.odds = await api('odds'); } catch {}
  try { S.slots = (await api('slots')).files || {}; } catch {}
  let u = null; try { u = await api('me'); } catch {}
  if (u && u.username) signedIn(u); else { setGuest(); Crash.connect(); }
  if (REF && !u?.username) Auth.open('signup');
  Router.render(); Chat.poll();
})();
