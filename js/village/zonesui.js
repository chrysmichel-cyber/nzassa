/* Lieux du village : bandeau « Tu es à… » quand on entre dans une zone, liste « Lieux » avec guidage (flèche sur la mini-carte), icônes sur la mini-carte.
   Les zones viennent de LCA.teach.zones() (marché, école, cuisine, place du village, espace des contes, etc.). Aucune donnée linguistique ici. */
(function(LCA){
 'use strict';
 let src=null,cache=null,cacheKey='',cur=null,chip=null,panel=null,hideT=0,guide=null,onGuide=null;
 const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function list(){if(!src)return [];const l=src(),k=l.length+':'+(l[0]?l[0].x:'');if(!cache||k!==cacheKey){cache=l;cacheKey=k}return cache}
 function showChip(z){
  if(!chip){chip=document.createElement('div');chip.id='zoneChip';chip.className='glass';chip.setAttribute('role','status');chip.setAttribute('aria-live','polite');document.body.appendChild(chip)}
  if(!z){chip.classList.remove('on');return}
  chip.innerHTML='<span class="zi" aria-hidden="true">'+z.icon+'</span><span><b>'+esc(z.name)+'</b>'+(z.learn?'<small>'+esc(z.learn)+'</small>':'')+'</span>';chip.classList.add('on');
  clearTimeout(hideT);hideT=setTimeout(()=>chip.classList.remove('on'),4500)}
 /* appelé à chaque image : léger (quelques distances) */
 let n=0;
 function tick(x,z){if((n++%10)!==0)return;const l=list(),zn=LCA.teach?LCA.teach.zoneAt(l,x,z):null,id=zn?zn.id:null;
  if(id!==cur){cur=id;if(zn)showChip(zn);else showChip(null)}
  if(guide&&Math.hypot(x-guide.x,z-guide.z)<=guide.r*.7){const g=guide;guide=null;if(onGuide)onGuide(null);toast(g.icon+' Tu es arrivé : '+g.name)}}
 function toast(t){const e=$('toast');if(e){e.textContent=t;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),2600)}}
 function render(){
  const l=list();
  panel.innerHTML='<div class="plhd"><span class="plic" aria-hidden="true">📍</span><div><h2 id="zpT">Lieux du village</h2><p class="sub">Touche « Y aller » : une flèche orange t’indique le chemin sur la mini-carte.</p></div><button class="plx" data-zp="close" aria-label="Fermer">✕</button></div>'+
   '<ul class="zplist">'+l.map(z=>'<li><span class="zi" aria-hidden="true">'+z.icon+'</span><span class="zt"><b>'+esc(z.name)+'</b>'+(z.learn?'<small>'+esc(z.learn)+'</small>':'')+'</span><button data-zp="go" data-id="'+esc(z.id)+'"'+(guide&&guide.id===z.id?' class="on"':'')+'>'+(guide&&guide.id===z.id?'Guidage actif':'Y aller')+'</button></li>').join('')+'</ul>'+
   (guide?'<button class="zstop" data-zp="stop">Arrêter le guidage</button>':'')}
 function open(){if(!panel){panel=document.createElement('section');panel.id='zonesPanel';panel.className='ui';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','zpT');document.body.appendChild(panel);
   panel.addEventListener('click',e=>{const b=e.target.closest('[data-zp]');if(!b)return;const a=b.dataset.zp;if(a==='close'){panel.hidden=true;return}
    if(a==='stop'){guide=null;if(onGuide)onGuide(null);render();return}
    if(a==='go'){const z=list().find(q=>q.id===b.dataset.id);if(z){guide=z;if(onGuide)onGuide(()=>({x:z.x,z:z.z}));panel.hidden=true;toast('Suis la flèche orange vers : '+z.name)}}});
   panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();panel.hidden=true}})}
  render();panel.hidden=false;const c=panel.querySelector('.plx');if(c)c.focus()}
 function mount(){const top=$('topr');if(top&&!$('zonesBtn')){const b=document.createElement('button');b.id='zonesBtn';b.className='glass tb';b.type='button';b.setAttribute('aria-label','Lieux du village');b.title='Lieux du village';b.textContent='📍';b.addEventListener('click',open);top.insertBefore(b,top.firstChild.nextSibling)}}
 function init(o){src=o.source;onGuide=o.onGuide;mount()}
 function guideTo(id){if(!id){guide=null;if(onGuide)onGuide(null);return}const z=list().find(q=>q.id===id);if(z){guide=z;if(onGuide)onGuide(()=>({x:z.x,z:z.z}))}}
 LCA.zonesUI={guideTo,init,tick,open,zones:list,current:()=>cur,guiding:()=>guide};
})(window.LCA=window.LCA||{});
