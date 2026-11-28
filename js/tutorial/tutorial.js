/* Tutoriel de première partie : à quoi sert le jeu, quels enjeux, puis étapes guidées dans le premier village.
   Se lance une seule fois (clé locale « lca-tuto »), seulement pour une toute première partie ; « Passer » à tout moment ; rejouable depuis l'aide « ? ».
   Les étapes d'action se valident toutes seules (le joueur marche, parle, écoute) ; chaque étape se lit à voix haute (voix de l'appareil).
   Aucun chiffre ni fait inventé : les enjeux sont décrits qualitativement ; les contenus restent signalés « brouillons à valider par des locuteurs natifs ». */
(function(LCA){
 'use strict';
 const KEY='lca-tuto',$=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 /* kind : modal = fenêtre centrée avec « Suivant » ; act = bandeau en haut, se valide quand le joueur fait l'action (check) ; info = bandeau avec « Suivant » */
 const STEPS=[
  {id:'but',kind:'modal',ic:'🌍',t:'Bienvenue à N’Zassa',
   x:'N’Zassa te fait apprendre les langues et les cultures d’Afrique en jouant. Tu explores un village, tu parles aux habitants, tu apprends des mots, tu écoutes des contes, tu joues à des jeux d’Afrique et tu retrouves des joueurs d’autres pays.',
   say:'Bienvenue à N’Zassa. Ici, tu apprends les langues et les cultures d’Afrique en jouant. Tu explores un village, tu parles aux habitants, tu apprends des mots, tu écoutes des contes et tu joues à des jeux d’Afrique.'},
  {id:'enjeux',kind:'modal',ic:'🔥',t:'Pourquoi c’est important',
   x:'Beaucoup de langues, de contes et de chants africains se transmettent surtout à l’oral, de bouche à oreille. Quand on cesse de les parler, une mémoire disparaît. Ici, on les apprend et on les fait vivre. Les contenus du jeu sont des brouillons : des locuteurs natifs doivent encore les valider.',
   say:'Pourquoi c’est important ? Beaucoup de langues, de contes et de chants africains se transmettent surtout à l’oral. Quand on cesse de les parler, une mémoire disparaît. Ici, on les apprend et on les fait vivre. Les contenus du jeu sont des brouillons que des locuteurs natifs doivent encore valider.'},
  {id:'marcher',kind:'act',ic:'🚶',t:'Avance dans le village',
   pc:'Appuie sur Z Q S D ou sur les flèches.',ph:'Pousse le rond avec ton pouce gauche.',say:'Pour avancer, sur ordinateur, appuie sur Z Q S D ou sur les flèches. Sur téléphone, pousse le rond avec ton pouce gauche.',
   check:c=>c.moved>4},
  {id:'parler',kind:'act',ic:'💬',t:'Va parler à Maître Ibou, à l’école',
   pc:'Suis la flèche orange sur la mini-carte. Approche-toi, puis appuie sur E.',ph:'Suis la flèche orange sur la mini-carte. Approche-toi, puis touche le gros bouton.',say:'Va parler à Maître Ibou, à l’école. Suis la flèche orange sur la mini-carte. Quand tu es près de lui, appuie sur E, ou touche le gros bouton sur téléphone.',
   enter:()=>{if(LCA.zonesUI&&LCA.zonesUI.guideTo)LCA.zonesUI.guideTo('ecole')},check:c=>c.dialog},
  {id:'ecouter',kind:'act',ic:'🔊',t:'Lis, écoute et continue',
   pc:'Touche « Suivant ». Le bouton 🔊 te fait entendre le mot.',ph:'Touche « Suivant ». Le bouton 🔊 te fait entendre le mot.',say:'Lis et écoute. Touche Suivant pour continuer. Le bouton avec le haut-parleur te fait entendre le mot. La voix est une voix de synthèse, donc approximative.',
   check:c=>c.learn||c.panel||(!c.dialog&&c.sawDialog)},
  {id:'lieux',kind:'info',ic:'📍',t:'Repère les lieux',
   pc:'Le bouton 📍 liste les lieux : école, espace des contes, marché, cuisine, place du village. « Y aller » trace une flèche.',ph:'Le bouton 📍 liste les lieux : école, contes, marché, cuisine, place. « Y aller » trace une flèche sur la mini-carte.',say:'Le bouton avec le repère liste les lieux du village : l’école, l’espace des contes, le marché, la cuisine et la place du village. Touche Y aller pour qu’une flèche te guide.'},
  {id:'jeux',kind:'info',ic:'🎲',t:'Jeux, musée et quiz',
   pc:'Sur la place, des tables de jeux. Le musée garde les objets. Le quiz du village se joue avec l’enseignant.',ph:'Sur la place, des tables de jeux. Le musée garde les objets. Le quiz du village se joue avec l’enseignant.',say:'Sur la place, il y a des tables de jeux. Le musée garde les objets et les masques. Le quiz du village se joue avec l’enseignant.'},
  {id:'paliers',kind:'info',ic:'⭐',t:'Les paliers',
   pc:'Coulé est gratuit. Semi-coulé et Debout donnent plus de jeux, le musée complet et plus de quiz. Payer ne donne jamais un meilleur classement.',ph:'Coulé est gratuit. Semi-coulé et Debout donnent plus d’accès. Payer ne donne jamais un meilleur classement.',say:'Il y a trois paliers. Coulé est gratuit. Semi-coulé et Debout donnent plus de jeux, le musée complet et plus d’essais au quiz. Payer ne donne jamais un meilleur classement.'},
  {id:'fin',kind:'modal',ic:'🎉',t:'À toi de jouer !',
   x:'Tu sais l’essentiel. Le bouton « ? » te redonne de l’aide à tout moment, avec la voix, et tu peux revoir ce tutoriel dans l’aide. Bonne découverte !',
   say:'À toi de jouer ! Le bouton point d’interrogation te redonne de l’aide à tout moment, et tu peux revoir ce tutoriel dans l’aide. Bonne découverte !'}];
 let box=null,i=0,run=false,timer=0,base=null,sawDialog=false,speaking=false,pend=0;
 const done=()=>{try{return !!localStorage.getItem(KEY)}catch(e){return false}};
 const mark=how=>{try{localStorage.setItem(KEY,JSON.stringify({how,at:Date.now()}))}catch(e){}};
 const canSpeak=()=>!!(window.speechSynthesis&&window.SpeechSynthesisUtterance);
 function stopSay(){try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}speaking=false}
 function sayIt(t){stopSay();if(!canSpeak())return;try{const u=new SpeechSynthesisUtterance(t);u.lang='fr-FR';u.rate=.9;const v=(speechSynthesis.getVoices()||[]).find(x=>/^fr/i.test(x.lang));if(v)u.voice=v;u.onend=u.onerror=()=>{speaking=false;paint()};speaking=true;speechSynthesis.speak(u)}catch(e){speaking=false}}
 const vis=id=>{const e=$(id);return !!(e&&!e.hidden&&e.getClientRects().length>0)};
 function ctx(){const P=window.__lca&&window.__lca.P;const m=P&&base?Math.hypot(P.x-base.x,P.z-base.z):0;const d=vis('dialog');if(d)sawDialog=true;
  return {moved:m,dialog:d,sawDialog,learn:vis('learn'),panel:vis('panel')}}
 function paint(){
  if(!box)return;const s=STEPS[i],dots='<div class="tdots" aria-hidden="true">'+STEPS.map((x,k)=>'<i class="'+(k===i?'on':k<i?'ok':'')+'"></i>').join('')+'</div>',voice=canSpeak();
  box.className='ui tuto '+(s.kind==='modal'?'tu-m':'tu-b');
  let body;
  if(s.kind==='modal')body='<div class="tic" aria-hidden="true">'+s.ic+'</div><h2 id="tutoT">'+esc(s.t)+'</h2><p>'+esc(s.x)+'</p>';
  else body='<div class="tu-row"><span class="tic" aria-hidden="true">'+s.ic+'</span><div><h2 id="tutoT">'+esc(s.t)+'</h2><p><span aria-hidden="true">🖥️</span> '+esc(s.pc)+'</p><p><span aria-hidden="true">📱</span> '+esc(s.ph)+'</p></div></div>';
  const last=i===STEPS.length-1,needNext=s.kind!=='act';
  box.innerHTML=body+dots+'<div class="tu-btns"><button class="tsay" data-tu="say"'+(voice?'':' disabled')+' aria-label="Écouter">'+(speaking?'⏹':'🔊')+'</button>'+
   (needNext?'<button class="tgo" data-tu="next">'+(last?'Commencer à jouer':(i===0?'C’est parti':'Suivant'))+'</button>':'<button class="tskip2" data-tu="next">Passer cette étape</button>')+
   (last?'':'<button class="tskip" data-tu="skip">Passer le tutoriel</button>')+'</div>'+(voice?'':'<p class="tnote">La voix n’est pas disponible sur cet appareil.</p>')}
 function show(k){i=k;sawDialog=false;const s=STEPS[i];if(s.enter)try{s.enter()}catch(e){}
  const P=window.__lca&&window.__lca.P;base=P?{x:P.x,z:P.z}:null;paint();box.hidden=false/* pas de lecture automatique : la voix se lance avec le bouton 🔊 */}
 function next(){stopSay();if(i>=STEPS.length-1)return finish('fin');show(i+1)}
 function finish(how){run=false;clearInterval(timer);stopSay();mark(how);if(box)box.hidden=true;if(LCA.zonesUI&&LCA.zonesUI.guideTo&&how==='skip')LCA.zonesUI.guideTo(null)}
 function ensure(){if(box)return;box=document.createElement('section');box.id='tuto';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-labelledby','tutoT');document.body.appendChild(box);
  box.addEventListener('click',e=>{const b=e.target.closest('[data-tu]');if(!b)return;const a=b.dataset.tu;if(a==='say'){if(speaking){stopSay();paint()}else sayIt(STEPS[i].say);paint();return}
   if(a==='next')next();else if(a==='skip')finish('skip')});
  box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();finish('skip')}})}
 let adv=false;
 function loop(){if(!run||adv)return;const s=STEPS[i];if(s.kind==='act'&&s.check(ctx())){adv=true;setTimeout(()=>{adv=false;if(run&&STEPS[i]===s)next()},600)}}
 /* attend qu'aucun panneau ne soit ouvert (création du personnage, etc.) puis démarre */
 function start(force){if(run)return;if(!force&&done())return;ensure();run=true;i=0;
  const go=()=>{if(!run)return;if(vis('panel')||vis('welcome')||vis('learn')||vis('dialog')){setTimeout(go,500);return}show(0);timer=setInterval(loop,350)};setTimeout(go,force?0:900)}
 function replay(){try{localStorage.removeItem(KEY)}catch(e){}stopSay();run=false;clearInterval(timer);start(true)}
 LCA.tutorial={start,replay,isDone:done,steps:()=>STEPS.map(s=>s.id),isRunning:()=>run};
})(window.LCA=window.LCA||{});
