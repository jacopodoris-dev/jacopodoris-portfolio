(()=>{'use strict';const C=window.JDC,I=window.JDI,t=s=>I?I.t(s):s,cfg=window.JD_CREATIVE_CONFIG,preview=document.body.dataset.preview==='true',params=new URLSearchParams(location.search),requested=preview?params.get('project'):null;
const state=msg=>{const target=document.getElementById('preview-state');if(target)target.textContent=t(msg)};
function projectLabel(p,opens,asButton=false){
 const n=C.el(asButton?'button':'span','project-open-label'+(asButton?' project-open-button':'')+(!opens?' home-name-only':''));
 if(p.title?.trim())n.append(C.el('span','project-label-name',p.title));
 if(opens)n.append(C.el('span','project-label-action',t('Apri progetto ↗')));
 if(!asButton)n.setAttribute('aria-hidden','true');return n;
}
function nameOnly(item,p){
 if(!p.title?.trim())return;
 item.classList.add('has-item-name');item.tabIndex=0;item.setAttribute('aria-label',p.title);
 item.append(projectLabel(p,false));
 // No navigation: a touch only reveals or hides the name of the image.
 item.addEventListener('pointerup',e=>{if(e.pointerType==='touch'||e.pointerType==='pen')item.classList.toggle('is-name-revealed')});
}
function render(content){if(!content||!Array.isArray(content.projects))throw Error('Bozza non valida');content={...content,projects:content.projects.map(p=>C.localizedProject(p,I?.lang||'it'))};const gallery=document.querySelector('.projects'),dialog=document.querySelector('#projectDialog');if(!gallery||!dialog)throw Error('Pagina di anteprima non disponibile');const visible=content.projects.filter(C.homeReady);const detail=document.createElement('div');detail.className='creative-detail';
function fillDetail(target,p){target.replaceChildren(C.el('div','dialog-sub',p.category||''),C.el('h2','',p.title||''));if(p.description)target.append(C.el('p','',p.description));const canvas=C.el('div','jd-canvas');if(p.autoLayout!==false){canvas.classList.add('flow-canvas');for(const b of p.blocks||[])canvas.append(C.flowNode(b))}else{canvas.style.aspectRatio='100 / '+C.clamp(p.height||75,30,2200);for(const b of p.blocks||[])canvas.append(C.blockNode(b))}
const k=C.homeKind(p);if(k!=='space'&&C.homeReady({...p,visible:true})&&!(k==='image'&&p.blocks?.some(b=>b.type==='image'&&b.src===p.cover.src))){const n=C.homeNode(p);n.classList.add('detail-home-media');target.append(n)}if(p.blocks?.length)target.append(canvas)}
function open(p,index){dialog.querySelector('#dialogNum').textContent=index>=0?String(index+1).padStart(2,'0')+(I?.lang==='it'?' / Progetto selezionato':' / Selected work'):t('Anteprima progetto non visibile in home');fillDetail(detail,p);if(!dialog.open)dialog.showModal()}
function showPage(p){const page=document.querySelector('#creative-project-page'),work=document.querySelector('#work'),about=document.querySelector('#about');if(!page||!work)throw Error('Pagina progetto non disponibile.');if(dialog.open)dialog.close();work.hidden=true;if(about)about.hidden=true;page.hidden=false;page.replaceChildren();for(const a of document.querySelectorAll('.editorial-nav a'))a.onclick=()=>{page.hidden=true;work.hidden=false;if(about)about.hidden=false};
const nav=C.el('div','creative-project-nav');const back=C.el('button','',t('← Tutti i progetti'));back.type='button';back.onclick=()=>{page.hidden=true;work.hidden=false;if(about)about.hidden=false;window.scrollTo(0,0)};nav.append(back,C.el('span','',t(C.homeReady(p)?'Anteprima progetto':'Anteprima progetto · non visibile nella galleria')));page.append(nav);
const content=C.el('div','creative-detail');fillDetail(content,p);page.append(content);window.scrollTo(0,0)}
const frag=document.createDocumentFragment();
function activate(p){if(preview)showPage(p);else open(p,visible.indexOf(p))}
function card(p){
 const k=C.homeKind(p),a=C.el('article','home-item'),n=C.homeNode(p),opens=C.hasProjectContent({...p,localized:undefined});
 a.style.setProperty('--home-span',p.home?.width||2);
 let item=n;
 if(k==='image'){
  const r=C.ratio(p),v=C.el('div','visual creative-cover');v.style.setProperty('--ratio',r);v.style.setProperty('--inverse',1/r);
  if(Math.abs((p.cover.rotation||0)%180)===90)v.classList.add('turn');
  v.append(n);item=v;
 }
 if(!opens){a.append(item);if(k==='image')nameOnly(a,p);return a}
 a.classList.add('has-project');
 if(k==='image'||k==='text'){
  const link=C.el('a','home-project-trigger');link.href='#project-'+encodeURIComponent(p.id);
  link.setAttribute('aria-label',t('Apri progetto '+(p.title||'')));
  link.append(item,projectLabel(p,true));link.onclick=e=>{e.preventDefault();activate(p)};a.append(link);
 }else{
  // Preserve native video controls and the independent external hyperlink.
  const button=projectLabel(p,true,true);button.type='button';
  button.setAttribute('aria-label',t('Apri progetto '+(p.title||'')));button.onclick=()=>activate(p);
  a.append(item,button);
 }
 return a;
}
const design=C.design(content);
document.body.classList?.toggle('editorial-design',design.enabled);
if(design.enabled){
 gallery.classList.add('editorial-gallery');
 gallery.setAttribute('data-spacing',design.spacing);
 document.body.setAttribute('data-editorial-frame',design.frame);
 for(const row of C.editorialRows(visible)){
  const wrap=C.el('div','editorial-row');
  for(const entry of row){const a=card(entry.p);a.style.setProperty('--editorial-span',entry.width*2);a.style.setProperty('--editorial-start',Math.round((entry.start-1)*2)+1);a.style.setProperty('--editorial-gap',entry.gap+'px');wrap.append(a)}
  frag.append(wrap);
 }
}else{
let legacy=[],mixed=[];function flushLegacy(){if(!legacy.length)return;for(const row of C.rows(legacy)){const wrap=C.el('div','project-row'+(row.length===1?' project-row-single':''));for(const p of row){const a=card(p);a.classList.add('project');wrap.append(a)}frag.append(wrap)}legacy=[]}
function flushMixed(){if(!mixed.length)return;const grid=C.el('div','home-mixed-grid');for(const p of mixed)grid.append(card(p));frag.append(grid);mixed=[]}
for(const p of visible){if(p.home){flushLegacy();mixed.push(p)}else{flushMixed();legacy.push(p)}}flushLegacy();flushMixed();
}
if(!visible.length)frag.append(C.el('p','',t(preview?'Nessun progetto visibile in home. In Studio attiva Visibile e assegna una copertina.':'Nessun progetto pubblicato.')));
const old=dialog.querySelector('.dialog-grid')||dialog.querySelector('.creative-detail');if(old)old.replaceWith(detail);else dialog.append(detail);
gallery.replaceChildren(frag);
if(design.enabled&&design.motion&&typeof IntersectionObserver==='function'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
 const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('editorial-enter');observer.unobserve(e.target)}},{threshold:.08});
 gallery.querySelectorAll('.home-item').forEach(n=>observer.observe(n));
}
const count=document.querySelector('.section-line span:last-child');if(count)count.textContent=visible.length?'01 — '+String(visible.length).padStart(2,'0'):'00';
if(requested){const p=content.projects.find(p=>p.id===requested);if(p)showPage(p);else throw Error('Progetto non trovato nella bozza salvata.')}
}
window.JDRenderCreative=render;
// The six static fallback covers have no authored additional material.
// Keep the original grouping, but remove their placeholder actions.
if(params.get('layout')!=='edit'){
 for(const old of document.querySelectorAll('.projects a.project[data-project]')){
  const visual=old.querySelector('.visual');if(!visual)continue;
  const name=visual.querySelector('.overlay strong')?.textContent||'';visual.querySelector('.overlay')?.remove();
  const item=C.el('article',old.className+' project-static home-item');item.append(visual);nameOnly(item,{title:name});old.replaceWith(item);
 }
}

