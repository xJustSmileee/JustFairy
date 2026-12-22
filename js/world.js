'use strict';
/* Zeichnet den Garten (Leinwand) und nimmt Fingerbewegungen an. */
const TW = 128, TH = 64;
const IMG = {}; let assetsLeft = 0;
const wait = ms => new Promise(r => setTimeout(r, ms));
function loadArt(names, onStep) {
  let done = 0; return Promise.all(names.map(n => new Promise(r => { const i = new Image(); i.onload = i.onerror = () => { onStep && onStep(++done/names.length); r(); }; i.src = 'assets/'+n+'.webp'; IMG[n] = i; })));
}
const art = n => { const i = IMG[n]; return i && i.naturalWidth ? i : null; };
const iso = (x, y) => [(x-y)*TW/2, (x+y)*TH/2];
const uniso = (sx, sy) => [sx/TW+sy/TH, sy/TH-sx/TW];
let cv, cx, W = 0, H = 0, DPR = 1; const cam = {x:0, y:900, z:.8}, fx = [], floats = [], amb = [];
let ghost = null, mode = 'play', hintBed = null, glide = null, spot = null;
const pop = {};
const squash = o => { if (o) pop[o.id] = performance.now(); };

function resize() { DPR = Math.min(2, devicePixelRatio||1); W = innerWidth; H = innerHeight; cv.width = W*DPR; cv.height = H*DPR; clampCam(); }
const toScreen = (wx, wy) => [(wx-cam.x)*cam.z+W/2, (wy-cam.y)*cam.z+H/2], toWorld = (px, py) => [(px-W/2)/cam.z+cam.x, (py-H/2)/cam.z+cam.y];
function clampCam() {
  cam.z = Math.max(.32, Math.min(1.5, cam.z)); let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  if (!S) return; for (const p of S.land) { const [x, y] = p.split(',').map(Number); a = Math.min(a, (x-y-1)*256); b = Math.max(b, (x-y+1)*256); c = Math.min(c, (x+y)*128); d = Math.max(d, (x+y+2)*128); }
  cam.x = Math.max(a, Math.min(b, cam.x)); cam.y = Math.max(c, Math.min(d, cam.y));
}
const center = o => { const n = ITEMS[o.k].fp/2; return iso(o.x+n, o.y+n); };
function lookAt(o, z, dy=0, dx=0) { const [x, y] = center(o); glide = {x:x-dx/(z||cam.z), y:y-(ITEMS[o.k].fp > 1 ? 40 : 0)+dy/(z||cam.z), z:z||cam.z}; }

