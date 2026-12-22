'use strict';
/* Einführung: immer nur EINE Sache. Alles andere ist abgedunkelt und gesperrt, die Hand zeigt auf das Ziel. */
const bedsT = () => beds().slice(0, 3), stT = () => all('stand')[0];
const TUT = [
  {t:'Hallo! Ich bin <b>Tilia</b>. Das hier ist jetzt dein eigener Feengarten!', next:'Los geht’s!', show:1},
  {t:'Das ist ein leeres Beet. <b>Tippe darauf!</b>', at:() => bedsT()[0], ok:() => !$('#tray').hidden, z:1.15},
  {t:'Super! Tippe jetzt auf das <b>Feenglöckchen</b>.', el:'#tray [data-arg=feengloeckchen]', ok:() => bedsT().some(b => b.bed), pre:() => !$('#tray').hidden, back:1},
  {t:'Toll! <b>Tippe auch auf die beiden anderen Beete.</b>', at:() => bedsT().find(b => !b.bed), ok:() => bedsT().every(b => b.bed), z:1.15},
  {t:'Schau, wie schnell sie wachsen! <b>Gleich sind sie fertig …</b>', wait:1, area:1, enter:() => closeTray(), ok:() => bedsT().every(b => !b.bed || bloomed(b)), z:1.15},
  {t:'Sie blühen! <b>Wische mit dem Finger</b> über alle drei Beete, um zu ernten.', area:1, swipe:1, ok:() => bedsT().every(b => !b.bed) && have('feengloeckchen') > 0, z:1.15},
  {t:'Wunderschön! Jetzt verkaufen wir sie. Oje, der Stand ist kaputt. <b>Tippe ihn an!</b>', at:stT, ok:() => win && win.v === 'repair' || S.stand.ok, z:.9},
  {t:'Mit etwas Magie wird er wieder schön. <b>Tippe auf Reparieren!</b>', el:'#wbody [data-act=repair]', ok:() => S.stand.ok, pre:() => win && win.v === 'repair', back:1},
  {t:'Schau, eine Fee möchte Blumen! <b>Tippe auf den Stand.</b>', at:stT, ok:() => win && win.v === 'stand' || S.stand.served > 0, z:.9},
  {t:'Sie wünscht sich <b>2 Feenglöckchen</b>, und du hast sie. Tippe auf <b>Geben!</b>', el:'#wbody [data-act=serve]', ok:() => S.stand.served > 0, pre:() => win && win.v === 'stand', back:1, top:1},
  {t:'Geschafft! Du hast <b>Münzen</b> und Erfahrung bekommen. So geht es immer: <b>säen, ernten, Wünsche erfüllen.</b>', next:'Verstanden', cheer:1, enter:() => closeWin()},
  {t:'Wenn du mal nicht weiterweißt: <b>Hier steht immer, was du als Nächstes tun kannst.</b>', el:'#goal', next:'Viel Spaß!', cheer:1, last:1}
];
let tutObj = null, tutAt = -1, tutWait = 0;
const tutOn = () => S && S.tut < TUT_DONE;
function tutTick() {
  const box = $('#tut'); if (!tutOn() || !started || !$('#big').hidden) { box.hidden = true; return; } let s = TUT[S.tut]; if (!s) { S.tut = TUT_DONE; save(); refresh(); return; }
  if (s.pre && !s.pre() && !s.ok()) { S.tut -= s.back; tutAt = -1; s = TUT[S.tut]; } if (s.ok && s.ok()) { S.tut++; save(); s = TUT[S.tut]; tutAt = -1; if (!s) return; }
  if (tutAt !== S.tut) { tutAt = S.tut; s.enter && s.enter(); $('#talk p').innerHTML = s.t; const b = $('#talk .btn'); b.hidden = !s.next; b.textContent = s.next||''; $('#tilia').src = 'assets/'+(s.cheer ? 'f_tilia_jubel' : 'f_tilia')+'.webp'; if (s.area) lookAt(bedsT()[1], Math.min(s.z, innerWidth*.46/390), 0, innerWidth*.24); else if (s.show) lookAt(bedsT()[1], .8, 0, innerWidth*.2); }
  $('#tray').style.visibility = S.tut === 3 ? 'hidden' : ''; const at = s.at && s.at(); if (at && at !== tutObj) lookAt(at, s.z, isBed(at) ? 0 : 20, innerWidth*.24); tutObj = at; box.hidden = false; tutPlace(s);
}
function tutPlace(s) {
  let r = null; if (s.el) { const e = $(s.el); if (!e && s.last) $('#goal').hidden = false; if (e) { const q = e.getBoundingClientRect(); r = [q.left-6, q.top-6, q.width+12, q.height+12]; } }
  else if (s.area) { const p = bedsT().map(b => toScreen(...center(b))), z = cam.z, a = Math.min(...p.map(q => q[0]))-66*z, b = Math.max(...p.map(q => q[0]))+66*z, c = Math.min(...p.map(q => q[1]))-74*z, d = Math.max(...p.map(q => q[1]))+38*z; r = [a, c, b-a, d-c]; }
  else if (s.at) { const o = s.at(); if (o) { const [x, y] = toScreen(...center(o)), z = cam.z, bed = isBed(o), w = (bed ? 134 : 250)*z, h = (bed ? 80 : 250)*z; r = [x-w/2, y-h+(bed ? h/2 : 70*z), w, h]; } }
  const big = `M0 0H${innerWidth}V${innerHeight}H0Z`; let p = big; if (r) { const [x, y, w, h] = r, q = Math.min(24, w/2, h/2); p += `M${x+q} ${y}h${w-2*q}a${q} ${q} 0 0 1 ${q} ${q}v${h-2*q}a${q} ${q} 0 0 1 -${q} ${q}h-${w-2*q}a${q} ${q} 0 0 1 -${q} -${q}v-${h-2*q}a${q} ${q} 0 0 1 ${q} -${q}z`; }
  $('#shade path').setAttribute('d', p); $('#shade').style.opacity = s.show ? .55 : 1; const ring = $('#ring'), hand = $('#hand'); ring.hidden = !r; hand.hidden = !r || !!s.wait;
  if (r) { ring.style.cssText = `left:${r[0]-4}px;top:${r[1]-4}px;width:${r[2]+8}px;height:${r[3]+8}px`; let hx = r[0]+r[2]/2, hy = r[1]+r[3]/2; hand.classList.toggle('swipe', !!s.swipe); if (s.swipe) { const b = bedsT(), k = (Math.sin(performance.now()/420)+1)/2, u = toScreen(...center(b[0])), v = toScreen(...center(b[2])); hx = u[0]+(v[0]-u[0])*k; hy = u[1]+(v[1]-u[1])*k; } hand.style.left = Math.min(innerWidth-70, hx-8)+'px'; hand.style.top = Math.min(innerHeight-66, hy-2)+'px'; }
  const t = $('#talk'); t.classList.toggle('right', !!r && r[0]+r[2]/2 < innerWidth*.36); const hits = () => { const q = t.getBoundingClientRect(); return r && q.left < r[0]+r[2]+8 && q.right > r[0]-8 && q.top < r[1]+r[3]+8 && q.bottom > r[1]-8; };
  if (glide && (s.at || s.area)) return; t.classList.toggle('narrow', !!(s.at || s.area)); t.classList.toggle('top', !!s.top); if (hits()) { t.classList.toggle('top'); if (hits()) t.classList.toggle('right'); }
}
function tutNext() { S.tut++; if (S.tut >= TUT.length) { S.tut = TUT_DONE; $('#tray').style.visibility = ''; S.stand.next = now()+4000; } tutAt = -1; save(); refresh(); tutTick(); }
