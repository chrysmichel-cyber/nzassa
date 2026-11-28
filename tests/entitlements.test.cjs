'use strict';
/* Paliers Coulé / Semi-coulé / Debout : quotas, jeux, équité du classement, paiement simulé, routes HTTP, application réelle dans le quiz. */
const test=require('node:test'),assert=require('node:assert'),http=require('node:http');
const WebSocket=require('ws');
const {createEntitlements}=require('../server/entitlements.cjs'),payments=require('../server/payments/index.cjs');
const {createServer}=require('../server/server.cjs'),S=require('../js/quiz/scoring.js');
const U='11111111-1111-4111-8111-111111111111',DAY=86400000;
const T=S.TEACHER,TOK={'tok.a.a':U};

test('EN1 offres : Coulé 0 F, Semi-coulé 2 000 F, Debout 5 000 F ; quotas du quiz 1 / 5 / illimité',()=>{
 let t=1e12;const e=createEntitlements({now:()=>t}),P=e.config.plans;
 assert.deepEqual([P.coule.priceXof,P.semi_coule.priceXof,P.debout.priceXof],[0,2000,5000]);
 assert.equal(e.state(U).plan,'coule');assert.equal(e.quizCan(U).ok,true);e.quizConsume(U);
 const q=e.quizCan(U);assert.equal(q.ok,false);assert.equal(q.code,'quota');
 e.grant(U,'semi_coule');assert.equal(e.state(U).quizPerDay,5);assert.equal(e.quizCan(U).ok,true);
 e.grant(U,'debout');assert.equal(e.state(U).quizLeft,-1);for(let i=0;i<30;i++)e.quizConsume(U);assert.equal(e.quizCan(U).ok,true);
});
test('EN2 équité : seul le premier essai du jour compte pour le classement, quel que soit le palier',()=>{
 const e=createEntitlements({now:()=>1e12});e.grant(U,'debout');
 assert.equal(e.quizConsume(U).ranked,true);assert.equal(e.quizConsume(U).ranked,false);assert.equal(e.quizConsume(U).ranked,false);
});
test('EN3 le quota se remet à zéro le lendemain ; le palier expire à la date de fin',()=>{
 let t=Date.UTC(2026,10,28,10);const e=createEntitlements({now:()=>t});e.quizConsume(U);assert.equal(e.quizCan(U).ok,false);
 t+=DAY;assert.equal(e.quizCan(U).ok,true);
 e.grant(U,'semi_coule');assert.equal(e.planId(U),'semi_coule');t+=31*DAY;assert.equal(e.planId(U),'coule');
});
test('EN4 jeux par palier ; invité = Coulé ; renouveler prolonge sans perdre de jours',()=>{
 let t=1e12;const e=createEntitlements({now:()=>t});
 assert.equal(e.gameAllowed(U,'awale'),true);assert.equal(e.gameAllowed(U,'echecs'),false);assert.equal(e.gameAllowed('g:abc','dames'),false);
 e.grant(U,'semi_coule');assert.equal(e.gameAllowed(U,'dames'),true);assert.equal(e.gameAllowed(U,'echecs'),false);
 e.grant(U,'debout');assert.equal(e.gameAllowed(U,'echecs'),true);
 const a=e.state(U).until;e.grant(U,'debout');assert.equal(e.state(U).until,a+30*DAY);
 assert.throws(()=>e.grant('g:x','debout'));assert.throws(()=>e.grant(U,'coule'));assert.throws(()=>e.grant(U,'inconnu'));
});
test('EN5 paiement : « none » refuse sans rien simuler ; « sandbox » est marqué simulé',async()=>{
 await assert.rejects(()=>payments.create('none').createCheckout({}),e=>e.code==='payments_unavailable');
 const s=payments.create('sandbox');assert.equal(s.simulated,true);const c=await s.createCheckout({uid:U,plan:'debout',amountXof:5000});assert.equal(c.simulated,true);
});
function req(port,method,path,body,tok){return new Promise((ok,ko)=>{const d=body?JSON.stringify(body):null,r=http.request({host:'127.0.0.1',port,method,path,headers:Object.assign({'content-type':'application/json'},tok?{authorization:'Bearer '+tok}:{})},res=>{let b='';res.on('data',c=>b+=c);res.on('end',()=>ok({status:res.statusCode,json:b?JSON.parse(b):null}))});r.on('error',ko);if(d)r.write(d);r.end()})}
const mk=o=>createServer(Object.assign({secret:'t',legacy:false,verifyToken:async t=>TOK[t]?{sub:TOK[t],exp:0}:null,realtime:{tickMs:25,joinTimeoutMs:1500},quiz:{config:{countdownMs:200,revealMs:50,questions:10,timeMs:3000}}},o));
const up=async o=>{const s=mk(o);await new Promise(r=>s.listen(0,'127.0.0.1',r));return {s,port:s.address().port,close:()=>new Promise(r=>{s.close(r);s.closeAllConnections&&s.closeAllConnections()})}};
test('EN6 routes HTTP : offres publiques ; paiement désactivé par défaut ; sandbox → palier activé ; code démo',async()=>{
 const a=await up();try{
  const pl=await req(a.port,'GET','/v1/plans');assert.equal(pl.status,200);assert.equal(pl.json.plans.length,3);assert.equal(pl.json.payment.enabled,false);
  assert.equal((await req(a.port,'GET','/v1/entitlement')).json.plan,'coule');
  assert.equal((await req(a.port,'POST','/v1/checkout',{plan:'debout'})).status,401);
  const off=await req(a.port,'POST','/v1/checkout',{plan:'debout'},'tok.a.a');assert.equal(off.status,503);assert.equal(off.json.code,'payments_unavailable');
 }finally{await a.close()}
 const b=await up({payment:'sandbox',demoCode:'JURY-2026'});try{
  assert.equal((await req(b.port,'GET','/v1/plans')).json.payment.simulated,true);
  assert.equal((await req(b.port,'POST','/v1/checkout',{plan:'coule'},'tok.a.a')).status,400);
  const c=await req(b.port,'POST','/v1/checkout',{plan:'semi_coule'},'tok.a.a');assert.equal(c.status,201);assert.equal(c.json.amountXof,2000);assert.equal(c.json.simulated,true);
  assert.equal((await req(b.port,'GET','/v1/entitlement',null,'tok.a.a')).json.plan,'coule','rien n’est activé avant confirmation');
  const ok=await req(b.port,'POST','/v1/checkout/confirm',{paymentId:c.json.paymentId},'tok.a.a');assert.equal(ok.json.plan,'semi_coule');
  assert.equal((await req(b.port,'POST','/v1/checkout/confirm',{paymentId:'sbx_x'},'tok.a.a')).status,404);
  assert.equal((await req(b.port,'POST','/v1/entitlement/redeem',{code:'faux'},'tok.a.a')).status,403);
  assert.equal((await req(b.port,'POST','/v1/entitlement/redeem',{code:'JURY-2026'},'tok.a.a')).json.plan,'debout');
 }finally{await b.close()}
});
function client(port){const ws=new WebSocket('ws://127.0.0.1:'+port+'/v1/ws'),c={ws,msgs:[],waiters:[]};
 ws.on('message',d=>{const m=JSON.parse(d);c.msgs.push(m);if(m.t==='qzp')ws.send(JSON.stringify({t:'qzp',n:m.n}));c.waiters=c.waiters.filter(w=>!w(m))});
 c.opened=new Promise((ok,ko)=>{ws.on('open',ok);ws.on('error',ko)});c.send=m=>ws.send(JSON.stringify(m));
 c.wait=(f,ms)=>new Promise((ok,ko)=>{const h=c.msgs.find(f);if(h)return ok(h);const to=setTimeout(()=>ko(new Error('délai')),ms||4000);c.waiters.push(m=>{if(m&&f(m)){clearTimeout(to);ok(m);return true}return false})});return c}
