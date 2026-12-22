'use strict';
/* Online: Freunde, Feenzirkel, Wettbewerb und Handel. Ohne Internet läuft das Spiel ganz normal weiter. */
const NET = {url:'https://vjxkcxxblpjbjyxwttom.supabase.co', key:'sb_publishable_8OEHKdjyBgc6VxvjkrMg_A_rzZAjou8'}, NET_KEY = 'justfairy-konto';
let net = null, home = null, visit = null, soc = {}, players = null, busy = 0, lastGarden = '', lastLvSent = 0, syncing = false;
try { net = JSON.parse(localStorage.getItem(NET_KEY)); } catch (e) {}
const keepNet = () => { try { net ? localStorage.setItem(NET_KEY, JSON.stringify(net)) : localStorage.removeItem(NET_KEY); } catch (e) {} };
const esc = s => String(s).replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');
const newToken = () => [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
const newRef = () => { const h = newToken(); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };
class NetError extends Error {}
/* NetError = der Server hat Nein gesagt. Jeder andere Fehler = keine Verbindung. */
async function call(op, args={}, token=net?.token) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try {
    const r = await fetch(NET.url+'/rest/v1/rpc/jf', {method:'POST', signal:c.signal, headers:{apikey:NET.key, 'Content-Type':'application/json'}, body:JSON.stringify({p_op:op, p_token:token, p_args:args})}), d = await r.json();
    if (r.ok) return d;
    if (d.code === 'P0001') { if (d.message === 'NOACCOUNT') { net = null; keepNet(); soc = {}; throw new NetError('Melde dich bitte neu an.'); } throw new NetError(d.message); }
    if (r.status >= 400 && r.status < 500) throw new NetError('Das hat nicht geklappt.'); throw new Error('server');
  } finally { clearTimeout(t); }
}
const noNet = e => fail(e instanceof NetError ? e.message : 'Keine Verbindung. Dafür brauchst du Internet.');
async function ask(op, args, then) { if (busy) return; busy = 1; document.activeElement?.blur?.(); try { const d = await call(op, args); then && await then(d); } catch (e) { noNet(e); } finally { busy = 0; refresh(); } }

/* ---------- Abgleich mit dem Server ---------- */
const gardenData = () => ({h:homeStage(), s:S.stand.ok ? 1 : 0, m:S.market.ok ? 1 : 0, l:S.land, i:S.items.slice(0, 700).map(o => o.bed ? [o.k, o.x, o.y, o.flip ? 1 : 0, o.id, o.bed.p, Math.round(o.bed.at), Math.round(o.bed.end)] : o.pen ? [o.k, o.x, o.y, o.flip ? 1 : 0, o.id, o.pen.length] : [o.k, o.x, o.y, o.flip ? 1 : 0, o.id])});
async function sync() {
  if (!net || home || syncing || S.tut < TUT_DONE) return; syncing = true;
  try {
    const g = gardenData(), gs = JSON.stringify(g), a = {lv:S.lv, ack:S.net.ack}; if (gs !== lastGarden) a.garden = g; const sent = S.net.ack.slice(), lv = S.lv;
    const d = await call('sync', a); lastGarden = gs; lastLvSent = lv; net.name = d.name; net.code = d.code; net.asks = d.asks; net.circle = d.circle; keepNet();
    if (home) return; S.net.ack = S.net.ack.filter(i => !sent.includes(i)); takeInbox(d.inbox); await flushOffers(); save();
  } catch (e) { if (e instanceof NetError && !net) toast(e.message); } finally { syncing = false; if (!home) refresh(); }
}
/* Jede Sendung hat eine Nummer und wird genau einmal ausgepackt */
function takeInbox(list) {
  let gifts = {}; for (const m of list) {
    if (S.net.got.includes(m.id)) { if (!S.net.ack.includes(m.id)) S.net.ack.push(m.id); continue; } const d = m.d, n = +d.n||0, c = +d.c||0;
    if (d.k && !PLANTS[d.k] && !GOODS[d.k]) continue;
    if (d.t === 'pick') { add(d.k, n); count('pick', n); }
    else if (d.t === 'gift') { add(d.k, n); gifts[d.from] = (gifts[d.from]||0)+n; }
    else if (d.t === 'back') { add(d.k, n); toast(`${n}× ${nameOf(d.k)} ist zurück im Lager.`); }
    else if (d.t === 'buy') { add(d.k, n); S.coins = Math.max(0, S.coins-c); emit('bought', {k:d.k}); toast(`${n}× ${nameOf(d.k)} gekauft!`); }
    else if (d.t === 'sold') { earn(c, all('markt')[0]); toast(`${d.from} hat ${n}× ${nameOf(d.k)} gekauft!`); }
    else if (d.t === 'contest') { const got = [['i_krone', d.cc, 'Zirkelmünzen'], ...give({dust:d.dust, mat:d.mat})]; S.net.cc += d.cc; emit('gift', {t:d.top ? 'Du warst die Nummer 1!' : 'Wettbewerb geschafft!', got}); }
    S.net.got.push(m.id); S.net.ack.push(m.id);
  }
  S.net.got = S.net.got.slice(-400); for (const f in gifts) toast(`${f} war zu Besuch und hat dir ${gifts[f] > 1 ? gifts[f]+' Blumen' : 'eine Blume'} gepflückt.`); if (list.length) { save(); setTimeout(sync, 1500); }
}
/* Angebote: Ware geht sofort aus dem Lager und kommt zurück, wenn der Server ablehnt */
async function flushOffers() {
  for (const o of [...S.net.pend]) { try { players = await call('offer', o); } catch (e) { if (!(e instanceof NetError)) return; add(o.k, o.n); toast(e.message); } S.net.pend = S.net.pend.filter(x => x.ref !== o.ref); save(); }
}

