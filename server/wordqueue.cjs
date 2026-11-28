/* Mise à jour des mots par les joueurs ET l'IA, avec VALIDATION HUMAINE OBLIGATOIRE.
   Flux : proposition (joueur connecté ou suggestion de l'IA) → contrôles automatiques (format, doublon, filtre) → avis de l'IA (facultatif) → file « à valider »
          → un relecteur (locuteur) accepte ou refuse → seuls les mots ACCEPTÉS sont publiés (GET /v1/words/approved) et fusionnés par le jeu avec leur provenance.
   Jamais de publication automatique, jamais de traduction inventée par le code : un mot vient d'un joueur, d'une IA (marqué « ia », à valider) ou d'un relecteur.
   Stockage : mémoire ou fichier JSON (écriture atomique). Aucune donnée personnelle : seul l'identifiant interne du proposant est gardé pour limiter le spam. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const wordfilter=require('./wordfilter.cjs');
const LANG_RE=/^[a-z0-9_-]{2,30}$/,WORD_RE=/^[\p{L}\p{M}][\p{L}\p{M}\p{N} '’\-.?!·ɛɔŋɲƁɓɗƙʼ]{0,59}$/u,GROUPS=['s','f','m','n','c'];
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const clean=(s,n)=>String(s==null?'':s).replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const ROOT=path.join(__dirname,'..','js','data');
/* Lecture des mots existants depuis les fichiers de langue du jeu (exécutés dans un bac à sable sans accès au système). */
function loadLang(id){
 if(!LANG_RE.test(id))return null;const f=path.join(ROOT,id+'.js');if(!fs.existsSync(f))return null;
 const w={};w.window=w;const ctx=vm.createContext({window:w,console:{log(){}}});
 try{vm.runInContext(fs.readFileSync(path.join(ROOT,'common.js'),'utf8'),ctx,{timeout:1000});vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{timeout:1000})}catch(e){return null}
 return w.LCA&&w.LCA.langs&&w.LCA.langs[id]||null}
