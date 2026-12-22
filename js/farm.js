'use strict';
/* Bauernhof-Teil: Auftragstafel, Obst, Angelsee, Mine, Glücksrad, Haustiere, Helfer, Meistersterne, Erfolge und Truhen */

/* ---------- Daten ---------- */
Object.assign(TOOLS, {saege:{n:'Goldsäge',d:3}, hacke:{n:'Spitzhacke',d:4}, schaufel:{n:'Goldschaufel',d:7}, koeder:{n:'Federköder',d:2}});
const FRUITS = {
  beerenbusch:{n:'Zauberbeeren-Busch', out:'zauberbeere', t:2*60*MIN, lv:6, price:300, fp:1, w:112},
  apfelbaum:{n:'Regenbogen-Apfelbaum', out:'regenbogenapfel', t:3*60*MIN, lv:9, price:700, fp:2, w:220},
  kirschbaum:{n:'Sternkirschen-Baum', out:'sternkirsche', t:4*60*MIN, lv:13, price:1300, fp:2, w:220},
  pflaumenbaum:{n:'Mondpflaumen-Baum', out:'mondpflaume', t:5*60*MIN, lv:17, price:2100, fp:2, w:220}
};
const FRUIT_ROUNDS = 4, FRUIT_N = 3;
const FISH = [['goldfisch', 46, .3, 400], ['mondkarpfen', 28, .24, 1800], ['regenbogenforelle', 18, .19, 2600], ['seestern', 8, .15, 700]]; /* Name, Häufigkeit, Größe der grünen Zone, größtes Gewicht in Gramm */
const ORES = [['silbererz', 55], ['golderz', 30], ['amethyst', 15]];
const PETS = {
  katze:{n:'Mondkätzchen', eat:'goldfisch', lv:10, price:2500, w:66}, hund:{n:'Sternenwelpe', eat:'sternenei', lv:7, price:1200, w:68},
  fuchs:{n:'Blütenfuchs', eat:'zauberbeere', lv:12, price:4000, w:74}, drache:{n:'Babydrache', eat:'honig', lv:20, price:15000, w:80}
};
const PET_TIME = 6*60*MIN*1000;
[['zauberbeere','Zauberbeeren',45,6],['regenbogenapfel','Regenbogenapfel',80,9],['sternkirsche','Sternkirschen',130,13],['mondpflaume','Mondpflaume',190,17],
 ['goldfisch','Goldfisch',110,10],['mondkarpfen','Mondkarpfen',160,10],['regenbogenforelle','Regenbogen\u00adforelle',240,10],['seestern','Seestern',350,10],
 ['silbererz','Silbererz',90,16],['golderz','Golderz',160,16],['amethyst','Amethyst-Erz',240,16]].forEach(([k, n, p, lv]) => { GOODS[k] = {n, p, lv}; });
Object.assign(WORKSHOPS, {baeckerei:{n:'Feenbäckerei',lv:7,price:1200}, saftbar:{n:'Saftbar',lv:9,price:2500}, schmiede:{n:'Feenschmiede',lv:18,price:12000}});
[['feenbrot','baeckerei','Feenbrot',7,{sonnenhafer:3},5,45,5],
 ['beerenmuffin','baeckerei','Beeren-Muffin',8,{zauberbeere:2,sonnenhafer:2,sternenei:1},15,200,20],
 ['apfeltasche','baeckerei','Apfeltasche',10,{regenbogenapfel:2,sonnenhafer:2,honig:1},25,270,27],
 ['fischpastete','baeckerei','Fischpastete',11,{mondkarpfen:1,sonnenhafer:2,sternenei:1},40,310,31],
 ['kirschkuchen','baeckerei','Kirschkuchen',14,{sternkirsche:3,sonnenhafer:2,sternenei:1},45,600,60],
 ['beerensmoothie','saftbar','Beeren-Smoothie',9,{zauberbeere:4,honig:1},20,290,29],
 ['apfelsaft','saftbar','Apfelsaft',9,{regenbogenapfel:3},25,330,33],
 ['kirschlimo','saftbar','Kirsch-Limonade',13,{sternkirsche:3},30,520,52],
 ['obstsalat','saftbar','Feen-Obstsalat',14,{regenbogenapfel:1,sternkirsche:1,zauberbeere:2},35,420,42],
 ['pflaumenmus','saftbar','Pflaumenmus',17,{mondpflaume:3,honig:1},50,780,78],
 ['silberbarren','schmiede','Silberbarren',18,{silbererz:3},60,360,36],
 ['silberring','schmiede','Amethyst-Ring',19,{silberbarren:1,amethyst:1},50,780,78],
 ['goldbarren','schmiede','Goldbarren',20,{golderz:3},90,620,62],
 ['brosche','schmiede','Stern-Brosche',21,{goldbarren:1,seestern:1},100,1250,125],
 ['edelstein','schmiede','Amethyst-Juwel',22,{amethyst:2},80,630,63],
 ['halskette','schmiede','Feen-Halskette',22,{silberbarren:2,edelstein:1},120,1750,175],
 ['zauberspiegel','schmiede','Zauberspiegel',23,{silberbarren:2,goldbarren:1},140,1750,175],
 ['kroenchen','schmiede','Blütenkrönchen',24,{goldbarren:2,edelstein:1},180,2500,250]
].forEach(([id,w,n,lv,inp,m,p,xp]) => { RECIPES[id] = {id,w,n,lv,in:inp,t:m*MIN,p,xp}; GOODS[id] = {n,p}; });
for (const k of ['baeckerei', 'saftbar', 'schmiede']) ITEMS[k] = {n:WORKSHOPS[k].n, fp:3, cat:'werkstatt', price:WORKSHOPS[k].price, lv:WORKSHOPS[k].lv, shop:1};
for (const k in FRUITS) { const f = FRUITS[k]; ITEMS[k] = {n:f.n, fp:f.fp, cat:'obst', price:f.price, lv:f.lv, tree:1}; SIZE[k] = [f.w, f.fp > 1 ? 0 : 8]; }
for (const k in PETS) { const p = PETS[k]; ITEMS[k] = {n:p.n, fp:1, cat:'haustiere', price:p.price, lv:p.lv, pet:1, one:1}; SIZE[k] = [p.w, 20]; }
Object.assign(ITEMS, {tafel:{n:'Auftragstafel',fp:3,cat:'orte',price:0,lv:3,one:1,fix:1}, angelsee:{n:'Angelsee',fp:3,cat:'orte',price:2500,lv:10,one:1,fix:1}, mine:{n:'Kristallmine',fp:3,cat:'orte',price:8000,lv:16,one:1,fix:1}});
SHOP_TABS.splice(3, 0, ['obst','Obst','apfelbaum'], ['orte','Orte','angelsee'], ['haustiere','Haustiere','katze']);
const fruitOf = k => Object.keys(FRUITS).find(t => FRUITS[t].out === k), isFish = k => FISH.some(f => f[0] === k), isOre = k => ORES.some(o => o[0] === k);
const weighted = l => { let r = Math.random()*l.reduce((a, x) => a+x[1], 0); return l.find(x => (r -= x[1]) < 0) || l[0]; };

