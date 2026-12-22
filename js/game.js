'use strict';
const $ = s => document.querySelector(s);
const now = () => Date.now();
const KEY = 'justfairy-save';
const img = (n, c='') => `<img class="${c}" src="assets/${n}.webp" alt="" draggable="false">`;
const itemImg = k => img(ITEMS[k].img);
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const fmt = s => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? Math.floor(s/60) + ':' + String(s%60).padStart(2,'0') : s + ' s'; };

/* ---------- Nur Handy, nur Querformat ---------- */
const isPhone = () => {
  const ua = navigator.userAgent;
  return /iPhone|iPod/.test(ua) || (/Android/.test(ua) && /Mobile|; wv\)/.test(ua));
};
let started = false;
function checkDevice() {
  const phone = isPhone(), land = innerWidth > innerHeight;
  $('#gate').hidden = phone;
  $('#rotate').hidden = !phone || land;
  $('#title').hidden = !phone || !land || started;
  $('#game').hidden = !phone || !land || !started;
  if (started && phone && land) { fitView(); }
}

/* ---------- Spielstand ---------- */
function fresh() {
  return { v:1, lv:1, xp:0, coins:120, crystals:5, cap:60, mute:false,
    items:{ wheat:6, corn:2 },
    plots:Array.from({length:FIELD.start}, (_, i) => i < 3 ? {c:'wheat', at:now()-60000} : {}),
    pens:{ hen:[], cow:[], sheep:[] },
    make:{ mill:[], bakery:[], dairy:[], cauldron:[] },
    orders:[], market:[null,null,null,null], quest:0, gift:'', stats:{} };
}
let S;
function load() {
  const base = fresh();
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    S = d && d.v === 1 ? Object.assign(base, d) : base;
  } catch (e) { S = base; }
}
let wiped = false;
const save = () => { if (!wiped) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* ---------- Töne ---------- */
let ac;
function snd(type) {
  if (S.mute) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const seq = {pop:[660], plant:[330,440], coin:[880,1175], level:[523,659,784,1047], no:[220,180]}[type] || [500];
    seq.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i*0.08;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t+0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t+0.22);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t+0.24);
    });
  } catch (e) {}
}

/* ---------- Hilfen ---------- */
const have = k => S.items[k] || 0;
const stored = () => Object.values(S.items).reduce((a, b) => a + b, 0);
const room = n => stored() + n <= S.cap;
const canPay = need => Object.entries(need).every(([k, n]) => have(k) >= n);
const count = (k, n=1) => { S.stats[k] = (S.stats[k] || 0) + n; };
function take(need) { for (const k in need) S.items[k] -= need[k]; }
function toast(t) {
  const d = document.createElement('div'); d.textContent = t; $('#toasts').append(d);
  while ($('#toasts').children.length > 2) $('#toasts').firstChild.remove();
  setTimeout(() => d.remove(), 2300);
}
function no(t) { snd('no'); toast(t); return false; }
const full = () => no('Deine Baumscheune ist voll!');
function fly(x, y, html) {
  const d = document.createElement('div'); d.className = 'fly'; d.innerHTML = html;
  d.style.left = x + 'px'; d.style.top = y + 'px'; world.append(d); setTimeout(() => d.remove(), 1100);
}
function sparkle(x, y) {
  for (let i = 0; i < 6; i++) {
    const d = document.createElement('i'); d.className = 'spark';
    d.style.cssText = `left:${x}px;top:${y}px;--x:${rnd(-60,60)}px;--y:${rnd(-80,-10)}px`;
    world.append(d); setTimeout(() => d.remove(), 800);
  }
}
function addXp(n) {
  S.xp += n; let up = false;
  while (S.xp >= xpFor(S.lv)) { S.xp -= xpFor(S.lv); S.lv++; S.crystals += 2; S.coins += 20*S.lv; up = true; }
  if (up) { snd('level'); setTimeout(levelUp, 350); buildWorld(); }
}
function levelUp() {
  const news = [];
  for (const k in CROPS) if (CROPS[k].lv === S.lv) news.push([ITEMS[k].img, ITEMS[k].n]);
  for (const k in ANIMALS) if (ANIMALS[k].lv === S.lv) news.push([ANIMALS[k].img, ANIMALS[k].n]);
  for (const k in BUILDINGS) if (BUILDINGS[k].lv === S.lv) news.push([BUILDINGS[k].img, BUILDINGS[k].n]);
  for (const k in RECIPES) if (RECIPES[k].lv === S.lv) news.push([ITEMS[k].img, ITEMS[k].n]);
  open_('Stufe ' + S.lv + ' erreicht!', () => `<p class="mid">Du bekommst 2 Kristalle und ${20*S.lv} Münzen.</p>
    ${news.length ? '<h3>Neu freigeschaltet</h3>' : ''}<div class="grid">${news.map(n => `<div class="card">${img(n[0])}<b>${n[1]}</b></div>`).join('')}</div>
    <div class="mid"><button class="btn" data-a="close">Weiter</button></div>`);
}

