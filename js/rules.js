'use strict';
/* Spielstand und Regeln. Keine Anzeige hier drin: Rückmeldungen laufen über emit(). */
const SAVE_KEY = 'justfairy-2', TUT_DONE = 99;
const now = () => Date.now(), rnd = (a, b) => a + Math.floor(Math.random()*(b-a+1)), pick = a => a[Math.floor(Math.random()*a.length)];
const MAP = 32, PARCEL = 4;
const listeners = []; const on = f => listeners.push(f); const emit = (t, d={}) => listeners.forEach(f => f(t, d));
const dayNo = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())/864e5); };
let S, idc = 1;
function freshState() {
  const land = []; for (let x = 2; x < 6; x++) for (let y = 2; y < 6; y++) land.push(x+','+y);
  const it = [['haus',14,10],['lager',18,10],['stand',19,13],['markt',9,13],['kutsche',19,19],['beet',14,15],['beet',15,15],['beet',16,15],
    ['baum_kirsche',11,9],['baum_gruen',9,18],['baum_gruen',21,8],['baum_glyzinie',22,13],['baum_kirsche',14,21],
    ['busch_rosa',13,13],['busch_blau',17,14],['stein',13,19],['pilze',11,20],['busch_rosa',21,17],['stein',22,22],['pilze',13,17],['busch_blau',10,22],['laterne',17,17],['laterne',12,12],['weg_stein',15,13],['weg_stein',15,14],['weg_stein',14,14],['weg_stein',16,14],['weg_stein',17,13],['weg_stein',16,13],['weg_stein',18,13],['weg_stein',18,14],['bank',12,17],['busch_rosa',22,11],['stein',10,11]];
  return { v:2, lv:1, xp:0, coins:80, dust:8, inv:{}, feed:{}, mats:{}, store:0, box:{}, land, nid:100,
    items:it.map(([k,x,y], i) => mk(k, x, y, i+1)), fl:{}, legend:{}, myth:{},
    stand:{ok:false,f:[],next:0,served:0,rew:0}, market:{ok:false,slots:[null,null,null],day:0,offers:[]}, coach:{day:0,slots:[],gone:false},
    daily:{day:0,n:{},done:[],list:[]}, aurora:{ms:0,visit:null}, wings:{met:false,found:0,given:false},
    stats:{harvest:0,kinds:{},earned:0,crafted:0,collected:0,orders:0}, goals:[], tot:{}, net:{got:[],ack:[],base:{},pend:[],cc:0,beds:[{k:null,at:0}],cap:0,fast:0}, collect:0, tut:0, tool:{saege:1}, board:{o:[],cart:null}, fish:{}, lureAt:0, wheel:{day:0,n:0}, chest:null, chestAt:0, pip:{end:0,next:0,used:0}, erf:{}, seen:{}, mute:false, night:true, last:now() };
}
function mk(k, x, y, id) {
  const o = {id, k, x, y};
  if (ITEMS[k].pen) o.pen = [0]; if (ITEMS[k].shop) o.shop = {n:k === 'gartenhaus' ? 1 : 2, q:[]};
  if (ITEMS[k].tree) o.tree = {n:FRUIT_ROUNDS, end:now()+FRUITS[k].t*1000};
  return o;
}
function loadState() {
  S = null; try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d && d.v === 2) S = Object.assign(freshState(), d); } catch (e) {}
  if (!S) S = freshState(); S.last = now();
}
let wiped = false; const save = () => { if (wiped || home) return; S.last = now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} };
const fail = m => { emit('no', {m}); return false; };