/* Kann der Spieler das gerade überhaupt herstellen? Danach richten sich Wünsche und Aufträge. */
function canMake(k, dep=0) {
  if (dep > 4) return false; if (PLANTS[k]) return unlocked(k); if (fruitOf(k)) return all(fruitOf(k)).some(o => o.tree.n > 0); if (isFish(k)) return all('angelsee').length > 0; if (isOre(k)) return all('mine').length > 0;
  if (RECIPES[k]) { const r = RECIPES[k]; return S.lv >= r.lv && all(r.w).length > 0 && Object.keys(r.in).every(i => canMake(i, dep+1)); } return S.items.some(o => o.pen && (PENS[o.k].out === k || PENS[o.k].bonus === k));
}

/* ---------- Meistersterne ---------- */
const STAR_H = [12, 50, 140], STAR_TXT = ['+10 % Münzen für diese Waren', '+10 % EP beim Abholen', '15 % schneller'];
const stars = o => o && o.shop ? STAR_H.filter(h => (o.shop.h||0) >= h*3600).length : 0;
const starCoins = k => RECIPES[k] && stars(all(RECIPES[k].w)[0]) >= 1 ? 1.1 : 1;
function starWork(o, r) { const a = stars(o); o.shop.h = (o.shop.h||0)+RECIPES[r].t; if (stars(o) > a) emit('gift', {t:`${ITEMS[o.k].n}: Meisterstern ${stars(o)}!`, got:[['g_medaille', 0, STAR_TXT[stars(o)-1]], ...give({dust:5*stars(o)})]}); }

/* ---------- Auftragstafel ---------- */
const boardSize = () => Math.min(9, 3+Math.floor((S.lv-3)/3)), CART_T = 20000;
function newOrder() {
  const fl = openFlowers().slice(-9), gd = Object.keys(GOODS).filter(k => canMake(k)), n = S.lv < 5 ? 1 : S.lv < 9 ? rnd(1, 2) : rnd(1, 3), it = [];
  for (let i = 0; i < n; i++) { const g = gd.length && Math.random() < .5, k = pick(g ? gd : fl); if (it.some(x => x.k === k)) continue; it.push({k, n:g ? rnd(1, GOODS[k].p > 800 ? 1 : GOODS[k].p > 200 ? 2 : 4) : rnd(2, S.lv < 6 ? 4 : 8)}); }
  const v = it.reduce((a, x) => a+priceOf(x.k)*x.n*starCoins(x.k), 0), x = it.reduce((a, q) => a+(PLANTS[q.k] ? PLANTS[q.k].xp*.6 : priceOf(q.k)/13)*q.n, 0);
  return {it, c:Math.round(v*(1.4+Math.random()*.4))+5, x:Math.max(2, Math.round(x)), b:S.lv >= 5 && Math.random() < .3 ? pick(S.lv < 10 ? ['saege'] : S.lv < 16 ? ['saege', 'koeder'] : ['saege', 'koeder', 'hacke', 'schaufel']) : null, who:rnd(0, 2)};
}
const orderOk = o => o && o.it && o.it.every(x => have(x.k) >= x.n), boardReady = () => all('tafel').length && !S.board.cart && S.board.o.some(orderOk);
function sendOrder(i) {
  const o = S.board.o[i]; if (!o || !o.it) return false; if (S.board.cart) return fail('Der Bote ist noch unterwegs.'); if (!orderOk(o)) return fail('Dir fehlen noch Waren für diesen Auftrag.');
  for (const x of o.it) add(x.k, -x.n); S.board.cart = {at:now(), end:now()+CART_T, c:o.c, x:o.x, b:o.b}; S.board.o[i] = {next:now()+20000}; S.stats.board = (S.stats.board||0)+1; count('board'); emit('craft', {o:all('tafel')[0]}); return true;
}
function dropOrder(i) { if (!S.board.o[i]?.it) return false; S.board.o[i] = {next:now()+10*6e4}; emit('tap'); return true; }
function boardTick(t) {
  if (S.lv < 3) return; const b = S.board; while (b.o.length < boardSize()) b.o.push(newOrder()); b.o.forEach((o, i) => { if (o.next && o.next <= t) b.o[i] = newOrder(); });
  if (b.cart && b.cart.end <= t) { const c = b.cart, o = all('tafel')[0]; b.cart = null; earn(c.c, o); xp(c.x, o); if (c.b) { add(c.b, 1); toast(`Der Bote bringt dir noch etwas mit: ${nameOf(c.b)}!`); } }
}