/* ---------- Besuch: der fremde Garten liegt so lange an der Stelle des eigenen ---------- */
function visitState(d) {
  const g = d.garden||{}, s = freshState(), int = v => Number.isFinite(+v) ? Math.floor(+v) : 0; s.tut = TUT_DONE; s.lv = int(d.lv)||1; s.night = home.night; s.mute = home.mute; s.goals = Array(HOME_STAGE[Math.min(2, int(g.h))][0]).fill(-1); s.stand.ok = !!g.s; s.market.ok = !!g.m;
  s.land = (Array.isArray(g.l) ? g.l : []).filter(p => /^[0-7],[0-7]$/.test(p)); if (!s.land.length) s.land = freshState().land;
  s.items = (Array.isArray(g.i) ? g.i : []).slice(0, 700).filter(a => Array.isArray(a) && Object.hasOwn(ITEMS, a[0]) && a[1] >= 0 && a[1] < MAP && a[2] >= 0 && a[2] < MAP).map(a => { const o = mk(a[0], int(a[1]), int(a[2]), int(a[4])); if (a[3]) o.flip = 1; if (o.pen) o.pen = Array(Math.max(1, Math.min(MAX_ANIMALS, int(a[5])))).fill(1); if (isBed(o) && Object.hasOwn(PLANTS, a[5]) && !d.picked.includes(o.id)) o.bed = {p:a[5], at:int(a[6]), end:Math.max(int(a[6])+1, int(a[7]))}; return o; });
  for (const k of ['stand', 'haus', 'markt', 'lager', 'kutsche']) if (!s.items.some(o => o.k === k)) s.items.push(freshState().items.find(o => o.k === k)); return s;
}
function goVisit(id) {
  ask('visit', {id}, d => { closeWin(); save(); home = S; visit = {id, name:d.name, lv:d.lv, n:d.picked.length}; S = visitState(d); ghost = null; mode = 'play'; document.body.classList.add('visiting'); const [x, y] = center(all('haus')[0]); glide = null; cam.x = x; cam.y = y+120; cam.z = .6; clampCam(); visitBar(); snd('magic'); });
}
function goHome() { if (!home) return; S = home; home = null; visit = null; document.body.classList.remove('visiting'); $('#visit').hidden = true; const [x, y] = center(all('haus')[0]); cam.x = x; cam.y = y+100; cam.z = .72; clampCam(); refresh(); sync(); }
function visitBar() { const b = beds().filter(bloomed).length; $('#visit').hidden = false; $('#visit').innerHTML = `<div class="vname">${pic('i_herz')}<span>Garten von ${esc(visit.name)}<small>${visit.n >= 10 ? 'Heute hast du hier genug gepflückt' : b ? `Tippe auf Blumen, um sie zu pflücken (${visit.n} von 10)` : 'Gerade blüht hier nichts zum Pflücken'}</small></span></div>${btn('gohome', 'Nach Hause')}`; }
function visitTap(h) {
  const o = h.o; if (!o) return; squash(o); if (!isBed(o)) return snd('tap'); if (!o.bed) return; if (!bloomed(o)) return toast('Diese Blume wächst noch.'); if (PLANTS[o.bed.p].kind === 'feed') return toast('Das ist Futter für die Tiere.');
  ask('pick', {id:visit.id, bed:o.id}, d => { if (!home) return; const p = o.bed?.p; if (!p) return; o.bed = null; visit.n = d.picked.length; const [x, y] = center(o); spark(x, y-30, 14); floatUp(o, 'p_'+p, '+1', -26); snd('harvest'); visitBar(); });
}