/* ---------- Welt ---------- */
const world = $('#world'), view = $('#view');
const cam = {x:0, y:0, z:0.6};
// Felder wachsen als Block: erst 3x2, dann 3x3, 4x4, 5x5
const CELLS = [];
for (let c = 0; c < FIELD.cols; c++) for (let r = 0; r < FIELD.rows; r++) CELLS.push([c, r]);
CELLS.sort((a, b) => Math.max(...a) - Math.max(...b) || (a[0] < a[1]) - (b[0] < b[1]) || a[0]+a[1]-b[0]-b[1]);
const plotPos = i => { const [c, r] = CELLS[i];
  return {x:FIELD.x + (c-r)*FIELD.dx, y:FIELD.y + (c+r)*FIELD.dy}; };
const sprite = (n, x, y, w, extra='', cls='') =>
  `<div class="spr ${cls}" ${extra} style="left:${x}px;top:${y}px;width:${w}px;z-index:${Math.round(y)}">${img(n)}</div>`;
function buildWorld() {
  let h = '';
  DECOR.forEach(d => h += sprite(d[0], d[1], d[2], d[3]));
  for (const k in BUILDINGS) { const b = BUILDINGS[k], lock = S.lv < b.lv;
    h += `<div class="spr bld ${lock ? 'locked' : ''}" data-b="${k}" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;z-index:${b.y}">${img(b.img)}<div class="tag" id="tag-${k}">${lock ? 'Stufe ' + b.lv : ''}</div></div>`; }
  for (const k in PENS) { const p = PENS[k], a = ANIMALS[k], lock = S.lv < a.lv;
    h += `<div class="spr pen ${lock ? 'locked' : ''}" data-pen="${k}" style="left:${p.x}px;top:${p.y}px;width:320px;z-index:${p.y-150}">${img('o_pen')}</div>`;
    S.pens[k].forEach((_, i) => { const ax = p.x + [-55,50,-5,5][i], ay = p.y - [95,100,55,135][i];
      h += `<div class="spr ani" data-pen="${k}" style="left:${ax}px;top:${ay}px;width:${k === 'hen' ? 62 : 76}px;z-index:${ay}">${img(a.img)}<div class="bub" id="ani-${k}-${i}"></div></div>`; });
    h += `<div class="tag pentag" id="pen-${k}" style="left:${p.x}px;top:${p.y+4}px">${lock ? 'Stufe ' + a.lv : ''}</div>`; }
  const max = FIELD.cols*FIELD.rows, n = Math.min(max, S.plots.length + 1);
  for (let i = 0; i < n; i++) { const p = plotPos(i), buy = i >= S.plots.length;
    h += `<div class="plot ${buy ? 'buy' : ''}" id="plot-${i}" style="left:${p.x}px;top:${p.y}px;z-index:${Math.round(p.y)}">${img('o_field','soil')}<div class="crop"></div>${buy ? `<b class="price">${img('i_coin')}${plotPrice(i)}</b>` : ''}</div>`; }
  world.innerHTML = h; drawn.length = 0; tick();
}
const drawn = [];
const stage = p => { if (!p.c) return -1; const f = (now()-p.at)/1000/CROPS[p.c].t; return f >= 1 ? 3 : f > .6 ? 2 : f > .25 ? 1 : 0; };
function tick() {
  S.plots.forEach((p, i) => {
    const st = stage(p), key = (p.c || '') + st;
    if (drawn[i] === key) return; drawn[i] = key;
    const el = $('#plot-' + i); if (!el) return;
    el.classList.toggle('ripe', st === 3);
    el.querySelector('.crop').innerHTML = st < 0 ? '' : img(`c_${p.c}_${st}`, 's' + st);
  });
  for (const k in S.pens) S.pens[k].forEach((t, i) => {
    const el = $(`#ani-${k}-${i}`); if (!el) return;
    const s = !t ? 'feed' : now() >= t ? ANIMALS[k].out : '';
    if (el.dataset.s !== s) { el.dataset.s = s; el.innerHTML = s ? itemImg(s) : ''; el.className = 'bub' + (s ? ' on' : '') + (s === 'feed' ? ' hungry' : ''); }
  });
  for (const k in S.make) { const el = $('#tag-' + k); if (!el || S.lv < BUILDINGS[k].lv) continue;
    const q = S.make[k], done = q.filter(j => j.end <= now()).length, cur = q.find(j => j.end > now());
    const h = done ? itemImg(q[0].r) + '<b>Fertig</b>' : cur ? fmt((cur.end-now())/1000) : '';
    if (el.innerHTML !== h) el.innerHTML = h; el.classList.toggle('done', !!done); }
  const sold = S.market.some(m => m && m.end <= now());
  const mt = $('#tag-market'); if (mt) { mt.textContent = sold ? 'Verkauft!' : ''; mt.classList.toggle('done', sold); }
  fillOrders();
  const ok = S.orders.some(o => o.need && canPay(o.need));
  const bt = $('#tag-board'); if (bt) { bt.textContent = ok ? 'Lieferbar!' : ''; bt.classList.toggle('done', ok); }
  hud();
  document.querySelectorAll('[data-end]').forEach(e => {
    const left = (e.dataset.end-now())/1000;
    if (left <= 0) { if (!modal.hidden) redraw(); } else e.textContent = fmt(left);
  });
}
function hud() {
  $('#lvl').textContent = S.lv; $('#coins').textContent = S.coins; $('#crystals').textContent = S.crystals;
  $('#xpbar').style.width = Math.min(100, S.xp/xpFor(S.lv)*100) + '%'; $('#xptxt').textContent = S.xp + ' / ' + xpFor(S.lv);
  const q = QUESTS[S.quest];
  $('#quest').hidden = !q;
  if (q) { const v = Math.min(q.goal, q.val()), t = q.t + (q.goal > 1 ? ` (${v}/${q.goal})` : ''), ready = v >= q.goal;
    const s = ready ? 'Geschafft! Tippe für deine Belohnung' : t;
    if ($('#questtxt').textContent !== s) $('#questtxt').textContent = s;
    $('#quest').classList.toggle('ready', ready); }
}
const st_ = k => () => S.stats[k] || 0;
const QUESTS = [
  {t:'Wische über den reifen Mondweizen', goal:3, val:st_('harvest'), c:20},
  {t:'Tippe ein leeres Feld an und säe', goal:3, val:st_('plant'), c:20},
  {t:'Erfülle einen Auftrag an der Bestelltafel', goal:1, val:st_('order'), c:30},
  {t:'Erreiche Stufe 2', goal:2, val:() => S.lv, c:40},
  {t:'Mische Feenfutter in der Futtermühle', goal:1, val:st_('made_feed'), c:30},
  {t:'Hole ein Glitzerhuhn in den Hühnergarten', goal:1, val:() => S.pens.hen.length, c:40},
  {t:'Sammle Sterneneier', goal:3, val:st_('got_egg'), c:50},
  {t:'Backe ein Feenbrot', goal:1, val:st_('made_bread'), c:50},
  {t:'Verkaufe etwas am Marktstand', goal:1, val:st_('sold'), c:60},
  {t:'Kaufe neue Felder', goal:9, val:() => S.plots.length, c:90},
  {t:'Hole eine Mondkuh auf die Weide', goal:1, val:() => S.pens.cow.length, c:120},
  {t:'Erfülle Aufträge an der Bestelltafel', goal:15, val:st_('order'), c:200},
  {t:'Hole ein Wolkenschaf auf die Wiese', goal:1, val:() => S.pens.sheep.length, c:250},
  {t:'Braue einen Zaubertrank', goal:1, val:st_('made_potion'), c:400}
];
$('#quest').onclick = () => { const q = QUESTS[S.quest];
  if (!q || q.val() < q.goal) return toast('Deine Fee hilft dir: ' + (q ? q.t : ''));
  S.coins += q.c; S.crystals++; S.quest++; snd('coin'); toast(`+${q.c} Münzen und 1 Kristall`); addXp(3); save(); hud(); };