/* ---------- Obst ---------- */
const treeRipe = o => o.tree && o.tree.n > 0 && o.tree.end <= now(), treeDead = o => o.tree && o.tree.n <= 0;
function pickTree(o) {
  if (!treeRipe(o)) return false; const F = FRUITS[o.k]; if (!roomFor(FRUIT_N)) return fail(FULL); add(F.out, FRUIT_N); o.tree.n--; o.tree.end = now()+F.t*1000; S.stats.fruit = (S.stats.fruit||0)+FRUIT_N; count('fruit', FRUIT_N);
  emit('collect', {o, k:F.out, n:FRUIT_N}); xp(Math.round(GOODS[F.out].p*FRUIT_N/12), o); if (!o.tree.n) toast('Der Strauch ruht jetzt. Belebe ihn oder säge ihn ab.'.replace('Strauch', o.k === 'beerenbusch' ? 'Busch' : 'Baum')); return true;
}
const REVIVE = 6; function reviveTree(o) { if (!treeDead(o) || !payDust(REVIVE)) return false; o.tree = {n:FRUIT_ROUNDS, end:now()+FRUITS[o.k].t*1000}; emit('magic', {o}); return true; }
function sawTree(o) { if (!treeDead(o)) return false; if (!have('saege')) return fail('Dir fehlt eine Goldsäge.'); add('saege', -1); S.items.splice(S.items.indexOf(o), 1); emit('plant', {o}); xp(5+S.lv, null); return true; }
function speedTree(o) { if (treeRipe(o) || treeDead(o) || !payDust(speedCost(o.tree.end))) return false; o.tree.end = now(); emit('magic', {o}); return true; }
function buyTool(k) { if (!payDust(TOOLS[k].d)) return false; add(k, 1); emit('bought', {k}); return true; }

/* ---------- Angelsee und Mine ---------- */
const LURE_MAX = 5, LURE_T = 15*6e4;
function lureTick(t) { if (!all('angelsee').length) return; if (have('koeder') >= LURE_MAX) { S.lureAt = 0; return; } if (!S.lureAt) S.lureAt = t+LURE_T; while (t >= S.lureAt && have('koeder') < LURE_MAX) { add('koeder', 1); S.lureAt += LURE_T; } if (have('koeder') >= LURE_MAX) S.lureAt = 0; }
function catchFish(k) { const f = FISH.find(x => x[0] === k), g = Math.round(f[3]*(.2+.8*Math.pow(Math.random(), 1.6))), b = S.fish[k] = S.fish[k]||{n:0, g:0}, rec = g > b.g; b.n++; if (rec) b.g = g; add(k, 1); S.stats.fish = (S.stats.fish||0)+1; count('fish'); xp(Math.round(GOODS[k].p/8), all('angelsee')[0]); return {g, rec}; }
function dig(tool) {
  if (!have(tool)) return fail(`Dir fehlt eine ${nameOf(tool)}.`); const n = tool === 'schaufel' ? rnd(4, 6) : rnd(2, 3); if (!roomFor(n)) return fail(FULL); add(tool, -1); const got = {}; for (let i = 0; i < n; i++) { const k = weighted(ORES)[0]; got[k] = (got[k]||0)+1; }
  let e = 0; for (const k in got) { add(k, got[k]); e += GOODS[k].p*got[k]/10; } S.stats.ore = (S.stats.ore||0)+n; count('ore', n); emit('repair', {o:all('mine')[0]}); emit('gift', {t:'Es glitzert!', got:Object.entries(got).map(([k, v]) => ['g_'+k, v, nameOf(k)])}); xp(Math.round(e), all('mine')[0]); return true;
}

