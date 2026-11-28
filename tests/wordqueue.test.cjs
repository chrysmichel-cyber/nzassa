'use strict';
/* Mise à jour des mots : contrôles automatiques, IA = proposition seulement, validation humaine obligatoire, publication avec provenance. */
const test=require('node:test'),assert=require('node:assert'),http=require('node:http');
const {createWordQueue}=require('../server/wordqueue.cjs'),AI=require('../server/ai/index.cjs'),{createServer}=require('../server/server.cjs');
const U='11111111-1111-4111-8111-111111111111';
const fake=(over)=>Object.assign({id:'fake',enabled:true,async analyze(x){return {verdict:'ok',confidence:0.8,notes:'plausible'}},async suggest(x){return x.missing.slice(0,2).map(fr=>({fr,word:'Test'+fr.length,confidence:0.4,notes:'à vérifier'}))}},over);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('WQ1 contrôles : langue inconnue, mot invalide, doublon d’un mot existant, filtre',()=>{
 const q=createWordQueue({});
 assert.equal(q.submit(U,{lang:'nimporte',word:'Ba',fr:'Test'}).code,'bad_lang');
 assert.equal(q.submit(U,{lang:'wolof',word:'<b>',fr:'Test'}).code,'bad_word');
 assert.equal(q.submit(U,{lang:'wolof',word:'Jërëjëf',fr:'Merci'}).code,'duplicate');
 assert.equal(q.submit(U,{lang:'wolof',word:'Xaalis',fr:'Argent'}).ok,true);
 assert.equal(q.submit(U,{lang:'wolof',word:'xaalis',fr:'Argent'}).code,'duplicate','doublon dans la file');
});
test('WQ2 quota : 5 propositions par jour et par compte',()=>{
 const q=createWordQueue({});const w=['Aaa','Bbb','Ccc','Ddd','Eee'];w.forEach(x=>assert.equal(q.submit(U,{lang:'wolof',word:x,fr:'Mot '+x}).ok,true));
 assert.equal(q.submit(U,{lang:'wolof',word:'Fff',fr:'Mot'}).code,'quota');
});
test('WQ3 rien n’est publié avant validation ; la validation publie avec provenance ; un refus ne publie rien',()=>{
 const q=createWordQueue({now:()=>5000});const a=q.submit(U,{lang:'wolof',word:'Xaalis',fr:'Argent'}).item,b=q.submit(U,{lang:'wolof',word:'Zzzz',fr:'Autre'}).item;
 assert.equal(q.approved('wolof').words.length,0);
 q.review(a.id,'approved','Awa, locutrice');q.review(b.id,'rejected','Awa');
 const p=q.approved('wolof');assert.equal(p.words.length,1);assert.equal(p.words[0].word,'Xaalis');assert.equal(p.words[0].validatedBy,'Awa, locutrice');assert.equal(p.words[0].source,'joueur');
 assert.equal(q.review('x','approved','a').code,'not_found');assert.equal(q.review(a.id,'peut-etre','a').code,'bad_decision');
});
test('WQ4 IA : avis ajouté sur la proposition, jamais décisif ; sans IA, aucun avis et aucune invention',async()=>{
 const q=createWordQueue({ai:fake()});const it=q.submit(U,{lang:'wolof',word:'Xaalis',fr:'Argent'}).item;await sleep(20);
 assert.equal(it.ai.verdict,'ok');assert.equal(it.status,'pending','l’avis de l’IA ne publie rien');
 const q2=createWordQueue({});const r=await q2.aiSuggest('wolof',5);assert.equal(r.code,'no_provider');
 assert.equal(AI.create('anthropic',{}).enabled,false,'sans clé : pas d’IA');assert.equal(AI.create('none').enabled,false);
});
test('WQ5 IA : suggestions pour les sens manquants, marquées « ia », toutes « à valider » ; une IA qui panne n’empêche pas la proposition',async()=>{
 const q=createWordQueue({ai:fake()});const r=await q.aiSuggest('wolof',5);assert.equal(r.ok,true);assert.ok(r.added>=1);
 const it=q.queue('pending');assert.ok(it.length>=1);assert.ok(it.every(i=>i.source==='ia'&&i.status==='pending'));assert.equal(q.approved().words.length,0);
 const q3=createWordQueue({ai:fake({async analyze(){throw new Error('panne')}})});const s=q3.submit(U,{lang:'wolof',word:'Xaalis',fr:'Argent'});await sleep(20);assert.equal(s.ok,true);assert.equal(s.item.ai.error,true);
});
test('WQ6 mode anthropic : requête serveur-à-serveur, clé en en-tête, réponse JSON validée (API simulée)',async()=>{
 let seen;const fx=async(u,o)=>{seen={u,o};return {ok:true,json:async()=>({content:[{text:'{"verdict":"douteux","confidence":1.7,"notes":"orthographe étrange"}'}]})}};
 const ai=AI.create('anthropic',{key:'k-secret',fetch:fx});const r=await ai.analyze({langName:'Wolof',word:'x',fr:'y',existing:[]});
 assert.equal(r.verdict,'douteux');assert.equal(r.confidence,1,'confiance bornée');assert.equal(seen.o.headers['x-api-key'],'k-secret');
 const bad=AI.create('anthropic',{key:'k',fetch:async()=>({ok:true,json:async()=>({content:[{text:'{"verdict":"parfait"}'}]})})});assert.equal(await bad.analyze({}),null,'verdict inconnu rejeté');
});
function req(port,method,path,body,h){return new Promise((ok,ko)=>{const d=body?JSON.stringify(body):null,r=http.request({host:'127.0.0.1',port,method,path,headers:Object.assign({'content-type':'application/json'},h||{})},res=>{let b='';res.on('data',c=>b+=c);res.on('end',()=>ok({status:res.statusCode,json:b?JSON.parse(b):null}))});r.on('error',ko);if(d)r.write(d);r.end()})}
test('WQ7 routes : proposer (compte), relire (jeton relecteur), publier ; relecture fermée sans jeton',async()=>{
 const mk=o=>createServer(Object.assign({secret:'t',legacy:false,quiz:false,tables:false,verifyToken:async t=>t==='tok.a.a'?{sub:U,exp:0}:null},o));
 const s=mk({adminToken:'REL-123',ai:fake()});await new Promise(r=>s.listen(0,'127.0.0.1',r));const port=s.address().port;
 try{
  assert.equal((await req(port,'POST','/v1/words/submit',{lang:'wolof',word:'Xaalis',fr:'Argent'})).status,401);
  const sub=await req(port,'POST','/v1/words/submit',{lang:'wolof',word:'Xaalis',fr:'Argent'},{authorization:'Bearer tok.a.a'});assert.equal(sub.status,202);
  assert.equal((await req(port,'GET','/v1/words/approved?lang=wolof')).json.words.length,0);
  assert.equal((await req(port,'GET','/v1/words/queue')).status,403);
  const q=await req(port,'GET','/v1/words/queue',null,{'x-nzassa-admin':'REL-123'});assert.equal(q.json.items.length,1);
  assert.equal((await req(port,'POST','/v1/words/review',{id:sub.json.id,decision:'approved',reviewer:'Awa'},{'x-nzassa-admin':'REL-123'})).status,200);
  const pub=await req(port,'GET','/v1/words/approved?lang=wolof');assert.equal(pub.json.words[0].word,'Xaalis');assert.equal(pub.json.words[0].validatedBy,'Awa');
  assert.equal((await req(port,'POST','/v1/words/ai-suggest',{lang:'wolof',count:3},{'x-nzassa-admin':'REL-123'})).status,200);
 }finally{await new Promise(r=>{s.close(r);s.closeAllConnections&&s.closeAllConnections()})}
 const s2=mk({});await new Promise(r=>s2.listen(0,'127.0.0.1',r));
 try{assert.equal((await req(s2.address().port,'GET','/v1/words/queue')).status,404);assert.equal((await req(s2.address().port,'GET','/v1/words/info')).json.ai.enabled,false)}finally{await new Promise(r=>{s2.close(r);s2.closeAllConnections&&s2.closeAllConnections()})}
});