/* ---------- Zirkelbeete ---------- */
const CB = {beds:n => 20*n, cap:l => 10*(l+1), fast:l => 12*(l+1)}, cbCap = () => 4+2*S.net.cap;
const cbTime = k => PLANTS[k].t*2000*(1-.15*S.net.fast), cbCount = b => b.k ? Math.min(cbCap(), Math.floor((now()-b.at)/cbTime(b.k))) : 0;
function payCc(n) { if (S.net.cc < n) return fail(`Dir fehlen noch ${n-S.net.cc} Zirkelmünzen.`); S.net.cc -= n; emit('magic', {}); return true; }

/* ---------- Fenster ---------- */
const ROLES = ['Mitglied', 'Gartenmeister', 'Schatzmeister', 'Hofmeister', 'Vizeleitung', 'Leitung'], EMBLEMS = ['p_perlenrose', 'p_feengloeckchen', 'p_wolkentulpe', 'p_silberorchidee', 'p_kristalllotus', 'p_sternenmohn', 'p_aetheria', 'p_solaris', 'kristall', 'pilze'];
const TASKS = {harvest:n => [`Ernte ${n} Blumen`, 'i_korb'], plant:n => [`Säe ${n} Beete ein`, 'g_saat'], serve:n => [`Erfülle ${n} Feenwünsche`, 'stand'], earn:n => [`Verdiene ${num(n)} Münzen`, 'g_muenze'], craft:n => [`Stelle ${n} Waren her`, 'presse'], collect:n => [`Sammle ${n} Tierprodukte`, 'huehnerstall'], pick:n => [`Pflücke ${n} Blumen bei Freunden`, 'i_herz']};
const cc = n => pic('i_krone')+num(n), emblem = i => pic(EMBLEMS[i]||EMBLEMS[0]), dotOn = p => p.on ? '<i class="on"></i>' : '';
const taskVal = t => Math.max(0, (S.tot[t.t]||0)-(S.net.base[t.id] ?? (S.tot[t.t]||0)));
function gotCircle(d) { soc.circle = d; net.circle = d.id||null; keepNet(); if (d.contest) { const b = {}; for (const t of d.contest.tasks) if (t.ready <= now()) b[t.id] = S.net.base[t.id] ?? (S.tot[t.t]||0); if (!d.contest.pause) S.net.base = b; } }
let socAt = 0; async function loadSoc() { if (!net || busy) return; socAt = now(); const t = win?.tab, m = win?.v === 'markt'; try { if (m) players = await call('market'); else if (t === 'f') soc.friends = await call('friends'); else gotCircle(await call('circle')); soc.err = 0; } catch (e) { soc.err = 1; } if (win) refresh(); }
const waiting = () => `<div class="lead">${pic(soc.err ? 'wolke' : 'i_uhr')}<div><h3>${soc.err ? 'Keine Verbindung' : 'Einen Moment …'}</h3><p class="sub">${soc.err ? 'Dafür brauchst du Internet. Dein Garten läuft trotzdem weiter.' : 'Die Feenpost ist unterwegs.'}</p></div></div>`;
const joinHtml = () => `<div class="lead">${pic('f_tilia')}<div><h3>Wie heißt dein Garten?</h3><p class="sub">Andere Spieler sehen diesen Namen, deine Stufe und deinen Garten. Denk dir einen Namen aus und nimm nicht deinen echten.</p><div class="ask"><input id="inname" maxlength="16" autocomplete="off" placeholder="Zum Beispiel Rosenfee">${btn('netjoin', 'Los geht’s')}</div></div></div>`;
const who = (p, x) => `<div class="g1"><b>${dotOn(p)}${esc(p.name)}</b><p>Stufe ${+p.lv}${x||''}</p></div>`;
VIEW.social = { title:() => 'Freunde und Zirkel', tabs:() => net ? [['f','Freunde','i_herz'],['z','Zirkel','i_krone'],['w','Wettbewerb','g_stern'],['b','Zirkelbeete','beet_gold']] : [], html:(a, tab) => { if (!net) return joinHtml(); return tab === 'f' ? friendsHtml() : tab === 'z' ? circleHtml() : tab === 'w' ? contestHtml() : cbHtml(); } };
function friendsHtml() {
  const f = soc.friends; if (!f) return waiting(); const sure = win.sure;
  return `<div class="line">${pic('i_album')}<div class="g1"><b>${esc(f.name)}</b><p>Dein Freundescode: <strong class="code">${esc(f.code)}</strong></p></div>${btn('copycode', 'Kopieren', 'p')}</div><div class="line">${pic('i_plus')}<div class="g1 ask"><input id="incode" maxlength="12" autocomplete="off" autocapitalize="characters" placeholder="Code eingeben">${btn('fadd', 'Hinzufügen')}</div></div>`+
    f.in.map(p => `<div class="line hot">${pic('i_herz')}${who(p, ' · möchte dein Freund sein')}${btn('fyes', 'Ja', 'g', p.id)}${btn('fdel', 'Nein', 'p', p.id)}</div>`).join('')+
    f.list.map(p => `<div class="line">${pic('f_elf')}${who(p, p.picked < 10 ? ` · noch ${10-p.picked} Blumen pflückbar` : ' · heute genug gepflückt')}${sure === p.id ? btn('sureno', 'Behalten', 'g')+btn('fdel', 'Entfernen', 'p', p.id) : btn('visit', 'Besuchen', 'g', p.id)+`<button class="mini" data-act="sureid" data-arg="${esc(p.id)}">${pic('i_zu')}</button>`}</div>`).join('')+
    f.out.map(p => `<div class="line">${pic('i_uhr')}${who(p, ' · Anfrage verschickt')}${btn('fdel', 'Zurückziehen', 'p', p.id)}</div>`).join('')+(f.list.length+f.in.length+f.out.length ? '' : '<p class="sub mid">Gib einem Freund deinen Code oder tippe seinen ein. Dann könnt ihr euch besuchen und Blumen pflücken.</p>');
}
function circleHtml() {
  const c = soc.circle; if (!c) return waiting();
  if (!c.id) return win.mk ? `<h3 class="mid">Neuer Feenzirkel</h3><div class="ems">${EMBLEMS.map((e, i) => `<button class="card ${(win.em||0) === i ? 'on' : ''}" data-act="cemblem" data-arg="${i}">${pic(e)}</button>`).join('')}</div><div class="ask"><input id="incircle" maxlength="16" autocomplete="off" placeholder="Name des Zirkels">${btn('cnew', 'Gründen')}${btn('cmk', 'Zurück', 'p')}</div>`
    : `<div class="lead">${pic('i_krone')}<div><h3>Gemeinsam blüht es schöner</h3><p class="sub">Im Feenzirkel macht ihr bei Wettbewerben mit und bekommt besondere Beete. Bis zu 20 Feen passen hinein.</p><div class="acts">${btn('cmk', 'Zirkel gründen')}</div></div></div><div style="height:8px"></div>`+c.list.map(x => `<div class="line">${emblem(x.emblem)}<div class="g1"><b>${esc(x.name)}</b><p>${x.n} von 20 Feen</p></div>${x.asked ? btn('x', 'Angefragt', 'g', '', true) : btn('cjoin', x.open ? 'Beitreten' : 'Anfragen', 'g', x.id)}</div>`).join('');
  const boss = c.role >= 4, king = c.role === 5;
  return `<div class="line">${emblem(c.emblem)}<div class="g1"><b>${esc(c.name)}</b><p>${c.members.length} von 20 Feen · ${c.open ? 'Alle dürfen beitreten' : 'Nur mit Anfrage'}</p></div>${king ? btn('copen', c.open ? 'Schließen' : 'Öffnen', 'p') : ''}</div>`+
    c.asks.map(p => `<div class="line hot">${pic('i_herz')}${who(p, ' · möchte beitreten')}${btn('cyes', 'Ja', 'g', p.id)}${btn('cno', 'Nein', 'p', p.id)}</div>`).join('')+
    c.members.map((p, i) => { const me = p.id === c.me, can = !me && boss && p.role < c.role, open = win.mem === p.id; return `<div class="line ${me ? 'me' : ''}">${pic(p.role === 5 ? 'i_krone' : 'f_elf')}${who(p, ` · ${ROLES[p.role]} · ${p.pts} Punkte`)}${me ? '' : btn('visit', 'Besuchen', 'g', p.id)}${can ? `<button class="mini" data-act="cmem" data-arg="${esc(p.id)}">${pic(open ? 'i_zu' : 'i_zahnrad')}</button>` : ''}</div>${open && can ? `<div class="acts tight">${king ? ROLES.map((r, j) => j === p.role ? '' : `<button class="tab" data-act="crole" data-arg="${j}">${j === 5 ? 'Leitung abgeben' : r}</button>`).join('') : ''}<button class="tab bad" data-act="ckick">Rauswerfen</button></div>` : ''}`; }).join('')+
    `<div class="acts">${win.sure === 'leave' ? btn('sureno', 'Bleiben', 'g')+btn('cleave', 'Ja, verlassen', 'p') : win.sure === 'end' ? btn('sureno', 'Behalten', 'g')+btn('cend', 'Ja, auflösen', 'p') : btn('sureid', 'Zirkel verlassen', 'p', 'leave')+(king ? btn('sureid', 'Zirkel auflösen', 'p', 'end') : '')}</div>`;
}
const longTime = ms => ms > 1728e5 ? Math.floor(ms/864e5)+' Tage' : time(ms);
function contestHtml() {
  const c = soc.circle; if (!c) return waiting(); if (!c.id) return `<div class="lead">${pic('g_stern')}<div><h3>Der große Zirkelwettbewerb</h3><p class="sub">Tritt zuerst einem Feenzirkel bei. Dann sammelst du mit deinen Feen Punkte und gewinnst Preise.</p><div class="acts">${btn('tab', 'Zum Zirkel', 'g', 'z')}</div></div></div>`;
  const k = c.contest; return (k.pause ? `<div class="lead">${pic('i_mond')}<div><h3>Heute ist Pause</h3><p class="sub">Der nächste Wettbewerb beginnt in ${longTime(k.starts-now())}. Die Preise von dieser Woche sind verteilt.</p></div></div>` : `<p class="sub" style="margin-bottom:6px">Noch ${longTime(k.ends-now())}. Schaffe Aufgaben und sammle Punkte für deinen Zirkel.</p>`+k.tasks.map(t => { const T = TASKS[t.t](t.n), v = taskVal(t), w = t.ready > now(); return `<div class="line">${pic(T[1])}<div class="g1"><b>${T[0]}</b>${w ? `<p>Neue Aufgabe in ${time(t.ready-now())}</p>` : bar(v, t.n)}<span class="sum"><span>${pic('g_stern')}${t.pts} Punkte</span></span></div>${w ? '' : v >= t.n ? btn('tdone', 'Abholen', 'g', t.id) : btn('tdel', 'Tauschen', 'p', t.id)}</div>`; }).join(''))+
    `<h3 style="margin-top:8px">Rangliste der Zirkel</h3>`+(k.rank.map((r, i) => `<div class="line ${r.mine ? 'me' : ''}"><b class="place">${i+1}</b>${emblem(r.emblem)}<div class="g1"><b>${esc(r.name)}</b></div><span class="sum"><span>${pic('g_stern')}${num(r.pts)}</span></span></div>`).join('')||'<p class="sub">Noch hat niemand Punkte. Sei die erste Fee!</p>');
}
function cbHtml() {
  if (!net.circle) return `<div class="lead">${pic('beet_gold')}<div><h3>Zirkelbeete</h3><p class="sub">In einem Feenzirkel bekommst du ein Beet, das ganz von allein immer weiterblüht.</p><div class="acts">${btn('tab', 'Zum Zirkel', 'g', 'z')}</div></div></div>`;
  if (win.cb !== undefined) return `<p class="sub" style="margin-bottom:6px">Welche Blume soll hier immer weiterwachsen?</p><div class="grid">${openFlowers().reverse().map(f => `<button class="card" data-act="cbset" data-arg="${f}">${pic('p_'+f)}${nameOf(f)}<small>${pic('i_uhr')}${time(cbTime(f))}</small></button>`).join('')}</div>`;
  const n = S.net; return `<div class="line">${pic('i_krone')}<div class="g1"><b>${num(n.cc)} Zirkelmünzen</b><p>Die gibt es am Ende jedes Wettbewerbs.</p></div></div><div class="slots">${n.beds.map((b, i) => { const q = cbCount(b); return `<div class="cb"><button class="card ${q ? 'on' : ''}" data-act="cbtake" data-arg="${i}">${pic(b.k ? 'p_'+b.k : 'i_plus')}${b.k ? nameOf(b.k) : 'Blume wählen'}<small>${b.k ? q >= cbCap() ? 'Voll!' : q ? 'Ernten' : time(cbTime(b.k)-(now()-b.at)) : ''}</small>${b.k ? `<span class="n">${q}/${cbCap()}</span>` : ''}</button>${b.k ? `<button class="tab" data-act="cbpick" data-arg="${i}">Wechseln</button>` : ''}</div>`; }).join('')}</div>`+
    [['beds', 'Noch ein Beet', `Du hast ${n.beds.length} von 4`, n.beds.length < 4 && CB.beds(n.beds.length), 'beet_gold'], ['cap', 'Mehr Platz', `Jetzt ${cbCap()} Blumen je Beet`, n.cap < 5 && CB.cap(n.cap), 'i_korb'], ['fast', 'Schneller wachsen', `Jetzt ${n.fast*15} % schneller`, n.fast < 4 && CB.fast(n.fast), 'i_uhr']].map(u => `<div class="line">${pic(u[4])}<div class="g1"><b>${u[1]}</b><p>${u[2]}</p></div>${u[3] ? btn('cbup', cc(u[3]), 'v', u[0], n.cc < u[3]) : pic('i_haken')}</div>`).join('');
}
/* Marktplatz: zwei Reiter für echte Spieler */
const oldMarkt = VIEW.markt; VIEW.markt = { title:oldMarkt.title, tabs:() => [...oldMarkt.tabs(), ['p','Spieler','i_herz'],['m','Meine Angebote','i_liste']], html:(a, tab) => {
  if (tab === 'v' || tab === 'k') return oldMarkt.html(a, tab); if (!net) return joinHtml(); if (!players) return waiting();
  if (tab === 'p') return `<p class="sub" style="margin-bottom:6px">Hier verkaufen andere Spieler ihre Waren.</p>`+(players.list.filter(o => priceOf(o.k)).map(o => `<div class="line">${pic(artOf(o.k))}<div class="g1"><b>${+o.n}× ${nameOf(o.k)}</b><p>von ${esc(o.name)}${o.fr ? ' (Freund)' : ''} · üblich ${num(priceOf(o.k)*o.n)}</p></div>${btn('pbuy', coin(o.c), 'g', o.id, S.coins < o.c || !roomFor(o.n))}</div>`).join('')||'<p class="sub mid">Gerade bietet niemand etwas an. Schau später wieder vorbei.</p>');
  return `<p class="sub" style="margin-bottom:6px">Bis zu 6 Angebote. Nach 3 Tagen kommt nicht Verkauftes zurück.</p>`+S.net.pend.map(o => `<div class="line">${pic(artOf(o.k))}<div class="g1"><b>${o.n}× ${nameOf(o.k)}</b><p>Wird verschickt, sobald du Internet hast</p></div></div>`).join('')+players.mine.map(o => `<div class="line">${pic(artOf(o.k))}<div class="g1"><b>${+o.n}× ${nameOf(o.k)}</b><p class="sum"><span>${coin(o.c)}</span></p></div>${btn('pback', 'Zurückholen', 'p', o.id)}</div>`).join('')+`<div class="acts">${btn('bag', 'Etwas anbieten')}</div>`; } };
