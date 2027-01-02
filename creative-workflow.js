(function(root){
'use strict';
const clone=v=>JSON.parse(JSON.stringify(v));
function eligible(p){const h=p.home;return !!(p.visible&&(!h||h.kind==='image'?p.cover?.src:h.kind==='video'?h.src:h.kind==='text'?h.text?.trim():h.kind==='link'?h.url:h.kind==='space'))}
function createHome(id,kind,title){if(!['image','video','text','link','space'].includes(kind))throw Error('Tipo non valido');const p=createProject(id,title);p.home={kind,opens:false,width:kind==='image'?2:4,text:kind==='text'?'Scrivi qui':kind==='link'?'Apri collegamento':'',src:'',url:'',size:20,align:'left',space:40};return p}
function titleFromFile(name){return String(name||'').replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim().slice(0,250)||'Senza titolo'}
async function batchHome(files,{existing,id,prepare,progress=()=>{}}){if(existing+files.length>100)throw Error('Massimo 100 elementi in homepage, inclusi quelli nascosti. Disponibili: '+Math.max(0,100-existing));const items=[],errors=[];for(let i=0;i<files.length;i++){const f=files[i];progress(i+1,files.length,f.name);try{const m=await prepare(f);const p=createHome(id(),m.kind,titleFromFile(f.name));if(m.kind==='image')setCover(p,{type:'image',src:m.src,naturalWidth:m.w,naturalHeight:m.h});else p.home.src=m.src;items.push(p)}catch(e){errors.push(f.name+': '+e.message)}}return {items,errors}}

function createProject(id,title='Nuovo progetto'){return {id,title,category:'',description:'',visible:true,solo:false,partner:'',height:75,autoLayout:true,cover:{src:'',alt:'',w:1,h:1,rotation:0,fit:'contain',focusX:50,focusY:50},blocks:[]}}
function addImage(p,{id,src,width,height,alt=''}) {
 if (!p || !id || !src || !Number.isFinite(width)||width<=0||!Number.isFinite(height)||height<=0) throw Error('Immagine non valida');
 if(p.blocks.some(b=>b.id===id))throw Error('Elemento duplicato');
 const b={id,type:'image',src,alt,naturalWidth:width,naturalHeight:height,x:10,y:10,w:80,h:80,rotation:0,fit:'contain',focusX:50,focusY:50};
 p.blocks.push(b);
 if(!p.cover.src) setCover(p,b);
 return b;
}
function setCover(p,b){if(b.type!=='image'||!b.src||!b.naturalWidth||!b.naturalHeight)throw Error('Dimensioni originali non disponibili');
 p.cover={src:b.src,alt:b.alt||p.title,w:b.naturalWidth,h:b.naturalHeight,rotation:b.rotation||0,fit:b.fit||'contain',focusX:b.focusX??50,focusY:b.focusY??50};
 p.partner='';
}
function recoverCover(p,dimensions){if(p.cover.src)return false;const b=p.blocks.find(b=>b.type==='image'&&b.src);if(!b)return false;const d=dimensions(b.src);if(!d)return false;b.naturalWidth=d.width;b.naturalHeight=d.height;setCover(p,b);return true;}
function arrange(p){const n=p.blocks.length;if(!n)return;const weights=p.blocks.map(b=>b.type==='text'?Math.max(24,Math.min(700,Math.ceil((b.text||'').length/70)*5)):b.type==='link'?12:b.type==='space'?12:b.type==='video'?54:Math.min(100,Math.max(28,92*(b.naturalHeight||1)/(b.naturalWidth||1))));const total=weights.reduce((a,b)=>a+b+5,4);p.height=Math.min(2200,Math.max(75,total));let top=2;const scale=Math.min(1,(p.height-4)/(total-4));for(let i=0;i<n;i++){const h=weights[i]*scale;Object.assign(p.blocks[i],{x:4,y:top/p.height*100,w:92,h:h/p.height*100});top+=(weights[i]+5)*scale;}}
function canonical(v){if(Array.isArray(v))return v.map(canonical);if(v&&typeof v==="object")return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));return v} function snapshotEqual(a,b){return JSON.stringify(canonical(a))===JSON.stringify(canonical(b))}
// All writes serialized; success requires exact read-back, not just timestamp.
function saver({put,get,onState=()=>{}}){
 let chain=Promise.resolve(), latest=0, verified=0;
 function save(value){const snapshot=clone(value), seq=++latest;onState('saving',seq);
 const task=chain.then(async()=>{await put(snapshot);const restored=await get();
 if(!snapshotEqual(snapshot,restored))throw Error('Il contenuto riletto non corrisponde alla bozza');
 verified=seq;if(seq===latest)onState('saved',seq);return restored;
 }).catch(e=>{if(seq===latest)onState('error',seq,e);throw e});
 chain=task.catch(()=>{});return task;
 }
 return {save,flush:()=>chain,dirty:()=>latest!==verified};
}

