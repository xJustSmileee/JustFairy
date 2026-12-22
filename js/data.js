'use strict';
// JustFairy – alle Spielwerte an einem Ort. Zeiten in Sekunden.
const MIN = 60;
/* ---------- Blumen: id, Name, Wachstum, Preis, EP. Reihenfolge = Freischalt-Stufe ---------- */
const FLOWER_ROWS = [
  ['feengloeckchen','Feenglöckchen',20,4,2],['mondtauveilchen','Mondtau-Veilchen',45,8,3],['sternenmohn','Sternenmohn',90,12,4],
  ['perlenrose','Perlenrose',180,20,6],['wolkentulpe','Wolkentulpe',300,33,9],['glimmerkrokus','Glimmerkrokus',480,50,13],
  ['nebelhyazinthe','Nebelhyazinthe',720,76,20],['sonnenstaubdahlie','Sonnenstaub-Dahlie',1080,106,29],['silberorchidee','Silberorchidee',1500,149,41],
  ['regenbogenpaeonie','Regenbogen-Pfingstrose',2100,215,59],['morgentaulilie','Morgentau-Lilie',2400,238,66],['elfenschleier','Elfenschleier',2700,262,73],
  ['gluehwuermchenglocke','Glühwürmchen-Glocke',3000,286,81],['zauberkamelie','Zauberkamelie',3300,310,88],['abendrotanemone','Abendrot-Anemone',3600,335,96],
  ['fluesterwisterie','Flüsterwisterie',3900,360,104],['kristalllotus','Kristall-Lotus',4200,385,112],['honigmondiris','Honigmond-Iris',4500,411,121],
  ['traumfaengerakelei','Traumfänger-Akelei',4800,437,129],['polarlichtrittersporn','Polarlicht-Rittersporn',5100,463,138],['feuervogelstrelitzie','Feuervogel-Strelitzie',5400,490,147],
  ['nachtigallenrose','Nachtigallenrose',5700,517,156],['sternschnuppenfreesie','Sternschnuppen-Freesie',6000,544,166],['aurorabluete','Aurorablüte',6300,572,175],
  ['wunschbrunnenlavendel','Wunschbrunnen-Lavendel',6600,600,185],['drachenfeuermohn','Drachenfeuer-Mohn',6900,628,195],['mondsilberjasmin','Mondsilber-Jasmin',7200,657,205],
  ['zwielichthortensie','Zwielicht-Hortensie',7500,686,216],['sommernachtstraum','Sommernachtstraum',7800,715,226],['feenkronenorchidee','Feenkronen-Orchidee',8100,745,237],
  ['honigherzrose','Honigherz-Rose',8400,775,248],['moosfeenglocke','Moosfeen-Glocke',8700,805,259],['rosenquarzlilie','Rosenquarz-Lilie',9000,836,271],['mondsichelorchidee','Mondsichel-Orchidee',9300,867,282]
];
const LEGENDARY_ROWS = [
  ['aetheria','Aetheria','Die Blüte des Himmels'],['mondtraene','Mondträne','Die Blume des ewigen Mondlichts'],['sternenherz','Sternenherz','Die Blüte der kosmischen Magie'],
  ['seelenschimmer','Seelenschimmer','Die Blume verborgener Seelenkraft'],['kristallia','Kristallia','Die Blüte des ewigen Kristalls'],['elysara','Elysara','Die Blume des Feenreichs'],['zeitbluete','Zeitblüte','Die Blume der stillen Stunden']
];
const MYTHIC_ROWS = [['emberia','Emberia','Feuer'],['florielle','Florielle','Natur'],['solaris','Solaris','Sterne'],['melodia','Melodia','Musik'],['hexalia','Hexalia','Energie'],['neralia','Neralia','Wasser']];
const FEED_ROWS = [['nektarbluete','Nektarblüte',60,1,4],['sonnenhafer','Sonnenhafer',150,2,7],['feenklee','Feenklee',300,3,11],['tauperlengras','Tauperlen-Gras',480,4,15],['maulbeerblatt','Maulbeerblatt',900,5,23],['mondklee','Mondklee',1200,6,27],['sternenapfel','Sternenapfel',1800,7,35]];
const PLANTS = {};
FLOWER_ROWS.forEach(([id,n,t,p,xp], i) => PLANTS[id] = {id,n,t,p,xp,lv:i+1,kind:'flower',mult:1+i*0.1});
LEGENDARY_ROWS.forEach(([id,n,sub]) => PLANTS[id] = {id,n,sub,t:7200,p:900,xp:240,kind:'legendary',mult:4});
MYTHIC_ROWS.forEach(([id,n,sub]) => PLANTS[id] = {id,n,sub:'Mythische Blume: '+sub,t:14400,p:2200,xp:480,kind:'mythic',mult:5});
FEED_ROWS.forEach(([id,n,t,xp,lv]) => PLANTS[id] = {id,n,t,p:0,xp,lv,kind:'feed',mult:0});
const FLOWERS = FLOWER_ROWS.map(r => r[0]), LEGENDARIES = LEGENDARY_ROWS.map(r => r[0]), MYTHICS = MYTHIC_ROWS.map(r => r[0]), FEEDS = FEED_ROWS.map(r => r[0]);
/* Blumenlevel 1–10 */
const ESSENCES = [0,0,10,30,70,150,300,550,900,1350,2000];
const LEVEL_COST = [0,0,80,250,700,2000,5000,12000,25000,50000,90000];
const bonusOf = l => ({ fast:l>=5?.15:l>=2?.05:0, amount:1+(l>=3)+(l>=6)+(l>=9), second:l>=4, coins:l>=7?.1:0, xp:l>=8?.1:0, mythic:l>=10?1.2:1 });
const BONUS_TEXT = ['','','Wächst 5 % schneller','+1 Blume je Ernte','Chance auf eine zweite Essenz','Wächst 15 % schneller','+1 weitere Blume je Ernte','+10 % Münzen beim Verkauf','+10 % EP beim Ernten','+1 weitere Blume je Ernte','Goldener Schimmer und mehr Glück auf mythische Funde'];

