/* Fonction pédagogique de chaque personnage + lieux identifiables du village. Module pur : navigateur (LCA.teach) et Node (tests).
   RÈGLE : tout mot, toute traduction et tout texte de conte viennent des données de la langue (brouillons non validés). Quand une donnée manque, on le dit :
   RIEN n'est inventé. Les phrases en français qui encadrent la leçon (« Je suis… », « À retenir… ») sont du texte pédagogique du jeu, pas des données linguistiques.
   L'audio est la voix de synthèse du navigateur, approximative pour les langues africaines : ce n'est pas une voix de locuteur natif. */
(function(root,f){const m=f();if(typeof module==='object'&&module.exports)module.exports=m;else{root.LCA=root.LCA||{};root.LCA.teach=m}})(typeof window!=='undefined'?window:this,function(){
'use strict';
/* verbe = ce que fait le personnage pour l'apprenant */
const FUNCTIONS={
 awa:{verb:'Raconte',goal:'Des contes et des mots à retenir'},
 fatou:{verb:'Fait goûter',goal:'Les mots du marché et de la cuisine'},
 drum:{verb:'Transmet',goal:'Le rythme, la musique et les nombres'},
 hist:{verb:'Explique',goal:'L’histoire de la langue et une personnalité'},
 ibou:{verb:'Enseigne',goal:'Salutations, nombres et leçons avec quiz'}};
const lc=s=>String(s||'').toLowerCase();
const wl=L=>(L.words||[]).map((w,i)=>({g:w[0],wo:w[1],fr:w[2],i}));
const byG=(L,g)=>wl(L).filter(w=>w.g===g);
const stripEnd=s=>String(s||'').replace(/[\s.!?…]+$/,'');
/* traduction de la salutation du personnage, SEULEMENT si elle existe dans les mots de la langue */
function greetWord(L,id){
 const g=stripEnd((L.greet||{})[id]);if(!g)return null;
 const all=wl(L),parts=[g].concat(g.split(/\s*[,;]\s*/));
 for(const p of parts){const q=lc(stripEnd(p));const w=all.find(x=>lc(stripEnd(x.wo))===q);if(w)return w}
 return {g:'',wo:g,fr:'',i:-1}}
const tr=w=>w.fr?lc(w.fr.charAt(0))+w.fr.slice(1):'';
const pair=w=>'« '+w.wo+' » veut dire « '+w.fr+' »';
function conversation(id,L){
 const fn=FUNCTIONS[id];if(!fn||!L)return null;
 const name=L.name||'cette langue',pages=[],learn=[];
 const push=(fr,w)=>{pages.push({fr,wo:w?w.wo:'',say:w?w.wo:''});if(w&&w.i>=0)learn.push(w.i)};
 const g=greetWord(L,id);
 push(g?(g.fr?'Salutation en '+name+' : '+pair(g)+'.':'Salutation en '+name+'. La traduction de cette salutation n’est pas encore documentée dans le jeu.'):'Bonjour !',g||null);
 if(id==='awa'){
  const t=(L.tales||[])[0];
  push('Ma fonction : RACONTER. '+((L.tales||[]).length?'J’ai '+(L.tales||[]).length+' histoire'+((L.tales||[]).length>1?'s':'')+' à te dire en '+name+(t?', comme « '+t.title+' »':'')+'.':'Les contes de cette langue ne sont pas encore documentés : rien n’a été inventé.'),null);
  const all=wl(L);((t&&t.vocab)||[]).slice(0,3).forEach(v=>{const w=all.find(x=>lc(x.wo)===lc(v[0]))||{wo:v[0],fr:v[1],i:-1};push('Dans le conte, '+pair({wo:v[0],fr:v[1]})+'.',w)});
  if(t)push('À retenir : écoute le conte en entier, puis cherche ces mots dans l’histoire.',null)}
 else if(id==='fatou'){
  const f=byG(L,'f');push('Ma fonction : FAIRE GOÛTER. Au marché et à la cuisine, chaque aliment a un nom.',null);
  f.slice(0,3).forEach(w=>push('Sur mon étal : '+pair(w)+'.',w));
  if(!f.length)push('Les noms des aliments ne sont pas encore documentés pour '+name+' : rien n’a été inventé.',null)}
 else if(id==='drum'){
  const d=L.drum;push('Ma fonction : TRANSMETTRE. Le rythme se passe de génération en génération, sans écriture.',null);
  if(d)push('Mon tambour s’appelle « '+d.name+' ». Son motif s’écrit « '+d.pat+' » : B est un son grave, S un son claqué, le point un silence.',{wo:d.name,fr:'',i:-1});
  const c=byG(L,'c');c.slice(0,2).forEach(w=>push('Pour battre la mesure, on compte : '+pair(w)+'.',w))}
 else if(id==='hist'){
  push('Ma fonction : EXPLIQUER. Je garde la mémoire de '+name+(L.where?' ('+L.where+')':'')+'.',null);
  const h=(L.history||[])[0];if(h)push(h,null);
  const fg=L.figure;if(fg)push('Une personnalité honorée : '+fg.name+(fg.years?' ('+fg.years+')':'')+(fg.role?', '+lc(fg.role):'')+'.',null);
  if(!h&&!fg)push('L’histoire de cette langue n’est pas encore documentée : rien n’a été inventé.',null)}
 else if(id==='ibou'){
  const s=byG(L,'s'),c=byG(L,'c');push('Ma fonction : ENSEIGNER. On commence par saluer, puis on compte.',null);
  s.slice(0,2).forEach(w=>push('Pour saluer : '+pair(w)+'.',w));c.slice(0,2).forEach(w=>push('Pour compter : '+pair(w)+'.',w));
  if(!s.length&&!c.length)push('Il n’y a pas encore de salutations ni de nombres documentés pour '+name+'.',null)}
 return {fn,pages,learn:Array.from(new Set(learn))}}
/* ===== lieux identifiables ===== */
const LEARN={marche:'Les noms des produits',cuisine:'Les mots de la cuisine et les recettes',atelier:'Les métiers : poterie et tissage',palabres:'Saluer et bavarder',jeux:'Compter avec les enfants',feu:'Écouter les histoires du soir',jardin:'Les plantes et les cultures',eau:'L’eau et la vie du village',entree:'Le village : où commencer'};
const ICON={ecole:'🏫',contes:'📜',marche:'🧺',cuisine:'🍲',atelier:'🏺',palabres:'🌳',jeux:'🧒',feu:'🔥',jardin:'🌱',eau:'💧',entree:'🚪',place:'🎲',tambour:'🥁',memoire:'📖',fleuve:'🌊'};
/* stations : [{id,name,zone,x,z,radius}] issues du village ; npcs : [{id,pos:[x,z]}] ; place : {x,z,r} (place des jeux) */
function zones(o){
 o=o||{};const out=[],npc=id=>((o.npcs||[]).find(n=>n.id===id)||{}).pos;
 const add=(id,name,x,z,r,learn)=>{if(Number.isFinite(x)&&Number.isFinite(z))out.push({id,name,icon:ICON[id]||'📍',x,z,r,learn})};
 let p=npc('ibou');if(p)add('ecole','L’école du village',p[0],p[1],9,'Leçons de mots et quiz');
 p=npc('awa');if(p)add('contes','L’espace des contes',p[0],p[1],9,'Écouter des contes');
 if(o.place)add('place','La place du village',o.place.x,o.place.z,o.place.r||12,'Jouer ensemble : jeux de société');
 (o.stations||[]).forEach(s=>add(s.zone,s.name,s.x,s.z,Math.max(6,s.radius+2),LEARN[s.zone]||''));
 p=npc('drum');if(p)add('tambour','L’espace du tambour',p[0],p[1],8,'Rythmes et traditions');
 p=npc('hist');if(p)add('memoire','Le lieu de la mémoire',p[0],p[1],9,'Histoire de la langue');
 /* ordre de visite conseillé : école, contes, marché, cuisine, place, puis le reste */
 const ord=['ecole','contes','marche','cuisine','place'];out.sort((a,b)=>{const ia=ord.indexOf(a.id),ib=ord.indexOf(b.id);return (ia<0?99:ia)-(ib<0?99:ib)});
 return out}
function zoneAt(list,x,z){let best=null,bd=1e9;(list||[]).forEach(q=>{const d=Math.hypot(x-q.x,z-q.z);if(d<=q.r&&d<bd){bd=d;best=q}});return best}
return {FUNCTIONS,conversation,greetWord,zones,zoneAt,ICON}});