/* Bodenplatte einer Parzelle: Wiese, dazu Felskante nach vorn */
let plate, cliffL, cliffR;
function makePlates() {
  const g = art('boden_wiese'), c = art('boden_kante'), w = PARCEL*TW, h = PARCEL*TH, k = 1.5;
  plate = document.createElement('canvas'); plate.width = (w+4)*k; plate.height = (h+4)*k; let q = plate.getContext('2d'); q.scale(k, k); q.translate(w/2+2, 2);
  q.beginPath(); q.moveTo(0, -1); q.lineTo(w/2+2, h/2); q.lineTo(0, h+1); q.lineTo(-w/2-2, h/2); q.closePath(); q.clip();
  q.save(); q.transform(.5, .25, -.5, .25, 0, 0); const L = PARCEL*TW; if (g) q.drawImage(g, -2, -2, L+4, L+4); else { q.fillStyle = '#8fce62'; q.fillRect(-9, -9, L+18, L+18); } q.restore();
  const mkc = left => { const e = document.createElement('canvas'), dep = 150; e.width = (w/2+2)*k; e.height = (h/2+dep+20)*k; const p = e.getContext('2d'); p.scale(k, k);
    left ? p.transform(1, .5, 0, 1, 0, 10) : p.transform(1, -.5, 0, 1, 0, h/2+10); if (c) p.drawImage(c, 0, -10, w/2+2, dep); else { p.fillStyle = '#9a7a5a'; p.fillRect(0, 0, w/2, dep); }
    p.globalCompositeOperation = 'source-atop'; p.fillStyle = left ? 'rgba(60,30,90,.10)' : 'rgba(60,30,90,.26)'; p.fillRect(0, -20, w, dep+40); return e; };
  cliffL = mkc(true); cliffR = mkc(false);
}
function drawLand(t) {
  const w = PARCEL*TW, h = PARCEL*TH, ls = S.land.map(p => p.split(',').map(Number)).sort((a, b) => a[0]+a[1]-b[0]-b[1]);
  const has = (x, y) => S.land.includes(x+','+y);
  for (const [x, y] of ls) { const [sx, sy] = iso(x*PARCEL, y*PARCEL);
    if (!has(x, y+1)) cx.drawImage(cliffL, sx-w/2, sy+h/2-10, w/2+2, h/2+170);
    if (!has(x+1, y)) cx.drawImage(cliffR, sx-2, sy+h/2-10, w/2+2, h/2+170); }
  for (const [x, y] of ls) { const [sx, sy] = iso(x*PARCEL, y*PARCEL); cx.drawImage(plate, sx-w/2-2, sy-2, w+4, h+4); }
  if (mode === 'land') for (let x = 0; x < MAP/PARCEL; x++) for (let y = 0; y < MAP/PARCEL; y++) if (landFree(x, y)) {
    const [sx, sy] = iso(x*PARCEL, y*PARCEL); cx.globalAlpha = 2/3+.12*Math.sin(t/500+x+y); cx.drawImage(plate, sx-w/2-2, sy-2, w+4, h+4); cx.globalAlpha = 1;
    const i = art('ui_land'); if (i) sprite(i, sx, sy+h/2+46, 104, 1, 0);
  }
}
/* Bild mit unterer Mitte bei x,y und Breite w */
function sprite(i, x, y, w, sc=1, flip=0, sy=1) {
  const h = w*i.naturalHeight/i.naturalWidth; cx.save(); cx.translate(x, y); cx.scale((flip ? -1 : 1)*sc, sc*sy); cx.drawImage(i, -w/2, -h, w, h); cx.restore(); return h*sc*sy;
}
function shadow(x, y, w, a=.2) { cx.fillStyle = `rgba(40,40,80,${a})`; cx.beginPath(); cx.ellipse(x, y, w/2, w/4.4, 0, 0, 7); cx.fill(); }
const SIZE = {baum_kirsche:[250,0],baum_glyzinie:[250,0],baum_gruen:[215,0],baum_zauber:[250,0],busch_rosa:[86,14],busch_blau:[86,14],stein:[90,14],pilze:[76,14],bank:[112,8],vogelbad:[72,14],statue:[70,12],rosenbogen:[112,8],brunnen:[104,8],laterne:[46,16],schaukel:[112,6],karren:[108,8],kristall:[84,12],vogelhaus:[52,16],teich:[384,0],springbrunnen:[250,0],pavillon:[256,0],weg_stein:[128,0],weg_tritt:[124,2]};
const PET = {bienenstock:[34,60],huehnerstall:[58,0],schafweide:[74,0],gluehwiese:[34,56],raupenlaube:[56,0],hasenbau:[58,0],einhornweide:[104,0]};
const PETSPOT = [[.28,.86],[.6,.93],[.9,.62],[.86,.3],[.45,.68],[.72,.72]];
function artName(o) {
  if (o.k === 'haus') return 'haus_'+homeStage(); if (o.k === 'stand') return S.stand.ok ? 'stand' : 'stand_kaputt'; if (o.k === 'markt') return S.market.ok ? 'markt' : 'markt_kaputt'; if (o.tree && o.tree.n <= 0) return o.k === 'beerenbusch' ? 'busch_tot' : 'baum_tot'; return o.k;
}
const hiddenItem = o => o.k === 'kutsche' && !coachHere();
function itemBox(o) { const n = ITEMS[o.k].fp, i = art(artName(o)), s = SIZE[o.k], m = ITEMS[o.k].pet ? petSpot(o, performance.now()) : [0, 0], [bx, by] = iso(o.x+n+m[0], o.y+n+m[1]), w = s ? s[0] : n*TW*(n > 1 ? 1.0 : 1); return {i, x:bx, y:by-(s ? s[1] : 0), w, h:i ? w*i.naturalHeight/i.naturalWidth : 60}; }
function drawItem(o, t) {
  const n = ITEMS[o.k].fp;
  if (hiddenItem(o)) { const p = art('weg_stein'); if (p) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const [x, y] = iso(o.x+i+1, o.y+j+1); sprite(p, x, y, 128); } return; }
  const b = itemBox(o); if (!b.i) return; let sy = 1, sc = 1; const p = pop[o.id]; if (p) { const d = (t-p)/420; if (d < 1) { sy = 1+Math.sin(d*Math.PI*3)*.09*(1-d); sc = 1+Math.sin(d*Math.PI*2)*.03*(1-d); } else delete pop[o.id]; }
  if (SIZE[o.k] && !ITEMS[o.k].flat && n < 3) shadow(b.x, b.y-(n > 1 ? 26 : 12), b.w*.6, .16);
  if (o.k.startsWith('baum') || o.k.startsWith('busch') || o.tree) { cx.save(); cx.translate(b.x, b.y); cx.transform(1, 0, Math.sin(t/1600+o.x)*.012, 1, 0, 0); sprite(b.i, 0, 0, b.w, sc, o.flip, sy); cx.restore(); } else if (ITEMS[o.k].pet) sprite(b.i, b.x, b.y-Math.abs(Math.sin(t/260+o.id))*5, b.w, sc, petSpot(o, t)[2] < 0, sy); else sprite(b.i, b.x, b.y, b.w, sc, o.flip, sy);
  if (o.tree) drawFruit(o, b); if (o.bed) drawPlant(o, t); if (o.pen) drawPets(o, t);
}
function drawPlant(o, t) {
  const [x, y] = center(o), s = stageOf(o), kind = PLANTS[o.bed.p].kind; const a = art(s === 3 ? 'p_'+o.bed.p : 'keim_'+s); if (!a) return;
  const w = s === 3 ? 104 : [58, 76, 88][s], ripe = s === 3, bob = ripe ? 1+Math.sin(t/330+o.x*2+o.y)*.025 : 1+Math.sin(t/900+o.x)*.012;
  const h = w*a.naturalHeight/a.naturalWidth, W2 = h > w*1.25 ? w*1.25*w/h : w; sprite(a, x, y+17, W2, 1, (o.x+o.y)%2, bob);
  if (ripe && flv(o.bed.p).l >= 10 || ripe && kind !== 'flower' && kind !== 'feed') { cx.save(); cx.globalCompositeOperation = 'lighter'; glow(x, y-30, 70, '255,220,120', .28+.1*Math.sin(t/300)); cx.restore(); }
  if (ripe && Math.random() < .012) spark(x+rnd(-36, 36), y-rnd(10, 70), 1);
}
function drawPets(o, t) {
  const a = art('t_'+o.k), n = 3, [w, up] = PET[o.k]; if (!a) return;
  o.pen.map((v, i) => { const q = PETSPOT[i], m = up ? .12 : .035; return [v, i, o.x+n*(q[0]*.9+.03+Math.sin(t/2600+i*2.1)*m), o.y+n*(q[1]*.9+.03+Math.cos(t/3100+i*1.7)*m)]; }).sort((p, q) => p[2]+p[3]-q[2]-q[3])
    .forEach(([v, i, px, py]) => { const [x, y] = iso(px, py), hop = up ? up+Math.sin(t/420+i)*9 : Math.abs(Math.sin(t/(v ? 700 : 420)+i))*3; shadow(x, y-2, w*.6, .2); sprite(a, x, y-hop, w, 1, Math.cos(t/2600+i*2.1) < 0); });
}
function glow(x, y, r, c, a) { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); cx.fillStyle = g; cx.fillRect(x-r, y-r, 2*r, 2*r); }

