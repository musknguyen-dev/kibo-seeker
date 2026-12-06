import { mount, drawFace, EXPRESSIONS } from './kibo3d.js?v=20';

const ICONS = {
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 8h6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  finger: '<path d="M7 11a5 5 0 0 1 10 0v2M12 11v5a6 6 0 0 1-1.5 4M9 13v2a8 8 0 0 1-1 4M15 14v1a9 9 0 0 1-.7 3.5M5 15a12 12 0 0 0 .6-3"/>',
  zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  dollar: '<path d="M12 2v20M17 6.5C16 5 14.2 4.5 12 4.5c-3 0-4.5 1.5-4.5 3.3 0 4.2 9.5 2.2 9.5 6.6 0 2-1.8 3.6-5 3.6-2.4 0-4.3-.8-5.2-2.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  volume: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  doc: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z"/><circle cx="12" cy="12" r="0.6"/>',
  market: '<path d="M4 19h16M5 15l4-5 4 3 6-7"/><path d="M15 6h4v4"/>',
  history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  swap: '<path d="M7 4v14M7 18l-3-3M7 18l3-3M17 20V6M17 6l-3 3M17 6l3 3"/>',
  shirt: '<path d="M8 3l-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-6 1-9z"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M16 14h2M3 10h18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sparkle: '<path d="M12 3l2.2 6.3L20 12l-5.8 2.7L12 21l-2.2-6.3L4 12l5.8-2.7z"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  down: '<path d="M12 5v14M5 12l7 7 7-7"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  chevd: '<path d="M6 9l6 6 6-6"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  refund: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/><path d="M12 8v4l3 2"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  food: '<path d="M5 11h14a7 7 0 0 1-14 0zM8 7c0-1 1-2 2-2M12 7c0-1.5 1-3 2.5-3M16 7c0-1 .8-2 1.8-2"/>',
  gift: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1"/>',
};
document.querySelectorAll('[data-i]').forEach(el => { el.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[el.dataset.i] || ''}</svg>`; });

// segmented controls + dock (visual only)
document.querySelectorAll('.seg').forEach(g => g.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  g.querySelectorAll('a').forEach(x => x.classList.remove('on')); a.classList.add('on');
})));

// candles (dark arena)
(() => {
  const svg = document.getElementById('candles'); if (!svg) return;
  const W = 300, H = 160, n = 24, w = W / n; let p = 70, seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const d = []; for (let i = 0; i < n; i++) { const o = p, c = p + (rnd() - 0.4) * 12; d.push({ o, c, hi: Math.max(o, c) + rnd() * 6, lo: Math.min(o, c) - rnd() * 6 }); p = c; }
  const mx = Math.max(...d.map(x => x.hi)), mn = Math.min(...d.map(x => x.lo)); const y = v => 12 + (1 - (v - mn) / (mx - mn)) * (H - 24);
  let out = '<defs><filter id="gl"><feGaussianBlur stdDeviation="2.2"/></filter></defs>';
  for (let i = 0; i < 4; i++) out += `<line x1="0" x2="${W}" y1="${16 + i * 42}" y2="${16 + i * 42}" stroke="rgba(255,255,255,.08)"/>`;
  d.forEach((k, i) => {
    const x = i * w + w / 2, col = k.c >= k.o ? '#4ff0b0' : '#ff7a6b';
    out += `<line x1="${x}" x2="${x}" y1="${y(k.hi)}" y2="${y(k.lo)}" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>`;
    out += `<rect x="${x - w * .3}" y="${y(Math.max(k.o, k.c))}" width="${w * .6}" height="${Math.max(2, Math.abs(y(k.o) - y(k.c)))}" rx="2" fill="${col}"/>`;
  });
  const last = d[n - 1];
  out += `<line x1="0" x2="${W}" y1="${y(last.c)}" y2="${y(last.c)}" stroke="#ffd34d" stroke-dasharray="3 4"/>`;
  out += `<circle cx="${W - w / 2}" cy="${y(last.c)}" r="6" fill="#ffd34d" filter="url(#gl)"/><circle cx="${W - w / 2}" cy="${y(last.c)}" r="3" fill="#fff"/>`;
  svg.innerHTML = out;
})();


/* ---------- wallet-style tab bar ---------- */
const TABS = [['home', 'home', 'Home'], ['explore', 'compass', 'Explore'], null, ['history', 'history', 'History'], ['profile', 'user', 'Profile']];
document.querySelectorAll('nav.dock[data-on]').forEach(nav => {
  nav.innerHTML = TABS.map(t => t ? `<a class="${t[0] === nav.dataset.on ? 'on' : ''}"><span data-i="${t[1]}"></span><em>${t[2]}</em></a>`
    : '<button class="btn ic xl"><span data-i="swap"></span></button>').join('');
  nav.querySelectorAll('[data-i]').forEach(el => { el.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[el.dataset.i] || ''}</svg>`; });
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { nav.querySelectorAll('a').forEach(x => x.classList.remove('on')); a.classList.add('on'); }));
});

