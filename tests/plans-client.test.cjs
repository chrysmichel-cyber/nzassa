'use strict';
/* Client : valeurs de repli = plans.json, verrous d'interface, quiz hors connexion, fusion des mots validés, aide guidée (contenu et voix). */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),JSONP=require('../server/plans.json');
function sandbox(extra){const store={};const w={LCA:{config:{apiBase:'http://x'}},localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)}},
 document:{readyState:'complete',addEventListener(){},getElementById(){return null},createElement(){return {style:{},addEventListener(){},setAttribute(){},appendChild(){},querySelector(){return null}}},body:{appendChild(){}},dispatchEvent(){}},
 CustomEvent:function(){},fetch:async()=>{throw new Error('hors ligne')},addEventListener(){},setInterval(){},setTimeout(){}};
 w.window=w;Object.assign(w,extra||{});const ctx=vm.createContext(w);return {ctx,w,run:f=>vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx),store}}
test('PC1 valeurs de repli du client = server/plans.json (prix, quotas, jeux, musée)',()=>{
 const s=sandbox();s.run('js/plans/plans.js');const F=s.w.LCA.plans.FALLBACK;
 assert.equal(F.periodDays,JSONP.periodDays);assert.equal(F.rankedPerDay,JSONP.rankedPerDay);assert.equal(F.museumPreviewItems,JSONP.museumPreviewItems);
 for(const p of F.plans){const j=JSONP.plans[p.id];assert.ok(j,p.id);['name','priceXof','quizPerDay','museum','tagline'].forEach(k=>assert.equal(p[k],j[k],p.id+'.'+k));assert.deepEqual(p.games,j.games)}
 assert.equal(F.plans.length,Object.keys(JSONP.plans).length);
});
test('PC2 hors connexion : palier Coulé ; musée en aperçu ; seul l’awalé ; 1 quiz par jour (verrou d’interface)',()=>{
 const s=sandbox();s.run('js/plans/plans.js');const P=s.w.LCA.plans;
 assert.equal(P.state().plan,'coule');assert.equal(P.museumLevel(),'apercu');assert.equal(P.allowGame('awale'),true);assert.equal(P.allowGame('echecs'),false);
 assert.equal(P.localQuizTry(),true);assert.equal(P.localQuizTry(),false);
 assert.equal(P.price(2000),'2 000 F');assert.equal(P.price(0),'0 F');
});
test('PC3 fusion des mots : seulement validés par un humain, sans doublon, provenance conservée',()=>{
 const s=sandbox();s.w.LCA.langs={wolof:{words:[['s','Jërëjëf','Merci']],W:[{g:'s',wo:'Jërëjëf',fr:'Merci'}]}};s.run('js/words/sync.js');const L=s.w.LCA.langs.wolof;
 const n=s.w.LCA.wordSync.merge([{id:'1',lang:'wolof',group:'m',word:'Xaalis',fr:'Argent',validatedBy:'Awa',source:'joueur'},{id:'2',lang:'wolof',word:'Pirate',fr:'x'},{id:'3',lang:'wolof',word:'jërëjëf',fr:'Merci',validatedBy:'Awa'},{id:'4',lang:'inconnue',word:'a',fr:'b',validatedBy:'x'}]);
 assert.equal(n,1);assert.equal(L.words.length,2);assert.equal(L.W[1].prov.validatedBy,'Awa');assert.equal(s.w.LCA.wordSync.merge([{id:'1',lang:'wolof',word:'Xaalis',fr:'Argent',validatedBy:'Awa'}]),0,'idempotent');
});
test('PC4 aide : 9 sujets, chacun avec pictogramme, texte ordinateur ET téléphone, phrase à lire ; aucune phrase vide',()=>{
 const s=sandbox();s.run('js/help/help.js');const H=s.w.LCA.help;
 assert.deepEqual(H.topics(),['marcher','regarder','parler','mots','musee','jeux','quiz','menu','paliers']);
 const src=fs.readFileSync(path.join(root,'js/help/help.js'),'utf8');const m=src.match(/\{id:'[a-z]+',ic:'[^']+',t:'[^']+',pc:'[^']+',ph:'[^']+',say:'[^']+'\}/g);assert.equal(m.length,9);
 assert.equal(H.canSpeak(),false,'sans synthèse vocale : on le dit, on ne fait pas semblant');
});
test('PC5 l’aide ne ment pas : les touches annoncées existent dans le jeu, et les prix sont ceux des offres',()=>{
 const main=fs.readFileSync(path.join(root,'js/main.js'),'utf8'),help=fs.readFileSync(path.join(root,'js/help/help.js'),'utf8');
 assert.match(main,/keys\.w\|\|keys\.z\|\|keys\.arrowup/);assert.match(main,/keys\.a\|\|keys\.q/);assert.match(main,/k==='m'/);assert.match(main,/k==='e'/);
 assert.match(help,/deux mille francs/);assert.match(help,/cinq mille francs/);assert.equal(JSONP.plans.semi_coule.priceXof,2000);assert.equal(JSONP.plans.debout.priceXof,5000);
});