if(preview){if(params.get('mode')==='cloud'||params.get('mode')==='embedded'){
let received=false;window.addEventListener('message',e=>{if(e.source!==(params.get('mode')==='embedded'?window.parent:window.opener)||e.origin!==location.origin||e.data?.type!=='jd-preview'||received)return;try{render(e.data.content);received=true;state('ANTEPRIMA DELLA BOZZA · non pubblicata');(params.get('mode')==='embedded'?window.parent:window.opener)?.postMessage({type:'jd-preview-ready'},location.origin==='null'?'*':location.origin)}catch(err){state('Anteprima non riuscita: '+err.message)}});setTimeout(()=>{if(!received)state('Bozza non ricevuta. Torna a Studio e riapri l’anteprima.')},10000);
}else{window.JDLocal.get().then(d=>{if(!d){state('Nessuna bozza salvata su questo browser. È visibile il portfolio di partenza.');return}render(d);state('ANTEPRIMA DELLA BOZZA SALVATA · non pubblicata')}).catch(e=>state('Impossibile leggere la bozza salvata: '+e.message))}
return}
if(params.get('layout')==='edit')return;
fetch('/.netlify/functions/jd-studio?op=public',{cache:'no-store',signal:AbortSignal.timeout(6000)}).then(r=>{if(!r.ok)throw Error('Archivio non disponibile');return r.json()}).then(a=>{if(a.content)render(a.content)}).catch(()=>{});
})();