/* ---------- Tiere ---------- */
const PENS = {
  bienenstock:{n:'Bienenstock',a:'Biene',as:'Bienen',feed:'nektarbluete',out:'honig',bonus:'bienenwachs',t:8*MIN,lv:4,price:400},
  huehnerstall:{n:'Feenhühnerstall',a:'Feenhuhn',as:'Feenhühner',feed:'sonnenhafer',out:'sternenei',t:15*MIN,lv:7,price:1500},
  schafweide:{n:'Wolkenschaf-Weide',a:'Wolkenschaf',as:'Wolkenschafe',feed:'feenklee',out:'wolkenwolle',t:30*MIN,lv:11,price:4000},
  gluehwiese:{n:'Glühwürmchen-Wiese',a:'Glühwürmchen',as:'Glühwürmchen',feed:'tauperlengras',out:'leuchtstaub',t:50*MIN,lv:15,price:8000},
  raupenlaube:{n:'Seidenraupen-Laube',a:'Seidenraupe',as:'Seidenraupen',feed:'maulbeerblatt',out:'feenseide',t:80*MIN,lv:23,price:20000},
  hasenbau:{n:'Mondhasen-Bau',a:'Mondhase',as:'Mondhasen',feed:'mondklee',out:'mondmilch',t:110*MIN,lv:27,price:32000},
  einhornweide:{n:'Einhorn-Weide',a:'Einhorn',as:'Einhörner',feed:'sternenapfel',out:'einhornhaar',t:180*MIN,lv:35,price:75000}
};
const MAX_ANIMALS = 6;
const animalPrice = (k, have) => Math.round(PENS[k].price*(0.25+0.15*(have-1))/10)*10;