/* ---------- Glücksrad, Truhen, Haustiere, Helfer ---------- */
const WHEEL = () => [['g_muenze', 22, {coins:80*S.lv}], ['g_saege', 14, {tool:['saege', 1]}], ['g_staub', 16, {dust:6}], ['g_koeder', 14, {tool:['koeder', 3]}], ['g_feenkristall', 12, {mat:2}], ['g_hacke', 12, {tool:['hacke', 2]}], ['g_schaufel', 7, {tool:['schaufel', 1]}], ['i_krone', 3, {dust:40, coins:300*S.lv}]];
const spinFree = () => S.wheel.day !== dayNo(), SPIN_DUST = 8;
const giveMore = r => { const g = give(r); if (r.tool) { add(...r.tool); g.push(['g_'+r.tool[0], r.tool[1], nameOf(r.tool[0])]); } return g; };
function spin() { const free = spinFree(); if (!free && !payDust(SPIN_DUST)) return null; if (free) S.wheel.day = dayNo(); S.wheel.n++; const w = WHEEL(), h = weighted(w), i = w.indexOf(h); return {i, got:giveMore(h[2])}; }
function chestTick(t) { if (S.lv < 4 || S.chest) return; if (!S.chestAt) S.chestAt = t+rnd(20, 60)*6e4; if (t < S.chestAt) return; for (let i = 0; i < 60; i++) { const p = pick(S.land).split(',').map(Number), x = p[0]*PARCEL+rnd(0, 3), y = p[1]*PARCEL+rnd(0, 3); if (fits('stein', x, y)) { S.chest = {x, y}; S.chestAt = 0; toast('In deinem Garten ist eine Schatztruhe aufgetaucht!'); break; } } }
function openChest() { if (!S.chest) return false; S.chest = null; S.chestAt = now()+rnd(150, 300)*6e4; S.stats.chest = (S.stats.chest||0)+1; const r = pick([{coins:60*S.lv, dust:2}, {dust:rnd(4, 9)}, {mat:2}, {tool:['saege', 2]}, {coins:40*S.lv, tool:['koeder', 2]}, {tool:[S.lv < 16 ? 'saege' : 'hacke', 2]}]); emit('gift', {t:'Schatz gefunden!', got:giveMore(r)}); return true; }
const petHungry = o => (o.fed||0)+PET_TIME <= now();
function feedPet(o) { const k = PETS[o.k].eat; if (!petHungry(o)) return false; if (!have(k)) return fail(`${ITEMS[o.k].n} möchte ${nameOf(k)}.`); add(k, -1); o.fed = now(); S.stats.pet = (S.stats.pet||0)+1; count('pet'); emit('fed', {o}); xp(20+S.lv*6, o); return true; }
const PIP_LV = 8, PIP_DUST = 12, PIP_DAY = 864e5, PIP_T = 60*6e4, pipHere = () => S.pip.end > now();
const pipList = () => [...openFlowers(), ...Object.keys(GOODS).filter(k => GOODS[k].lv ? S.lv >= GOODS[k].lv : RECIPES[k] ? S.lv >= RECIPES[k].lv : Object.values(PENS).some(p => (p.out === k || p.bonus === k) && S.lv >= p.lv))];
function pipHire() { if (pipHere()) return false; if (S.pip.used && !payDust(PIP_DUST)) return false; S.pip.used = 1; S.pip.end = now()+PIP_DAY; S.pip.next = 0; emit('magic', {}); return true; }
const pipCost = (k, n) => Math.ceil(priceOf(k)*n*1.2);
function pipGet(k, n) { if (!pipHere() || !pipList().includes(k) || ![1, 3, 6].includes(n)) return false; if (S.pip.next > now()) return fail('Pip ruht sich noch aus.'); if (!roomFor(n)) return fail(FULL); if (!pay(pipCost(k, n))) return false; add(k, n); S.pip.next = now()+PIP_T; emit('bought', {k}); toast(`Pip hat dir ${n}× ${nameOf(k)} gebracht!`); return true; }

/* ---------- Erfolge ---------- */
const ERF = [['harvest','Ernte Blumen',s => s.stats.harvest,[100,1000,8000],'i_korb'],['orders','Erfülle Feenwünsche',s => s.stats.orders,[20,150,1000],'stand'],['board','Liefere Aufträge aus',s => s.stats.board,[10,80,500],'tafel'],['crafted','Stelle Waren her',s => s.stats.crafted,[15,120,800],'presse'],['collected','Sammle Tierprodukte',s => s.stats.collected,[25,200,1500],'huehnerstall'],['fruit','Pflücke Obst',s => s.stats.fruit,[12,120,900],'g_regenbogenapfel'],['fish','Fange Fische',s => s.stats.fish,[5,40,250],'g_goldfisch'],['ore','Finde Erze',s => s.stats.ore,[10,80,500],'g_golderz'],['pet','Füttere Haustiere',s => s.stats.pet,[3,25,150],'hund'],['chest','Öffne Schatztruhen',s => s.stats.chest,[2,15,80],'truhe'],['earned','Verdiene Münzen',s => s.stats.earned,[5000,100000,2000000],'g_muenze'],['land','Vergrößere deine Insel',s => s.land.length-16,[2,10,30],'ui_land']];
const ERF_DUST = [4, 12, 30], erfVal = e => e[2](S)||0, erfOpen = () => ERF.filter(e => { const i = S.erf[e[0]]||0; return i < 3 && erfVal(e) >= e[3][i]; }).length;
function claimErf(k) { const e = ERF.find(x => x[0] === k), i = S.erf[k]||0; if (!e || i > 2 || erfVal(e) < e[3][i]) return false; S.erf[k] = i+1; S.dust += ERF_DUST[i]; S.coins += 100*S.lv*(i+1); emit('reward'); return true; }