// Categories are editorial library metadata, persisted in the private draft.
const categoryName=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/gu,' ');
const categoryKey=v=>categoryName(v).toLocaleLowerCase('it-IT');
const categoryValid=v=>typeof v==='string'&&v.length<=250&&!/[\x00-\x1f\x7f]/u.test(v)&&categoryName(v).length>0&&categoryName(v).length<=250;
const categoryLimit=500;
function categoryList(doc){
 const out=new Map();
 for(const v of [...(Array.isArray(doc.categories)?doc.categories:[]),...doc.projects.map(p=>p.category)]){
  if(typeof v!=='string'||!v.trim())continue;const name=categoryName(v);
  if(!out.has(categoryKey(name)))out.set(categoryKey(name),name);
 }
 return [...out.values()].sort((a,b)=>a.localeCompare(b,'it',{sensitivity:'base',numeric:true}));
}
function categoryInit(doc){doc.categories=categoryList(doc);return doc.categories}
function categoryStored(doc){return doc.categories===undefined||(Array.isArray(doc.categories)&&doc.categories.length<=categoryLimit&&doc.categories.every(categoryValid)&&new Set(doc.categories.map(categoryKey)).size===doc.categories.length)}
function categoryNameChecked(raw){
 const name=categoryName(raw);if(!categoryValid(name))throw Error('Inserisci un nome valido (massimo 250 caratteri).');return name;
}
function categoryAssign(doc,id,raw){
 const p=doc.projects.find(p=>p.id===id);if(!p)throw Error('Elemento non trovato.');
 let list=categoryList(doc);
 if(raw===''){p.category='';doc.categories=list;return ''}
 const name=categoryNameChecked(raw),found=list.find(v=>categoryKey(v)===categoryKey(name));
 if(!found){if(list.length>=categoryLimit)throw Error('Massimo 500 categorie. Elimina una categoria non utilizzata.');list.push(name)}
 p.category=found||name;doc.categories=list.sort((a,b)=>a.localeCompare(b,'it',{sensitivity:'base',numeric:true}));return p.category;
}
function categoryUsage(doc,raw){const key=categoryKey(raw);return doc.projects.filter(p=>categoryKey(p.category)===key).length}
function categoryRename(doc,old,raw){
 const list=categoryList(doc),key=categoryKey(old),name=categoryNameChecked(raw),next=categoryKey(name);
 if(!list.some(v=>categoryKey(v)===key))throw Error('Categoria non trovata.');
 if(next!==key&&list.some(v=>categoryKey(v)===next))throw Error('Esiste già una categoria con questo nome.');
 doc.categories=list.map(v=>categoryKey(v)===key?name:v);
 for(const p of doc.projects)if(categoryKey(p.category)===key)p.category=name;
 categoryInit(doc);return name;
}
function categoryRemove(doc,raw){
 const key=categoryKey(raw);if(categoryUsage(doc,raw))throw Error('Categoria in uso: prima cambia la categoria dei progetti associati.');
 doc.categories=categoryList(doc).filter(v=>categoryKey(v)!==key);
}

const api={categoryList,categoryInit,categoryStored,categoryAssign,categoryUsage,categoryRename,categoryRemove,categoryKey,eligible,createProject,createHome,titleFromFile,batchHome,addImage,setCover,recoverCover,arrange,saver};if(typeof module==='object')module.exports=api;else root.JDWorkflow=api;
})(typeof window==='undefined'?globalThis:window);