/* ---------- Werkstätten und Rezepte ---------- */
const WORKSHOPS = {
  presse:{n:'Blütenpresse',lv:3,price:250},muehle:{n:'Blütenmühle',lv:8,price:2000},binderei:{n:'Blumenbinderei',lv:12,price:5000},
  kerzen:{n:'Kerzenzieherei',lv:16,price:9000},duft:{n:'Duftküche',lv:20,price:15000},tee:{n:'Teestube',lv:24,price:25000},
  zucker:{n:'Zuckerbäckerei',lv:28,price:40000},schneider:{n:'Feenschneiderei',lv:32,price:60000},gartenhaus:{n:'Zuchthaus',lv:20,price:25000}
};
const SLOT_DUST = [0,0,10,20,30];
const GOODS = { honig:{n:'Honig',p:30},bienenwachs:{n:'Bienenwachs',p:40},sternenei:{n:'Sternenei',p:50},wolkenwolle:{n:'Wolkenwolle',p:110},leuchtstaub:{n:'Leuchtstaub',p:220},feenseide:{n:'Feenseide',p:450},mondmilch:{n:'Mondmilch',p:600},einhornhaar:{n:'Einhornhaar',p:1500} };
const RECIPES = {};
[['lesezeichen','presse','Blüten-Lesezeichen',3,{feengloeckchen:4,mondtauveilchen:2},3,45,6],
 ['grusskarte','presse','Mohn-Grußkarte',4,{sternenmohn:3,perlenrose:1},6,80,10],
 ['bluetenbild','presse','Glimmer-Blütenbild',6,{glimmerkrokus:2,wolkentulpe:2},12,230,23],
 ['bluetenpuder','muehle','Blütenpuder',8,{perlenrose:3,sternenmohn:2},8,120,12],
 ['duftsaeckchen','muehle','Duftsäckchen',8,{sonnenstaubdahlie:2,nebelhyazinthe:1},15,405,40],
 ['traumpuder','muehle','Traumpuder',19,{traumfaengerakelei:2,honigmondiris:2},50,2375,238],
 ['fensterbild','presse','Regenbogen-Fensterbild',10,{regenbogenpaeonie:2,silberorchidee:2},25,1020,102],
 ['schleierstrauss','binderei','Elfenschleier-Strauß',12,{elfenschleier:3,perlenrose:2},25,1155,116],
 ['kranz','binderei','Morgentau-Kranz',12,{morgentaulilie:3,bluetenpuder:1},30,1170,117],
 ['girlande','binderei','Kamelien-Girlande',14,{zauberkamelie:3,silberorchidee:2},40,1720,172],
 ['brautstrauss','binderei','Drachenfeuer-Brautstrauß',26,{drachenfeuermohn:3,sternschnuppenfreesie:2},100,4160,416],
 ['honigkerze','kerzen','Honigkerze',16,{bienenwachs:4,honig:3},20,350,35],
 ['wisterienkerze','kerzen','Wisterien-Kerze',16,{fluesterwisterie:2,bluetenpuder:1,bienenwachs:1},35,1230,123],
 ['laterne','kerzen','Glühwürmchen-Laterne',17,{gluehwuermchenglocke:3,duftsaeckchen:1,leuchtstaub:1},50,2075,208],
 ['kerzenkrone','kerzen','Mondsichel-Kerzenkrone',34,{mondsichelorchidee:2,rosenquarzlilie:2,traumpuder:1,bienenwachs:1,leuchtstaub:1},180,8455,846],
 ['duftoel','duft','Polarlicht-Duftöl',20,{polarlichtrittersporn:3,bluetenpuder:1},60,2115,212],
 ['parfuem','duft','Honigmond-Parfüm',20,{honigmondiris:2,abendrotanemone:2,duftsaeckchen:1,honig:1},75,2700,270],
 ['rosenwasser','duft','Nachtigallen-Rosenwasser',22,{nachtigallenrose:3,traumpuder:1},85,5495,550],
 ['auroratee','tee','Aurora-Tee',24,{aurorabluete:3,bluetenpuder:1},75,2570,257],
 ['lotustee','tee','Lotus-Feuervogel-Tee',24,{kristalllotus:2,feuervogelstrelitzie:2},90,2450,245],
 ['toertchen','zucker','Hortensien-Törtchen',28,{zwielichthortensie:2,bluetenpuder:1,duftsaeckchen:1,sternenei:1,honig:1},100,2770,277],
 ['pralinen','zucker','Jasmin-Pralinen',28,{mondsilberjasmin:3,traumpuder:1,mondmilch:1},120,6925,693],
 ['umhang','schneider','Moosfeen-Umhang',32,{moosfeenglocke:3,wolkenwolle:2},150,3690,369],
 ['kleid','schneider','Honigherz-Kleid',32,{honigherzrose:3,feenseide:2},170,4515,452],
 ['kissen','schneider','Wolkenkissen',32,{wolkenwolle:4,bluetenpuder:2},75,950,95],
 ['schleier','schneider','Einhorn-Schleier',36,{einhornhaar:2,feenseide:2},220,5460,546],
 ['herbarium','presse','Feenkronen-Herbarium',30,{feenkronenorchidee:2,wunschbrunnenlavendel:2},120,3765,376]
].forEach(([id,w,n,lv,inp,m,p,xp]) => { RECIPES[id] = {id,w,n,lv,in:inp,t:m*MIN,p,xp}; GOODS[id] = {n,p}; });
/* Zucht */
const BREED = { n:5, t:6*60*MIN, pairs:[
  ['aetheria','wolkentulpe','polarlichtrittersporn','Eine Blume, weich wie eine Wolke, und eine, die das Licht des Nordhimmels trägt.'],
  ['mondtraene','mondtauveilchen','mondsilberjasmin','Zweimal der Mond: einmal als Tau am Morgen, einmal als Silber in der Nacht.'],
  ['sternenherz','sternenmohn','sternschnuppenfreesie','Ein Stern, der still im Beet steht, und einer, der vom Himmel fällt.'],
  ['seelenschimmer','gluehwuermchenglocke','traumfaengerakelei','Kleine Lichter, die in der Dämmerung läuten, und eine Blüte, die Träume einfängt.'],
  ['kristallia','kristalllotus','rosenquarzlilie','Klares Kristall auf dem Wasser und rosiger Stein in einer Lilie.'],
  ['elysara','elfenschleier','feenkronenorchidee','Der Schleier der Elfen und die Krone der Feen.'],
  ['zeitbluete','abendrotanemone','morgentaulilie','Was den Abend rot färbt und was den Morgen benetzt, hält zusammen die Zeit an.']] };