/* Sprechblasen über Gebäuden */
function signOf(o) {
  if (mode !== 'play') return null; const t = now();
  if (o.k === 'stand') return !S.stand.ok ? 'i_zauberstab' : canServe() ? 'g_muenze' : null; if (o.k === 'markt') return !S.market.ok ? (S.lv >= 5 ? 'i_zauberstab' : null) : S.market.slots.some(m => m && m.end <= t) ? 'g_muenze' : null;
  if (o.pen) return penReady(o) ? 'g_'+PENS[o.k].out : penHungry(o) ? 'p_'+PENS[o.k].feed : null;
  if (o.shop) { const j = o.shop.q.find(j => j.end <= t); return j ? (j.b ? 'i_geschenk' : 'g_'+j.r) : null; }
  if (o.k === 'haus') return S.aurora.visit ? 'i_krone' : goalsOpen() ? 'i_geschenk' : null; if (o.k === 'lager') return used() >= cap() ? 'i_lager' : null; if (o.k === 'kutsche') return coachHere() && S.coach.slots.some(s => !s.ok && have(s.k) >= s.n) ? 'i_haken' : null; return farmSign(o);
}
function drawSign(o, t) {
  if (home) return; const s = signOf(o); if (!s) return; const b = itemBox(o), i = art(s), bl = art('ui_blase'); if (!i) return; const y = b.y-Math.min(b.h, 330)-2+Math.sin(t/300+o.id)*5, w = 76;
  const f = Math.max(1, .72/cam.z); cx.save(); cx.translate(b.x, y+14); cx.scale(f, f); if (bl) sprite(bl, 0, 0, w); const s2 = 40, k = Math.min(s2/i.naturalWidth, s2/i.naturalHeight); cx.drawImage(i, 2-i.naturalWidth*k/2, -35-i.naturalHeight*k/2, i.naturalWidth*k, i.naturalHeight*k); cx.restore();
}
/* Figuren im Garten */
const LOOKS = ['f_kundin','f_elf','f_fiora'];
function people() {
  const r = [], st = all('stand')[0], h = all('haus')[0];
  if (S.stand.ok) S.stand.f.forEach((w, i) => r.push({n:LOOKS[w.look%3], x:st.x+.75+i*.85, y:st.y+2.5, w:76, wish:w, i}));
  if (S.aurora.visit) r.push({n:'f_aurora', x:h.x+3.5, y:h.y+2.2, w:112, tap:'aurora'});
  if (S.wings.met) r.push({n:S.wings.given ? 'f_lumi_fluegel' : 'f_lumi', x:h.x-.6, y:h.y+3.3, w:72, tap:'lumi'});
  if (S.lv >= PIP_LV) r.push({n:'f_pip', x:h.x+1.3, y:h.y+3.7, w:70, tap:'pip'}); if (S.chest) r.push({n:'truhe', x:S.chest.x+.5, y:S.chest.y+.7, w:78, tap:'chest'}); return r;
}
function drawPerson(p, t) {
  const a = art(p.n); if (!a) return; const [x, y] = iso(p.x, p.y), fly = p.n === 'f_lumi' || p.n === 'truhe' ? 0 : 7+Math.sin(t/480+p.x*3)*4; shadow(x, y, p.w*.55, .22); const h = sprite(a, x, y-fly, p.w, 1, p.tap === 'aurora');
  if (p.wish && mode === 'play') { const bl = art('ui_blase'), i = art(artOf(p.wish.k)), yy = y-fly-h+10; if (bl && i) { sprite(bl, x, yy+8, 66); const k = 36/Math.max(i.naturalWidth, i.naturalHeight); cx.drawImage(i, x-i.naturalWidth*k/2, yy-32-i.naturalHeight*k/2, i.naturalWidth*k, i.naturalHeight*k); label('×'+p.wish.n, x+20, yy-12, 17, have(p.wish.k) >= p.wish.n ? '#2f9a4a' : '#8a4b7d'); } }
}
function label(s, x, y, px, c='#fff', st='#fff') { cx.font = `900 ${px}px "Baloo", "Trebuchet MS", sans-serif`; cx.textAlign = 'center'; cx.lineJoin = 'round'; cx.lineWidth = px/3.2; cx.strokeStyle = c === '#fff' ? '#6b3a78' : st; cx.strokeText(s, x, y); cx.fillStyle = c; cx.fillText(s, x, y); }

