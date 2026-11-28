/* Paliers d'accès (Coulé 0 F · Semi-coulé 2 000 F · Debout 5 000 F) : affichage, verrous et achat.
   LE SERVEUR FAIT AUTORITÉ (quiz et tables en ligne : server/entitlements.cjs). Ici on n'affiche que ce que le serveur renvoie.
   Hors connexion, le jeu applique le palier « Coulé » localement : c'est un verrou d'interface, pas une sécurité (un navigateur ne peut pas protéger un contenu hors ligne).
   Paiement : « none » = rien n'est encaissé et le jeu le dit ; « sandbox » = SIMULATION marquée DÉMO ; un vrai fournisseur se branche côté serveur. */
(function(LCA){
 'use strict';
 /* Valeurs de repli (hors connexion) : IDENTIQUES à server/plans.json (vérifié par tests/plans-client.test.cjs). */
 const FALLBACK={periodDays:30,rankedPerDay:1,museumPreviewItems:3,payment:{provider:'none',simulated:false,enabled:false},plans:[
  {id:'coule',name:'Coulé',rank:0,priceXof:0,quizPerDay:1,museum:'apercu',games:['awale'],tagline:'Pour découvrir'},
  {id:'semi_coule',name:'Semi-coulé',rank:1,priceXof:2000,quizPerDay:5,museum:'complet',games:['awale','dames','bataille','menteur'],tagline:'Pour jouer régulièrement'},
  {id:'debout',name:'Debout',rank:2,priceXof:5000,quizPerDay:-1,museum:'complet',games:['awale','dames','echecs','bataille','menteur','belote'],tagline:'Tout le village, sans limite'}]};
 const GAMES={awale:'Awalé',dames:'Dames',echecs:'Échecs',bataille:'Bataille',menteur:'Menteur',belote:'Belote'};
 let cat=FALLBACK,me=null,tokenFn=null,modal=null,lastKind='',busy=false,msg='';
 const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const base=()=>(LCA.config&&LCA.config.apiBase)||'';
 const price=n=>n?String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' F':'0 F';
 const planOf=id=>cat.plans.find(p=>p.id===id)||cat.plans[0];
 function mine(){return me||{plan:'coule',quizPerDay:planOf('coule').quizPerDay,quizLeft:null,museum:planOf('coule').museum,games:planOf('coule').games,account:false}}
 /* ---- verrous (interface) ---- */
 const allowGame=g=>!g||mine().games.includes(g);
 const museumLevel=()=>mine().museum;
 const previewCount=()=>cat.museumPreviewItems;
 const day=()=>new Date().toISOString().slice(0,10);
 function localQuiz(){try{const j=JSON.parse(localStorage.getItem('lca-quizday')||'{}');return j.d===day()?j.n:0}catch(e){return 0}}
 /* Quiz hors connexion : essai compté sur l'appareil (verrou d'interface). En ligne, c'est le serveur qui décide. */
 function localQuizTry(){const lim=mine().quizPerDay;if(lim<0)return true;const n=localQuiz();if(n>=lim)return false;try{localStorage.setItem('lca-quizday',JSON.stringify({d:day(),n:n+1}))}catch(e){}return true}
 /* ---- réseau ---- */
 async function jget(path,withTok){const h={};if(withTok&&tokenFn){const t=await tokenFn();if(t)h.authorization='Bearer '+t}const r=await fetch(base()+path,{headers:h,cache:'no-store'});if(!r.ok)throw new Error(String(r.status));return r.json()}
 async function jpost(path,body){const h={'content-type':'application/json'};const t=tokenFn?await tokenFn():null;if(t)h.authorization='Bearer '+t;const r=await fetch(base()+path,{method:'POST',headers:h,body:JSON.stringify(body||{})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'Erreur'),{code:j.code,status:r.status});return j}
 async function init(opts){if(opts&&opts.getToken)tokenFn=opts.getToken;try{const j=await jget('/v1/plans');if(j&&Array.isArray(j.plans)&&j.plans.length)cat=j}catch(e){}await refresh()}
 async function refresh(){try{me=await jget('/v1/entitlement',true)}catch(e){/* hors ligne : on reste sur Coulé */}if(modal&&!modal.hidden)render();document.dispatchEvent(new CustomEvent('lca-plan',{detail:mine()}))}
 /* ---- fenêtre « Choisir mon palier » ---- */
 const KIND={museum:{ic:'🏛️',t:'Le musée complet est réservé aux paliers payants.',s:'En Coulé, tu vois un aperçu de '+3+' objets.'},game:{ic:'🎲',t:'Ce jeu fait partie d’un palier supérieur.',s:'Tu peux toujours regarder une partie gratuitement.'},quiz:{ic:'❓',t:'Tu as utilisé tes essais du quiz aujourd’hui.',s:'Reviens demain, ou choisis un palier avec plus d’essais.'},plans:{ic:'⭐',t:'Choisis ton palier',s:'Payer donne plus d’accès, jamais un meilleur classement.'}};
 function perks(p){const q=p.quizPerDay<0?'Quiz : essais illimités':'Quiz : '+p.quizPerDay+' essai'+(p.quizPerDay>1?'s':'')+' par jour';
  const m=p.museum==='complet'?'Musée complet':'Musée : aperçu ('+cat.museumPreviewItems+' objets)';
  const g='Jeux : '+p.games.map(x=>GAMES[x]||x).join(', ');return [m,g,q]}
 function render(){
  const k=KIND[lastKind]||KIND.plans,cur=mine(),pay=cat.payment||{};
  let h='<div class="plhd"><span class="plic" aria-hidden="true">'+k.ic+'</span><div><h2 id="plTitle">'+esc(k.t)+'</h2><p class="sub">'+esc(k.s)+'</p></div><button class="plx" data-pl="close" aria-label="Fermer">✕</button></div>';
  if(pay.simulated)h+='<p class="plbanner demo">DÉMO : paiement simulé, aucun argent n’est échangé.</p>';
  else if(!pay.enabled)h+='<p class="plbanner">Le paiement en ligne n’est pas encore ouvert : aucun argent n’est prélevé. Les offres ci-dessous sont les futurs paliers.</p>';
  h+='<div class="plgrid">'+cat.plans.map(p=>{const on=p.id===cur.plan,can=p.rank>planOf(cur.plan).rank;
   return '<article class="plcard'+(on?' on':'')+'" data-plan="'+p.id+'"><h3>'+esc(p.name)+'</h3><p class="plprice">'+price(p.priceXof)+(p.priceXof?'<small> / '+cat.periodDays+' jours</small>':'')+'</p><p class="sub">'+esc(p.tagline)+'</p><ul>'+perks(p).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'+
    (on?'<p class="plon">✔ Ton palier'+(cur.until?' · jusqu’au '+new Date(cur.until).toLocaleDateString('fr-FR'):'')+'</p>':can?'<button class="plbuy" data-pl="buy" data-id="'+p.id+'"'+((!pay.enabled||busy)?' disabled':'')+'>'+(pay.simulated?'Essayer en démo':'Choisir')+'</button>':'')+'</article>'}).join('')+'</div>';
  h+='<p class="plfair">Équité : seul le premier quiz de la journée compte pour le classement. Les essais en plus sont de l’entraînement, quel que soit ton palier.</p>';
  if(!cur.account)h+='<p class="plnote">Pour acheter un palier, connecte-toi avec ton compte (gratuit).</p>';
  if(msg)h+='<p class="plmsg" role="status">'+esc(msg)+'</p>';
  modal.innerHTML=h}
 function ensure(){if(modal)return;modal=document.createElement('section');modal.id='planModal';modal.className='ui';modal.hidden=true;modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','plTitle');document.body.appendChild(modal);
  modal.addEventListener('click',async e=>{const b=e.target.closest('[data-pl]');if(!b)return;if(b.dataset.pl==='close')return close();
   if(b.dataset.pl==='buy'){if(busy)return;busy=true;msg='';render();try{const c=await jpost('/v1/checkout',{plan:b.dataset.id});const ok=await jpost('/v1/checkout/confirm',{paymentId:c.paymentId});me=Object.assign({account:true},ok);msg='Palier activé (démo).'}catch(er){msg=er.status===401?'Connecte-toi avec ton compte pour acheter.':er.message}busy=false;render()}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal&&!modal.hidden)close()})}
 function open(kind){ensure();lastKind=kind||'plans';msg='';render();modal.hidden=false;const c=modal.querySelector('.plx');if(c)c.focus()}
 function close(){if(modal)modal.hidden=true}
 /* verrou « avec fenêtre » : renvoie true si autorisé, sinon ouvre l'offre et renvoie false */
 function gate(kind,what){if(kind==='game'){if(allowGame(what))return true;open('game');return false}return true}
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-pl-open]');if(b)open(b.dataset.plOpen)});
 LCA.plans={token:()=>tokenFn?tokenFn():Promise.resolve(null),init,refresh,open,close,gate,allowGame,museumLevel,previewCount,localQuizTry,state:mine,catalog:()=>cat,price,FALLBACK,GAMES,isOpen:()=>!!(modal&&!modal.hidden)};
})(window.LCA=window.LCA||{});