/* ---------- Anbindung ---------- */
/* Die Auftragstafel bekommt jeder geschenkt. Ohne freien Platz wartet sie im Shop. */
function giveBoard() { if (S.lv < 3 || tutOn() || all('tafel').length || S.box.tafel) return; const s = freeSpot('tafel', 17, 17); if (s) S.items.push(mk('tafel', s[0], s[1], S.nid++)); else S.box.tafel = 1; toast(s ? 'Neu in deinem Garten: die Auftragstafel!' : 'Neu: die Auftragstafel. Stell sie im Shop unter „Orte“ auf.'); }
function farmTick() { const t = now(); giveBoard(); boardTick(t); lureTick(t); if (!tutOn()) chestTick(t); }
on((t, d) => {
  if (t === 'harvest' && S.lv >= 6 && PLANTS[d.id].kind !== 'feed' && Math.random() < .03) { const k = pick(S.lv < 10 ? ['saege'] : S.lv < 16 ? ['saege', 'koeder'] : ['saege', 'hacke', 'hacke', 'schaufel', 'koeder']); add(k, 1); floatUp(d.o, 'g_'+k, '+1'); toast(`Gefunden: ${nameOf(k)}!`); }
  if (t === 'level' && [4, 8].includes(d.lv)) setTimeout(() => toast(d.lv === 4 ? 'Neu: das Glücksrad! Du findest es bei den Aufgaben.' : 'Neu: Pip, der fleißige Helfer, wartet am Feenhaus.'), 400);
});

/* Zeichnen */
const FRUIT_AT = [[-.25, .52], [.2, .6], [-.02, .74], [.27, .42], [-.06, .46]];
function petSpot(o, t) { const a = t/5200+o.id*1.7, r = mode === 'build' ? 0 : .95; return [Math.sin(a)*r, Math.cos(a*.73)*r, Math.cos(a)-Math.sin(a*.73)*.73*-1]; }
function drawFruit(o, b) { if (!treeRipe(o)) return; const i = art('g_'+FRUITS[o.k].out); if (!i) return; const s = b.w*(ITEMS[o.k].fp > 1 ? .16 : .24), k = s/Math.max(i.naturalWidth, i.naturalHeight), sw = Math.sin(performance.now()/700+o.x)*1.5; for (const [u, v] of FRUIT_AT) cx.drawImage(i, b.x+u*b.w-i.naturalWidth*k/2+sw, b.y-v*b.h-i.naturalHeight*k/2, i.naturalWidth*k, i.naturalHeight*k); }
/* Der Bote fliegt mit der Lieferung fort und kommt mit den Münzen zurück */
function drawCourier(t) { const c = S.board.cart, o = all('tafel')[0], i = art('f_post'); if (!c || !o || !i || home) return; const f = Math.min(1, (now()-c.at)/(c.end-c.at)), d = f < .5 ? f*2 : 2-f*2, [x, y] = center(o), e = d*d*(3-2*d); if (d > .97) return; sprite(i, x+e*1500, y-60-e*620+Math.sin(t/200)*8, 96, 1, f > .5); if (Math.random() < .3) spark(x+e*1500, y-90-e*620, 1); }
function farmSign(o) {
  const k = o.k; if (k === 'tafel') return boardReady() ? 'i_haken' : null; if (k === 'angelsee') return have('koeder') >= LURE_MAX ? 'g_koeder' : null; if (k === 'mine') return have('schaufel') ? 'g_schaufel' : have('hacke') ? 'g_hacke' : null; if (ITEMS[k].pet) return petHungry(o) && have(PETS[k].eat) ? 'g_'+PETS[k].eat : null; return null;
}
function farmTap(o) {
  if (o.tree) { if (treeRipe(o)) { pickTree(o); return save(), true; } openWin('tree', o); return true; } if (ITEMS[o.k].pet) { if (petHungry(o) && have(PETS[o.k].eat)) feedPet(o); else openWin('pet', o); return true; }
  if (['tafel', 'angelsee', 'mine'].includes(o.k)) { openWin(o.k, o); return true; } return false;
}
function farmGoal() {
  if (boardReady()) return {i:'tafel', t:'Ein Auftrag ist bereit', s:'Schick den Boten los', done:1, act:['open', 'tafel']}; if (S.lv >= 4 && spinFree()) return {i:'g_gluecksrad', t:'Dreh am Glücksrad!', s:'Einmal am Tag gratis', done:1, act:['wheel']};
  if (erfOpen()) return {i:'g_medaille', t:'Erfolg geschafft!', s:'Hol dir deinen Lohn', done:1, act:['erfolge']};
  for (const [k, tab] of [['beerenbusch', 'obst'], ['baeckerei', 'werkstatt'], ['saftbar', 'werkstatt'], ['angelsee', 'orte'], ['mine', 'orte'], ['schmiede', 'werkstatt']]) if (S.lv >= ITEMS[k].lv && !all(k).length && !S.box[k]) return {i:k, t:`Neu: ${ITEMS[k].n}`, s:`${num(Math.min(S.coins, costOf(k)))} / ${num(costOf(k))} Münzen`, act:['shop', tab], done:S.coins >= costOf(k)}; return null;
}