const MATERIALS = { feenkristall:{n:'Feenkristall'},mondfaden:{n:'Mondfaden'},sternensplitter:{n:'Sternensplitter'} };
const TOOLS = {}; /* wird in farm.js gefüllt */

/* ---------- Alles, was im Garten stehen kann. fp = Felder, w = Bildbreite in Weltpixeln (Feld = 128) ---------- */
const ITEMS = {
  haus:{n:'Dein Feenhaus',fp:3,fix:1},lager:{n:'Feenlager',fp:3,fix:1},markt:{n:'Marktplatz',fp:4,fix:1,lv:5},stand:{n:'Blumenstand',fp:2,fix:1},kutsche:{n:'Königliche Kutsche',fp:3,fix:1,lv:12},
  beet:{n:'Blumenbeet',fp:1,cat:'beete',price:60},
  beet_rose:{n:'Kristallrosen-Beet',fp:1,cat:'beete',price:1200,skin:1},beet_moos:{n:'Mooszauber-Beet',fp:1,cat:'beete',price:900,skin:1},beet_mond:{n:'Mondlicht-Beet',fp:1,cat:'beete',price:1500,skin:1},beet_pilz:{n:'Pilzholz-Beet',fp:1,cat:'beete',price:1000,skin:1},beet_gold:{n:'Goldranken-Beet',fp:1,cat:'beete',price:2400,skin:1},
  weg_stein:{n:'Rosenstein-Weg',fp:1,cat:'wege',price:10,flat:1},weg_tritt:{n:'Trittsteine',fp:1,cat:'wege',price:8,flat:1},
  baum_kirsche:{n:'Kirschblütenbaum',fp:2,cat:'natur',price:900},baum_glyzinie:{n:'Glyzinienbaum',fp:2,cat:'natur',price:1100},baum_gruen:{n:'Laubbaum',fp:2,cat:'natur',price:400},baum_zauber:{n:'Zauberbaum',fp:2,cat:'natur',price:2500},
  busch_rosa:{n:'Rosenbusch',fp:1,cat:'natur',price:80},busch_blau:{n:'Hortensienbusch',fp:1,cat:'natur',price:90},stein:{n:'Moosstein',fp:1,cat:'natur',price:40},pilze:{n:'Feenpilze',fp:1,cat:'natur',price:120},
  bank:{n:'Rosenbank',fp:1,cat:'deko',price:350},vogelbad:{n:'Vogeltränke',fp:1,cat:'deko',price:300},statue:{n:'Feenstatue',fp:1,cat:'deko',price:900},rosenbogen:{n:'Rosenbogen',fp:1,cat:'deko',price:700},brunnen:{n:'Ziehbrunnen',fp:1,cat:'deko',price:800},laterne:{n:'Feenlaterne',fp:1,cat:'deko',price:250},schaukel:{n:'Blumenschaukel',fp:1,cat:'deko',price:1000},karren:{n:'Blumenkarren',fp:1,cat:'deko',price:500},kristall:{n:'Feenkristall',fp:1,cat:'deko',price:1200},vogelhaus:{n:'Vogelhaus',fp:1,cat:'deko',price:400},pavillon:{n:'Rosenpavillon',fp:2,cat:'deko',price:6000},teich:{n:'Seerosenteich',fp:3,cat:'deko',price:3500},springbrunnen:{n:'Blütenbrunnen',fp:2,cat:'deko',price:4500}
};
for (const k in PENS) ITEMS[k] = {n:PENS[k].n,fp:3,cat:'tiere',price:PENS[k].price,lv:PENS[k].lv,pen:1};
for (const k in WORKSHOPS) ITEMS[k] = {n:WORKSHOPS[k].n,fp:3,cat:'werkstatt',price:WORKSHOPS[k].price,lv:WORKSHOPS[k].lv,shop:1};
const SHOP_TABS = [['beete','Beete','beet'],['werkstatt','Werkstätten','presse'],['tiere','Tiere','bienenstock'],['natur','Natur','baum_kirsche'],['deko','Deko','laterne'],['wege','Wege','weg_stein'],['land','Land','ui_land']];
const bedLimit = lv => 6 + (lv-1)*2;

