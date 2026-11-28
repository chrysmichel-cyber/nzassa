/* Aide guidée pour tous, y compris les personnes qui lisent peu : gros pictogrammes, phrases très courtes, LECTURE À VOIX HAUTE (voix du téléphone ou de l'ordinateur),
   instructions séparées « ordinateur » et « téléphone ». Bouton « ? » toujours disponible (en jeu et à l'accueil), aide qui s'ouvre sur le bon sujet (musée, jeux, quiz),
   proposition d'aide à la première visite, option « grand texte ». Aucune connexion nécessaire. La voix dépend de l'appareil : si elle manque, on le dit. */
(function(LCA){
 'use strict';
 const TOPICS=[
  {id:'marcher',ic:'🚶',t:'Marcher',pc:'Appuie sur Z Q S D, ou sur les flèches. Maj pour courir.',ph:'Pose ton pouce gauche sur le rond et pousse-le dans la direction.',say:'Pour marcher, sur ordinateur, utilise les touches Z Q S D ou les flèches. Sur téléphone, pose le pouce gauche sur le rond et pousse-le.'},
  {id:'regarder',ic:'👀',t:'Regarder autour',pc:'Garde le clic de la souris et glisse.',ph:'Glisse ton doigt sur l’écran, à droite.',say:'Pour regarder autour de toi, glisse la souris en gardant le clic, ou glisse le doigt sur l’écran.'},
  {id:'parler',ic:'💬',t:'Parler et toucher',pc:'Approche-toi d’une personne ou d’un objet. Appuie sur la touche E.',ph:'Approche-toi. Un gros bouton apparaît : touche-le.',say:'Pour parler à quelqu’un ou utiliser un objet, approche-toi. Sur ordinateur, appuie sur E. Sur téléphone, touche le gros bouton qui apparaît.'},
  {id:'mots',ic:'📖',t:'Apprendre des mots',pc:'Ouvre le menu, puis choisis la langue. Clique sur un mot : tu l’entends.',ph:'Ouvre le menu, choisis la langue. Touche un mot : tu l’entends.',say:'Pour apprendre des mots, ouvre le menu et choisis une langue. Touche un mot pour l’écouter.'},
  {id:'musee',ic:'🏛️',t:'Le musée',pc:'Va au musée du village et appuie sur E. Clique sur un objet pour voir sa fiche.',ph:'Va au musée et touche le bouton. Touche un objet pour voir sa fiche.',say:'Le musée est dans le village. Entre, puis touche un objet pour voir sa fiche. Avec le palier gratuit, tu vois un aperçu.'},
  {id:'jeux',ic:'🎲',t:'Les jeux',pc:'Va à une table sur la place. Appuie sur E, puis choisis « Jouer ».',ph:'Va à une table. Touche le bouton, puis « Jouer ».',say:'Pour jouer, va à une table sur la place du village, puis choisis Jouer. Tu peux aussi regarder une partie gratuitement.'},
  {id:'quiz',ic:'❓',t:'Le quiz du village',pc:'Parle à l’enseignant. Dix questions, quinze secondes chacune.',ph:'Touche l’enseignant. Dix questions, quinze secondes chacune.',say:'Pour le quiz, parle à l’enseignant du village. Il y a dix questions, et quinze secondes pour répondre à chacune.'},
  {id:'menu',ic:'☰',t:'Le menu',pc:'Clique sur les trois traits en haut, ou appuie sur M.',ph:'Touche les trois traits en haut à droite.',say:'Pour ouvrir le menu, touche les trois traits en haut à droite, ou appuie sur la touche M.'},
  {id:'paliers',ic:'⭐',t:'Les paliers',pc:'Coulé est gratuit. Semi-coulé et Debout donnent plus de jeux, le musée complet et plus d’essais au quiz.',ph:'Touche l’étoile pour voir les paliers. Coulé est gratuit.',say:'Il y a trois paliers : Coulé, gratuit ; Semi-coulé, deux mille francs ; Debout, cinq mille francs. Payer donne plus d’accès, jamais un meilleur classement.'}];
 const KEY='lca-help',$=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 let box=null,idx=0,speaking=false,prefs=load();
 function load(){try{return Object.assign({seen:0,big:0},JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){return {seen:0,big:0}}}
 function save(){try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch(e){}}
 const canSpeak=()=>!!(window.speechSynthesis&&window.SpeechSynthesisUtterance);
 function stop(){try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}speaking=false}
 function say(text,done){stop();if(!canSpeak())return false;try{const u=new SpeechSynthesisUtterance(text);u.lang='fr-FR';const v=(speechSynthesis.getVoices()||[]).find(x=>/^fr/i.test(x.lang));if(v)u.voice=v;u.rate=.9;u.onend=u.onerror=()=>{speaking=false;if(done)done();else if(box)render()};speaking=true;speechSynthesis.speak(u);return true}catch(e){speaking=false;return false}}
 let reading=false;
 function readAll(){if(reading){reading=false;stop();render();return}reading=true;idx=0;(function next(){if(!reading||!box||box.hidden){reading=false;return}render();if(!say(TOPICS[idx].t+'. '+TOPICS[idx].say,()=>{idx++;if(idx<TOPICS.length)next();else{reading=false;idx=TOPICS.length-1;render()}}))reading=false})()}
 function render(){
  const T=TOPICS[idx],voice=canSpeak();
  box.className='ui'+(prefs.big?' big':'');
  box.innerHTML='<div class="hphd"><h2 id="hpTitle">Aide</h2><button class="hpx" data-hp="close" aria-label="Fermer l’aide">✕</button></div>'+
   '<div class="hpcard" aria-live="polite"><div class="hpic" aria-hidden="true">'+T.ic+'</div><h3>'+esc(T.t)+'</h3>'+
   '<p class="hpl"><span aria-hidden="true">🖥️</span><b>Ordinateur</b> '+esc(T.pc)+'</p><p class="hpl"><span aria-hidden="true">📱</span><b>Téléphone</b> '+esc(T.ph)+'</p></div>'+
   '<div class="hpbar"><button data-hp="prev" aria-label="Sujet précédent"'+(idx?'':' disabled')+'>◀</button>'+
   '<button class="hpsay" data-hp="say" '+(voice?'':'disabled ')+'aria-label="'+(speaking?'Arrêter la voix':'Écouter à voix haute')+'">'+(speaking&&!reading?'⏹ Stop':'🔊 Écouter')+'</button>'+
   '<button data-hp="next" aria-label="Sujet suivant"'+(idx<TOPICS.length-1?'':' disabled')+'>▶</button></div>'+
   '<div class="hpdots" role="tablist" aria-label="Sujets">'+TOPICS.map((x,i)=>'<button role="tab" aria-selected="'+(i===idx)+'" class="'+(i===idx?'on':'')+'" data-hp="go" data-i="'+i+'" aria-label="'+esc(x.t)+'">'+x.ic+'</button>').join('')+'</div>'+
   '<div class="hpfoot"><button data-hp="all"'+(voice?'':' disabled')+'>'+(reading?'⏹ Arrêter la lecture':'🔊 Tout écouter')+'</button><button data-hp="big">'+(prefs.big?'Texte normal':'Grand texte')+'</button><button data-hp="plans">⭐ Paliers</button><button data-hp="tuto">🎓 Revoir le tutoriel</button><button data-hp="word">✍️ Proposer un mot</button></div>'+
   (voice?'':'<p class="hpnote">La voix n’est pas disponible sur cet appareil : lis les phrases ou demande à quelqu’un de t’aider.</p>')}
 function ensure(){if(box)return;box=document.createElement('section');box.id='helpModal';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','hpTitle');document.body.appendChild(box);
  box.addEventListener('click',e=>{const b=e.target.closest('[data-hp]');if(!b)return;const a=b.dataset.hp;
   if(a==='close')return close();
   if(a==='prev'||a==='next'||a==='go'){reading=false;stop();idx=a==='go'?+b.dataset.i:Math.max(0,Math.min(TOPICS.length-1,idx+(a==='next'?1:-1)));return render()}
   if(a==='say'){if(speaking){stop();return render()}const T=TOPICS[idx];say(T.t+'. '+T.say);return render()}
   if(a==='all')return readAll();
   if(a==='big'){prefs.big=prefs.big?0:1;save();return render()}
   if(a==='tuto'){close();if(LCA.tutorial)LCA.tutorial.replay();return}
   if(a==='word'){close();if(LCA.wordSync)LCA.wordSync.openForm();return}
   if(a==='plans'){close();if(LCA.plans)LCA.plans.open('plans')}});
  box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close()}else if(e.key==='ArrowRight'&&!e.target.matches('input'))box.querySelector('[data-hp=next]').click();else if(e.key==='ArrowLeft')box.querySelector('[data-hp=prev]').click()})}
 /* sujet de départ selon ce que le joueur est en train de faire */
 function context(){try{const m=$('museumRoom');if(m&&!m.hidden)return 'musee';if(LCA.gamePanel&&LCA.gamePanel.isOpen())return 'jeux';if(LCA.quizUI&&LCA.quizUI.isOpen&&LCA.quizUI.isOpen())return 'quiz';if(LCA.plans&&LCA.plans.isOpen())return 'paliers'}catch(e){}return null}
 function open(topic){ensure();const t=topic||context();const i=TOPICS.findIndex(x=>x.id===t);idx=i<0?0:i;reading=false;render();box.hidden=false;prefs.seen=1;save();hidePrompt();const c=box.querySelector('.hpx');if(c)c.focus()}
 function close(){reading=false;stop();if(box)box.hidden=true}
 /* boutons « ? » et « ⭐ » : dans la barre du haut en jeu, bouton flottant à l'accueil */
 function mount(){
  const top=$('topr');
  if(top&&!$('helpBtn')){const h=document.createElement('button');h.id='helpBtn';h.className='glass tb';h.type='button';h.setAttribute('aria-label','Aide (touche ?)');h.title='Aide (?)';h.textContent='?';h.style.cssText='font-weight:800;font-size:20px';h.addEventListener('click',()=>open());
   const p=document.createElement('button');p.id='planBtn';p.className='glass tb';p.type='button';p.setAttribute('aria-label','Mon palier');p.title='Mon palier';p.textContent='⭐';p.addEventListener('click',()=>{if(LCA.plans)LCA.plans.open('plans')});top.appendChild(h);top.appendChild(p)}
  if(!$('helpFab')){const f=document.createElement('button');f.id='helpFab';f.type='button';f.className='glass';f.setAttribute('aria-label','Aide');f.innerHTML='<span aria-hidden="true">?</span> Aide';f.addEventListener('click',()=>open());document.body.appendChild(f)}}
 function syncFab(){const w=$('welcome'),f=$('helpFab');if(f)f.hidden=!(w&&!w.hidden);if(w&&w.hidden)hidePrompt()}
 let prompt=null;
 function hidePrompt(){if(prompt){prompt.remove();prompt=null}}
 function offer(){if(prefs.seen||prompt)return;const w=$('welcome');if(!w||w.hidden)return;/* seulement à l'accueil : en jeu, le bouton « ? » suffit et rien ne masque les commandes */prompt=document.createElement('div');prompt.id='helpOffer';prompt.className='glass';prompt.setAttribute('role','status');
  prompt.innerHTML='<span class="hpic" aria-hidden="true">🙋</span><div><b>Besoin d’aide ?</b><br><small>Images et voix pour t’expliquer.</small></div><button data-o="yes">Oui</button><button data-o="no" aria-label="Plus tard">✕</button>';
  prompt.addEventListener('click',e=>{const b=e.target.closest('[data-o]');if(!b)return;if(b.dataset.o==='yes')open();else{prefs.seen=1;save();hidePrompt()}});document.body.appendChild(prompt);setTimeout(()=>{if(prompt&&!prefs.seen){prefs.seen=1;save();hidePrompt()}},20000)}
 function start(){mount();syncFab();const w=$('welcome');if(w&&window.MutationObserver)new MutationObserver(syncFab).observe(w,{attributes:true,attributeFilter:['hidden','class']});
  addEventListener('keydown',e=>{if((e.key==='?'||e.key==='F1')&&!/^(input|textarea|select)$/i.test((e.target&&e.target.tagName)||'')){e.preventDefault();open()}});
  setTimeout(offer,6000)}
 LCA.help={open,close,topics:()=>TOPICS.map(t=>t.id),start,isOpen:()=>!!(box&&!box.hidden),canSpeak};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})(window.LCA=window.LCA||{});
