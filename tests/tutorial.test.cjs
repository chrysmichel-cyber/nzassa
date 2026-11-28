'use strict';
/* Tutoriel de première partie : contenu, déclenchement unique, passage, rejeu. */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function mk(pre){const store=Object.assign({},pre||{}),els={};const mkEl=()=>({hidden:true,style:{},innerHTML:'',setAttribute(){},addEventListener(){},appendChild(){},getClientRects:()=>[],querySelector:()=>null});
 const w={LCA:{},localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},
  document:{getElementById:id=>els[id]||null,createElement:()=>mkEl(),body:{appendChild(e){els[e.id]=e}}},setTimeout:(f)=>{w.q.push(f);return 1},setInterval:()=>1,clearInterval(){},q:[]};w.window=w;
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','tutorial','tutorial.js'),'utf8'),vm.createContext(w));return {w,store,els}}
test('TU1 contenu : à quoi sert le jeu, enjeux, actions guidées, lieux, jeux, paliers, fin',()=>{
 const {w}=mk();assert.deepEqual(w.LCA.tutorial.steps(),['but','enjeux','marcher','parler','ecouter','lieux','jeux','paliers','fin']);
 const src=fs.readFileSync(path.join(__dirname,'..','js','tutorial','tutorial.js'),'utf8');
 assert.match(src,/apprendre les langues et les cultures d’Afrique en jouant/);assert.match(src,/transmettent surtout à l’oral/);assert.match(src,/brouillons/);assert.match(src,/Payer ne donne jamais un meilleur classement/);
 assert.match(src,/pc:.*ph:/s,'instructions ordinateur et téléphone');
});
test('TU2 première partie seulement : lancé si absent, jamais si déjà vu ; rejeu possible',()=>{
 const a=mk();a.w.LCA.tutorial.start();assert.equal(a.w.LCA.tutorial.isRunning(),true);
 const b=mk({'lca-tuto':'{"how":"fin"}'});b.w.LCA.tutorial.start();assert.equal(b.w.LCA.tutorial.isRunning(),false);
 b.w.LCA.tutorial.replay();assert.equal(b.w.LCA.tutorial.isRunning(),true);
});
test('TU3 branchement : enterGame lance le tutoriel à la toute première partie, l’aide le propose, e2e sans tutoriel parasite',()=>{
 const m=fs.readFileSync(path.join(__dirname,'..','js','main.js'),'utf8');assert.match(m,/const firstEver=!state\.started&&!panelTab/);assert.match(m,/firstEver&&LCA\.tutorial\)LCA\.tutorial\.start\(\)/);
 assert.match(fs.readFileSync(path.join(__dirname,'..','js','help','help.js'),'utf8'),/Revoir le tutoriel/);assert.match(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),/js\/tutorial\/tutorial\.js/);
});
