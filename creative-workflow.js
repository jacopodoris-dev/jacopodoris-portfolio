(function(root){
'use strict';
const clone=v=>JSON.parse(JSON.stringify(v));
function eligible(p){return !!(p.visible&&p.cover?.src)}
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
function arrange(p){const n=p.blocks.length;if(!n)return;const weights=p.blocks.map(b=>b.type==='text'?24:b.type==='video'?54:Math.min(100,Math.max(28,92*(b.naturalHeight||1)/(b.naturalWidth||1))));const total=weights.reduce((a,b)=>a+b+5,4);p.height=Math.min(2200,Math.max(75,total));let top=2;const scale=Math.min(1,(p.height-4)/(total-4));for(let i=0;i<n;i++){const h=weights[i]*scale;Object.assign(p.blocks[i],{x:4,y:top/p.height*100,w:92,h:h/p.height*100});top+=(weights[i]+5)*scale;}}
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
const api={eligible,createProject,addImage,setCover,recoverCover,arrange,saver};if(typeof module==='object')module.exports=api;else root.JDWorkflow=api;
})(typeof window==='undefined'?globalThis:window);
