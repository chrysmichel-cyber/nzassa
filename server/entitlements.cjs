/* Accès par palier (Coulé / Semi-coulé / Debout) : quotas du quiz, jeux, musée. LE SERVEUR FAIT AUTORITÉ.
   Règle d'équité : payer n'achète JAMAIS un meilleur classement. Seul le premier essai de la journée compte pour le classement (rankedPerDay) ;
   les essais supplémentaires, payés ou non, sont de l'entraînement. Les invités n'ont pas de compte : palier Coulé, quota lié à la connexion.
   Stockage : mémoire ou fichier JSON (écriture atomique), derrière la même idée d'interface que quizstore. Aucun numéro de téléphone ni donnée bancaire n'est conservé ici. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const CFG=require('./plans.json'),DAY=86400000;
const dayOf=t=>new Date(t).toISOString().slice(0,10);
function publicPlans(cfg){cfg=cfg||CFG;return Object.entries(cfg.plans).map(([id,p])=>Object.assign({id},p))}
function fileIO(file){return {load(){try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){return null}},
 save(d){fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(d));fs.renameSync(tmp,file)}}}
function createEntitlements(o){
 o=o||{};const cfg=o.config||CFG,now=o.now||Date.now,io=o.dataDir?fileIO(path.join(o.dataDir,'entitlements.json')):null;
 const data=(io&&io.load())||{v:1,users:{},usage:{},payments:{}};
 const save=()=>{if(io)try{io.save(data)}catch(e){}};
 const planDef=id=>cfg.plans[id]||cfg.plans.coule;
 const isUid=k=>typeof k==='string'&&!k.startsWith('g:');
 function planId(key){if(!isUid(key))return 'coule';const u=data.users[key];return u&&u.until>now()&&cfg.plans[u.plan]?u.plan:'coule'}
 function state(key){const id=planId(key),p=planDef(id),u=isUid(key)?data.users[key]:null,t=now(),us=data.usage[key],used=us&&us.day===dayOf(t)?us.n:0;
  const lim=p.quizPerDay;return {plan:id,name:p.name,until:id!=='coule'&&u?u.until:null,quizPerDay:lim,quizUsed:used,quizLeft:lim<0?-1:Math.max(0,lim-used),museum:p.museum,games:p.games.slice(),rankedPerDay:cfg.rankedPerDay}}
 /* Peut-on lancer un quiz ? (sans consommer) */
 function quizCan(key){const s=state(key);return s.quizLeft===0?{ok:false,code:'quota',error:'Tu as utilisé tes '+s.quizPerDay+' essai'+(s.quizPerDay>1?'s':'')+' du quiz aujourd’hui. Reviens demain, ou passe à un palier supérieur.',state:s}:{ok:true,state:s}}
 /* Consomme un essai : renvoie son numéro dans la journée et s'il compte pour le classement. */
 function quizConsume(key){const t=now(),d=dayOf(t),us=data.usage[key]&&data.usage[key].day===d?data.usage[key]:(data.usage[key]={day:d,n:0});us.n++;
  if(Object.keys(data.usage).length>20000){for(const k of Object.keys(data.usage))if(data.usage[k].day!==d)delete data.usage[k]}
  save();return {attempt:us.n,ranked:us.n<=cfg.rankedPerDay}}
 const gameAllowed=(key,game)=>planDef(planId(key)).games.includes(game);
 const museumLevel=key=>planDef(planId(key)).museum;
 function grant(uid,plan,days,ref){if(!isUid(uid)||!cfg.plans[plan]||plan==='coule')throw new Error('palier invalide');
  const t=now(),u=data.users[uid]||(data.users[uid]={plan:'coule',until:0,log:[]}),base=u.plan===plan&&u.until>t?u.until:t;
  u.plan=plan;u.until=base+(days||cfg.periodDays)*DAY;u.log.push({at:t,plan,days:days||cfg.periodDays,ref:String(ref||'').slice(0,40)});if(u.log.length>50)u.log.shift();save();return state(uid)}
 function payment(id){return data.payments[id]||null}
 function record(id,p){data.payments[id]=p;if(Object.keys(data.payments).length>5000)delete data.payments[Object.keys(data.payments)[0]];save()}
 function deleteUser(uid){delete data.users[uid];delete data.usage[uid];save()}
 return {state,planId,quizCan,quizConsume,gameAllowed,museumLevel,grant,payment,record,deleteUser,config:cfg,_data:data}}
module.exports={createEntitlements,publicPlans,dayOf};