function createWordQueue(o){
 o=o||{};const now=o.now||Date.now,ai=o.ai||require('./ai/index.cjs').none(),dir=o.dataDir,file=dir?path.join(dir,'words.json'):null;
 const lang=o.loadLang||loadLang;
 const data=(file&&(()=>{try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){return null}})())||{v:1,items:{},by:{}};
 const save=()=>{if(file)try{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(data));fs.renameSync(file+'.tmp',file)}catch(e){}};
 const cache=new Map();const L=id=>{if(!cache.has(id))cache.set(id,lang(id));return cache.get(id)};
 const existing=id=>{const l=L(id);return l?l.words.map(w=>({word:w[1],fr:w[2]})):[]};
 const items=()=>Object.values(data.items);
 /* contrôles automatiques, déterministes (aucune IA) */
 function checks(langId,word,fr){
  if(!L(langId))return {ok:false,code:'bad_lang',error:'Langue inconnue.'};
  if(!WORD_RE.test(word))return {ok:false,code:'bad_word',error:'Mot invalide (lettres, espaces, apostrophe, tiret).'};
  if(fr.length<2||fr.length>80)return {ok:false,code:'bad_fr',error:'Sens français invalide (2 à 80 caractères).'};
  if(wordfilter.screen(word)||wordfilter.screen(fr))return {ok:false,code:'filtered',error:'Contenu non autorisé.'};
  const nw=norm(word);
  if(existing(langId).some(e=>norm(e.word)===nw))return {ok:false,code:'duplicate',error:'Ce mot existe déjà dans cette langue.'};
  if(items().some(i=>i.lang===langId&&i.status!=='rejected'&&norm(i.word)===nw))return {ok:false,code:'duplicate',error:'Ce mot est déjà proposé ou accepté.'};
  return {ok:true}}
 async function annotate(it){if(!ai.enabled)return;try{const l=L(it.lang),r=await ai.analyze({lang:it.lang,langName:l.name,group:it.group,word:it.word,fr:it.fr,existing:existing(it.lang)});
  if(r){it.ai={verdict:r.verdict,confidence:r.confidence,notes:r.notes,provider:ai.id,at:now()};save()}}catch(e){it.ai={error:true,provider:ai.id,at:now()};save()}}
 function add(src,x){
  if(/[<>]/.test(String(x.word)+String(x.fr)))return {ok:false,code:'bad_word',error:'Caractères interdits.'};
  const langId=clean(x.lang,30),word=clean(x.word,60),fr=clean(x.fr,80),group=GROUPS.includes(x.group)?x.group:'m';
  const c=checks(langId,word,fr);if(!c.ok)return c;
  const it={id:crypto.randomBytes(8).toString('base64url'),lang:langId,group,word,fr,note:clean(x.note,200),source:src,status:'pending',at:now(),ai:null,by:src==='joueur'?x.by:null,review:null};
  data.items[it.id]=it;if(Object.keys(data.items).length>20000){const o=items().filter(i=>i.status==='rejected').sort((a,b)=>a.at-b.at)[0];if(o)delete data.items[o.id]}save();return {ok:true,item:it}}
 /* proposition d'un joueur : 5 par jour et par compte */
 function submit(uid,x){const d=new Date(now()).toISOString().slice(0,10),b=data.by[uid]&&data.by[uid].d===d?data.by[uid]:(data.by[uid]={d,n:0});
  if(b.n>=5)return {ok:false,code:'quota',error:'Tu as déjà proposé 5 mots aujourd’hui. Merci ! Reviens demain.'};
  const r=add('joueur',Object.assign({},x,{by:crypto.createHash('sha256').update(uid).digest('hex').slice(0,12)}));if(r.ok){b.n++;save();annotate(r.item)}return r}
 /* l'IA propose des mots pour les sens déjà présents dans d'autres langues mais absents de celle-ci : TOUT reste « à valider » */
 async function aiSuggest(langId,count){
  if(!ai.enabled)return {ok:false,code:'no_provider',error:'Aucune IA n’est configurée : le jeu n’invente rien.'};
  const l=L(langId);if(!l)return {ok:false,code:'bad_lang',error:'Langue inconnue.'};
  const have=new Set(existing(langId).map(e=>norm(e.fr))),pool=new Map();
  for(const f of fs.readdirSync(ROOT)){if(!/\.js$/.test(f)||f==='common.js')continue;const o=L(f.slice(0,-3));if(!o)continue;for(const w of o.words){const k=norm(w[2]),e=pool.get(k);if(e)e.n++;else pool.set(k,{n:1,fr:w[2]})}}
  const missing=[...pool.entries()].filter(([k,v])=>!have.has(k)&&v.n>=3).sort((a,b)=>b[1].n-a[1].n).slice(0,Math.max(1,Math.min(20,count||10))).map(e=>e[1].fr);
  const r=await ai.suggest({lang:langId,langName:l.name,missing,existing:existing(langId)});let n=0;
  for(const s of r){if(!missing.includes(s.fr))continue;const a=add('ia',{lang:langId,word:s.word,fr:s.fr,note:s.notes});if(a.ok){a.item.ai={verdict:'ok',confidence:s.confidence,notes:s.notes,provider:ai.id,at:now(),proposer:true};n++}}
  save();return {ok:true,asked:missing.length,added:n}}
 function review(id,decision,reviewer,fix){const it=data.items[id];if(!it)return {ok:false,code:'not_found',error:'Introuvable.'};
  if(!['approved','rejected'].includes(decision))return {ok:false,code:'bad_decision',error:'Décision invalide.'};
  if(decision==='approved'&&fix){const w=clean(fix.word,60),f=clean(fix.fr,80);if(w&&WORD_RE.test(w))it.word=w;if(f&&f.length>=2)it.fr=f}
  it.status=decision;it.review={by:clean(reviewer,40)||'relecteur',at:now()};save();return {ok:true,item:it}}
 const queue=(status)=>items().filter(i=>!status||i.status===status).sort((a,b)=>b.at-a.at).slice(0,500);
 /* publication : UNIQUEMENT les mots validés par un humain, avec provenance */
 function approved(langId){const out=items().filter(i=>i.status==='approved'&&(!langId||i.lang===langId)).sort((a,b)=>a.review.at-b.review.at)
   .map(i=>({id:i.id,lang:i.lang,group:i.group,word:i.word,fr:i.fr,source:i.source,validatedBy:i.review.by,validatedAt:i.review.at}));
  return {updatedAt:out.reduce((m,i)=>Math.max(m,i.validatedAt),0),words:out}}
 function deleteBy(uid){const h=crypto.createHash('sha256').update(uid).digest('hex').slice(0,12);for(const i of items())if(i.by===h&&i.status!=='approved')delete data.items[i.id];delete data.by[uid];save()}
 return {submit,aiSuggest,review,queue,approved,checks,deleteBy,ai,_data:data}}
module.exports={createWordQueue,loadLang,norm};