/* ---------- real token data + logos (CoinGecko). Snapshot first, then live refresh ---------- */
const TOKENS = [
  { id: 'solana', s: 'sol', n: 'Solana', img: 'https://coin-images.coingecko.com/coins/images/4128/large/solana.png', p: 57.78, ch: -14.44, spark: [71.4, 70.5, 70.6, 70.7, 71.9, 70.5, 72, 70.8, 71.9, 73, 73.5, 72.4, 72.4, 72.2, 71.2, 67.7, 66.2, 69.8, 67.5, 64.9, 56.5] },
  { id: 'usd-coin', s: 'usdc', n: 'USDC', img: 'https://coin-images.coingecko.com/coins/images/6319/large/USDC.png', p: 0.9993, ch: 0.02, spark: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { id: 'jupiter-exchange-solana', s: 'jup', n: 'Jupiter', img: 'https://coin-images.coingecko.com/coins/images/34188/large/jup.png', p: 0.1926, ch: -16.93, spark: [.244, .24, .237, .236, .242, .246, .248, .24, .249, .241, .244, .239, .241, .243, .234, .222, .225, .239, .231, .227, .196] },
  { id: 'bonk', s: 'bonk', n: 'Bonk', img: 'https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg', p: 0.00000178, ch: -11.75, spark: [2.11, 2.08, 2.08, 2.06, 2.1, 2.04, 2.09, 2.08, 2.14, 2.19, 2.19, 2.13, 2.15, 2.19, 2.13, 2.07, 2.09, 2.08, 2.03, 2, 1.73] },
  { id: 'dogwifcoin', s: 'wif', n: 'dogwifhat', img: 'https://coin-images.coingecko.com/coins/images/33566/large/dogwifhat.jpg', p: 0.118, ch: -14.31, spark: [.139, .14, .136, .133, .137, .135, .138, .137, .139, .14, .139, .137, .138, .14, .138, .135, .136, .137, .139, .137, .119] },
  { id: 'jito-governance-token', s: 'jto', n: 'Jito', img: 'https://coin-images.coingecko.com/coins/images/33228/large/jto.png', p: 0.1607, ch: -19.72, spark: [.23, .225, .223, .22, .223, .218, .228, .225, .235, .239, .238, .234, .23, .233, .234, .219, .221, .216, .202, .188, .162] },
  { id: 'pyth-network', s: 'pyth', n: 'Pyth Network', img: 'https://coin-images.coingecko.com/coins/images/31924/large/pyth.png', p: 0.0402, ch: -10.71, spark: [.047, .046, .046, .046, .046, .045, .045, .044, .046, .048, .048, .05, .05, .049, .049, .047, .047, .047, .045, .044, .038] },
  { id: 'raydium', s: 'ray', n: 'Raydium', img: 'https://coin-images.coingecko.com/coins/images/13928/large/PSigc4ie_400x400.jpg', p: 1.096, ch: -12.78, spark: [1.3, 1.28, 1.28, 1.27, 1.28, 1.26, 1.32, 1.3, 1.34, 1.33, 1.36, 1.32, 1.36, 1.37, 1.32, 1.26, 1.31, 1.32, 1.26, 1.25, 1.05] },
  { id: 'render-token', s: 'render', n: 'Render', img: 'https://coin-images.coingecko.com/coins/images/11636/large/rndr.png', p: 1.063, ch: -12.53, spark: [1.37, 1.34, 1.32, 1.31, 1.32, 1.29, 1.31, 1.26, 1.3, 1.31, 1.31, 1.29, 1.28, 1.3, 1.28, 1.24, 1.24, 1.25, 1.22, 1.19, 1.04] },
];
const fmtP = p => p >= 1 ? '$' + p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  : p >= 0.01 ? '$' + p.toFixed(4) : '$' + p.toPrecision(3);
const spark = (arr, up) => {
  const mn = Math.min(...arr), mx = Math.max(...arr), r = mx - mn || 1;
  const pts = arr.map((v, i) => `${(i / (arr.length - 1) * 58).toFixed(1)},${(22 - (v - mn) / r * 20).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 58 24"><polyline points="${pts}" fill="none" stroke="${up ? '#239c76' : '#d95f50'}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
};
function paintLogos() {
  const bySym = Object.fromEntries(TOKENS.map(t => [t.s, t.img]));
  document.querySelectorAll('[data-tk]').forEach(el => { if (bySym[el.dataset.tk]) el.style.backgroundImage = `url("${bySym[el.dataset.tk]}")`; });
}
function renderMarket() {
  const box = document.getElementById('market'); if (!box) return;
  box.innerHTML = TOKENS.slice(0, 4).map(t => `
    <div class="mk-row">
      <div class="mk-tk"><i class="tk" data-tk="${t.s}"></i><div><b>${t.n}</b><small>${t.s}</small></div></div>
      ${spark(t.spark, t.ch >= 0)}
      <div class="mk-p"><b>${fmtP(t.p)}</b><span class="chg ${t.ch >= 0 ? 'up' : 'down'}">${t.ch >= 0 ? '+' : ''}${t.ch.toFixed(2)}%</span></div>
    </div>`).join('');
  const tr = document.getElementById('trending');
  if (tr) tr.innerHTML = [...TOKENS].filter(t => !['usdc'].includes(t.s)).sort((a, b) => Math.abs(b.ch) - Math.abs(a.ch)).slice(0, 5).map((t, i) => `
    <div class="tr-card panel"><span class="rank">#${i + 1}</span><i class="tk" data-tk="${t.s}"></i><b>${t.s.toUpperCase()}</b>
      ${spark(t.spark, t.ch >= 0)}<span class="chg ${t.ch >= 0 ? 'up' : 'down'}">${t.ch >= 0 ? '+' : ''}${t.ch.toFixed(1)}%</span></div>`).join('');
  paintLogos();
}

/* ---------- Home: holdings (amounts are demo; prices and logos are live CoinGecko) ---------- */
const HOLD = { sol: 12.4, usdc: 420.5, jup: 1250, bonk: 23600000, wif: 310, jto: 85 };
const TK_COLOR = { sol: '#8a5cf0', usdc: '#3d7fd0', jup: '#2aa38c', bonk: '#e5a33a', wif: '#b08a64', jto: '#6fb79a' };
const fmtAmt = (n, s) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n.toLocaleString('en-US', { maximumFractionDigits: 2 })) + ' ' + s.toUpperCase();
const fmtUsd = v => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function renderHoldings() {
  const rows = TOKENS.filter(t => HOLD[t.s]).map(t => ({ ...t, amt: HOLD[t.s], val: HOLD[t.s] * t.p })).sort((a, b) => b.val - a.val);
  const total = rows.reduce((a, r) => a + r.val, 0);
  const chg = rows.reduce((a, r) => a + r.val * r.ch, 0) / (total || 1);
  const chTxt = (chg >= 0 ? '+' : '') + chg.toFixed(1) + '%';
  document.querySelectorAll('.w-total').forEach(e => e.textContent = fmtUsd(total));
  document.querySelectorAll('.w-chg').forEach(e => { e.textContent = chTxt; e.classList.toggle('dn', chg < 0); });
  document.querySelectorAll('.w-chg-txt').forEach(e => { e.textContent = chTxt; e.className = 'w-chg-txt ' + (chg >= 0 ? 'up' : 'down'); });
  document.querySelectorAll('.speech').forEach(e => { if (chg < 0) e.innerHTML = `Rough day, <b class="down">${chTxt}</b>. I'm here for you!`; });
  document.querySelectorAll('.w-logos').forEach(e => e.innerHTML = rows.slice(0, 4).map(r => `<i class="tk" data-tk="${r.s}"></i>`).join('') + `<small>${rows.length} tokens</small>`);
  document.querySelectorAll('.alloc-bar').forEach(e => e.innerHTML = rows.map(r => `<i style="flex:${r.val};background:${TK_COLOR[r.s]}"></i>`).join(''));
  document.querySelectorAll('.alloc-key').forEach(e => e.innerHTML = rows.map(r => `<span><i style="background:${TK_COLOR[r.s]}"></i>${r.s.toUpperCase()} ${(r.val / total * 100).toFixed(0)}%</span>`).join(''));
  document.querySelectorAll('.hold-list').forEach(e => e.innerHTML = rows.map(r => `
    <div class="ho-row"><i class="tk" data-tk="${r.s}"></i>
      <div><b>${r.n}</b><small>${fmtAmt(r.amt, r.s)}</small></div>
      <div class="r"><b>${fmtUsd(r.val)}</b><span class="chg ${r.ch >= 0 ? 'up' : 'down'}">${r.ch >= 0 ? '+' : ''}${r.ch.toFixed(2)}%</span></div></div>`).join(''));
  paintLogos();
}
document.querySelectorAll('.w-card').forEach(card => card.addEventListener('click', () => {
  const sc = card.closest('.home-scroll'), hold = sc.querySelector('.hold');
  sc.scrollTo({ top: hold.offsetTop - sc.offsetTop - 8, behavior: 'smooth' });
}));

renderMarket(); renderHoldings(); paintLogos();
// live refresh from the public CoinGecko API (in the real app this goes through our Worker proxy with the API key)
fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&sparkline=true&ids=' + TOKENS.map(t => t.id).join(','))
  .then(r => r.ok ? r.json() : Promise.reject())
  .then(list => {
    list.forEach(c => { const t = TOKENS.find(x => x.id === c.id); if (!t) return;
      t.img = c.image; t.p = c.current_price; t.ch = c.price_change_percentage_24h ?? t.ch;
      const sp = c.sparkline_in_7d?.price; if (sp?.length) t.spark = sp.filter((_, i) => i % 8 === 0); });
    renderMarket(); renderHoldings();
    const src = document.getElementById('mk-src'); if (src) src.textContent = 'Live data: CoinGecko · ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }).catch(() => {});

document.querySelectorAll('canvas[data-face]').forEach(c => {
  c.width = 512; c.height = 400; drawFace(c.getContext('2d'), 512, 400, { ...EXPRESSIONS[c.dataset.face], open: 1 });
});
document.querySelectorAll('canvas[data-kibo]').forEach(mount);
// the second Home shows the state after tapping Your wallet
requestAnimationFrame(() => setTimeout(() => document.querySelectorAll('.home-scroll[data-scroll="1"]').forEach(sc => { sc.style.scrollBehavior = 'auto'; sc.scrollTop = sc.querySelector('.hold').offsetTop - sc.offsetTop - 8; }), 300));