/* Waren */
const isFeed = k => PLANTS[k] && PLANTS[k].kind === 'feed';
const nameOf = k => PLANTS[k]?.n || GOODS[k]?.n || MATERIALS[k]?.n || TOOLS[k]?.n || ITEMS[k]?.n || k;
const artOf = k => PLANTS[k] ? 'p_'+k : GOODS[k] || MATERIALS[k] || TOOLS[k] ? 'g_'+k : k;
const priceOf = k => PLANTS[k] ? PLANTS[k].p : GOODS[k] ? GOODS[k].p : MATERIALS[k] ? 400 : 0;
const pocket = k => isFeed(k) ? S.feed : MATERIALS[k] ? S.mats : TOOLS[k] ? S.tool : S.inv;
const have = k => pocket(k)[k] || 0;
const add = (k, n) => { const p = pocket(k); p[k] = (p[k]||0)+n; if (p[k] <= 0) delete p[k]; };
const used = () => Object.values(S.inv).reduce((a, b) => a+b, 0), cap = () => 60+30*S.store;
const roomFor = n => used()+n <= cap();
const needOk = o => Object.entries(o).every(([k, n]) => have(k) >= n);
const FULL = 'Dein Feenlager ist voll. Verkaufe etwas oder baue es aus.';
function pay(n) { if (S.coins < n) return fail(`Dir fehlen noch ${n-S.coins} Münzen.`); S.coins -= n; return true; }
function payDust(n) { if (S.dust < n) return fail(`Dir fehlen noch ${n-S.dust} Feenstaub.`); S.dust -= n; return true; }
function earn(n, at) { S.coins += n; S.stats.earned += n; S.tot.earn = (S.tot.earn||0)+n; emit('coins', {n, at}); }
const need = () => LEVEL_XP[S.lv-1] || Infinity;
function xp(n, at) {
  S.xp += n; emit('xp', {n, at});
  while (S.lv < MAX_LEVEL && S.xp >= need()) { S.xp -= need(); S.lv++; const d = 3+Math.floor(S.lv/3)+(S.lv%10 === 0 ? 20 : 0), c = 20*S.lv; S.dust += d; S.coins += c; emit('level', {lv:S.lv, dust:d, coins:c}); }
}
const count = (t, n=1) => { S.daily.n[t] = (S.daily.n[t]||0)+n; S.tot[t] = (S.tot[t]||0)+n; };
const flv = id => S.fl[id] || {l:1,e:0};
const unlocked = id => { const p = PLANTS[id]; return p.kind === 'legendary' ? !!S.legend[id] : p.kind === 'mythic' ? !!S.myth[id] : S.lv >= p.lv; };
const openFlowers = () => FLOWERS.filter(unlocked);

/* Garten */
const byId = id => S.items.find(i => i.id === id), all = k => S.items.filter(i => i.k === k);
const beds = () => S.items.filter(i => i.k.startsWith('beet'));
const isBed = o => o.k.startsWith('beet');
const owned = (x, y) => S.land.includes(Math.floor(x/PARCEL)+','+Math.floor(y/PARCEL));
function fits(k, x, y, skip) {
  const n = ITEMS[k].fp;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!owned(x+i, y+j)) return false;
  return !S.items.some(o => { if (o.id === skip) return false; const m = ITEMS[o.k].fp; return x < o.x+m && o.x < x+n && y < o.y+m && o.y < y+n; });
}
function freeSpot(k, cx=16, cy=16) {
  let best = null, bd = 1e9;
  for (let x = 0; x < MAP; x++) for (let y = 0; y < MAP; y++) { const d = Math.hypot(x-cx, y-cy); if (d < bd && fits(k, x, y)) { bd = d; best = [x, y]; } }
  return best;
}
const bloomed = o => o.bed && now() >= o.bed.end;
const growing = o => o.bed && now() < o.bed.end;
const stageOf = o => { const f = 1-(o.bed.end-now())/(o.bed.end-o.bed.at); return f >= 1 ? 3 : f > .55 ? 2 : f > .2 ? 1 : 0; };
function plant(o, id) {
  if (!o || !isBed(o) || o.bed) return false;
  if (!unlocked(id)) return fail(`${nameOf(id)} gibt es ab Stufe ${PLANTS[id].lv}.`);
  const t = S.tut < TUT_DONE ? 4 : PLANTS[id].t*(1-bonusOf(flv(id).l).fast);
  o.bed = {p:id, at:now(), end:now()+t*1000}; count('plant'); emit('plant', {o}); return true;
}
function harvest(o) {
  if (!bloomed(o)) return false;
  const id = o.bed.p, P = PLANTS[id], b = bonusOf(flv(id).l), n = P.kind === 'feed' ? 2 : b.amount;
  if (P.kind !== 'feed' && !roomFor(n)) return fail(FULL);
  add(id, n); o.bed = null; count('harvest', n); S.stats.harvest += n;
  let extra = [];
  if (P.kind !== 'feed') {
    S.stats.kinds[id] = (S.stats.kinds[id]||0)+n;
    const f = S.fl[id] = {...flv(id)}; if (Math.random() < .9) f.e++; if (b.second && Math.random() < .2) f.e++;
    if (S.lv >= 3 && Math.random() < .04) { const m = pick(Object.keys(MATERIALS)); add(m, 1); extra.push(m); }
    if (S.wings.met && Math.random() < .012) { S.wings.found++; emit('wing'); }
    if (S.lv >= 5 && Math.random() < b.mythic/5000) { const m = pick(MYTHICS); S.myth[m] = now(); emit('mythic', {id:m}); }
  }
  emit('harvest', {o, id, n, extra}); xp(Math.round(P.xp*(P.kind === 'feed' ? 1 : n)*(1+b.xp)), o); return true;
}
const speedCost = end => Math.max(1, Math.ceil((end-now())/1000/600));
function speedBed(o) { if (!growing(o) || !payDust(speedCost(o.bed.end))) return false; o.bed.end = now(); emit('magic', {o}); return true; }
function flowerUp(id) {
  const f = {...flv(id)}; if (f.l >= 10) return false;
  if (f.e < ESSENCES[f.l+1]) return fail(`Dir fehlen noch ${ESSENCES[f.l+1]-f.e} Essenzen. Ernte weiter ${nameOf(id)}.`);
  if (!pay(upCost(id))) return false; f.l++; S.fl[id] = f; emit('flowerup', {id, l:f.l}); return true;
}
const upCost = id => Math.round(LEVEL_COST[Math.min(10, flv(id).l+1)]*PLANTS[id].mult);
const canUp = id => { const f = flv(id); return PLANTS[id].kind !== 'feed' && unlocked(id) && f.l < 10 && f.e >= ESSENCES[f.l+1] && S.coins >= upCost(id); };