/* ---------- Fenster ---------- */
const toolBtn = k => btn('buytool', `${pic('g_'+k)}Kaufen ${dustp(TOOLS[k].d)}`, 'v', k, S.dust < TOOLS[k].d);
VIEW.tafel = { title:() => 'Auftragstafel', html:() => { const b = S.board, c = b.cart; return `<p class="sub" style="margin-bottom:6px">${c ? `Der Bote ist unterwegs und bringt gleich ${num(c.c)} Münzen. Noch ${time(c.end-now())}` : 'Hab alles im Lager, dann bringt der Bote es weg.'}</p><div class="orders">${b.o.map((o, i) => o.next ? `<div class="order wait">${pic('i_uhr')}<p>Neuer Auftrag in ${time(o.next-now())}</p>${btn('ordernow', 'Sofort '+dustp(1), 'v', i, S.dust < 1)}</div>` : `<div class="order ${orderOk(o) ? 'ok' : ''}"><button class="mini" data-act="orderdrop" data-arg="${i}">${pic('i_zu')}</button><div class="its">${o.it.map(x => `<span class="${have(x.k) < x.n ? 'miss' : ''}">${pic(artOf(x.k))}<b>${have(x.k)}/${x.n}</b></span>`).join('')}</div><div class="sum"><span>${coin(o.c)}</span><span>${pic('g_stern')}${o.x}</span>${o.b ? `<span>${pic('g_'+o.b)}</span>` : ''}</div>${btn('ordersend', 'Liefern', 'g', i, !!c || !orderOk(o))}</div>`).join('')}</div>`; } };
VIEW.tree = { small:1, title:o => ITEMS[o.k].n, html:o => { const F = FRUITS[o.k], d = treeDead(o), r = treeRipe(o); return `<div class="lead">${pic(d ? artName(o) : o.k)}<div><h3>${d ? 'Ganz erschöpft' : r ? 'Reif!' : 'Das Obst wächst'}</h3>${d ? `<p class="sub">Belebe die Pflanze mit Feenstaub, dann trägt sie wieder. Oder säge sie ab und mach Platz.</p>` : `${r ? '' : bar(F.t*1000-(o.tree.end-now()), F.t*1000, time(o.tree.end-now()))}<p class="sub" style="margin-top:5px">Bringt ${FRUIT_N}× ${nameOf(F.out)}. Noch ${o.tree.n}-mal ernten.</p>`}</div></div><div class="acts">${d ? btn('revive', 'Beleben '+dustp(REVIVE), 'v', '', S.dust < REVIVE)+btn('saw', `${pic('g_saege')}Absägen (${have('saege')})`, 'g', '', !have('saege'))+(have('saege') ? '' : toolBtn('saege')) : r ? '' : btn('treespeed', 'Fertig zaubern '+dustp(speedCost(o.tree.end)), 'v', '', S.dust < speedCost(o.tree.end))}</div>`; } };
VIEW.pet = { small:1, title:o => ITEMS[o.k].n, html:o => { const p = PETS[o.k], h = petHungry(o); return `<div class="lead">${pic(o.k)}<div><h3>${h ? 'Hat Hunger' : 'Ist glücklich!'}</h3><p class="sub">${h ? `Möchte ${nameOf(p.eat)} fressen. Du hast ${have(p.eat)}.` : `Hat wieder Hunger in ${time(o.fed+PET_TIME-now())}`} Fürs Füttern bekommst du ${20+S.lv*6} EP.</p></div></div><div class="acts">${h ? btn('petfeed', pic('g_'+p.eat)+'Füttern', 'g', '', !have(p.eat)) : ''}</div>`; } };
VIEW.angelsee = { title:() => 'Angelsee', tabs:() => [['a','Angeln','g_koeder'],['b','Fischbuch','g_goldfisch']], html:(o, tab) => tab === 'b' ? FISH.map(([k,,, max]) => { const f = S.fish[k]; return `<div class="line">${f ? pic('g_'+k) : pic('i_schloss')}<div class="g1"><b>${f ? nameOf(k) : 'Noch nicht gefangen'}</b><p>${f ? `${f.n}-mal gefangen · dein größter: ${num(f.g)} g` : 'Vielleicht beißt er beim nächsten Mal an.'}</p></div>${f && f.g > max*.8 ? pic('g_medaille') : ''}</div>`; }).join('')
  : `<div class="lead">${pic('angelsee')}<div><h3>${have('koeder')} Federköder</h3><p class="sub">Für jeden Versuch brauchst du einen Köder. Tippe dreimal im richtigen Moment, dann gehört der Fisch dir.</p>${S.lureAt ? `<p class="sub">Neuer Köder in ${time(S.lureAt-now())}</p>` : ''}<div class="acts">${btn('fish', 'Angeln', 'g', '', !have('koeder'))}${toolBtn('koeder')}</div></div></div>` };
