/* Fournisseurs d'IA pour la mise à jour des mots, derrière une interface unique et INTERCHANGEABLE :
     id, enabled, analyze({lang,langName,group,word,fr,existing}) -> {verdict:'ok'|'doublon'|'incoherent'|'douteux', confidence:0..1, notes}
     suggest({lang,langName,missing:[français…],existing}) -> [{fr,word,confidence,notes}]
   RÈGLES (non négociables) : la clé reste côté serveur (variable d'environnement, jamais envoyée au navigateur) ; la sortie de l'IA est une PROPOSITION :
   elle n'est jamais publiée sans validation humaine (server/wordqueue.cjs) ; l'IA doit répondre « incertain » plutôt qu'inventer ; tout est marqué source « ia ».
   « none » : aucune IA (par défaut) ; « anthropic » : appel HTTPS à l'API Messages (NON testé contre l'API réelle dans ce dépôt : aucune clé fournie) ;
   un autre fournisseur s'ajoute en respectant la même interface. Pour les tests : un faux fournisseur injecté. */
'use strict';
const VERDICTS=['ok','doublon','incoherent','douteux'];
function none(){return {id:'none',enabled:false,async analyze(){return null},async suggest(){return []}}}
function parseJson(t){const m=/[\[{][\s\S]*[\]}]/.exec(String(t||''));if(!m)return null;try{return JSON.parse(m[0])}catch(e){return null}}
const clamp=n=>Number.isFinite(+n)?Math.max(0,Math.min(1,+n)):0;
const str=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,n);
function anthropic(o){
 const key=o.key,model=o.model||'claude-sonnet-5-5',fx=o.fetch||globalThis.fetch,url=o.url||'https://api.anthropic.com/v1/messages';
 if(!key)return none();
 async function call(system,user){
  const res=await fx(url,{method:'POST',headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01'},body:JSON.stringify({model,max_tokens:1500,system,messages:[{role:'user',content:user}]}),signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Object.assign(new Error('IA indisponible ('+res.status+')'),{status:503,code:'ai_unavailable'});
  const j=await res.json();return parseJson(j&&j.content&&j.content[0]&&j.content[0].text)}
 const SYS='Tu aides à relire un dictionnaire de langues africaines pour un jeu éducatif. Tu ne dois JAMAIS inventer : si tu n’es pas sûr, réponds incertain/douteux avec une confiance basse. Réponds uniquement en JSON.';
 return {id:'anthropic',enabled:true,
  async analyze(x){const r=await call(SYS,'Langue : '+x.langName+'. Mot proposé : « '+x.word+' » = « '+x.fr+' ». Mots déjà présents (échantillon) : '+JSON.stringify((x.existing||[]).slice(0,40))+'. Réponds {"verdict":"ok|doublon|incoherent|douteux","confidence":0..1,"notes":"une phrase"}.');
   if(!r||!VERDICTS.includes(r.verdict))return null;return {verdict:r.verdict,confidence:clamp(r.confidence),notes:str(r.notes,300)}},
  async suggest(x){const r=await call(SYS,'Langue : '+x.langName+'. Propose la traduction de ces mots français SEULEMENT si tu es sûr : '+JSON.stringify(x.missing.slice(0,20))+'. Réponds {"items":[{"fr":"…","word":"…","confidence":0..1,"notes":"…"}]} ; omets tout mot dont tu n’es pas sûr.');
   const a=r&&Array.isArray(r.items)?r.items:[];return a.filter(i=>i&&i.fr&&i.word).map(i=>({fr:str(i.fr,80),word:str(i.word,80),confidence:clamp(i.confidence),notes:str(i.notes,200)}))}}}
function create(name,o){return name==='anthropic'?anthropic(o||{}):none()}
module.exports={create,none,anthropic,VERDICTS};