/* ---------- Fortschritt ---------- */
const LEVEL_XP = [10,26,55,95,150,230,340,500,750,1100,1700,2600,4000,6200,9500,14000,19000,25000,32000,40000,50000,62000,76000,92000,110000,135000,165000,195000,235000,275000,320000,370000,420000,480000,540000,610000,690000,770000,860000,960000,1060000,1180000,1300000,1440000,1600000,1770000,1950000,2150000,2400000];
const MAX_LEVEL = LEVEL_XP.length + 1;
const HOME_GOALS = [
  ['Ernte deine erste Blume',s=>s.stats.harvest,1,'i_korb'],['Erfülle 5 Feenwünsche',s=>s.stand.served,5,'stand'],['Ernte 50 Blumen',s=>s.stats.harvest,50,'i_korb'],['Erreiche Stufe 5',s=>s.lv,5,'g_stern'],
  ['Ernte 5 verschiedene Blumen',s=>Object.keys(s.stats.kinds).length,5,'i_album'],['Verdiene 1.000 Münzen',s=>s.stats.earned,1000,'g_muenze'],['Ernte 500 Blumen',s=>s.stats.harvest,500,'i_korb'],['Erreiche Stufe 10',s=>s.lv,10,'g_stern'],
  ['Bringe eine Blume auf Level 5',s=>Math.max(1,...Object.values(s.fl).map(f=>f.l)),5,'i_album'],['Ernte 15 verschiedene Blumen',s=>Object.keys(s.stats.kinds).length,15,'i_album'],['Verdiene 20.000 Münzen',s=>s.stats.earned,20000,'g_muenze'],['Erreiche Stufe 20',s=>s.lv,20,'g_stern']
];
const HOME_STAGE = [[0,'Verfallene Hütte'],[4,'Gemütliches Häuschen'],[9,'Prächtiges Feenhaus']];
const COLLECT = [[3,100,2],[5,250,3],[8,500,5],[10,1000,8],[14,3000,15],[18,6500,25],[22,12000,40],[26,20000,60],[30,27500,75],[34,37500,90],[38,50000,110],[42,75000,150],[47,120000,250]];
const STAND_GOALS = [[5,{coins:60,dust:2}],[15,{coins:200,dust:4}],[30,{mat:2}],[60,{dust:15}],[100,{mat:4,dust:15}],[180,{coins:3000,dust:20}],[300,{legendary:1}],[500,{mat:8,dust:50}],[800,{legendary:1}],[1200,{dust:150}],[1800,{legendary:1}],[2500,{mythic:1}]];
const DAILY = [['harvest',n=>`Ernte ${n} Blumen`,[12,20,30],'i_korb'],['serve',n=>`Erfülle ${n} Feenwünsche`,[4,7,10],'stand'],['plant',n=>`Säe ${n} Beete ein`,[10,16,24],'g_saat'],['craft',n=>`Stelle ${n} Waren her`,[2,4,6],'presse'],['collect',n=>`Sammle ${n} Tierprodukte`,[3,6,10],'bienenstock']];