VIEW.mine = { title:() => 'Kristallmine', html:() => `<div class="lead">${pic('mine')}<div><h3>Tief unten glitzert es</h3><p class="sub">Hier findest du Silber, Gold und Amethyst für die Feenschmiede. Werkzeug bekommst du aus Aufträgen, Truhen, vom Glücksrad und beim Ernten.</p></div></div><div style="height:8px"></div>`+[['hacke', '2 bis 3 Erze'], ['schaufel', '4 bis 6 Erze']].map(([k, t]) => `<div class="line">${pic('g_'+k)}<div class="g1"><b>${nameOf(k)}</b><p>${t} · du hast ${have(k)}</p></div>${toolBtn(k)}${btn('dig', 'Graben', 'g', k, !have(k))}</div>`).join('') };
VIEW.chest = { small:1, title:() => 'Schatztruhe', html:() => `<div class="lead">${pic('truhe')}<div><h3>Was da wohl drin ist?</h3><p class="sub">Alle paar Stunden taucht irgendwo in deinem Garten eine Truhe auf.</p></div></div><div class="acts">${btn('chest', 'Öffnen')}</div>` };
VIEW.pip = { title:() => 'Pip, der Helfer', html:() => { if (!pipHere()) return `<div class="lead">${pic('f_pip')}<div><h3>„Ich besorge dir, was du brauchst!“</h3><p class="sub">Pip hilft dir einen Tag lang. Jede Stunde bringt er dir eine Ware deiner Wahl.</p><div class="acts">${S.pip.used ? btn('piphire', 'Für einen Tag '+dustp(PIP_DUST), 'v', '', S.dust < PIP_DUST) : btn('piphire', 'Erster Tag gratis!')}</div></div></div>`;
  if (S.pip.next > now()) return `<div class="lead">${pic('f_pip')}<div><h3>Pip ruht sich aus</h3>${bar(PIP_T-(S.pip.next-now()), PIP_T, time(S.pip.next-now()))}<p class="sub" style="margin-top:5px">Danach geht er wieder für dich los. Er bleibt noch ${time(S.pip.end-now())}</p></div></div>`;
  if (win.pk) return `<div class="lead">${pic(artOf(win.pk))}<div><h3>${nameOf(win.pk)}</h3><p class="sub">Wie viele soll Pip bringen?</p></div></div><div class="acts">${[1, 3, 6].map(n => btn('pipget', `${n}× ${coin(pipCost(win.pk, n))}`, 'g', n, S.coins < pipCost(win.pk, n) || !roomFor(n))).join('')}${btn('pippick', 'Zurück', 'p')}</div>`;
  return `<p class="sub" style="margin-bottom:6px">Was soll Pip dir bringen? Er bleibt noch ${time(S.pip.end-now())}</p><div class="grid">${pipList().reverse().map(k => `<button class="card" data-act="pippick" data-arg="${k}">${pic(artOf(k))}${nameOf(k)}<small>${coin(pipCost(k, 1))}</small></button>`).join('')}</div>`; } };
const wheelHtml = () => `<div class="wheel"><div class="disc">${WHEEL().map((w, i) => `<span style="transform:rotate(${i*45}deg)">${pic(w[0])}</span>`).join('')}</div>${pic('i_hand', 'point')}</div>`;
const oldDaily = VIEW.daily; VIEW.daily = { title:() => 'Aufgaben', tabs:() => [['a','Heute','i_liste',dailyReady() > 0],...(S.lv >= 4 ? [['r','Glücksrad','g_gluecksrad',spinFree()]] : []),['e','Erfolge','g_medaille',erfOpen() > 0]], html:(a, tab) => tab === 'r' ? `<div class="lead">${wheelHtml()}<div><h3>Dein Glücksrad</h3><p class="sub">Einmal am Tag drehst du gratis. Die Krone ist der Hauptgewinn!</p><div class="acts">${spinFree() ? btn('spin', 'Gratis drehen') : btn('spin', 'Noch mal '+dustp(SPIN_DUST), 'v', '', S.dust < SPIN_DUST)}</div></div></div>`
  : tab === 'e' ? ERF.map(e => { const i = S.erf[e[0]]||0, v = erfVal(e), d = i > 2; return `<div class="line">${pic(e[4])}<div class="g1"><b>${e[1]} <span class="stars">${[0, 1, 2].map(j => `<i class="${j < i ? 'on' : ''}">★</i>`).join('')}</span></b>${bar(v, e[3][Math.min(2, i)])}</div>${d ? pic('i_haken') : btn('erf', dustp(ERF_DUST[i]), 'g', e[0], v < e[3][i])}</div>`; }).join('') : oldDaily.html() };
const oldWork = VIEW.work; VIEW.work = {...oldWork, html:o => { const n = stars(o), h = (o.shop.h||0)/3600; return oldWork.html(o)+`<div class="line">${pic('g_medaille')}<div class="g1"><b>Meistersterne <span class="stars">${[0, 1, 2].map(j => `<i class="${j < n ? 'on' : ''}">★</i>`).join('')}</span></b>${n < 3 ? `<p>Nächster Stern: ${STAR_TXT[n]}</p>${bar(h, STAR_H[n], `${num(h)} von ${STAR_H[n]} Std. gearbeitet`)}` : '<p>Diese Werkstatt hat alle Sterne!</p>'}</div></div>`; } };
const oldBag = VIEW.bag; VIEW.bag = {...oldBag, tabs:() => [...oldBag.tabs(), ['tool','Werkzeug','g_saege']], html:(a, tab) => tab !== 'tool' ? oldBag.html(a, tab) : [['saege', 'Damit sägst du erschöpfte Obstbäume ab.'], ['koeder', 'Damit angelst du im Angelsee.'], ['hacke', 'Damit gräbst du 2 bis 3 Erze aus.'], ['schaufel', 'Damit gräbst du 4 bis 6 Erze aus.']].map(([k, t]) => `<div class="line">${pic('g_'+k)}<div class="g1"><b>${have(k)}× ${nameOf(k)}</b><p>${t}</p></div>${toolBtn(k)}</div>`).join('') };

