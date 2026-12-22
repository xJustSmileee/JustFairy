'use strict';
// Alle Spielwerte an einem Ort. Zeiten in Sekunden.
const ITEMS = {
  wheat:   {n:'Mondweizen',     p:4,  img:'i_wheat'},
  corn:    {n:'Sternenmais',    p:8,  img:'i_corn'},
  berry:   {n:'Glitzerbeeren',  p:14, img:'i_berry'},
  carrot:  {n:'Zauberkarotte',  p:20, img:'i_carrot'},
  pumpkin: {n:'Feenkürbis',     p:34, img:'i_pumpkin'},
  flower:  {n:'Regenbogenblume',p:48, img:'i_flower'},
  egg:     {n:'Sternenei',      p:20, img:'i_egg'},
  milk:    {n:'Mondmilch',      p:36, img:'i_milk'},
  wool:    {n:'Wolkenwolle',    p:58, img:'i_wool'},
  feed:    {n:'Feenfutter',     p:7,  img:'i_feed'},
  bread:   {n:'Feenbrot',       p:24, img:'i_bread'},
  cake:    {n:'Beerenkuchen',   p:78, img:'i_cake'},
  cheese:  {n:'Mondkäse',       p:104,img:'i_cheese'},
  potion:  {n:'Zaubertrank',    p:128,img:'i_potion'}
};
const CROPS = {
  wheat:{lv:1,t:20,xp:1}, corn:{lv:2,t:60,xp:2}, berry:{lv:3,t:120,xp:3},
  carrot:{lv:4,t:240,xp:4}, pumpkin:{lv:6,t:480,xp:7}, flower:{lv:8,t:900,xp:10}
};
const ANIMALS = {
  hen:  {n:'Glitzerhuhn', pen:'Hühnergarten',   lv:2,out:'egg', t:90, xp:3,price:40, max:4,img:'o_hen'},
  cow:  {n:'Mondkuh',     pen:'Mondkuhweide',   lv:4,out:'milk',t:240,xp:6,price:120,max:4,img:'o_cow'},
  sheep:{n:'Wolkenschaf', pen:'Wolkenwiese',    lv:6,out:'wool',t:480,xp:9,price:240,max:4,img:'o_sheep'}
};
const RECIPES = {
  feed:  {b:'mill',  lv:2,t:20, xp:1, in:{wheat:2,corn:1},out:3},
  bread: {b:'bakery',lv:2,t:60, xp:4, in:{wheat:4},out:1},
  cake:  {b:'bakery',lv:4,t:180,xp:12,in:{wheat:2,egg:1,berry:2},out:1},
  cheese:{b:'dairy', lv:5,t:240,xp:14,in:{milk:2},out:1},
  potion:{b:'cauldron',lv:8,t:300,xp:18,in:{berry:3,flower:1},out:1}
};
// Position = Fußpunkt (Mitte unten) in der Welt
const WORLD = {w:2000,h:1126};
const BUILDINGS = {
  house:   {n:'Feenhaus',        img:'b_house',   x:860,y:365,w:290,lv:1},
  barn:    {n:'Baumscheune',     img:'b_barn',    x:550,y:390,w:250,lv:1},
  board:   {n:'Bestelltafel',    img:'b_board',   x:1130,y:375,w:190,lv:1},
  market:  {n:'Marktstand',      img:'b_market',  x:1420,y:415,w:230,lv:1},
  mill:    {n:'Futtermühle',     img:'b_mill',    x:300,y:570,w:240,lv:2,make:true},
  bakery:  {n:'Zauberbäckerei',  img:'b_bakery',  x:415,y:805,w:240,lv:2,make:true},
  dairy:   {n:'Elfenmolkerei',   img:'b_dairy',   x:655,y:965,w:230,lv:5,make:true},
  cauldron:{n:'Trankküche',      img:'b_cauldron',x:960,y:1070,w:210,lv:8,make:true}
};
const PENS = { hen:{x:1290,y:960}, cow:{x:1560,y:765}, sheep:{x:1590,y:1015} };
const FIELD = {x:900,y:470,cols:5,rows:5,dx:78,dy:42,start:6};
const DECOR = [['o_tree',1800,520,200],['o_tree',125,640,190],['o_shroom',465,500,84],['o_shroom',1265,480,80],['o_shroom',1130,1050,96],['o_shroom',1740,620,80]];
const xpFor = lv => Math.round(14*Math.pow(lv,1.65));
const plotPrice = n => 30*(n-FIELD.start+1);