/* Funken und schwebende Zahlen */
function spark(x, y, n=8, c) { for (let i = 0; i < n; i++) fx.push({x, y, vx:(Math.random()-.5)*(n > 1 ? 3.4 : .4), vy:-Math.random()*(n > 1 ? 3.6 : .8)-.3, r:3+Math.random()*5, a:1, c:c||pick(['255,226,130','255,180,220','190,240,255','255,255,255'])}); }
function floatUp(o, name, txt, dx=0) { if (!o) return; const [x, y] = center(o); floats.push({x:x+dx, y:y-50, n:name, s:txt, t:performance.now()+floats.length*40}); }
function star(x, y, r, c, a) { cx.fillStyle = `rgba(${c},${a})`; cx.beginPath(); for (let i = 0; i < 8; i++) { const q = i%2 ? r*.32 : r, w = i*Math.PI/4; cx.lineTo(x+Math.cos(w)*q, y+Math.sin(w)*q); } cx.closePath(); cx.fill(); }
function drawFx(t) {
  for (let i = fx.length; i--;) { const p = fx[i]; p.x += p.vx; p.y += p.vy; p.vy += .07; p.a -= .02; if (p.a <= 0) { fx.splice(i, 1); continue; } star(p.x, p.y, p.r, p.c, p.a); }
  for (let i = floats.length; i--;) { const f = floats[i], d = (t-f.t)/1300; if (d < 0) continue; if (d > 1) { floats.splice(i, 1); continue; } const y = f.y-70*Math.sqrt(d), a = art(f.n); cx.globalAlpha = d > .7 ? (1-d)/.3 : 1; const k = a ? 44/Math.max(a.naturalWidth, a.naturalHeight) : 0; if (a) cx.drawImage(a, f.x-46-(a.naturalWidth*k-44)/2, y-34-(a.naturalHeight*k-44)/2, a.naturalWidth*k, a.naturalHeight*k); label(f.s, f.x+16, y, 25); cx.globalAlpha = 1; }
}
const nightness = () => { if (!S.night) return 0; const d = new Date(), h = d.getHours()+d.getMinutes()/60; return h >= 20.5 || h < 5.5 ? 1 : h > 18.5 ? (h-18.5)/2 : h < 7.5 ? (7.5-h)/2 : 0; };
function drawAmbient(t, night) {
  while (amb.length < 16) { const [x, y] = toWorld(Math.random()*W, Math.random()*H); amb.push({x, y, s:Math.random()*9, c:pick(['255,170,215','200,170,255','150,220,255'])}); }
  for (const a of amb) { a.x += Math.cos(t/1700+a.s)*.6; a.y += Math.sin(t/1300+a.s*2)*.5; const [px, py] = toScreen(a.x, a.y); if (px < -80 || px > W+80 || py < -80 || py > H+80) { const q = toWorld(Math.random()*W, Math.random()*H); a.x = q[0]; a.y = q[1]; }
    if (night > .4) { cx.globalCompositeOperation = 'lighter'; glow(a.x, a.y, 16, '255,235,120', .5+.4*Math.sin(t/400+a.s)); cx.globalCompositeOperation = 'source-over'; }
    else if (a.s < 4) { const f = .3+.7*Math.abs(Math.sin(t/120+a.s)), q = 1.5; for (const d of [-1, 1]) { cx.fillStyle = `rgb(${a.c})`; cx.strokeStyle = 'rgba(110,60,130,.55)'; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(a.x+d*5*f*q, a.y-3*q, 5*f*q, 5.5*q, d*.5, 0, 7); cx.fill(); cx.stroke(); cx.beginPath(); cx.ellipse(a.x+d*4*f*q, a.y+3.4*q, 3.8*f*q, 3.6*q, -d*.4, 0, 7); cx.fill(); cx.stroke(); cx.fillStyle = 'rgba(255,255,255,.75)'; cx.beginPath(); cx.arc(a.x+d*5.5*f*q, a.y-3.6*q, 1.7*f*q, 0, 7); cx.fill(); } cx.strokeStyle = '#6b4270'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(a.x, a.y-6); cx.lineTo(a.x, a.y+8); cx.stroke(); }
    else star(a.x, a.y, 2.4+Math.sin(t/500+a.s)*1.4, '255,255,255', .55); }
}
function diamond(x, y, n, fill, line) { const [a, b] = iso(x, y); cx.beginPath(); cx.moveTo(a, b); cx.lineTo(a+n*64, b+n*32); cx.lineTo(a, b+n*64); cx.lineTo(a-n*64, b+n*32); cx.closePath(); cx.fillStyle = fill; cx.fill(); if (line) { cx.strokeStyle = line; cx.lineWidth = 3; cx.stroke(); } }
let sorted = [], sortKey = '';
function frame(t) {
  requestAnimationFrame(frame); if (!S || !plate || document.hidden || document.body.classList.contains('off')) return;
  if (glide) { const k = .14; cam.x += (glide.x-cam.x)*k; cam.y += (glide.y-cam.y)*k; cam.z += (glide.z-cam.z)*k; if (Math.hypot(glide.x-cam.x, glide.y-cam.y) < 1.5 && Math.abs(glide.z-cam.z) < .005) glide = null; clampCam(); }
  const night = nightness(); cx.setTransform(DPR, 0, 0, DPR, 0, 0); const bg = art('himmel');
  if (bg) { const k = Math.max(W/bg.naturalWidth, H/bg.naturalHeight)*1.12, w = bg.naturalWidth*k, h = bg.naturalHeight*k; cx.drawImage(bg, (W-w)/2-Math.max(-1, Math.min(1, cam.x/2000))*(w-W)/2, (H-h)/2-Math.max(-1, Math.min(1, (cam.y-1000)/1000))*(h-H)/2, w, h); } else { cx.fillStyle = '#b9b2f5'; cx.fillRect(0, 0, W, H); }
  cx.setTransform(DPR*cam.z, 0, 0, DPR*cam.z, DPR*(W/2-cam.x*cam.z), DPR*(H/2-cam.y*cam.z)); drawLand(t);
  if (mode === 'build' || ghost) { cx.strokeStyle = 'rgba(255,255,255,.28)'; cx.lineWidth = 1.5; cx.beginPath(); for (const p of S.land) { const [px, py] = p.split(',').map(Number); for (let i = 0; i <= PARCEL; i++) { let a = iso(px*PARCEL+i, py*PARCEL), b = iso(px*PARCEL+i, py*PARCEL+PARCEL); cx.moveTo(...a); cx.lineTo(...b); a = iso(px*PARCEL, py*PARCEL+i); b = iso(px*PARCEL+PARCEL, py*PARCEL+i); cx.moveTo(...a); cx.lineTo(...b); } } cx.stroke(); }
  const [ax, ay] = toWorld(-60, -60), [bx, by] = toWorld(W+60, H+60), list = [];
  for (const o of S.items) { if (ghost && ghost.id === o.id) continue; const [x, y] = center(o), n = ITEMS[o.k].fp; if (x+n*80 < ax || x-n*80 > bx || y+n*40 < ay || y-n*40-330 > by) continue; list.push([ITEMS[o.k].flat || hiddenItem(o) ? -1e4+x/1e5 : o.x+o.y+n, o]); }
  for (const p of people()) list.push([p.x+p.y+.05, p]); list.sort((a, b) => a[0]-b[0]);
  for (const [, o] of list) o.k ? drawItem(o, t) : drawPerson(o, t);
  if (ghost) { const n = ITEMS[ghost.k].fp, ok = fits(ghost.k, ghost.x, ghost.y, ghost.id); diamond(ghost.x, ghost.y, n, ok ? 'rgba(110,235,130,.5)' : 'rgba(255,90,110,.5)', ok ? '#eaffea' : '#ffe0e4'); cx.globalAlpha = .9; const o = {...(ghost.o||{id:-1}), k:ghost.k, x:ghost.x, y:ghost.y, flip:ghost.flip}; const b = itemBox(o); if (b.i) sprite(b.i, b.x, b.y-6, b.w, 1, o.flip); cx.globalAlpha = 1; }
  if (night) { cx.save(); cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.globalCompositeOperation = 'multiply'; cx.fillStyle = `rgba(74,70,172,${.74*night})`; cx.fillRect(0, 0, W, H); cx.restore(); cx.globalCompositeOperation = 'screen';
    for (const [, o] of list) if (o.k && !hiddenItem(o)) { const n = ITEMS[o.k].fp, [x, y] = center(o); if (o.k === 'laterne') glow(x, y-70, 110, '255,190,90', .5*night); else if (o.k === 'kristall' || o.k === 'gluehwiese') glow(x, y-30, 120, '170,160,255', .3*night); else if (n > 2 && o.k !== 'teich' || o.k === 'stand') glow(x, y-50, n*42, '255,180,90', .26*night); } cx.globalCompositeOperation = 'source-over'; }
  drawAmbient(t, night); for (const [, o] of list) if (o.k) drawSign(o, t); drawCourier(t); drawFx(t); if (window.onFrame) onFrame(t);
}

