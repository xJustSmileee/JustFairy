'use strict';
let started = false, loaded = false;
const isPhone = () => { const u = navigator.userAgent; return /iPhone|iPod/.test(u) || (/Android/.test(u) && /Mobile|; wv\)/.test(u)); };
function checkDevice() {
  const p = isPhone(), l = innerWidth > innerHeight; $('#gate').hidden = p; $('#rotate').hidden = !p || l; $('#title').hidden = !p || !l || started; $('#hud').hidden = !p || !l || !started; document.body.classList.toggle('off', !p || !l || !started);
  if (cv && p && l) { resize(); }
}
/* ---------- Tippen im Garten ---------- */
function tapWorld(h) {
  if (home) return visitTap(h);
  if (tutOn()) { const s = TUT[S.tut], t = s.at && s.at(); if (s.area && s.swipe && h.o && bloomed(h.o)) { harvest(h.o); return; } if (!t || h.o !== t && !(h.p && t.k === 'stand')) return; if (isBed(t)) { squash(t); if (brush) plant(t, brush); else openTray(t); } else openItem(t); return; }
  if (ghost) return; if (mode === 'land') return pickLand(h);
  if (mode === 'build') { if (h.o) grab(h.o); return; }
  if (h.p) return h.p.tap ? openWin(h.p.tap) : openWin('stand'); const o = h.o; if (!o) { if (!$('#tray').hidden) closeTray(); return; }
  if (isBed(o)) { squash(o); if (bloomed(o)) return harvest(o); if (o.bed) return openWin('bed', o); if (brush) return plant(o, brush); return openTray(o); }
  closeTray(); openItem(o);
}
function openItem(o) {
  squash(o); if (o.k === 'stand') return openWin(S.stand.ok ? 'stand' : 'repair', o); if (o.k === 'markt') return openWin(S.market.ok ? 'markt' : 'repair', o); if (o.k === 'haus') return openWin(S.aurora.visit ? 'aurora' : 'haus'); if (o.k === 'lager') return openWin('bag'); if (o.k === 'kutsche') return S.lv >= 12 ? openWin('kutsche') : toast('Die Kutsche kommt ab Stufe 12.');
  if (o.pen) { if (penReady(o)) { collectPen(o); if (penHungry(o) && have(PENS[o.k].feed)) feedPen(o); return save(); } if (penHungry(o) && have(PENS[o.k].feed)) { feedPen(o); return save(); } return openWin('pen', o); }
  if (o.shop) { if (shopReady(o)) { collectShop(o); return save(); } return openWin(o.k === 'gartenhaus' ? 'breed' : 'work', o); } if (farmTap(o)) return; snd('tap');
}
const swipeBed = (o, reap) => { if (tutOn()) { const s = TUT[S.tut]; if (!(s.swipe && bloomed(o)) && !(brush && !o.bed && s.at)) return; } if (reap) harvest(o); else if (!o.bed && brush) plant(o, brush); };
/* ---------- Bauen ---------- */
function setMode(m) { mode = m; ghost = null; closeTray(); placeBar(); }
function placeBar() {
  const p = $('#place'); if (mode === 'play' && !ghost) { p.hidden = true; refresh(); return; } p.hidden = false; const b = (a, i) => `<button class="round" data-act="${a}">${pic(i)}</button>`;
  const hint = mode === 'land' ? 'Tippe auf ein durchsichtiges Stück Land' : !ghost ? 'Tippe an, was du verschieben willst' : ghost.id ? 'Zieh es an seinen neuen Platz' : `Zieh ${ITEMS[ghost.k].n} an einen Platz`;
  p.innerHTML = `<div class="hint">${hint}</div>`+(ghost ? b('gno', 'i_zu')+b('gturn', 'i_drehen')+(ghost.id ? b('gstore', 'i_lager') : '')+b('gok', 'i_haken') : btn('buildend', 'Fertig')); refresh();
}
function grab(o) { ghost = {k:o.k, x:o.x, y:o.y, id:o.id, o, flip:o.flip}; snd('tap'); placeBar(); }
function newGhost(k, box) { closeWin(); const [gx, gy] = uniso(cam.x, cam.y), s = freeSpot(k, gx, gy); if (!s) { toast('Kein Platz mehr. Kaufe neues Land oder räume etwas weg.'); return; } ghost = {k, x:s[0], y:s[1], box}; lookAt({k, x:s[0], y:s[1]}, Math.max(.6, cam.z)); placeBar(); }
function ghostOk() {
  const g = ghost; if (!fits(g.k, g.x, g.y, g.id)) return fail('Hier ist kein Platz.'); if (g.id) { g.o.x = g.x; g.o.y = g.y; g.o.flip = g.flip; ghost = null; emit('placed', {o:g.o}); }
  else { const o = place(g.k, g.x, g.y, g.box, g.flip); if (!o) return; ghost = null; const more = g.box ? S.box[g.k] : (ITEMS[g.k].flat || g.k.startsWith('beet')) && !buyable(g.k) && S.coins >= costOf(g.k); if (more && ITEMS[g.k].flat) { const n = [[1,0],[0,1],[-1,0],[0,-1]].map(d => [g.x+d[0], g.y+d[1]]).find(p => fits(g.k, ...p)); if (n) ghost = {k:g.k, x:n[0], y:n[1], box:g.box}; } if (o.pen) toast(`Dein erstes Tier ist da! Es frisst ${nameOf(PENS[o.k].feed)}.`); }
  save(); placeBar();
}
function pickLand(h, px, py) {}
function tapLand(px, py) { const [gx, gy] = uniso(...toWorld(px, py)), x = Math.floor(gx/PARCEL), y = Math.floor(gy/PARCEL); if (!landFree(x, y)) return; if (buyLand(x, y)) { save(); setMode('play'); const [wx, wy] = iso((x+.5)*PARCEL, (y+.5)*PARCEL); spark(wx, wy, 70); } }
/* ---------- Knöpfe ---------- */
const ACT = {
  shop:a => openWin('shop', 0, a||undefined), build:() => setMode('build'), bag:() => openWin('bag'), album:() => openWin('album'), daily:() => openWin('daily'), settings:() => openWin('settings'), close:closeWin, tab:a => { win.tab = a; $('#wbody').scrollTop = 0; },
  goal:() => { const g = goalNow(); if (!g) return; const [v, k] = g.act; if (v === 'open') { const o = all(k)[0]; lookAt(o); openItem(o); } else ACT[v](k); }, open:() => {},
  seed:id => { if (!unlocked(id)) return toast(`${nameOf(id)} gibt es ab Stufe ${PLANTS[id].lv}.`); brush = id; if (hintBed && !hintBed.bed) plant(hintBed, id); hintBed = null; if (!tutOn() && !beds().some(b => !b.bed)) return closeTray(); if (tutOn() || $('#tray .row')) drawTray(); }, trayclose:closeTray,
  buy:k => { const w = buyable(k); if (w) return toast(w); if (S.coins < costOf(k)) return fail(`Dir fehlen noch ${num(costOf(k)-S.coins)} Münzen.`); newGhost(k); }, take:k => newGhost(k, true), landpick:() => { closeWin(); setMode('land'); cam.z = .5; clampCam(); },
  gno:() => { ghost = null; placeBar(); }, gturn:() => { ghost.flip = ghost.flip ? 0 : 1; }, gstore:() => { if (store(ghost.o)) { ghost = null; placeBar(); toast('Eingepackt. Du findest es im Shop.'); } }, gok:ghostOk, buildend:() => setMode('play'),
  sellview:k => openWin('sell', k), less:() => { win.n = Math.max(1, win.n-1); }, more:() => { win.n = Math.min(have(win.arg), win.n+1); }, sellnow:() => { const k = win.arg, n = win.n, b = PLANTS[k] ? 1+bonusOf(flv(k).l).coins : 1; if (have(k) < n) return; add(k, -n); earn(Math.floor(priceOf(k)*n*.7*b)); win.n = 0; if (!have(k)) openWin('bag'); }, sellmarket:() => { if (sellAt(win.arg, win.n)) openWin('markt'); },
  upstore:() => upStore(), upstoredust:() => upStore(true), flower:id => openWin('flower', id), flowerup:flowerUp, buymythic:buyMythic, collect:claimCollect, claimdaily:i => claimDaily(+i), claimgoal:i => claimGoal(+i),
  serve:i => { if (serve(+i) && !tutOn() && !S.stand.f.length) closeWin(); }, dismiss:i => dismiss(+i), repair:() => { const k = win.arg.k; if (repair(k)) { closeWin(); lookAt(all(k)[0], .9); } }, offer:i => buyOffer(+i), cash:i => { if (!cash(+i)) toast('Noch nicht verkauft.'); }, mslot:marketSlot,
  pencollect:() => collectPen(win.arg), penfeed:() => feedPen(win.arg), animal:() => buyAnimal(win.arg), craft:r => craft(win.arg, r), shopcollect:() => { if (!collectShop(win.arg)) toast('Dauert noch ein bisschen.'); }, shopslot:() => shopSlot(win.arg), shopspeed:() => speedShop(win.arg),
  breedsel:f => { const s = win.sel, i = s.indexOf(f); if (i >= 0) s.splice(i, 1); else { s.push(f); if (s.length > 2) s.shift(); } }, breed:() => { if (breed(win.arg, ...win.sel)) win.sel = []; }, load:i => loadCoach(+i), coachcall:callCoach, aurorasell:auroraSell, wings:giveWings, bedspeed:() => { if (speedBed(win.arg)) closeWin(); },
  mute:() => { S.mute = !S.mute; }, night:() => { S.night = !S.night; }, sure:() => { win.sure = 1; }, wipe:() => { wiped = true; localStorage.removeItem(SAVE_KEY); location.reload(); }, bigok:nextBig, tutnext:tutNext, x:() => {}
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) { if (tutOn()) { const a = b.dataset.act, s = TUT[S.tut]; if (a !== 'tutnext' && a !== 'bigok' && !(s.el && b.matches(s.el) && s.el !== '#goal')) return; } if (b.dataset.act !== 'x') snd('tap'); ACT[b.dataset.act](b.dataset.arg); save(); refresh(); } else if (e.target.id === 'modal' && !tutOn()) closeWin(); });
window.onFrame = () => { if (tutOn() || !$('#tut').hidden) tutTick(); };
/* ---------- Start ---------- */
async function boot() {
  loadState(); cv = $('#world'); cx = cv.getContext('2d'); checkDevice(); addEventListener('resize', checkDevice); addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hash === '#sw')) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!isPhone()) return; resize(); await loadArt(ART, p => { $('#title .load i').style.width = p*100+'%'; }); makePlates(); loaded = true; $('#title').classList.add('ready');
  initTouch({tap:(h, x, y) => { if (mode === 'land') tapLand(x, y); else tapWorld(h); save(); }, swipe:swipeBed, swipeable:o => !home && (bloomed(o) || !!brush && !o.bed), hold:o => { if (home) return; mode = 'build'; closeTray(); grab(o); }, ghost:() => {}});
  $('#start').onclick = () => { started = true; checkDevice(); snd('level'); const c = beds()[1]||S.items[0]; const [x, y] = center(c); cam.x = x; cam.y = y-60; cam.z = .72; clampCam(); ruleTick(); refresh(); setTimeout(sync, 1500); if (S.lv >= 3 && !S.wings.met) S.wings.met = true; tutTick(); try { const r = document.documentElement.requestFullscreen?.({navigationUI:'hide'}); r?.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch (e) {} };
  setInterval(() => { if (!started || home) return; ruleTick(); if (S.lv >= 3) S.wings.met = true; refresh(); }, 500); setInterval(() => started && save(), 5000); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden && started) save(); }); requestAnimationFrame(frame);
}

