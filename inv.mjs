import {readFileSync,readdirSync} from 'node:fs';import vm from 'node:vm';
const d='js/data/';const sb={window:{}};vm.createContext(sb);
const idx=readFileSync('index.html','utf8');const loaded=new Set([...idx.matchAll(/js\/data\/([a-z]+)\.js/g)].map(m=>m[1]));
const order=['common.js',...readdirSync(d).filter(f=>f.endsWith('.js')&&!['common.js','regions.js'].includes(f)).sort(),'regions.js'];
for(const f of order)vm.runInContext(readFileSync(d+f,'utf8'),sb,{filename:f});
const {langs,regions}=sb.window.LCA;
const rows=['id;nom;région;mots;contes;recettes;traditions;sources;statut;chargée_index;complétude'];
for(const [k,L] of Object.entries(langs)){
 const w=(L.words||[]).length,t=(L.tales||[]).length,r=(L.recipes||[]).length,tr=Array.isArray(L.trad)?L.trad.length:(L.trad?1:0),s=(L.sources||[]).length;
 const comp=(w>=30&&t&&r)?'riche':(w>=15?'partiel':'minimal');
 rows.push([k,L.name,L.region,w,t,r,tr,s,L.status||'brouillon',loaded.has(k)?'oui':'NON',comp].join(';'));}
console.log(rows.join('\n'));
const c={};rows.slice(1).forEach(r=>{const x=r.split(';');c[x[10]+'/'+x[9]]=(c[x[10]+'/'+x[9]]||0)+1});console.log(c);
console.log('avec source:',rows.slice(1).filter(r=>r.split(';')[7]>0).length);