/* ---------- Kamera ---------- */
let minZ = 0.4;
function applyCam() {
  const vw = innerWidth, vh = innerHeight;
  cam.z = Math.max(minZ, Math.min(1.3, cam.z));
  cam.x = Math.min(0, Math.max(vw - WORLD.w*cam.z, cam.x));
  cam.y = Math.min(0, Math.max(vh - WORLD.h*cam.z, cam.y));
  world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`;
}
let placed = false;
function fitView() {
  minZ = Math.max(innerWidth/WORLD.w, innerHeight/WORLD.h, 0.36);
  if (!placed) { placed = true; cam.z = Math.max(minZ, innerHeight/720); cam.x = innerWidth/2 - 900*cam.z; cam.y = innerHeight/2 - 430*cam.z; }
  applyCam();
}
function zoomAt(z, sx, sy) { const old = cam.z; cam.z = Math.max(minZ, Math.min(1.3, z));
  cam.x = sx - (sx-cam.x)*cam.z/old; cam.y = sy - (sy-cam.y)*cam.z/old; applyCam(); }
const toWorld = (sx, sy) => ({x:(sx-cam.x)/cam.z, y:(sy-cam.y)/cam.z});
function plotAt(sx, sy) {
  const p = toWorld(sx, sy), n = Math.min(FIELD.cols*FIELD.rows, S.plots.length+1);
  for (let i = 0; i < n; i++) { const q = plotPos(i);
    if (Math.abs(p.x-q.x)/FIELD.dx + Math.abs(p.y-q.y)/FIELD.dy <= 1) return i; }
  return -1;
}
// Alle Felder auf der Strecke zwischen zwei Fingerpunkten, damit schnelles Wischen keins auslässt
function plotsAlong(x0, y0, x1, y1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1-x0, y1-y0)/10)), out = new Set();
  for (let k = 1; k <= n; k++) { const i = plotAt(x0+(x1-x0)*k/n, y0+(y1-y0)*k/n); if (i >= 0 && S.plots[i]) out.add(i); }
  return out;
}
const touches = new Map(); let g = null;
view.addEventListener('pointerdown', e => {
  view.setPointerCapture(e.pointerId); touches.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (touches.size === 2) { const [a, b] = [...touches.values()]; g = {pinch:Math.hypot(a.x-b.x, a.y-b.y), z:cam.z}; return; }
  if (touches.size > 2) return;
  const i = plotAt(e.clientX, e.clientY), ripe = i >= 0 && S.plots[i] && stage(S.plots[i]) === 3;
  g = {sx:e.clientX, sy:e.clientY, cx:cam.x, cy:cam.y, moved:false, harvest:ripe, had:!tray.hidden};
  hideTray(); if (ripe) harvest(i);
});
view.addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId) || !g) return;
  touches.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (g.pinch) { if (touches.size < 2) return; const [a, b] = [...touches.values()];
    zoomAt(g.z*Math.hypot(a.x-b.x, a.y-b.y)/g.pinch, (a.x+b.x)/2, (a.y+b.y)/2); return; }
  if (g.harvest) { for (const i of plotsAlong(g.sx, g.sy, e.clientX, e.clientY)) if (stage(S.plots[i]) === 3) harvest(i); g.sx = e.clientX; g.sy = e.clientY; return; }
  const dx = e.clientX-g.sx, dy = e.clientY-g.sy;
  if (Math.hypot(dx, dy) > 8) g.moved = true;
  if (g.moved) { cam.x = g.cx+dx; cam.y = g.cy+dy; applyCam(); }
});
const lift = e => {
  if (!touches.delete(e.pointerId) || !g) return;
  if (e.type === 'pointerup' && !g.pinch && !g.moved && !g.harvest) tap(e.clientX, e.clientY, g.had);
  if (!touches.size) g = null;
};
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
view.addEventListener('wheel', e => zoomAt(cam.z*(e.deltaY < 0 ? 1.1 : 0.9), e.clientX, e.clientY), {passive:true});
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());

function tap(x, y, trayWasOpen) {
  const i = plotAt(x, y);
  if (i >= 0) {
    if (i >= S.plots.length) return askPlot(i);
    const p = S.plots[i];
    if (!p.c) return showSeeds(i);
    return showGrow(i);
  }
  const el = document.elementsFromPoint(x, y).map(e => e.closest && e.closest('[data-b],[data-pen]')).find(Boolean);
  if (!el || trayWasOpen && !el) return;
  if (el.dataset.b) openBuilding(el.dataset.b); else tapPen(el.dataset.pen);
}

/* ---------- Felder ---------- */
let lastFull = 0;
function harvest(i) {
  const p = S.plots[i], c = p.c;
  if (!room(2)) { if (now()-lastFull > 1500) { lastFull = now(); full(); } return; }
  S.items[c] = have(c)+2; S.plots[i] = {}; count('harvest'); snd('pop');
  const q = plotPos(i); fly(q.x, q.y-40, '+2' + itemImg(c)); sparkle(q.x, q.y-20);
  addXp(CROPS[c].xp); save(); tick();
}
const seedCost = c => have(c) > 0 || c === 'wheat' ? 0 : ITEMS[c].p;
function plant(i, c) {
  const p = S.plots[i]; if (!p || p.c) return false;
  const cost = seedCost(c);
  if (cost > S.coins) return no('Dafür fehlen dir Münzen.');
  if (have(c) > 0) S.items[c]--; else S.coins -= cost;
  S.plots[i] = {c, at:now()}; count('plant'); snd('plant');
  const q = plotPos(i); sparkle(q.x, q.y); save(); tick(); return true;
}
const tray = $('#tray');
const hideTray = () => { tray.hidden = true; };
function showSeeds(i) {
  tray.innerHTML = '<div class="hint">Zieh eine Saat über die Felder</div><div class="row">' + Object.keys(CROPS).map(c => {
    const lock = S.lv < CROPS[c].lv, cost = seedCost(c);
    return `<div class="seed ${lock ? 'off' : ''}" data-seed="${c}">${itemImg(c)}<b>${ITEMS[c].n}</b><small>${lock ? 'Stufe ' + CROPS[c].lv : (have(c) ? have(c) + '×' : cost ? cost + ' Münzen' : 'gratis') + ' · ' + fmt(CROPS[c].t)}</small></div>`;
  }).join('') + '</div>';
  tray.hidden = false; tray.dataset.plot = i;
  const y = plotPos(i).y*cam.z + cam.y, want = innerHeight*0.38; // Felder über die Leiste schieben
  if (y > want) { world.classList.add('glide'); cam.y -= y-want; applyCam(); setTimeout(() => world.classList.remove('glide'), 260); }
}
function showGrow(i) {
  const p = S.plots[i], end = p.at + CROPS[p.c].t*1000;
  tray.innerHTML = `<div class="row grow">${itemImg(p.c)}<div><b>${ITEMS[p.c].n}</b><br>Fertig in <span data-end="${end}">${fmt((end-now())/1000)}</span></div>
    <button class="btn" data-speed="${i}">Sofort ${img('i_crystal')} 1</button></div>`;
  tray.hidden = false;
}
const ghost = $('#drag'); let sd = null;
tray.addEventListener('pointerdown', e => {
  const s = e.target.closest('[data-seed]'); if (!s) return;
  const c = s.dataset.seed; if (S.lv < CROPS[c].lv) return no('Gibt es ab Stufe ' + CROPS[c].lv + '.');
  tray.setPointerCapture(e.pointerId); sd = {c, id:e.pointerId, moved:false, x:e.clientX, y:e.clientY, stop:false};
});
tray.addEventListener('pointermove', e => {
  if (!sd || e.pointerId !== sd.id) return;
  if (!sd.moved && Math.hypot(e.clientX-sd.x, e.clientY-sd.y) > 10) { sd.moved = true; ghost.innerHTML = itemImg(sd.c); ghost.hidden = false; tray.classList.add('ghosted'); }
  if (!sd.moved) return;
  ghost.style.transform = `translate(${e.clientX-26}px,${e.clientY-46}px)`;
  for (const i of plotsAlong(sd.x, sd.y, e.clientX, e.clientY)) if (!sd.stop && !S.plots[i].c) sd.stop = !plant(i, sd.c);
  sd.x = e.clientX; sd.y = e.clientY;
});
const seedEnd = e => {
  if (!sd || e.pointerId !== sd.id) return;
  if (e.type === 'pointerup' && !sd.moved) plant(+tray.dataset.plot, sd.c);
  sd = null; ghost.hidden = true; tray.classList.remove('ghosted'); hideTray();
};
tray.addEventListener('pointerup', seedEnd); tray.addEventListener('pointercancel', seedEnd);
tray.addEventListener('click', e => { const b = e.target.closest('[data-speed]'); if (!b) return;
  const p = S.plots[b.dataset.speed];
  if (p.c && stage(p) < 3) { if (S.crystals < 1) return no('Du hast keine Kristalle mehr.'); S.crystals--; p.at = now() - CROPS[p.c].t*1000; snd('coin'); save(); tick(); }
  hideTray(); });
function askPlot(i) {
  const c = plotPrice(i);
  open_('Neues Feld', () => `<p class="mid">Möchtest du dieses Feld für ${c} Münzen kaufen?</p><div class="mid"><button class="btn" data-a="plot">${img('i_coin')} ${c} · Kaufen</button></div>`);
}

/* ---------- Tiere ---------- */
function tapPen(k) {
  const a = ANIMALS[k], pen = S.pens[k];
  if (S.lv < a.lv) return no(`${a.pen}: ab Stufe ${a.lv}`);
  let got = 0, fed = 0, noFeed = false, isFull = false;
  pen.forEach((t, i) => { if (t && now() >= t) { if (!room(1)) { isFull = true; return; } S.items[a.out] = have(a.out)+1; pen[i] = 0; got++; count('got_' + a.out); } });
  pen.forEach((t, i) => { if (!t) { if (have('feed') < 1) { noFeed = true; return; } S.items.feed--; pen[i] = now() + a.t*1000; fed++; } });
  const p = PENS[k];
  if (got) { fly(p.x, p.y-110, `+${got}` + itemImg(a.out)); sparkle(p.x, p.y-90); snd('pop'); addXp(a.xp*got); }
  if (fed) { fly(p.x, p.y-60, `−${fed}` + itemImg('feed')); snd('plant'); }
  save(); tick();
  if (isFull) return full();
  if (got || fed) { if (noFeed) toast('Für die anderen Tiere fehlt Feenfutter.'); return; }
  open_(a.pen, () => penView(k, noFeed));
}
function penView(k, hungry) {
  const a = ANIMALS[k], pen = S.pens[k], cost = a.price*(pen.length+1);
  return `<div class="grid">${pen.map(t => `<div class="card">${img(a.img)}<b>${a.n}</b><small>${!t ? 'hat Hunger' : t <= now() ? 'fertig!' : `<span data-end="${t}">${fmt((t-now())/1000)}</span>`}</small></div>`).join('')}
    ${pen.length < a.max ? `<div class="card">${img(a.img,'dim')}<b>Neues Tier</b><button class="btn" data-a="animal" data-k="${k}">${img('i_coin')} ${cost}</button></div>` : ''}</div>
    <p class="mid">${hungry && pen.length ? 'Kein Feenfutter mehr. Mische neues in der Futtermühle.' : `Gefütterte Tiere schenken dir: ${ITEMS[a.out].n}.`}</p>`;
}

/* ---------- Fenster ---------- */
const modal = $('#modal'); let draw = null;
function open_(t, fn) { hideTray(); draw = fn; $('#mtitle').textContent = t; $('#mbody').innerHTML = fn(); $('#mbody').scrollTop = 0; modal.hidden = false; }
const redraw = () => { if (draw) $('#mbody').innerHTML = draw(); };
const close_ = () => { modal.hidden = true; draw = null; };
$('#mclose').onclick = close_;
modal.addEventListener('click', e => { if (e.target === modal) close_(); });
window.justfairyBack = () => { if (!modal.hidden) { close_(); return true; } if (!tray.hidden) { hideTray(); return true; } return false; };

const needs = n => Object.entries(n).map(([k, v]) => `<span class="need ${have(k) >= v ? 'ok' : 'bad'}">${itemImg(k)}${have(k)}/${v}</span>`).join('');
function openBuilding(k) {
  const b = BUILDINGS[k];
  if (S.lv < b.lv) return no(`${b.n}: ab Stufe ${b.lv}`);
  snd('pop');
  if (b.make) { collect(k); return open_(b.n, () => makeView(k)); }
  open_(b.n, {house:houseView, barn:barnView, board:boardView, market:marketView}[k]);
}
function collect(k) {
  const q = S.make[k]; let n = 0, xp = 0;
  while (q.length && q[0].end <= now()) { const r = q[0].r, R = RECIPES[r];
    if (!room(R.out)) { full(); break; }
    S.items[r] = have(r)+R.out; count('made_' + r); xp += R.xp; q.shift(); n += R.out; }
  if (n) { toast(`${n}× abgeholt`); addXp(xp); save(); tick(); }
}
function makeView(k) {
  const q = S.make[k];
  return `<div class="slots">${[0,1,2].map(i => { const j = q[i];
    return `<div class="slot">${j ? itemImg(j.r) + (j.end <= now() ? '<button class="btn" data-a="collect" data-k="' + k + '">Holen</button>' : `<small data-end="${j.end}">${fmt((j.end-now())/1000)}</small>`) : '<small>frei</small>'}</div>`; }).join('')}
    ${q.some(j => j.end > now()) ? `<button class="btn alt" data-a="rush" data-k="${k}">Sofort fertig ${img('i_crystal')} 1</button>` : ''}</div>
    <div class="list">${Object.keys(RECIPES).filter(r => RECIPES[r].b === k).map(r => { const R = RECIPES[r], lock = S.lv < R.lv;
      return `<div class="line">${itemImg(r)}<div class="grow1"><b>${ITEMS[r].n}${R.out > 1 ? ' ×' + R.out : ''}</b><small> ${fmt(R.t)}</small><div>${needs(R.in)}</div></div>
      <button class="btn" data-a="make" data-k="${r}" ${lock || q.length > 2 || !canPay(R.in) ? 'disabled' : ''}>${lock ? 'Stufe ' + R.lv : 'Herstellen'}</button></div>`; }).join('')}</div>`;
}
function barnView() {
  const ks = Object.keys(ITEMS).filter(k => have(k)), cost = S.cap*2;
  return `<div class="line"><div class="grow1"><b>${stored()} / ${S.cap} Plätze</b><div class="bar"><i style="width:${Math.min(100, stored()/S.cap*100)}%"></i></div></div>
    <button class="btn" data-a="cap" ${S.coins < cost ? 'disabled' : ''}>+25 Plätze ${img('i_coin')} ${cost}</button></div>
    <div class="grid small">${ks.map(k => `<div class="card">${itemImg(k)}<b>${have(k)}×</b><small>${ITEMS[k].n}</small></div>`).join('') || '<p>Noch leer.</p>'}</div>`;
}
/* Aufträge */
const NAMES = ['Fee Lilu','Elfe Nori','Kobold Pim','Fee Rosalie','Wichtel Tomte','Elfe Mira','Fee Flora','Nymphe Isa'];
function makeOrder() {
  const pool = [];
  for (const c in CROPS) if (S.lv >= CROPS[c].lv) pool.push(c);
  for (const a in ANIMALS) if (S.pens[a].length) pool.push(ANIMALS[a].out);
  for (const r in RECIPES) if (r !== 'feed' && S.lv >= RECIPES[r].lv && canEver(r)) pool.push(r);
  const need = {}; let val = 0;
  for (let i = 0, n = rnd(1, Math.min(3, pool.length)); i < n; i++) { const k = pool[rnd(0, pool.length-1)];
    if (need[k]) continue; const m = ITEMS[k].p > 60 ? rnd(1,2) : ITEMS[k].p > 18 ? rnd(1,3) : rnd(2, 4+Math.min(5, S.lv)); need[k] = m; val += m*ITEMS[k].p; }
  return {who:NAMES[rnd(0, NAMES.length-1)], need, coins:Math.round(val*1.5)+6, xp:Math.round(val/9)+3};
}
const canEver = r => Object.keys(RECIPES[r].in).every(k => { const a = Object.keys(ANIMALS).find(x => ANIMALS[x].out === k); return !a || S.pens[a].length; });
function fillOrders() { const n = Math.min(6, 2+S.lv);
  for (let i = 0; i < n; i++) { const o = S.orders[i]; if (!o || o.wait && o.wait <= now()) S.orders[i] = makeOrder(); } }
function boardView() {
  return `<div class="grid orders">${S.orders.map((o, i) => o.wait ? `<div class="note"><small>Neuer Auftrag in</small><b data-end="${o.wait}">${fmt((o.wait-now())/1000)}</b></div>` :
    `<div class="note"><b>${o.who}</b><div>${needs(o.need)}</div><div class="rew">${img('i_coin')}${o.coins} <em>${o.xp} EP</em></div>
     <div class="btns"><button class="btn" data-a="deliver" data-k="${i}" ${canPay(o.need) ? '' : 'disabled'}>Liefern</button><button class="round" data-a="trash" data-k="${i}" aria-label="Auftrag ablehnen">✕</button></div></div>`).join('')}</div>`;
}
/* Markt */
function marketView() {
  const ks = Object.keys(ITEMS).filter(k => have(k));
  return `<div class="slots">${S.market.map((m, i) => `<div class="slot">${!m ? '<small>frei</small>' : itemImg(m.k) + `<b>${m.n}×</b>` + (m.end <= now() ? `<button class="btn" data-a="cash" data-k="${i}">${img('i_coin')} ${m.c}</button>` : `<small data-end="${m.end}">${fmt((m.end-now())/1000)}</small>`)}</div>`).join('')}</div>
    <h3>Was möchtest du anbieten?</h3><div class="grid small">${ks.map(k => { const n = Math.min(5, have(k));
      return `<button class="card" data-a="sell" data-k="${k}">${itemImg(k)}<b>${n}×</b><small>${n*ITEMS[k].p} Münzen</small></button>`; }).join('') || '<p>Ernte zuerst etwas.</p>'}</div>`;
}
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate(); };
function houseView() {
  const got = S.gift === today();
  return `<div class="line">${img('i_crystal')}<div class="grow1"><b>Tagesgeschenk</b><br><small>Jeden Tag 50 Münzen und 1 Kristall</small></div><button class="btn" data-a="gift" ${got ? 'disabled' : ''}>${got ? 'Morgen wieder' : 'Abholen'}</button></div>
    <div class="line">${img('o_fairy')}<div class="grow1"><b>Dein Feenreich</b><br><small>${S.stats.harvest || 0} Ernten · ${S.stats.order || 0} Aufträge · ${S.plots.length} Felder</small></div></div>`;
}
let sure = false;
function menuView() {
  return `<div class="line"><div class="grow1"><b>Töne</b></div><button class="btn" data-a="mute">${S.mute ? 'Aus' : 'An'}</button></div>
    <div class="line"><div class="grow1"><b>Spielstand</b><br><small>Wird automatisch auf diesem Handy gespeichert.</small></div><button class="btn alt" data-a="reset">${sure ? 'Wirklich alles löschen?' : 'Neu anfangen'}</button></div>`;
}
$('#menu').onclick = () => { sure = false; open_('Einstellungen', menuView); };

$('#mbody').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const k = b.dataset.k, a = b.dataset.a, title = draw;
  const act = {
    close: close_,
    plot() { const i = S.plots.length, c = plotPrice(i); if (S.coins < c) return no('Dafür fehlen dir Münzen.'); S.coins -= c; S.plots.push({}); snd('coin'); close_(); buildWorld(); },
    animal() { const A = ANIMALS[k], c = A.price*(S.pens[k].length+1); if (S.coins < c) return no('Dafür fehlen dir Münzen.'); S.coins -= c; S.pens[k].push(0); snd('coin'); buildWorld(); },
    collect() { collect(k); },
    rush() { if (S.crystals < 1) return no('Du hast keine Kristalle mehr.'); const j = S.make[k].find(j => j.end > now()); if (!j) return;
      const d = j.end-now(); S.crystals--; S.make[k].forEach(x => { if (x.end > now()) x.end -= d; }); snd('coin'); },
    make() { const R = RECIPES[k], q = S.make[R.b]; if (q.length > 2 || !canPay(R.in)) return; take(R.in);
      const from = Math.max(now(), q.length ? q[q.length-1].end : 0); q.push({r:k, end:from+R.t*1000}); snd('plant'); },
    cap() { const c = S.cap*2; if (S.coins < c) return; S.coins -= c; S.cap += 25; snd('coin'); },
    deliver() { const o = S.orders[k]; if (o.wait || !canPay(o.need)) return; take(o.need); S.coins += o.coins; count('order'); S.orders[k] = makeOrder(); snd('coin'); toast(`+${o.coins} Münzen`); addXp(o.xp); },
    trash() { S.orders[k] = {wait:now()+30000}; snd('pop'); },
    sell() { const i = S.market.indexOf(null); if (i < 0) return no('Alle Plätze am Stand sind belegt.'); const n = Math.min(5, have(k)); if (!n) return;
      S.items[k] -= n; S.market[i] = {k, n, c:n*ITEMS[k].p, end:now()+rnd(15,45)*1000}; snd('pop'); },
    cash() { const m = S.market[k]; if (!m || m.end > now()) return; S.coins += m.c; S.market[k] = null; count('sold'); snd('coin'); toast(`+${m.c} Münzen`); addXp(2); },
    gift() { if (S.gift === today()) return; S.gift = today(); S.coins += 50; S.crystals++; snd('coin'); },
    mute() { S.mute = !S.mute; snd('pop'); },
    reset() { if (!sure) { sure = true; return; } wiped = true; localStorage.removeItem(KEY); location.reload(); }
  }[a];
  act(); save(); tick(); if (draw && draw === title) redraw();
});

/* ---------- Start ---------- */
load(); fillOrders(); buildWorld();
$('#play').onclick = async () => {
  started = true; checkDevice(); snd('level');
  try { await document.documentElement.requestFullscreen({navigationUI:'hide'}); } catch (e) {}
  try { await screen.orientation.lock('landscape'); } catch (e) {}
  checkDevice();
};
addEventListener('resize', checkDevice); addEventListener('orientationchange', () => setTimeout(checkDevice, 200));
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
setInterval(() => { if (started) tick(); }, 500);
setInterval(save, 10000);
checkDevice();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
