(()=>{'use strict';const C=window.JDC,I=window.JDI,t=s=>I?I.t(s):s,cfg=window.JD_CREATIVE_CONFIG,preview=document.body.dataset.preview==='true',params=new URLSearchParams(location.search),requested=preview?params.get('project'):null;
let lastState='',languageUpdate=()=>{};
const state=msg=>{lastState=msg;const target=document.getElementById?.('preview-state');if(target)target.textContent=t(msg)};
if(I)I.onChange=()=>{if(lastState)state(lastState);languageUpdate()};
function showGallery(){const g=document.querySelector('.projects');g?.removeAttribute?.('data-jd-loading');g?.setAttribute('aria-busy','false');const n=document.querySelector('.section-line span:last-child');n?.removeAttribute?.('data-jd-loading')}
function unavailable(msg){const g=document.querySelector('.projects');if(g){const n=C.el('p','',t(msg));g.replaceChildren(n);languageUpdate=()=>{n.textContent=t(msg)}}const count=document.querySelector('.section-line span:last-child');if(count)count.textContent='—';showGallery()}

// Only one touch disclosure may be visible at a time; mouse click focus
// is not a disclosure trigger. Retain normal keyboard activation.
let revealedCard=null;
const isTouch=e=>e.pointerType==='touch'||e.pointerType==='pen';
function hideTouch(){if(revealedCard){revealedCard.classList.toggle('is-name-revealed',false);revealedCard=null}}
function revealTouch(card,toggle=false){const already=revealedCard===card;hideTouch();if(!already||!toggle){revealedCard=card;card.classList.toggle('is-name-revealed',true)}}
document.addEventListener?.('pointerdown',e=>{document.body.dataset.jdPointer=isTouch(e)?'touch':'mouse';if(revealedCard&&!revealedCard.contains(e.target))hideTouch()});
document.addEventListener?.('pointermove',e=>{if(e.pointerType==='mouse'&&document.body.dataset.jdPointer!=='mouse'){document.body.dataset.jdPointer='mouse';hideTouch()}});
document.addEventListener?.('keydown',e=>{if(e.key==='Escape')hideTouch();if(e.key==='Tab'){document.body.dataset.jdPointer='keyboard';hideTouch()}});
window.addEventListener?.('scroll',hideTouch,{passive:true});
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
 item.addEventListener('pointerup',e=>{if(isTouch(e))revealTouch(item,true)});
}
function render(content){if(!content||!Array.isArray(content.projects))throw Error('Bozza non valida');hideTouch();const source=content;content={...content,projects:content.projects.map(p=>C.localizedProject(p,I?.lang||'it'))};const bindings=[];let detailUpdate=()=>{},navUpdate=()=>{};const gallery=document.querySelector('.projects'),dialog=document.querySelector('#projectDialog');if(!gallery||!dialog)throw Error('Pagina di anteprima non disponibile');const visible=content.projects.filter(C.homeReady);const detail=document.createElement('div');detail.className='creative-detail';
function fillDetail(target,p){const category=C.el('div','dialog-sub',p.category||''),title=C.el('h2','',p.title||''),description=C.el('p','',p.description||'');description.hidden=!p.description;target.replaceChildren(category,title,description);detailUpdate=()=>{title.textContent=p.title||'';description.textContent=p.description||'';description.hidden=!p.description};const canvas=C.el('div','jd-canvas');if(p.autoLayout!==false){canvas.classList.add('flow-canvas');for(const b of p.blocks||[])canvas.append(C.flowNode(b))}else{canvas.style.aspectRatio='100 / '+C.clamp(p.height||75,30,2200);for(const b of p.blocks||[])canvas.append(C.blockNode(b))}
const k=C.homeKind(p);if(k!=='space'&&C.homeReady({...p,visible:true})&&!(k==='image'&&p.blocks?.some(b=>b.type==='image'&&b.src===p.cover.src))){const n=C.homeNode(p);n.classList.add('detail-home-media');target.append(n)}if(p.blocks?.length)target.append(canvas)}
function open(p,index){navUpdate=()=>{dialog.querySelector('#dialogNum').textContent=index>=0?String(index+1).padStart(2,'0')+(I?.lang==='it'?' / Progetto selezionato':' / Selected work'):t('Anteprima progetto non visibile in home')};navUpdate();fillDetail(detail,p);if(!dialog.open)dialog.showModal()}
function showPage(p){const page=document.querySelector('#creative-project-page'),work=document.querySelector('#work'),about=document.querySelector('#about');if(!page||!work)throw Error('Pagina progetto non disponibile.');if(dialog.open)dialog.close();work.hidden=true;if(about)about.hidden=true;page.hidden=false;page.replaceChildren();for(const a of document.querySelectorAll('.editorial-nav a,.identity-menu a[href^="#"]'))a.onclick=()=>{page.hidden=true;work.hidden=false;if(about)about.hidden=false};
const nav=C.el('div','creative-project-nav');const back=C.el('button','',t('← Tutti i progetti'));back.type='button';back.onclick=()=>{page.hidden=true;work.hidden=false;if(about)about.hidden=false;window.scrollTo(0,0)};const note=C.el('span');nav.append(back,note);navUpdate=()=>{back.textContent=t('← Tutti i progetti');note.textContent=t(C.homeReady(p)?'Anteprima progetto':'Anteprima progetto · non visibile nella galleria')};navUpdate();page.append(nav);
const content=C.el('div','creative-detail');fillDetail(content,p);page.append(content);window.scrollTo(0,0)}
const frag=document.createDocumentFragment();
function activate(p){if(preview)showPage(p);else open(p,visible.indexOf(p))}
function card(p){
 const k=C.homeKind(p),a=C.el('article','home-item'),n=C.homeNode(p);
 a.style.setProperty('--home-span',p.home?.width||2);
 let item=n,oldOpen=null,oldNamed=null,label=null,trigger=null,touchPending=false;
 a.addEventListener('pointerdown',e=>{touchPending=isTouch(e)});
 a.addEventListener('pointercancel',()=>{touchPending=false});
 a.addEventListener('pointerup',e=>{if(!isTouch(e))return;if(!oldOpen&&oldNamed&&k==='image')revealTouch(a,true);else if(oldOpen&&k==='video')revealTouch(a)});
 function touchClick(e){const value=e.detail!==0&&(isTouch(e)||touchPending||e.sourceCapabilities?.firesTouchEvents===true);touchPending=false;return value}
 if(k==='link')n.addEventListener('click',e=>{if(oldOpen&&touchClick(e)&&revealedCard!==a){e.preventDefault();revealTouch(a)}});
 if(k==='image'){
  const r=C.ratio(p),v=C.el('div','visual creative-cover');v.style.setProperty('--ratio',r);v.style.setProperty('--inverse',1/r);
  if(Math.abs((p.cover.rotation||0)%180)===90)v.classList.add('turn');
  v.append(n);item=v;
 }
 function refresh(){
  const opens=C.hasProjectContent({...p,localized:undefined}),named=!!p.title?.trim();
  if(oldOpen!==opens||oldNamed!==named){
   // Reparent only if link availability changes. In the normal case every
   // image/video stays in the same DOM node and is never fetched again.
   if(revealedCard===a)hideTouch();oldOpen=opens;oldNamed=named;label=null;trigger=null;a.replaceChildren();
   a.classList.toggle('has-project',opens);a.classList.toggle('has-item-name',!opens&&k==='image'&&named);
   a.removeAttribute?.('aria-label');a.removeAttribute?.('tabindex');
   if(!opens){a.append(item);if(k==='image'&&named){a.tabIndex=0;label=projectLabel(p,false);a.append(label)}}
   else if(k==='image'||k==='text'){
    trigger=C.el('a','home-project-trigger');trigger.href='#project-'+encodeURIComponent(p.id);label=projectLabel(p,true);trigger.append(item,label);trigger.onclick=e=>{e.preventDefault();if(touchClick(e)&&revealedCard!==a){revealTouch(a);return}hideTouch();activate(p)};a.append(trigger)
   }else{
    trigger=projectLabel(p,true,true);trigger.type='button';trigger.onclick=()=>{hideTouch();activate(p)};label=trigger;a.append(item,trigger)
   }
  }
  if(trigger)trigger.setAttribute('aria-label',t('Apri progetto '+(p.title||'')));
  if(!opens&&k==='image'&&named)a.setAttribute('aria-label',p.title);
  if(label){
   // Rebuild text spans only: do not touch media or the link itself.
   label.replaceChildren();
   if(named)label.append(C.el('span','project-label-name',p.title));
   if(opens)label.append(C.el('span','project-label-action',t('Apri progetto ↗')));
  }
 }
 refresh();bindings.push(refresh);return a;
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
if(!visible.length){const msg=preview?'Nessun progetto visibile in home. In Studio attiva Visibile e assegna una copertina.':'Nessun progetto pubblicato.',n=C.el('p','',t(msg));frag.append(n);bindings.push(()=>{n.textContent=t(msg)})}
const old=dialog.querySelector('.dialog-grid')||dialog.querySelector('.creative-detail');if(old)old.replaceWith(detail);else dialog.append(detail);
gallery.replaceChildren(frag);showGallery();
languageUpdate=()=>{for(let i=0;i<content.projects.length;i++)Object.assign(content.projects[i],C.localizedProject(source.projects[i],I?.lang||'it'));for(const fn of bindings)fn();detailUpdate();navUpdate()};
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
let received=false;window.addEventListener('message',e=>{if(e.source!==(params.get('mode')==='embedded'?window.parent:window.opener)||e.origin!==location.origin||e.data?.type!=='jd-preview'||received)return;try{render(e.data.content);received=true;state('ANTEPRIMA DELLA BOZZA · non pubblicata');(params.get('mode')==='embedded'?window.parent:window.opener)?.postMessage({type:'jd-preview-ready'},location.origin==='null'?'*':location.origin)}catch(err){state('Anteprima non riuscita: '+err.message)}});setTimeout(()=>{if(!received){state('Bozza non ricevuta. Torna a Studio e riapri l’anteprima.');unavailable('Bozza non ricevuta. Torna a Studio e riapri l’anteprima.')}},10000);
}else{window.JDLocal.get().then(d=>{if(!d){state('Nessuna bozza salvata su questo browser. È visibile il portfolio di partenza.');showGallery();return}render(d);state('ANTEPRIMA DELLA BOZZA SALVATA · non pubblicata')}).catch(e=>{state('Impossibile leggere la bozza salvata: '+e.message);unavailable('Archivio non disponibile')})}
return}
if(params.get('layout')==='edit'){showGallery();return}
fetch('/.netlify/functions/jd-studio?op=public',{cache:'no-store',signal:AbortSignal.timeout(6000)}).then(r=>{if(!r.ok)throw Error('Archivio non disponibile');return r.json()}).then(a=>{if(a.content)render(a.content);else showGallery()}).catch(()=>unavailable('Archivio non disponibile'));
})();