/* ---------- Kleine Spiele: Glücksrad und Angeln ---------- */
let game = null; const gameEl = () => $('#game'), endGame = () => { game = null; gameEl().hidden = true; refresh(); };
function playWheel() {
  const r = spin(); if (!r) return; save(); const g = gameEl(); game = {t:'wheel'}; g.innerHTML = `<div class="gbox">${wheelHtml()}</div>`; g.hidden = false; const d = g.querySelector('.disc'); snd('magic');
  const end = 360*6-r.i*45; let done = false; const fin = () => { if (done) return; done = true; endGame(); emit('gift', {t:r.i === 7 ? 'Hauptgewinn!' : 'Gewonnen!', got:r.got}); }; d.animate([{transform:'rotate(0deg)'}, {transform:`rotate(${end}deg)`}], {duration:3800, easing:'cubic-bezier(.12,.7,.1,1)', fill:'forwards'}); setTimeout(fin, 4500);
}
function playFish() {
  if (game) return; if (!have('koeder')) return fail('Dir fehlt ein Köder.'); if (!roomFor(1)) return fail(FULL); add('koeder', -1); save(); const f = weighted(FISH); game = {t:'fish', k:f[0], zone:f[2], at:.5, hit:0, miss:0, t0:performance.now(), sp:1000+rnd(-150, 150)}; newZone();
  const g = gameEl(); g.innerHTML = `<div class="gbox"><h1>Es hat etwas angebissen!</h1><p>Tippe, wenn der Stern im grünen Feld ist.</p><div class="pond"><div class="fsh">${pic('g_'+f[0])}</div></div><div class="track"><i></i><b>${pic('g_stern')}</b></div><div class="lives"></div>${btn('fishpull', 'Ziehen!')}</div>`; g.hidden = false; drawFish(); requestAnimationFrame(fishFrame);
}
const newZone = () => { game.zx = .06+Math.random()*(.88-game.zone); };
function fishPos() { const q = ((performance.now()-game.t0)/game.sp)%2; return q < 1 ? q : 2-q; }
function drawFish() { const g = gameEl(), i = g.querySelector('.track i'); i.style.left = game.zx*100+'%'; i.style.width = game.zone*100+'%'; g.querySelector('.lives').innerHTML = [0, 1, 2].map(j => `<span class="${j < game.hit ? 'on' : ''}">${pic('i_haken')}</span>`).join('')+'<em></em>'+[0, 1, 2].map(j => `<span class="${j >= game.miss ? 'on' : ''}">${pic('i_herz')}</span>`).join(''); g.querySelector('.fsh').style.left = 14+game.hit*24+'%'; }
function fishFrame() { if (!game || game.t !== 'fish') return; const b = gameEl().querySelector('.track b'); if (b) b.style.left = fishPos()*100+'%'; requestAnimationFrame(fishFrame); }
function fishPull() {
  if (!game || game.t !== 'fish') return; const p = fishPos(), ok = p >= game.zx-.015 && p <= game.zx+game.zone+.015; if (ok) { game.hit++; snd('harvest'); } else { game.miss++; snd('no'); }
  if (game.hit >= 3) { const k = game.k, r = catchFish(k); save(); endGame(); emit('gift', {t:r.rec ? 'Neuer Rekord!' : 'Gefangen!', got:[['g_'+k, 1, `${nameOf(k)}, ${num(r.g)} g`]]}); return; }
  if (game.miss >= 3) { endGame(); toast('Schade, der Fisch ist entwischt.'); return; } game.sp *= .88; game.t0 = performance.now()-p*game.sp; if (ok) newZone(); drawFish();
}

/* ---------- Knöpfe ---------- */
Object.assign(ACT, {
  ordersend:i => { if (sendOrder(+i)) closeWin(); }, orderdrop:i => dropOrder(+i), ordernow:i => { if (S.board.o[i]?.next && payDust(1)) S.board.o[i] = newOrder(); }, revive:() => { if (reviveTree(win.arg)) closeWin(); }, saw:() => { if (sawTree(win.arg)) closeWin(); }, treespeed:() => { if (speedTree(win.arg)) closeWin(); }, buytool:buyTool,
  petfeed:() => { if (feedPet(win.arg)) closeWin(); }, dig:k => dig(k), chest:() => { closeWin(); openChest(); }, piphire:pipHire, pippick:k => { win.pk = k||null; $('#wbody').scrollTop = 0; }, pipget:n => { if (pipGet(win.pk, +n)) win.pk = null; }, erf:claimErf, spin:playWheel, fish:playFish, fishpull:fishPull,
  wheel:() => openWin('daily', 0, 'r'), erfolge:() => openWin('daily', 0, 'e')
});
