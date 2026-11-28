'use strict';
/* Fonction pédagogique des personnages (raconter, faire goûter, transmettre, expliquer, enseigner) et lieux du village : rien d'inventé. */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const T=require('../js/village/teach.js'),LF=require('../js/life/life.js');
const DATA=path.join(__dirname,'..','js','data');
function load(){const w={};w.window=w;const ctx=vm.createContext({window:w,console});vm.runInContext(fs.readFileSync(path.join(DATA,'common.js'),'utf8'),ctx);
 for(const f of fs.readdirSync(DATA).filter(x=>x.endsWith('.js')&&x!=='common.js'&&!/^map|^region/.test(x)))try{vm.runInContext(fs.readFileSync(path.join(DATA,f),'utf8'),ctx)}catch(e){}
 return w.LCA.langs}
const LANGS=load(),playable=Object.values(LANGS).filter(L=>L&&L.words&&L.words.length);
test('TE1 chaque personnage a une fonction pédagogique claire',()=>{
 assert.deepEqual(Object.keys(T.FUNCTIONS).sort(),['awa','drum','fatou','hist','ibou']);
 assert.equal(T.FUNCTIONS.awa.verb,'Raconte');assert.equal(T.FUNCTIONS.ibou.verb,'Enseigne');assert.equal(T.FUNCTIONS.hist.verb,'Explique');assert.equal(T.FUNCTIONS.drum.verb,'Transmet');
 assert.ok(playable.length>=40,'langues jouables : '+playable.length);
});
test('TE2 toutes les langues jouables : conversation complète, sans texte vide ni « undefined »',()=>{
 for(const L of playable)for(const id of Object.keys(T.FUNCTIONS)){const c=T.conversation(id,L);assert.ok(c&&c.pages.length>=2,L.name+' '+id);
  c.pages.forEach(p=>{assert.ok(p.fr&&p.fr.length>5,L.name+' '+id);assert.ok(!/undefined|null|NaN/.test(p.fr+p.wo),L.name+' '+id+' : '+p.fr)});
  c.learn.forEach(i=>assert.ok(i>=0&&i<L.words.length))}
});
test('TE3 rien d’inventé : tout mot affiché avec sa traduction existe dans les données de la langue',()=>{
 for(const L of playable){const known=new Set();L.words.forEach(w=>known.add(w[1]+'|'+w[2]));(L.tales||[]).forEach(t=>(t.vocab||[]).forEach(v=>known.add(v[0]+'|'+v[1])));
  for(const id of ['awa','fatou','ibou','drum']){T.conversation(id,L).pages.forEach(p=>{const m=/« ([^»]+) » veut dire « ([^»]+) »/.exec(p.fr);if(m)assert.ok(known.has(m[1]+'|'+m[2]),L.name+' '+id+' : '+m[0])})}}
});
test('TE4 donnée manquante = on le dit, sans inventer',()=>{
 const L={name:'Test',words:[],tales:[],greet:{}};const a=T.conversation('awa',L),f=T.conversation('fatou',L),h=T.conversation('hist',L);
 assert.match(a.pages.map(p=>p.fr).join(' '),/rien n’a été inventé/);assert.match(f.pages.map(p=>p.fr).join(' '),/rien n’a été inventé/);assert.match(h.pages.map(p=>p.fr).join(' '),/rien n’a été inventé/);
 assert.equal(a.learn.length,0);
});
test('TE5 lieux : école, espace des contes, marché, cuisine et place du village sont identifiables',()=>{
 const st=LF.layout(()=>true,{avoid:[[0,0,12],[0,38,3]]}).map(s=>({zone:s.zone,name:s.name,x:s.x,z:s.z,radius:s.radius}));
 const z=T.zones({stations:st,npcs:[{id:'ibou',pos:[30,-22]},{id:'awa',pos:[-19,-10.5]},{id:'drum',pos:[24,1.2]},{id:'hist',pos:[4,-44]}],place:{x:21,z:37,r:12}});
 const ids=z.map(x=>x.id);['ecole','contes','marche','cuisine','place'].forEach(i=>assert.ok(ids.includes(i),i));
 assert.deepEqual(ids.slice(0,5),['ecole','contes','marche','cuisine','place'],'ordre de visite conseillé');
 z.forEach(q=>{assert.ok(q.name&&q.icon&&q.r>0&&Number.isFinite(q.x))});
 const m=z.find(q=>q.id==='marche');assert.equal(T.zoneAt(z,m.x,m.z).id,'marche');assert.equal(T.zoneAt(z,500,500),null);
});
test('TE6 branchement : dialogues des 5 personnages en conversation, lieux, guidage, carte (contrôle du code)',()=>{
 const m=fs.readFileSync(path.join(__dirname,'..','js','main.js'),'utf8');
 assert.match(m,/function withConv\(n,base\)/);assert.match(m,/dialogForBase/);assert.match(m,/LCA\.zonesUI\.tick\(P\.x,P\.z\)/g);assert.match(m,/zoneTg\|\|curTarget/);assert.match(m,/LCA\.zonesUI\.zones\(\)\.forEach/);
 assert.equal((m.match(/LCA\.zonesUI\.tick\(P\.x,P\.z\)/g)||[]).length,2,'rendu 3D et 2D');
 const h=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');assert.match(h,/js\/village\/teach\.js/);assert.match(h,/js\/village\/zonesui\.js/);
});
