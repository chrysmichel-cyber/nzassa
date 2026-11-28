/* Mise à jour des mots : le jeu récupère les mots VALIDÉS PAR UN HUMAIN (GET /v1/words/approved) et les ajoute aux langues, avec leur provenance.
   L'IA propose, un relecteur valide ; ce module ne reçoit jamais de mot non validé et n'invente rien.
   Hors connexion : dernier lot reçu gardé dans localStorage. Chaque mot ajouté porte .prov = {source, validatedBy, validatedAt}. */
(function(LCA){
 'use strict';
 const KEY='lca-words-v1';
 const base=()=>(LCA.config&&LCA.config.apiBase)||'';
 let applied=new Set(),stats={added:0,updatedAt:0,online:false};
 function merge(list){
  let n=0;
  (list||[]).forEach(w=>{
   const L=LCA.langs&&LCA.langs[w.lang];if(!L||!w||!w.id||applied.has(w.id))return;
   if(typeof w.word!=='string'||typeof w.fr!=='string'||!w.validatedBy)return;/* sans validation humaine : jamais ajouté */
   const dup=L.words.some(x=>String(x[1]).toLowerCase()===w.word.toLowerCase());
   applied.add(w.id);if(dup)return;
   const g=['s','f','m','n','c'].includes(w.group)?w.group:'m',prov={id:w.id,source:w.source,validatedBy:w.validatedBy,validatedAt:w.validatedAt},e=[g,w.word,w.fr];e.prov=prov;
   L.words.push(e);if(L.W)L.W.push({g,wo:w.word,fr:w.fr,k:undefined,prov});n++});
  stats.added+=n;if(n)document.dispatchEvent(new CustomEvent('lca-words',{detail:{added:n}}));return n}
 function cached(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}}
 async function pull(){
  try{const r=await fetch(base()+'/v1/words/approved',{cache:'no-store'});if(!r.ok)throw new Error(r.status);const j=await r.json();
   if(j&&Array.isArray(j.words)){merge(j.words);stats.updatedAt=j.updatedAt||0;stats.online=true;try{localStorage.setItem(KEY,JSON.stringify({updatedAt:j.updatedAt,words:j.words}))}catch(e){}}}
  catch(e){stats.online=false}}
 function start(){const c=cached();if(c&&c.words)merge(c.words);pull();setInterval(pull,10*60*1000)}

 /* Formulaire « Proposer un mot » : réservé aux comptes ; la proposition part en file de relecture, rien n'apparaît dans le jeu avant validation humaine. */
 let fm=null;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function openForm(){
  if(!fm){fm=document.createElement('section');fm.id='wordForm';fm.className='ui';fm.hidden=true;fm.setAttribute('role','dialog');fm.setAttribute('aria-modal','true');fm.setAttribute('aria-labelledby','wfT');document.body.appendChild(fm);
   fm.addEventListener('click',async e=>{const b=e.target.closest('[data-wf]');if(!b)return;if(b.dataset.wf==='close'){fm.hidden=true;return}
    const g=n=>fm.querySelector('[name='+n+']').value.trim(),out=fm.querySelector('.wfmsg');
    if(!g('word')||!g('fr')){out.textContent='Écris le mot et son sens en français.';return}
    out.textContent='Envoi…';try{const t=LCA.plans?await LCA.plans.token():null;if(!t){out.textContent='Connecte-toi avec ton compte pour proposer un mot.';return}
     const r=await fetch(base()+'/v1/words/submit',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+t},body:JSON.stringify({lang:g('lang'),group:g('group'),word:g('word'),fr:g('fr')})});const j=await r.json().catch(()=>({}));
     out.textContent=r.ok?j.note:(j.error||'Envoi impossible.');if(r.ok){fm.querySelector('[name=word]').value='';fm.querySelector('[name=fr]').value=''}}catch(er){out.textContent='Pas de connexion : réessaie plus tard.'}});
   fm.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();fm.hidden=true}})}
  const langs=Object.values(LCA.langs||{}).filter(l=>l&&l.words&&l.words.length).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
  fm.innerHTML='<div class="plhd"><span class="plic" aria-hidden="true">✍️</span><div><h2 id="wfT">Proposer un mot</h2><p class="sub">Une personne relira ta proposition avant qu’elle apparaisse dans le jeu.</p></div><button class="plx" data-wf="close" aria-label="Fermer">✕</button></div>'+
   '<label class="wfl">Langue<select name="lang">'+langs.map(l=>'<option value="'+esc(l.id)+'">'+esc(l.name)+'</option>').join('')+'</select></label>'+
   '<label class="wfl">Sorte de mot<select name="group"><option value="s">Salutation</option><option value="f">Nourriture</option><option value="m" selected>Famille et village</option><option value="n">Nature et couleurs</option><option value="c">Nombre</option></select></label>'+
   '<label class="wfl">Le mot dans la langue<input name="word" maxlength="60" autocomplete="off"></label><label class="wfl">Son sens en français<input name="fr" maxlength="80" autocomplete="off"></label>'+
   '<button class="plbuy" data-wf="send">Envoyer</button><p class="wfmsg plmsg" role="status"></p><p class="plfair">Écris seulement ce que tu connais bien. Cinq propositions par jour au maximum.</p>';
  fm.querySelector('[data-wf=send]').dataset.wf='send';fm.hidden=false;const f=fm.querySelector('select');if(f)f.focus()}
 LCA.wordSync={openForm,start,pull,merge,stats:()=>Object.assign({},stats)};
})(window.LCA=window.LCA||{});