test('EN7 quiz réel : 2e essai du jour refusé en Coulé ; en Semi-coulé il est accepté mais hors classement',async()=>{
 const a=await up();try{
  const c=client(a.port);await c.opened;c.send({t:'join',name:'Ama',room:'wolof',consent:true,x:T.x,z:T.z,token:'tok.a.a'});await c.wait(m=>m.t==='welcome');
  c.send({t:'qz',op:'start'});const st=await c.wait(m=>m.t==='qz'&&m.ev==='start');assert.equal(st.ranked,true);
  c.send({t:'qz',op:'abandon'});await c.wait(m=>m.t==='qz'&&m.ev==='left');
  c.send({t:'qz',op:'start'});const e=await c.wait(m=>m.t==='qz'&&m.ev==='err'&&m.code==='quota');assert.match(e.error,/essai/);
  a.s.entitlements.grant(U,'semi_coule');
  c.send({t:'qz',op:'start'});const st2=await c.wait(m=>m.t==='qz'&&m.ev==='start'&&m!==st);assert.equal(st2.ranked,false,'essai supplémentaire = entraînement');
 }finally{await a.close()}
});
test('EN8 tables réelles : échecs refusés en Coulé (observer reste libre), acceptés en Debout',async()=>{
 const a=await up({tables:{}});try{
  const CORE=require('../js/games/core.js'),tb=CORE.TABLES.find(x=>x.game==='echecs');
  const c=client(a.port);await c.opened;c.send({t:'join',name:'Ama',room:'wolof',consent:true,x:tb.x,z:tb.z,token:'tok.a.a'});await c.wait(m=>m.t==='welcome');
  c.send({t:'tbl',op:'sit',table:tb.id});const e=await c.wait(m=>m.t==='tbl'&&m.ev==='err'&&m.code==='palier');assert.match(e.error,/palier/i);
  a.s.entitlements.grant(U,'debout');c.send({t:'tbl',op:'sit',table:tb.id});await c.wait(m=>m.t==='tbl'&&m.ev==='resume');
 }finally{await a.close()}
});