/* ---------- Treffer ---------- */
const masks = {};
function solid(i, u, v) { const k = i.src; let m = masks[k]; if (!m) { const c = document.createElement('canvas'); c.width = c.height = 40; const q = c.getContext('2d', {willReadFrequently:true}); q.drawImage(i, 0, 0, 40, 40); try { m = masks[k] = q.getImageData(0, 0, 40, 40).data; } catch (e) { return true; } } const a = Math.min(39, Math.max(0, Math.floor(u*40))), b = Math.min(39, Math.max(0, Math.floor(v*40))); return m[(b*40+a)*4+3] > 60; }
const bedAt = (wx, wy) => { const [gx, gy] = uniso(wx, wy), x = Math.floor(gx), y = Math.floor(gy); return S.items.find(o => isBed(o) && o.x === x && o.y === y); };
function hit(px, py) {
  const [wx, wy] = toWorld(px, py); for (const p of people().reverse()) { const [x, y] = iso(p.x, p.y); if (Math.abs(wx-x) < 40 && wy < y+8 && wy > y-p.w*2-(p.wish ? 40 : 0)) return {p}; }
  const bed = bedAt(wx, wy); const l = [...S.items].filter(o => !hiddenItem(o)).sort((a, b) => b.x+b.y+ITEMS[b.k].fp-a.x-a.y-ITEMS[a.k].fp);
  for (const o of l) { if (isBed(o)) { if (o === bed) return {o}; if (o.bed && bloomed(o)) { const [x, y] = center(o); if (Math.abs(wx-x) < 34 && wy < y && wy > y-62 && !bed) return {o}; } continue; } const s = signOf(o), b = itemBox(o); if (!b.i) continue; if (s && Math.abs(wx-b.x) < 40 && Math.abs(wy-(b.y-Math.min(b.h, 330)-32)) < 46) return {o}; if (bed && ITEMS[o.k].fp < 3 && !ITEMS[o.k].fix) continue; let u = (wx-b.x)/b.w+.5; if (o.flip) u = 1-u; const v = (wy-b.y)/b.h+1; if (u >= 0 && u <= 1 && v >= 0 && v <= 1 && solid(b.i, u, v)) return {o}; }
  return {};
}
/* ---------- Finger ---------- */
const ptr = new Map(); let g0 = null, drag = null, lastTrail = null, vel = null;
function initTouch(handlers) {
  const xy = e => [e.clientX, e.clientY];
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} ptr.set(e.pointerId, xy(e)); glide = null;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; clearTimeout(drag?.hold); drag = null; g0 = {d:Math.hypot(a[0]-b[0], a[1]-b[1]), z:cam.z}; return; }
    if (ptr.size > 2) return; const [px, py] = xy(e), h = hit(px, py); drag = {px, py, sx:px, sy:py, h, moved:false, kind:'pan'};
    if (ghost) { const [gx, gy] = uniso(...toWorld(px, py)), n = ITEMS[ghost.k].fp; if (gx > ghost.x-1.2 && gx < ghost.x+n+1.2 && gy > ghost.y-1.2 && gy < ghost.y+n+1.2 || h.o && h.o.id === ghost.id) drag.kind = 'ghost', drag.off = [gx-ghost.x, gy-ghost.y]; }
    else if (h.o && isBed(h.o) && handlers.swipeable(h.o)) { drag.kind = 'swipe'; drag.reap = bloomed(h.o); lastTrail = [px, py]; }
    if (h.o && !ghost && mode === 'play' && S.tut >= TUT_DONE) drag.hold = setTimeout(() => { if (drag && !drag.moved) { drag = null; handlers.hold(h.o); } }, 650);
  });
  cv.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) return; const old = ptr.get(e.pointerId), p = xy(e); ptr.set(e.pointerId, p);
    if (ptr.size === 2 && g0) { const [a, b] = [...ptr.values()], mx = (a[0]+b[0])/2, my = (a[1]+b[1])/2, w = toWorld(mx, my); cam.z = g0.z*Math.hypot(a[0]-b[0], a[1]-b[1])/Math.max(20, g0.d); clampCam(); const w2 = toWorld(mx, my); cam.x += w[0]-w2[0]-(p[0]-old[0])/2/cam.z; cam.y += w[1]-w2[1]-(p[1]-old[1])/2/cam.z; clampCam(); return; }
    if (!drag) return; if (!drag.moved && Math.hypot(p[0]-drag.sx, p[1]-drag.sy) > 9) { drag.moved = true; clearTimeout(drag.hold); }
    if (!drag.moved) return;
    if (drag.kind === 'ghost') { const [gx, gy] = uniso(...toWorld(...p)); ghost.x = Math.round(gx-drag.off[0]); ghost.y = Math.round(gy-drag.off[1]); handlers.ghost(); }
    else if (drag.kind === 'swipe') { const n = Math.ceil(Math.hypot(p[0]-lastTrail[0], p[1]-lastTrail[1])/12); for (let i = 0; i <= n; i++) { const b = bedAt(...toWorld(lastTrail[0]+(p[0]-lastTrail[0])*i/(n||1), lastTrail[1]+(p[1]-lastTrail[1])*i/(n||1))); if (b) handlers.swipe(b, drag.reap); } if (drag.h.o) { handlers.swipe(drag.h.o, drag.reap); drag.h = {}; } lastTrail = p; }
    else { cam.x -= (p[0]-old[0])/cam.z; cam.y -= (p[1]-old[1])/cam.z; clampCam(); }
  });
  const up = e => { if (!ptr.delete(e.pointerId)) return; g0 = null; const d = drag; drag = null; if (d) clearTimeout(d.hold); if (e.type === 'pointerup' && d && !d.moved && !ptr.size) handlers.tap(d.h, d.px, d.py); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const w = toWorld(e.clientX, e.clientY); cam.z *= e.deltaY < 0 ? 1.1 : .9; clampCam(); const q = toWorld(e.clientX, e.clientY); cam.x += w[0]-q[0]; cam.y += w[1]-q[1]; clampCam(); }, {passive:false});
}