VIEW.offer = { small:1, title:() => 'Spielern anbieten', html:k => {
  if (!net) return joinHtml(); const h = Math.min(20, have(k)); if (!h) return `<div class="lead">${pic(artOf(k))}<div><h3>${nameOf(k)}</h3><p class="sub">Davon hast du nichts mehr.</p></div></div>`; win.n = Math.max(1, Math.min(h, win.n||Math.min(h, 5))); win.pc = win.pc||120; const c = Math.ceil(priceOf(k)*win.n*win.pc/100);
  const st = (a, b, v) => `<div class="step"><button class="round" data-act="${a}">${pic('i_minus')}</button><b>${v}</b><button class="round" data-act="${b}">${pic('i_plus')}</button></div>`; return `<div class="lead">${pic(artOf(k))}<div><h3>${nameOf(k)}</h3><p class="sub">Du hast ${have(k)}. Wie viele und für wie viel?</p>${st('oless', 'omore', win.n+' Stück')}${st('pless', 'pmore', `<span class="sum"><span>${coin(c)}</span></span>`)}</div></div><div class="acts">${btn('offerok', 'Anbieten', 'g', c)}</div>`; } };
const oldSell = VIEW.sell; VIEW.sell = {...oldSell, html:k => oldSell.html(k)+(have(k) && S.market.ok ? `<div class="acts">${btn('offerview', pic('i_herz')+'Spielern anbieten', 'v', k)}</div>` : '')};
const oldSet = VIEW.settings; VIEW.settings = {...oldSet, html:() => oldSet.html()+(net ? `<div class="line">${pic('i_herz')}<div class="g1"><b>Online als ${esc(net.name||'')}</b><p>${win.sure2 ? 'Wirklich? Freunde, Zirkel und Angebote sind dann weg.' : 'Dein Garten bleibt beim Löschen erhalten.'}</p></div>${win.sure2 ? btn('sure2', 'Nein', 'g')+btn('netdel', 'Ja, löschen', 'p') : btn('sure2', 'Konto löschen', 'p')}</div>` : '')};
/* ---------- Knöpfe ---------- */
const val = s => ($(s)?.value||'').trim(), setF = d => { soc.friends = d; net.asks = 0; }, unsure = () => { if (win) { win.sure = 0; win.mem = 0; } };
const tabOld = ACT.tab; Object.assign(ACT, {
  tab:a => { tabOld(a); unsure(); delete win.cb; if (win.v === 'social' || win.v === 'markt' && 'pm'.includes(a)) loadSoc(); },
  social:() => { openWin('social'); loadSoc(); }, gohome:goHome, visit:goVisit,
  netjoin:async () => { const name = val('#inname'); if (busy) return; if (name.length < 3) return fail('Der Name braucht mindestens 3 Zeichen.'); busy = 1; document.activeElement?.blur?.(); const token = newToken(); try { const d = await call('join', {name}, token); net = {token, name:d.name, code:d.code, asks:0, circle:null}; keepNet(); lastGarden = ''; snd('level'); } catch (e) { noNet(e); } finally { busy = 0; } if (net) { if (win && win.v === 'social') win.tab = 'f'; await sync(); loadSoc(); } refresh(); },
  copycode:() => { navigator.clipboard?.writeText(net.code).then(() => toast('Code kopiert!'), () => toast(net.code)); }, fadd:() => { const code = val('#incode'); if (code.length < 8) return fail('Ein Freundescode hat 8 Zeichen.'); ask('fadd', {code}, d => { setF(d); lastHtml = ''; toast('Anfrage verschickt!'); }); },
  fyes:id => ask('fyes', {id}, setF), fdel:id => ask('fdel', {id}, d => { setF(d); unsure(); }), sureid:a => { win.sure = a; }, sureno:unsure,
  cmk:() => { win.mk = !win.mk; }, cemblem:i => { const v = val('#incircle'); win.em = +i; document.activeElement?.blur?.(); renderWin(); $('#incircle').value = v; }, cnew:() => { const name = val('#incircle'); ask('cnew', {name, emblem:win.em||0}, d => { gotCircle(d); snd('level'); }); }, cjoin:c => ask('cjoin', {circle:c}, d => { gotCircle(d); if (d.id) snd('level'); else toast('Anfrage verschickt!'); }),
  cyes:id => ask('cyes', {id}, gotCircle), cno:id => ask('cno', {id}, gotCircle), copen:() => ask('copen', {}, gotCircle), cmem:id => { win.mem = win.mem === id ? 0 : id; }, crole:r => ask('crole', {id:win.mem, role:+r}, d => { gotCircle(d); unsure(); }), ckick:() => ask('ckick', {id:win.mem}, d => { gotCircle(d); unsure(); }), cleave:() => ask('cleave', {}, d => { gotCircle(d); unsure(); }), cend:() => ask('cend', {}, d => { gotCircle(d); unsure(); }),
  tdone:t => ask('tdone', {task:t}, d => { gotCircle(d); snd('level'); }), tdel:t => ask('tdel', {task:t}, gotCircle),
  cbpick:i => { win.cb = +i; }, cbset:k => { const b = S.net.beds[win.cb]; if (b && unlocked(k)) { b.k = k; b.at = now(); } delete win.cb; snd('plant'); }, cbtake:i => { const b = S.net.beds[i]; if (!b.k) { win.cb = +i; return; } const n = Math.min(cbCount(b), cap()-used()); if (!cbCount(b)) return toast('Hier wächst noch alles.'); if (n < 1) return fail(FULL); add(b.k, n); b.at = now(); S.stats.harvest += n; S.stats.kinds[b.k] = (S.stats.kinds[b.k]||0)+n; count('harvest', n); snd('harvest'); toast(`${n}× ${nameOf(b.k)} geerntet!`); },
  cbup:u => { const n = S.net; if (u === 'beds') { if (n.beds.length < 4 && payCc(CB.beds(n.beds.length))) n.beds.push({k:null, at:0}); } else if (n[u] < (u === 'cap' ? 5 : 4) && payCc(CB[u](n[u]))) { if (u === 'fast') { const c = n.beds.map(b => b.k ? (now()-b.at)/cbTime(b.k) : 0); n.fast++; n.beds.forEach((b, i) => { if (b.k) b.at = now()-c[i]*cbTime(b.k); }); } else n[u]++; } },
  offerview:k => openWin('offer', k), oless:() => { win.n = Math.max(1, win.n-1); }, omore:() => { win.n++; }, pless:() => { win.pc = Math.max(50, win.pc-10); }, pmore:() => { win.pc = Math.min(300, win.pc+10); },
  offerok:async c => { const k = win.arg, n = win.n; if (busy || have(k) < n) return; if (S.net.pend.length+(players?.mine.length||0) >= 6) return fail('Du kannst 6 Angebote gleichzeitig haben.'); busy = 1; add(k, -n); S.net.pend.push({ref:newRef(), k, n, c:+c}); save(); openWin('markt', 0, 'm'); if (lastLvSent !== S.lv) await sync(); await flushOffers(); busy = 0; loadSoc(); refresh(); },
  pbuy:id => { const o = players.list.find(x => x.id === +id); if (!o) return; if (S.coins < o.c) return fail(`Dir fehlen noch ${num(o.c-S.coins)} Münzen.`); if (!roomFor(o.n)) return fail(FULL); ask('buy', {offer:o.id}, async d => { players = d; await sync(); }); }, pback:id => ask('withdraw', {offer:+id}, async d => { players = d; await sync(); }),
  sure2:() => { win.sure2 = !win.sure2; }, netdel:() => ask('delete', {}, () => { net = null; keepNet(); soc = {}; players = null; S.net.base = {}; toast('Dein Online-Konto ist gelöscht.'); })
});
setInterval(() => { if (!started || document.hidden) return; if (win && (win.v === 'social' && win.tab !== 'b' || win.v === 'markt' && 'pm'.includes(win.tab)) && now()-socAt > 12000) loadSoc(); }, 2000);
setInterval(() => { if (started && !document.hidden) sync(); }, 45000);