/* Kaufen und Bauen */
function buyable(k) {
  const d = ITEMS[k]; if (d.lv && S.lv < d.lv) return `Ab Stufe ${d.lv}`;
  if (d.shop && (all(k).length || S.box[k])) return 'Hast du schon';
  if (d.one && (all(k).length || S.box[k])) return 'Hast du schon';
  if (d.tree) { const m = 2+Math.floor(S.lv/10); if (all(k).length >= m) return `Höchstens ${m}`; }
  if (d.pen) { const n = all(k).length+(S.box[k]||0), lv = d.lv+n*10; if (n >= 3) return 'Höchstens 3'; if (S.lv < lv) return `Ab Stufe ${lv}`; }
  if (d.cat === 'beete' && bedCount() >= bedLimit(S.lv)) return `Mehr ab Stufe ${S.lv+1}`;
  return '';
}
const bedCount = () => beds().length+Object.keys(S.box).filter(k => k.startsWith('beet')).reduce((a, k) => a+S.box[k], 0);
const costOf = k => k === 'beet' ? 60*Math.max(1, bedCount()-2) : ITEMS[k].price;
function place(k, x, y, fromBox, flip) {
  if (!fits(k, x, y)) return fail('Hier ist kein Platz.');
  if (fromBox) { if (!S.box[k]) return false; if (!--S.box[k]) delete S.box[k]; }
  else { const w = buyable(k); if (w) return fail(w); if (!pay(costOf(k))) return false; }
  const o = mk(k, x, y, S.nid++); if (flip) o.flip = 1; S.items.push(o); emit('placed', {o}); return o;
}
function store(o) {
  const d = ITEMS[o.k]; if (d.fix) return fail('Dieses Gebäude kannst du nur verschieben.');
  if (d.pen || d.shop || d.tree || d.pet) return fail(`${d.n} kannst du nur verschieben.`); if (o.bed) return fail('Ernte das Beet zuerst.');
  S.items.splice(S.items.indexOf(o), 1); S.box[o.k] = (S.box[o.k]||0)+1; return true;
}
const landPrice = () => 800*(S.land.length-15)+Math.round(Math.pow(S.land.length-16, 2)*120);
const landLevel = () => 5+Math.floor((S.land.length-16)/2)*1;
const landFree = (px, py) => { if (px < 0 || py < 0 || px >= MAP/PARCEL || py >= MAP/PARCEL || S.land.includes(px+','+py)) return false; return [[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => S.land.includes((px+a)+','+(py+b))); };
function buyLand(px, py) { if (!landFree(px, py)) return false; if (S.lv < landLevel()) return fail(`Neues Land gibt es ab Stufe ${landLevel()}.`); if (!pay(landPrice())) return false; S.land.push(px+','+py); emit('land', {px, py}); return true; }

/* Blumenstand */
function newWish() {
  const fl = openFlowers(), goods = Object.keys(GOODS).filter(k => GOODS[k].p <= 900 && canMake(k));
  let k; if (goods.length && Math.random() < .22) k = pick(goods);
  else { const own = fl.filter(f => have(f)), pool = own.length && Math.random() < .5 ? own : fl.slice(-7); k = pick(pool); }
  const n = GOODS[k] ? rnd(1, GOODS[k].p > 300 ? 1 : 2) : rnd(1, S.lv < 3 ? 2 : S.lv < 8 ? 4 : 6);
  const lk = [0, 1, 2].filter(l => !S.stand.f.some(w => w.look%3 === l)); return {k, n, look:pick(lk.length ? lk : [0, 1, 2]), id:now()+Math.random()};
}
const wishPay = w => { const g = GOODS[w.k]; return {coins:Math.ceil(priceOf(w.k)*w.n*(g ? 1.8*starCoins(w.k) : 1.6)*(1+(g ? 0 : bonusOf(flv(w.k).l).coins)))+2, xp:Math.max(1, Math.round((g ? priceOf(w.k)/14 : PLANTS[w.k].xp*.6)*w.n))+1}; };
const canServe = () => S.stand.ok && S.stand.f.some(w => have(w.k) >= w.n);
function serve(i) {
  const w = S.stand.f[i]; if (!w) return false; if (have(w.k) < w.n) return fail(`Dir fehlt noch ${w.n-have(w.k)}× ${nameOf(w.k)}.`);
  const p = wishPay(w); add(w.k, -w.n); S.stand.f.splice(i, 1); S.stand.served++; S.stats.orders++; count('serve');
  if (!S.stand.next) S.stand.next = now()+15000; const o = all('stand')[0]; emit('serve', {w}); earn(p.coins, o); xp(p.xp, o);
  const g = STAND_GOALS[S.stand.rew]; if (g && S.stand.served >= g[0]) { S.stand.rew++; emit('gift', {t:'Danke von den Feen!', got:give(g[1])}); }
  return true;
}
const dismiss = i => { S.stand.f.splice(i, 1); S.stand.next = now()+30000; };
function give(r) {
  const got = []; if (r.coins) { S.coins += r.coins; got.push(['g_muenze', r.coins, 'Münzen']); } if (r.dust) { S.dust += r.dust; got.push(['g_staub', r.dust, 'Feenstaub']); }
  if (r.mat) for (let i = 0; i < r.mat; i++) { const m = pick(Object.keys(MATERIALS)); add(m, 1); const g = got.find(x => x[0] === 'g_'+m); g ? g[1]++ : got.push(['g_'+m, 1, nameOf(m)]); }
  if (r.legendary) { const o = LEGENDARIES.filter(l => !S.legend[l]); if (o.length) { const l = pick(o); S.legend[l] = now(); got.push(['p_'+l, 1, nameOf(l)]); } else { S.dust += 60; got.push(['g_staub', 60, 'Feenstaub']); } }
  if (r.mythic) { const o = MYTHICS.filter(l => !S.myth[l]); const l = pick(o.length ? o : MYTHICS); S.myth[l] = now(); got.push(['p_'+l, 1, nameOf(l)]); }
  return got;
}
function repair(k) {
  if (k === 'stand') { S.stand.ok = true; S.stand.f = S.tut < TUT_DONE ? [{k:'feengloeckchen',n:2,look:2,id:1}] : [newWish()]; S.stand.next = now()+8000; }
  if (k === 'markt') { if (S.lv < 5) return fail('Den Marktplatz kannst du ab Stufe 5 reparieren.'); S.market.ok = true; }
  emit('repair', {o:all(k)[0]}); xp(k === 'stand' ? 1 : 20, all(k)[0]); return true;
}

/* Marktplatz: Händlerfeen kaufen und verkaufen */
function rollMarket() {
  if (S.market.day === dayNo()) return; S.market.day = dayNo(); const f = openFlowers(), g = Object.keys(GOODS).filter(k => RECIPES[k] ? S.lv >= RECIPES[k].lv : Object.values(PENS).some(p => (p.out === k || p.bonus === k) && S.lv >= p.lv) || S.lv >= GOODS[k].lv).sort(() => Math.random()-.5);
  const pool = [...f.slice(-8), ...g.slice(-6)], out = []; while (out.length < 6 && pool.length) { const k = pool.splice(rnd(0, pool.length-1), 1)[0]; out.push({k, n:PLANTS[k] ? rnd(3, 8) : rnd(1, 3)}); }
  Object.keys(MATERIALS).forEach(k => out.push({k, n:2})); S.market.offers = out.map(o => ({...o, c:Math.ceil(priceOf(o.k)*1.5*(MATERIALS[o.k] ? 1+S.lv/15 : 1))}));
}
function buyOffer(i) { const o = S.market.offers[i]; if (!o || !o.n) return false; if (!MATERIALS[o.k] && !roomFor(1)) return fail(FULL); if (!pay(o.c)) return false; o.n--; add(o.k, 1); emit('bought', {k:o.k}); return true; }
function sellAt(k, n) { const i = S.market.slots.indexOf(null); if (i < 0) return fail('Alle Plätze sind belegt.'); if (n < 1 || have(k) < n) return false; add(k, -n); S.market.slots[i] = {k, n, c:Math.round(priceOf(k)*n), end:now()+rnd(40, 150)*1000}; emit('tap'); return true; }
function cash(i) { const m = S.market.slots[i]; if (!m || m.end > now()) return false; S.market.slots[i] = null; earn(m.c, all('markt')[0]); return true; }
const marketSlotCost = () => 8*(S.market.slots.length-2);
function marketSlot() { if (S.market.slots.length >= 8 || !payDust(marketSlotCost())) return false; S.market.slots.push(null); return true; }

/* Gehege */
function feedPen(o) {
  const d = PENS[o.k]; let n = 0; o.pen.forEach((t, i) => { if (!t && have(d.feed)) { add(d.feed, -1); o.pen[i] = now()+d.t*1000; n++; } });
  if (!n) return fail(o.pen.some(t => !t) ? `Dir fehlt ${nameOf(d.feed)}. Säe sie in ein Beet.` : 'Alle Tiere sind satt.'); emit('fed', {o, n}); return n;
}
function collectPen(o) {
  const d = PENS[o.k]; let n = 0, b = 0; for (let i = 0; i < o.pen.length; i++) if (o.pen[i] && o.pen[i] <= now()) { if (!roomFor(1)) { fail(FULL); break; } add(d.out, 1); o.pen[i] = 0; n++; if (d.bonus && Math.random() < .3) { add(d.bonus, 1); b++; } }
  if (n) { S.stats.collected += n; count('collect', n); emit('collect', {o, k:d.out, n, b, bk:d.bonus}); xp(n*Math.max(3, Math.round(GOODS[d.out].p/12)), o); } return n;
}
const penReady = o => o.pen && o.pen.some(t => t && t <= now()), penHungry = o => o.pen && o.pen.some(t => !t);
function buyAnimal(o) { if (o.pen.length >= MAX_ANIMALS) return false; if (!pay(animalPrice(o.k, o.pen.length))) return false; o.pen.push(0); emit('placed', {o}); return true; }

/* Werkstatt und Zucht */
const shopReady = o => o.shop && o.shop.q.some(j => j.end <= now());
function craft(o, r) {
  const R = RECIPES[r], q = o.shop.q; if (S.lv < R.lv) return fail(`Ab Stufe ${R.lv}.`); if (q.length >= o.shop.n) return fail('Alle Plätze sind belegt.');
  if (!needOk(R.in)) return fail('Dir fehlen noch Zutaten.'); for (const k in R.in) add(k, -R.in[k]);
  const st = Math.max(now(), ...q.map(j => j.end)); q.push({r, at:st, end:st+R.t*1000*(stars(o) >= 3 ? .85 : 1)}); emit('craft', {o}); return true;
}
function collectShop(o) {
  let n = 0, last; while (o.shop.q[0] && o.shop.q[0].end <= now()) { const j = o.shop.q[0];
    if (j.b) { o.shop.q.shift(); breedDone(j, o); n++; continue; }
    if (!roomFor(1)) { fail(FULL); break; } o.shop.q.shift(); add(j.r, 1); n++; last = j.r; S.stats.crafted++; count('craft'); xp(Math.round(RECIPES[j.r].xp*(stars(o) >= 2 ? 1.1 : 1)), o); starWork(o, j.r); }
  if (last) emit('collect', {o, k:last, n}); return n;
}
function speedShop(o) { const j = o.shop.q.find(j => j.end > now()); if (!j) return false; if (!payDust(speedCost(j.end))) return false; const d = j.end-now(); o.shop.q.forEach(x => { if (x.end > now()) { x.at -= d; x.end -= d; } }); emit('magic', {o}); return true; }
const shopSlotCost = o => o.k === 'gartenhaus' ? 50 : SLOT_DUST[o.shop.n];
function shopSlot(o) { if (o.shop.n >= (o.k === 'gartenhaus' ? 2 : 5) || !payDust(shopSlotCost(o))) return false; o.shop.n++; return true; }
function breed(o, a, b) {
  if (!a || !b || a === b) return fail('Wähle zwei verschiedene Blumen.'); if (o.shop.q.length >= o.shop.n) return fail('Der Zuchtplatz ist belegt.');
  if (have(a) < BREED.n || have(b) < BREED.n) return fail(`Du brauchst je ${BREED.n} Blumen.`); add(a, -BREED.n); add(b, -BREED.n);
  o.shop.q.push({b:[a, b], at:now(), end:now()+BREED.t*1000}); emit('craft', {o}); return true;
}
function breedDone(j, o) {
  const p = BREED.pairs.find(p => j.b.includes(p[1]) && j.b.includes(p[2])); let got;
  if (p && !S.legend[p[0]]) { S.legend[p[0]] = now(); got = [['p_'+p[0], 1, nameOf(p[0])]]; }
  else if (p) { add(p[0], 5); got = [['p_'+p[0], 5, nameOf(p[0])]]; }
  else got = give(pick([{coins:Math.round((priceOf(j.b[0])+priceOf(j.b[1]))*6)}, {dust:rnd(3, 8)}, {mat:2}]));
  xp(100, o); emit('gift', {t:p ? 'Eine legendäre Blume!' : 'Zucht abgeschlossen', got});
}

/* Kutsche, Aufgaben, Aurora, Lager, Haus */
function rollCoach(force) {
  if (S.lv < 12 || !force && S.coach.day === dayNo()) return; const f = openFlowers().slice(-12);
  S.coach = {day:dayNo(), gone:false, slots:Array.from({length:6}, () => ({k:f.splice(rnd(0, f.length-1), 1)[0], n:rnd(3, 8+Math.floor(S.lv/6))}))};
}
function loadCoach(i) {
  const s = S.coach.slots[i]; if (!s || s.ok) return false; if (have(s.k) < s.n) return fail(`Dir fehlen noch ${s.n-have(s.k)}× ${nameOf(s.k)}.`);
  add(s.k, -s.n); s.ok = 1; const o = all('kutsche')[0]; earn(Math.round(priceOf(s.k)*s.n*1.3), o); xp(Math.round(PLANTS[s.k].xp*s.n*.5), o);
  if (S.coach.slots.every(x => x.ok)) { S.coach.gone = true; emit('gift', {t:'Die Königin dankt dir!', got:give({mat:4+Math.floor(S.lv/10), dust:10})}); } return true;
}
const coachHere = () => S.lv >= 12 && !S.coach.gone;
function callCoach() { if (!payDust(15)) return false; rollCoach(true); return true; }
function rollDaily() {
  if (S.daily.day === dayNo() && S.daily.list.length) return; const ok = DAILY.filter(d => d[0] === 'craft' ? S.items.some(o => o.shop && o.k !== 'gartenhaus') : d[0] === 'collect' ? S.items.some(o => o.pen) : true);
  const tier = S.lv < 5 ? 0 : S.lv < 15 ? 1 : 2, list = [], pool = [...ok]; while (list.length < 3 && pool.length) { const d = pool.splice(rnd(0, pool.length-1), 1)[0]; list.push({t:d[0], n:d[2][tier], dust:3+tier*2, coins:40*(1+tier*4)}); }
  S.daily = {day:dayNo(), n:{}, done:[], list};
}
const dailyVal = d => Math.min(d.n, S.daily.n[d.t]||0), dailyReady = () => S.daily.list.filter((d, i) => !S.daily.done.includes(i) && dailyVal(d) >= d.n).length;
function claimDaily(i) { const d = S.daily.list[i]; if (!d || S.daily.done.includes(i) || dailyVal(d) < d.n) return false; S.daily.done.push(i); S.coins += d.coins; S.dust += d.dust; emit('reward'); return true; }
const storeNeed = () => S.store+1, storeMissing = () => Object.keys(MATERIALS).reduce((a, m) => a+Math.max(0, storeNeed()-have(m)), 0);
function upStore(dust) { const n = storeNeed(), miss = storeMissing(); if (miss && !dust) return fail('Dir fehlen noch Materialien.'); if (miss && !payDust(miss*5)) return false; for (const m in MATERIALS) add(m, -Math.min(n, have(m))); S.store++; emit('repair', {o:all('lager')[0]}); return true; }
const goalsMet = () => HOME_GOALS.filter(g => g[1](S) >= g[2]).length, homeStage = () => { const n = S.goals.length; let s = 0; HOME_STAGE.forEach((h, i) => { if (n >= h[0]) s = i; }); return s; };
function claimGoal(i) { const g = HOME_GOALS[i]; if (S.goals.includes(i) || g[1](S) < g[2]) return false; const a = homeStage(); S.goals.push(i); S.dust += 3+Math.floor(i/3)*2; S.coins += 50*(i+1); emit('reward'); if (homeStage() > a) emit('repair', {o:all('haus')[0]}); return true; }
const goalsOpen = () => HOME_GOALS.filter((g, i) => !S.goals.includes(i) && g[1](S) >= g[2]).length;
const found = () => [...FLOWERS, ...LEGENDARIES, ...MYTHICS].filter(f => S.stats.kinds[f] || PLANTS[f].kind !== 'flower' && unlocked(f)).length;
const collectOpen = () => COLLECT[S.collect] && found() >= COLLECT[S.collect][0];
function claimCollect() { const c = COLLECT[S.collect]; if (!collectOpen()) return false; S.collect++; S.coins += c[1]; S.dust += c[2]; emit('reward'); return true; }
function buyMythic(id) { if (S.myth[id] || !payDust(300)) return false; S.myth[id] = now(); emit('mythic', {id}); return true; }
function auroraSell(k) { const v = S.aurora.visit; if (!v) return false; const n = Math.min(have(k), 10); if (!n) return false; add(k, -n); earn(Math.round(priceOf(k)*n*2.5), all('haus')[0]); v.left--; if (v.left <= 0) S.aurora.visit = null; return true; }
function giveWings() { if (!S.wings.found || S.wings.given) return false; S.wings.found--; S.wings.given = true; emit('gift', {t:'Lumi kann wieder fliegen!', got:give({dust:50, mythic:1})}); return true; }
/* läuft jede halbe Sekunde */
let tickAt = 0;
function ruleTick() {
  const t = now();
  if (S.stand.ok && S.tut >= TUT_DONE) { if (!S.stand.next && S.stand.f.length < 3) S.stand.next = t+12000; let guard = 0; while (S.stand.next && S.stand.f.length < 3 && t >= S.stand.next && guard++ < 3) { S.stand.f.push(newWish()); S.stand.next = S.stand.f.length < 3 ? t+rnd(12, 25)*1000 : 0; } }
  rollMarket(); rollCoach(); rollDaily(); farmTick();
  if (tickAt && t-tickAt < 5000) S.aurora.ms += t-tickAt; tickAt = t;
  if (S.lv >= 5 && S.aurora.ms > 6e5) { S.aurora.ms = 0; if (!S.aurora.visit && Math.random() < .15) { S.aurora.visit = {left:3, end:t+10*6e4}; emit('aurora'); } }
  if (S.aurora.visit && S.aurora.visit.end < t) S.aurora.visit = null;
}
