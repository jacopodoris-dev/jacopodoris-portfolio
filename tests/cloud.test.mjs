import {test} from 'node:test';import assert from 'node:assert/strict';import {makeHandler} from '../netlify/functions/jd-studio/core.mjs';import {createRequire} from 'node:module';import {mkdtemp,readFile,writeFile,mkdir,rename} from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
const require=createRequire(import.meta.url),C=require('../creative-model.js'),W=require('../creative-workflow.js');
const base=await mkdtemp(path.join(os.tmpdir(),'jd-test-'));
function storeFor(name){const file=k=>path.join(base,name,k.replaceAll('/','__'));const get=async k=>{try{return await readFile(file(k))}catch(e){if(e.code==='ENOENT')return null;throw e}};const put=async(k,v)=>{await mkdir(path.join(base,name),{recursive:true});const dest=file(k);await writeFile(dest+'.tmp',v);await rename(dest+'.tmp',dest)};return {async get(k,{type}={}){const b=await get(k);return b&&type==='json'?JSON.parse(b):b},async setJSON(k,v){await put(k,JSON.stringify(v))},async set(k,v,{metadata}={}){await put(k,Buffer.from(v));await put(k+'.meta',JSON.stringify(metadata))},async getMetadata(k){const m=await get(k+'.meta');return m&&{metadata:JSON.parse(m)}},async getWithMetadata(k){const b=await get(k);if(!b)return null;return {data:b,metadata:JSON.parse(await get(k+'.meta'))}}}}
const config={JD_STUDIO_EMAIL:'test@example.invalid',JD_STUDIO_PASSWORD:'test-only-not-real-password',JD_STUDIO_SESSION_KEY:'test-only-key-with-more-than-32-characters'};
const handler=()=>makeHandler({env:k=>config[k],storeFor,secure:false});const preview={deploy:{context:'deploy-preview',id:'synthetic-preview',published:false}},prod={deploy:{context:'production',id:'synthetic-production',published:true}};
const origin='https://test.example.invalid';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=','base64');
function call(h,op,{value,cookie,ctx=preview,body,originHeader=origin,headers={},method}={}){return h(new Request(origin+'/.netlify/functions/jd-studio?op='+op,{method:method||(value!==undefined||body?'POST':'GET'),headers:{origin:originHeader,...(cookie?{cookie}:{}),...(value!==undefined?{'content-type':'application/json'}:{}),...headers},body:value!==undefined?JSON.stringify(value):body}),ctx)}
const login=async(h,ctx=preview)=>{const r=await call(h,'login',{ctx,value:{email:config.JD_STUDIO_EMAIL,password:config.JD_STUDIO_PASSWORD}});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0]};
test('unauthorized and cross-origin fail closed',async()=>{let h=handler();assert.equal((await call(h,'draft')).status,401);assert.equal((await call(h,'draft',{value:C.seed()})).status,401);assert.equal((await call(h,'login',{value:{email:config.JD_STUDIO_EMAIL,password:'wrong'}})).status,401);assert.equal((await call(h,'login',{originHeader:'https://other.invalid',value:{email:config.JD_STUDIO_EMAIL,password:config.JD_STUDIO_PASSWORD}})).status,403);assert.equal((await call(makeHandler({env:()=>undefined,storeFor}),'login',{value:{}})).status,503);});
test('upload, persistent private draft, restart, independent login, isolated publish',async()=>{let h=handler(),cookie=await login(h);const bad=await call(h,'upload',{cookie,body:Buffer.from('not image'),headers:{'content-type':'image/png'}});assert.equal(bad.status,415);const up=await call(h,'upload',{cookie,body:png,headers:{'content-type':'image/png'}});assert.equal(up.status,200);const {src}=await up.json();assert.match(src,/op=media&id=/);const media=src.split('op=')[1];assert.equal((await call(h,media)).status,404);assert.equal((await call(h,media,{cookie})).status,200);let d=C.seed();const p=W.createProject('sample','Progetto sintetico');W.addImage(p,{id:'picture',src,width:1,height:1});p.description='Descrizione di prova';d.projects.push(p);const save=await call(h,'draft',{cookie,value:d});assert.equal(save.status,200,JSON.stringify(await save.clone().json()));assert.equal((await (await call(h,'public')).json()).content,null);const h2=handler();const cookie2=await login(h2);assert.deepEqual((await (await call(h2,'draft',{cookie:cookie2})).json()).content,d);assert.equal((await call(h2,media,{cookie:cookie2})).status,200);assert.equal((await call(h2,'draft',{ctx:prod,cookie:cookie2})).status,401);assert.equal((await call(h2,'publish',{cookie:cookie2,value:d})).status,200);const pub=(await (await call(h2,'public')).json()).content;assert.deepEqual(pub,d);const image=await call(h2,media);assert.equal(image.status,200);assert.deepEqual(Buffer.from(await image.arrayBuffer()),png);assert.equal((await (await call(h2,'public',{ctx:prod})).json()).content,null);d.projects.at(-1).title='modifica non pubblicata';assert.equal((await call(h2,'draft',{cookie:cookie2,value:d})).status,200);assert.equal((await (await call(h2,'public')).json()).content.projects.at(-1).title,'Progetto sintetico');});
test('all five image formats and size rejection',async()=>{const h=handler(),cookie=await login(h);for(const [ext,mime] of [['jpg','image/jpeg'],['png','image/png'],['webp','image/webp'],['gif','image/gif'],['avif','image/avif']]){const bytes=await readFile(new URL('./fixtures/synthetic.'+ext,import.meta.url));const r=await call(h,'upload',{cookie,body:bytes,headers:{'content-type':mime}});assert.equal(r.status,200,ext+' '+JSON.stringify(await r.clone().json()));const {src}=await r.json();const img=await call(h,src.split('op=')[1],{cookie});assert.equal(img.headers.get('content-type'),mime);assert.deepEqual(Buffer.from(await img.arrayBuffer()),bytes);}assert.equal((await call(h,'upload',{cookie,body:Buffer.alloc(4*1024*1024+1),headers:{'content-type':'image/png'}})).status,413)});
test('short video upload, private preview, public playback after publish; video cannot become cover',async()=>{const h=handler(),cookie=await login(h),ctx={deploy:{context:'deploy-preview',id:'video-test',published:false}},signed=await login(h,ctx),doc=C.seed();for(const [ext,mime] of [['mp4','video/mp4'],['webm','video/webm']]){const data=await readFile(new URL('./fixtures/synthetic.'+ext,import.meta.url));const r=await call(h,'upload',{ctx,cookie:signed,body:data,headers:{'content-type':mime}});assert.equal(r.status,200,JSON.stringify(await r.clone().json()));const {src}=await r.json();assert.equal(C.cleanUrl(src),src);const video=C.image(src,160,90);video.type='video';doc.projects[0].blocks.push(video);assert.equal((await call(h,src.split('op=')[1],{ctx})).status,404);const bad=structuredClone(doc);bad.projects[0].cover.src=src;assert.equal((await call(h,'draft',{ctx,cookie:signed,value:bad})).status,400);}assert.equal((await call(h,'draft',{ctx,cookie:signed,value:doc})).status,200);assert.equal((await call(h,'publish',{ctx,cookie:signed,value:doc})).status,200);for(const x of doc.projects[0].blocks){const r=await call(h,x.src.split('op=')[1],{ctx});assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/^video\//);assert.equal(Buffer.from(await r.arrayBuffer()).length>100,true)}});
test('explicit cover choice and stacked arrangement',()=>{const p=W.createProject('sample');const a=W.addImage(p,{id:'a',src:'assets/img/1.jpg',width:200,height:100}),old=p.cover.src;const b=W.addImage(p,{id:'b',src:'assets/img/8.jpg',width:100,height:100});assert.equal(p.cover.src,old);W.setCover(p,b);assert.equal(p.cover.src,b.src);p.blocks.push(C.text('test'));W.arrange(p);for(let i=1;i<p.blocks.length;i++)assert.ok(p.blocks[i].y>=p.blocks[i-1].y+p.blocks[i-1].h);assert.ok(p.blocks.at(-1).y+p.blocks.at(-1).h<=100);});

test('homepage batch: 20 photos + 4 videos + 20 text entries with linked and independent pages', async()=>{
 const ctx={deploy:{context:'deploy-preview',id:'mixed-home-060',published:false}},h=handler(),cookie=await login(h,ctx),doc=C.seed();
 let seq=0,steps=[];
 const files=Array.from({length:24},(_,i)=>({name:i<20?'Foto-'+(i+1)+'.png':'Filmato-'+(i-19)+'.webm'}));
 const result=await W.batchHome(files,{existing:doc.projects.length,id:()=>`home-${++seq}`,progress:(i,n)=>steps.push([i,n]),prepare:async f=>{
  const video=f.name.endsWith('.webm'),mime=video?'video/webm':'image/png',body=await readFile(new URL('./fixtures/synthetic.'+(video?'webm':'png'),import.meta.url));
  const r=await call(h,'upload',{ctx,cookie,body,headers:{'content-type':mime}});assert.equal(r.status,200);const {src}=await r.json();return {kind:video?'video':'image',src,w:160,h:90};
 }});
 assert.equal(result.errors.length,0);assert.equal(result.items.length,24);assert.equal(steps.length,24);assert.deepEqual(steps.at(-1),[24,24]);
 doc.projects.push(...result.items);
 for(let i=0;i<20;i++){const t=W.createHome('text-'+i,'text','Pagina '+(i+1));t.home.text=('Testo della pagina '+i+'\n').repeat(250);doc.projects.push(t)}
 const first=result.items[0];first.home.opens=true;first.blocks.push(C.text('Descrizione dettagliata'),{...C.text('Documento'),type:'link',url:'https://example.invalid/document.pdf'},{...C.text(''),type:'space'});
 const video=result.items[20];video.home.opens=true;video.blocks.push(C.text('Approfondimento video'));
 const ind=result.items[1];const privateUpload=await call(h,'upload',{ctx,cookie,body:await readFile(new URL('./fixtures/synthetic.jpg',import.meta.url)),headers:{'content-type':'image/jpeg'}});const {src:privateSrc}=await privateUpload.json();W.addImage(ind,{id:'private-image',src:privateSrc,width:100,height:100});
 ind.description='Non pubblicare questo approfondimento';
 const link=W.createHome('link-1','link','Documento');link.home.url='https://example.invalid/document.pdf';doc.projects.push(link);
 const space=W.createHome('space-1','space','Spazio');doc.projects.push(space);
 assert.equal(doc.projects.length,52);assert.equal(doc.projects.filter(C.homeReady).length,52);
 assert.equal((await call(h,'draft',{ctx,cookie,value:doc})).status,200);
 assert.equal((await call(h,privateSrc.split('op=')[1],{ctx})).status,404);
 assert.equal((await call(h,'public',{ctx})).status,200);
 assert.equal((await (await call(h,'public',{ctx})).json()).content,null);
 assert.deepEqual((await (await call(h,'draft',{ctx,cookie})).json()).content,doc);
 assert.equal((await call(h,'publish',{ctx,cookie,value:doc})).status,200);
 const pub=(await (await call(h,'public',{ctx})).json()).content;
 assert.equal(pub.projects.length,52);assert.equal(pub.projects.filter(C.homeReady).length,52);
 assert.equal(pub.projects.find(p=>p.id===first.id).blocks.length,3);assert.equal(pub.projects.find(p=>p.id===video.id).blocks.length,1);
 assert.equal(pub.projects.find(p=>p.id===ind.id).blocks.length,0);assert.equal(pub.projects.find(p=>p.id===ind.id).description,'');
 assert.equal((await call(h,privateSrc.split('op=')[1],{ctx})).status,404);
 for(const p of result.items){const src=p.home.kind==='video'?p.home.src:p.cover.src;assert.equal((await call(h,src.split('op=')[1],{ctx})).status,200)}
 assert.equal((await call(h,'public',{ctx:prod})).status,200);assert.equal((await (await call(h,'public',{ctx:prod})).json()).content,null);
 const invalid=structuredClone(doc);invalid.projects.at(-2).home.url='javascript:alert(1)';assert.equal((await call(h,'draft',{ctx,cookie,value:invalid})).status,400);
});
test('batch failures isolated, capacity checked before upload',async()=>{
 const files=[{name:'a.png'},{name:'bad.txt'},{name:'b.png'}];let seq=0,calls=0;
 const opts={existing:6,id:()=>String(++seq),prepare:async f=>{calls++;if(f.name==='bad.txt')throw Error('Formato non supportato');return {kind:'image',src:'assets/img/1.jpg',w:100,h:100}}};
 const r=await W.batchHome(files,opts);assert.equal(r.items.length,2);assert.equal(r.errors.length,1);assert.equal(r.items[0].title,'a');assert.equal(r.items[1].title,'b');assert.equal(calls,3);
 await assert.rejects(W.batchHome(files,{...opts,existing:98}),/Massimo 100/);assert.equal(calls,3);
});

test('category catalogue: migrate existing, reuse case/space variants, retain unused, rename all and undo-friendly snapshots',()=>{
 const d=C.seed(),original=structuredClone(d);
 assert.ok(W.categoryStored(d));W.categoryInit(d);
 assert.equal(d.categories.length,5);assert.deepEqual(d.projects,original.projects);
 const a=d.projects[0],b=d.projects[1];
 W.categoryAssign(d,a.id,' Automotive  ');W.categoryAssign(d,b.id,'automotive');
 assert.equal(a.category,'Automotive');assert.equal(b.category,'Automotive');
 assert.equal(d.categories.filter(v=>W.categoryKey(v)==='automotive').length,1);
 assert.ok(d.categories.includes('Visual research'));assert.equal(W.categoryUsage(d,'automotive'),2);
 assert.throws(()=>W.categoryRemove(d,'Automotive'),/in uso/);
 assert.throws(()=>W.categoryRename(d,'Automotive','Editorial design'),/già/);
 const saved=structuredClone(d);W.categoryRename(d,'automotive','Automotive design');
 assert.equal(a.category,'Automotive design');assert.equal(b.category,'Automotive design');
 assert.equal(W.categoryUsage(saved,'Automotive'),2);
 W.categoryAssign(d,a.id,'');W.categoryAssign(d,b.id,'Publication');
 assert.ok(d.categories.includes('Automotive design'));
 W.categoryRemove(d,'Automotive design');assert.ok(!d.categories.includes('Automotive design'));
 assert.ok(W.categoryStored(d));assert.throws(()=>W.categoryAssign(d,a.id,'x'.repeat(251)),/250/);
});
test('category catalogue: cloud save/reload independent login, private unused names, publish existing project category, reject invalid catalogues',async()=>{
 const ctx={deploy:{context:'deploy-preview',id:'categories-061',published:false}},h=handler(),cookie=await login(h,ctx),doc=C.seed();
 W.categoryInit(doc);W.categoryAssign(doc,doc.projects[0].id,'Automotive');
 W.categoryAssign(doc,doc.projects[1].id,'Unpublished private concept');W.categoryAssign(doc,doc.projects[1].id,'Art direction');
 assert.equal((await call(h,'draft',{ctx,cookie,value:doc})).status,200);
 const h2=handler(),cookie2=await login(h2,ctx);
 assert.deepEqual((await (await call(h2,'draft',{ctx,cookie:cookie2})).json()).content,doc);
 assert.equal((await call(h2,'publish',{ctx,cookie:cookie2,value:doc})).status,200);
 const published=(await (await call(h2,'public',{ctx})).json()).content;
 assert.equal(published.categories,undefined);assert.equal(published.projects[0].category,'Automotive');
 assert.ok(!JSON.stringify(published).includes('Unpublished private concept'));
 for(const catalog of [['Auto',' auto '],[''],[42],['a'.repeat(251)],Array.from({length:501},(_,i)=>'c'+i)]){
  const bad={...doc,categories:catalog};assert.equal((await call(h2,'draft',{ctx,cookie:cookie2,value:bad})).status,400);
 }
 assert.deepEqual((await (await call(h2,'draft',{ctx,cookie:cookie2})).json()).content,doc);
});

test('home project link is conditional on real extra content and opt-in',()=>{
 const d=C.seed(),p=d.projects[0];
 assert.equal(C.hasProjectContent(p),false);
 p.category='Auto';p.title='Studio';p.description='  ';p.blocks.push({...C.text(' '),type:'text'},{...C.text(''),type:'space'});
 assert.equal(C.hasProjectContent(p),false);
 p.blocks.push(C.text('Scrivi qui'));assert.equal(C.hasProjectContent(p),false);
 W.addImage(p,{id:'duplicate',src:p.cover.src,width:100,height:100});assert.equal(C.hasProjectContent(p),false);
 p.description='Descrizione del progetto';assert.equal(C.hasProjectContent(p),true);p.description='';
 W.addImage(p,{id:'different',src:'assets/img/1.jpg',width:100,height:100});assert.equal(C.hasProjectContent(p),true);
 p.home=W.createHome('new','image','').home;assert.equal(C.hasProjectContent(p),false);
 p.home.opens=true;assert.equal(C.hasProjectContent(p),true);
 const t=W.createHome('t','text','Testo');t.home.opens=true;assert.equal(C.hasProjectContent(t),false);t.blocks.push(C.text('Approfondimento'));assert.equal(C.hasProjectContent(t),true);
 const v=W.createHome('v','video','Video');v.home.opens=true;v.home.src='/.netlify/functions/jd-studio?op=media&id='+'a'.repeat(64)+'.mp4';const b=C.image(v.home.src,100,100);b.type='video';v.blocks.push(b);assert.equal(C.hasProjectContent(v),false);v.description='Note video';assert.equal(C.hasProjectContent(v),true);
 const l=W.createHome('l','link','Link');l.home.opens=true;l.home.url='https://example.invalid/';l.blocks.push({...C.text('Link'),type:'link',url:'https://example.invalid/'});assert.equal(C.hasProjectContent(l),false);l.blocks.push({...C.text('Altro link'),type:'link',url:'https://example.invalid/extra'});assert.equal(C.hasProjectContent(l),true);
 const space=W.createHome('s','space','Spazio');space.home.opens=true;space.description='Non rilevante';assert.equal(C.hasProjectContent(space),false);
});

test('homepage markup: independent image has name only, real project has name and action; video/link controls stay separate',async()=>{
 const vm=await import('node:vm');
 class N{
  constructor(tag){this.tagName=tag;this.children=[];this.className='';this.attributes={};this.style={setProperty(){}};this.classList={add:(s)=>{this.className+=' '+s},toggle(){}}}
  append(...nodes){for(const node of nodes)this.children.push(...(node.tagName==='fragment'?node.children:[node]))}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  setAttribute(a,v){this.attributes[a]=v}
  addEventListener(){}
  querySelector(){return null}
 }
 const gallery=new N('gallery'),dialog=new N('dialog'),document={body:{dataset:{}},createElement:t=>new N(t),createDocumentFragment:()=>new N('fragment'),querySelector:s=>s==='.projects'?gallery:s==='#projectDialog'?dialog:null};
 const ctx={document,location:{search:'?layout=edit'},URL,URLSearchParams,console};ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(await readFile(new URL('../creative-model.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(await readFile(new URL('../creative-public.js',import.meta.url),'utf8'),ctx);
 const image=W.createHome('one','image','Nome immagine');image.cover.src='assets/img/1.jpg';
 const rich=structuredClone(image);rich.id='two';rich.title='Nome progetto';rich.home.opens=true;rich.description='Dettagli';
 const video=W.createHome('three','video','Nome video');video.home.opens=true;video.home.src='/.netlify/functions/jd-studio?op=media&id='+'b'.repeat(64)+'.mp4';video.description='Dettagli';
 const link=W.createHome('four','link','Nome link');link.home.opens=true;link.home.url='https://example.invalid/';link.description='Dettagli';
 ctx.JDRenderCreative({projects:[image,rich,video,link]});
 const nodes=(n)=>[n,...n.children.flatMap(nodes)],has=(n,cls)=>nodes(n).filter(x=>x.className.split(' ').includes(cls));
 const cards=has(gallery,'home-item');assert.equal(cards.length,4);
 assert.equal(has(cards[0],'project-label-name')[0].textContent,'Nome immagine');
 assert.equal(has(cards[0],'project-label-action').length,0);assert.equal(nodes(cards[0]).filter(n=>n.tagName==='a'||n.tagName==='button').length,0);
 assert.equal(has(cards[1],'project-label-name')[0].textContent,'Nome progetto');assert.equal(has(cards[1],'project-label-action')[0].textContent,'Apri progetto ↗');assert.equal(has(cards[1],'home-project-trigger').length,1);
 assert.deepEqual(cards[2].children.map(n=>n.tagName),['video','button']);assert.deepEqual(cards[3].children.map(n=>n.tagName),['a','button']);
});

test('fixed startup: static image names do not abort the iframe preview message listener',async()=>{
 const vm=await import('node:vm');
 class N{
  constructor(tag,cls='',txt=''){this.tagName=tag;this.children=[];this.className=cls;this.textContent=txt;this.attributes={};this.style={setProperty(){}};this.classList={add:(s)=>{this.className+=' '+s},toggle(){}}}
  append(...nodes){for(const node of nodes)this.children.push(...(node.tagName==='fragment'?node.children:[node]))}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  setAttribute(a,v){this.attributes[a]=v}
  addEventListener(){}
  querySelector(sel){return this.select?.[sel]||null}
  remove(){this.removed=true}
  replaceWith(node){this.replacement=node}
 }
 const overlay=new N('span','overlay'),title=new N('strong','','Vecchia copertina'),visual=new N('div','visual');visual.select={'.overlay':overlay,'.overlay strong':title};
 const old=new N('a','project');old.select={'.visual':visual};old.append(visual);
 const gallery=new N('div'),dialog=new N('dialog'),status=new N('span');
 const document={body:{dataset:{preview:'true'}},createElement:t=>new N(t),createDocumentFragment:()=>new N('fragment'),querySelectorAll:s=>s==='.projects a.project[data-project]'?[old]:[],querySelector:s=>s==='.projects'?gallery:s==='#projectDialog'?dialog:null,getElementById:s=>s==='preview-state'?status:null};
 const listeners={},messages=[],parent={postMessage:(v)=>messages.push(v)},ctx={document,location:{search:'?mode=embedded',origin:'https://test.invalid'},URL,URLSearchParams,console,parent,setTimeout:()=>0,addEventListener:(k,fn)=>{listeners[k]=fn}};ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(await readFile(new URL('../creative-model.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(await readFile(new URL('../creative-public.js',import.meta.url),'utf8'),ctx);
 assert.equal(overlay.removed,true);assert.ok(old.replacement);assert.equal(typeof listeners.message,'function');
 const doc=C.seed();const p=W.createHome('new-test','image','Auto di prova');p.cover.src='assets/img/1.jpg';doc.projects.push(p);
 listeners.message({source:parent,origin:'https://test.invalid',data:{type:'jd-preview',content:doc}});
 assert.match(status.textContent,/ANTEPRIMA DELLA BOZZA/);assert.equal(messages[0]?.type,'jd-preview-ready');
 const walk=n=>[n,...n.children.flatMap(walk)];assert.equal(walk(gallery).filter(n=>n.className.split(' ').includes('home-item')).length,7);
 assert.ok(walk(gallery).some(n=>n.textContent==='Auto di prova'));
});

test('permanent QA archive reuses old 0.6.2 draft and media across new deploys, production remains separate',async()=>{
 const prior={deploy:{context:'deploy-preview',id:'previous-062-test',published:false}},next={deploy:{context:'deploy-preview',id:'next-063-test',published:false}},after={deploy:{context:'deploy-preview',id:'future-064-test',published:false}};
 const previous=handler(),cookie=await login(previous,prior),doc=C.seed();
 const up=await call(previous,'upload',{ctx:prior,cookie,body:png,headers:{'content-type':'image/png'}});assert.equal(up.status,200);const {src}=await up.json();
 const p=W.createHome('persistent','image','Foto recuperata');W.setCover(p,{type:'image',src,naturalWidth:1,naturalHeight:1});doc.projects.push(p);W.categoryInit(doc);
 assert.equal((await call(previous,'draft',{ctx:prior,cookie,value:doc})).status,200);
 const durable=()=>makeHandler({env:k=>config[k],storeFor,secure:false,previewArchive:'jd-studio-preview-previous-062-test'});
 const h=durable(),c=await login(h,next);assert.deepEqual((await (await call(h,'draft',{ctx:next,cookie:c})).json()).content,doc);
 assert.equal((await call(h,src.split('op=')[1],{ctx:next,cookie:c})).status,200);assert.equal((await call(h,src.split('op=')[1],{ctx:next})).status,404);
 assert.equal((await call(h,'publish',{ctx:next,cookie:c,value:doc})).status,200);
 const newer=durable(),c2=await login(newer,after);assert.deepEqual((await (await call(newer,'draft',{ctx:after,cookie:c2})).json()).content,doc);
 assert.ok((await (await call(newer,'public',{ctx:after})).json()).content.projects.some(p=>p.id==='persistent'));
 const prodCookie=await login(newer,prod);assert.equal((await (await call(newer,'draft',{ctx:prod,cookie:prodCookie})).json()).content,null);
 assert.equal((await (await call(newer,'public',{ctx:prod})).json()).content,null);assert.equal((await call(newer,src.split('op=')[1],{ctx:prod,cookie:prodCookie})).status,404);
 const branch={deploy:{context:'branch-deploy',id:'private-branch-test',published:false}},branchCookie=await login(newer,branch);assert.equal((await (await call(newer,'draft',{ctx:branch,cookie:branchCookie})).json()).content,null);
});

test('editorial layout is opt-in, respects order, widths, centered and right-aligned rows',()=>{
 const d=C.seed();assert.equal(C.design(d).enabled,false);assert.equal(C.editorialValid(d),true);const original=structuredClone(d);
 d.editorialDesign={enabled:true,spacing:'airy',frame:'wide',motion:true};
 d.projects[0].editorial={width:4,placement:'auto',gap:0};
 d.projects[1].editorial={width:2,placement:'auto',gap:0};
 d.projects[2].editorial={width:2,placement:'auto',gap:0};
 d.projects[3].editorial={width:1,placement:'center',gap:24};
 d.projects[4].editorial={width:3,placement:'right',gap:64};
 d.projects[5].visible=false;
 const rows=C.editorialRows(d.projects);
 assert.deepEqual(rows.map(row=>row.map(e=>e.p.id)),[['01'],['02','03'],['04'],['05']]);
 assert.equal(rows[2][0].start,2.5);assert.equal(rows[3][0].start,2);assert.equal(rows[3][0].gap,64);
 assert.equal(C.editorialValid(d),true);
 d.editorialDesign.enabled=false;assert.equal(C.design(d).enabled,false);assert.equal(d.projects[0].cover.src,original.projects[0].cover.src);
 d.projects[0].editorial.width=8;assert.equal(C.editorialValid(d),false);
});
test('editorial settings persist on server and publish, rejecting invalid values',async()=>{
 const ctx={deploy:{context:'deploy-preview',id:'editorial-test',published:false}},h=handler(),cookie=await login(h,ctx),doc=C.seed();
 doc.editorialDesign={enabled:true,spacing:'airy',frame:'wide',motion:true};doc.projects[0].editorial={width:3,placement:'center',gap:64};
 assert.equal((await call(h,'draft',{ctx,cookie,value:doc})).status,200);
 assert.deepEqual((await (await call(h,'draft',{ctx,cookie})).json()).content,doc);
 assert.equal((await call(h,'publish',{ctx,cookie,value:doc})).status,200);
 assert.deepEqual((await (await call(h,'public',{ctx})).json()).content,doc);
 for(const invalid of [{...doc,editorialDesign:{...doc.editorialDesign,frame:'invalid'}},{...doc,projects:doc.projects.map((p,i)=>i===0?{...p,editorial:{...p.editorial,gap:20000}}:p)}]){
  assert.equal((await call(h,'draft',{ctx,cookie,value:invalid})).status,400)
 }
});

test('international interface preference, static and dynamic messages',()=>{
 const I=require('../creative-i18n.js');
 assert.equal(I.choose(null,null),'en');assert.equal(I.choose(null,null,'it'),'it');
 assert.equal(I.choose('it','en'),'it');assert.equal(I.choose('bad','en'),'en');
 assert.equal(I.translate('Salva bozza','en'),'Save draft');
 assert.equal(I.translate('Salva bozza','it'),'Salva bozza');
 assert.equal(I.translate('8 elementi visibili · 10 in bozza','en'),'8 visible items · 10 in draft');
 assert.equal(I.translate('Errore: Credenziali non valide.','en'),'Error: Invalid credentials.');
 assert.equal(I.translate('NON SALVATO · Bozza troppo grande. · riprova con Salva bozza','en'),'NOT SAVED · Draft too large. · try again using Save draft');
 assert.equal(I.translate('Unrecognized original title','en'),'Unrecognized original title');
});
test('localized metadata preserves old archive and falls back to original without modifying it',()=>{
 const doc=C.seed(),p=doc.projects[0];p.description='Original description';
 const baseline=structuredClone(doc);assert.ok(C.localizationValid(doc));
 const old=C.localizedProject(p,'en');assert.deepEqual(old,p);
 p.localized={it:{title:'Forma e spazio',description:'Descrizione italiana'},en:{title:'Space & Form',description:''}};
 assert.equal(C.localizedProject(p,'en').title,'Space & Form');
 assert.equal(C.localizedProject(p,'en').description,'Original description');
 assert.equal(C.localizedProject(p,'it').description,'Descrizione italiana');
 assert.equal(p.title,baseline.projects[0].title);
 assert.equal(p.cover.src,baseline.projects[0].cover.src);
 assert.ok(C.localizationValid(doc));
 p.localized.en.title='x'.repeat(251);assert.equal(C.localizationValid(doc),false);
 p.localized.en.title='Good';p.localized.fr={title:'French'};assert.equal(C.localizationValid(doc),false);
});
test('localized descriptions are private for independent homepage items and validated server-side',async()=>{
 const ctx={deploy:{context:'deploy-preview',id:'international-test',published:false}},h=handler(),cookie=await login(h,ctx),doc=C.seed();
 doc.projects[0].localized={it:{title:'Forma e spazio',description:'IT pubblico'},en:{title:'Form and space',description:'EN public'}};
 const p=W.createHome('standalone-localized','image','Original name');p.cover.src='assets/img/1.jpg';
 p.localized={it:{title:'Foto',description:'PRIVATE IT'},en:{title:'Photo',description:'PRIVATE EN'}};
 doc.projects.push(p);
 assert.equal((await call(h,'draft',{ctx,cookie,value:doc})).status,200);
 assert.deepEqual((await (await call(h,'draft',{ctx,cookie})).json()).content,doc);
 assert.equal((await call(h,'publish',{ctx,cookie,value:doc})).status,200);
 const pub=(await (await call(h,'public',{ctx})).json()).content;
 assert.equal(pub.projects[0].localized.en.description,'EN public');assert.deepEqual(pub.projects.at(-1).localized,{it:{title:'Foto'},en:{title:'Photo'}});
 assert.ok(!JSON.stringify(pub).includes('PRIVATE EN'));assert.ok(!JSON.stringify(pub).includes('PRIVATE IT'));
 assert.equal((await (await call(h,'public',{ctx:prod})).json()).content,null);
 p.localized.en.description='x'.repeat(20001);assert.equal((await call(h,'draft',{ctx,cookie,value:doc})).status,400);
 p.localized.en.description='valid';p.localized.en.extra='not accepted';assert.equal((await call(h,'draft',{ctx,cookie,value:doc})).status,400);
});

test('English and Italian public markup use localized titles and only actionable links',async()=>{
 const vm=await import('node:vm');
 class N{
  constructor(tag){this.tagName=tag;this.children=[];this.className='';this.attributes={};this.style={setProperty(){}};this.classList={add:(s)=>{this.className+=' '+s},toggle(){}}}
  append(...nodes){for(const node of nodes)this.children.push(...(node.tagName==='fragment'?node.children:[node]))}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  setAttribute(a,v){this.attributes[a]=v}
  addEventListener(){}
  querySelector(){return null}
 }
 const gallery=new N('gallery'),dialog=new N('dialog'),document={body:{dataset:{}},createElement:t=>new N(t),createDocumentFragment:()=>new N('fragment'),querySelector:s=>s==='.projects'?gallery:s==='#projectDialog'?dialog:null};
 const ctx={document,location:{search:'?layout=edit'},URL,URLSearchParams,console};const I=require('../creative-i18n.js');ctx.JDI={lang:'en',t:s=>I.translate(s,ctx.JDI.lang)};ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(await readFile(new URL('../creative-model.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(await readFile(new URL('../creative-public.js',import.meta.url),'utf8'),ctx);
 const image=W.createHome('one','image','Nome immagine');image.cover.src='assets/img/1.jpg';
 const rich=structuredClone(image);rich.id='two';rich.title='Nome progetto';rich.home.opens=true;rich.description='Dettagli';
 const video=W.createHome('three','video','Nome video');video.home.opens=true;video.home.src='/.netlify/functions/jd-studio?op=media&id='+'b'.repeat(64)+'.mp4';video.description='Dettagli';
 const link=W.createHome('four','link','Nome link');link.home.opens=true;link.home.url='https://example.invalid/';link.description='Dettagli';
 image.localized={en:{title:'Independent image'},it:{title:'Immagine autonoma'}};rich.localized={en:{title:'Selected work',description:'Project details'},it:{title:'Lavoro selezionato'}};ctx.JDRenderCreative({projects:[image,rich,video,link]});
 const nodes=(n)=>[n,...n.children.flatMap(nodes)],has=(n,cls)=>nodes(n).filter(x=>x.className.split(' ').includes(cls));
 const cards=has(gallery,'home-item');assert.equal(cards.length,4);
 assert.equal(has(cards[0],'project-label-name')[0].textContent,'Independent image');
 assert.equal(has(cards[0],'project-label-action').length,0);assert.equal(nodes(cards[0]).filter(n=>n.tagName==='a'||n.tagName==='button').length,0);
 assert.equal(has(cards[1],'project-label-name')[0].textContent,'Selected work');assert.equal(has(cards[1],'project-label-action')[0].textContent,'Open project ↗');assert.equal(has(cards[1],'home-project-trigger').length,1);
 assert.deepEqual(cards[2].children.map(n=>n.tagName),['video','button']);assert.deepEqual(cards[3].children.map(n=>n.tagName),['a','button']);
 const media=nodes(cards[0]).find(n=>n.tagName==='img'),player=nodes(cards[2]).find(n=>n.tagName==='video');assert.ok(media);assert.ok(player);
 ctx.JDI.lang='it';ctx.JDI.onChange();assert.equal(has(gallery,'home-item')[0],cards[0]);assert.equal(nodes(cards[0]).find(n=>n.tagName==='img'),media);assert.equal(nodes(cards[2]).find(n=>n.tagName==='video'),player);assert.equal(has(gallery,'project-label-name')[0].textContent,'Immagine autonoma');assert.equal(has(gallery,'project-label-action')[0].textContent,'Apri progetto ↗');
});

test('language switch changes URL and preference without navigation',async()=>{
 const vm=await import('node:vm');let changed=0,stored,historyUrl;
 const document={body:{dataset:{jdScope:'public'}},documentElement:{},createTreeWalker:()=>({nextNode:()=>false}),querySelectorAll:()=>[]};
 const location={href:'https://test.invalid/?lang=en',search:'?lang=en'};
 const ctx={document,location,URL,URLSearchParams,NodeFilter:{SHOW_TEXT:4},localStorage:{getItem:()=>null,setItem:(k,v)=>{stored=v}},history:{replaceState:(state,title,url)=>{historyUrl=url}}};ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(await readFile(new URL('../creative-i18n.js',import.meta.url),'utf8'),ctx);
 ctx.JDI.onChange=()=>changed++;ctx.JDI.select('it');
 assert.equal(ctx.JDI.lang,'it');assert.equal(document.documentElement.lang,'it');assert.equal(stored,'it');assert.equal(changed,1);assert.equal(historyUrl,'https://test.invalid/?lang=it');assert.equal(location.href,'https://test.invalid/?lang=en');
 ctx.JDI.select('it');assert.equal(changed,1);
});
test('original placeholder gallery and count cannot paint while waiting for archive',async()=>{
 for(const page of ['index.html','creative-preview.html']){
 const html=await readFile(new URL('../'+page,import.meta.url),'utf8');
 assert.match(html, /<style>\[data-jd-loading\]\{visibility:hidden!important\}<\/style>/);
 assert.match(html, /<div class="projects" data-jd-loading aria-busy="true"/);
 assert.match(html, /<span data-jd-loading>01 — 06<\/span>/);
 }
});

test('personal account allowlist: verified Identity user only, transition keeps the existing preview draft',async()=>{
 const ctx={deploy:{context:'deploy-preview',id:'identity-test',published:false}};
 const archive='identity-qa-archive',sessionCookie='nf_jwt=opaque-test-cookie';
 const hOld=makeHandler({env:k=>config[k],storeFor,secure:false,previewArchive:archive});
 const oldCookie=await login(hOld,ctx),doc=C.seed();doc.projects[0].title='Existing QA draft';
 assert.equal((await call(hOld,'draft',{ctx,cookie:oldCookie,value:doc})).status,200);
 let user={id:'verified-user',email:config.JD_STUDIO_EMAIL,name:'Jacopo'},checks=0;
 const h=makeHandler({env:k=>config[k],storeFor,secure:false,previewArchive:archive,verifyIdentity:async()=>{checks++;return user}});
 const anon=await (await call(h,'session',{ctx})).json();
 assert.equal(anon.authenticated,false);assert.equal(anon.legacyAvailable,true);assert.equal(anon.identityAvailable,true);assert.equal(anon.user,undefined);
 assert.equal((await call(h,'draft',{ctx,cookie:oldCookie})).status,200);
 const sess=await (await call(h,'session',{ctx,cookie:sessionCookie})).json();
 assert.equal(sess.authMethod,'identity');assert.equal(sess.user.email,config.JD_STUDIO_EMAIL);
 assert.deepEqual((await (await call(h,'draft',{ctx,cookie:sessionCookie})).json()).content,doc);
 assert.equal((await call(h,'draft',{ctx,cookie:sessionCookie,value:doc,originHeader:'https://other.invalid'})).status,403);
 user={id:'another-user',email:'other@example.invalid'};
 assert.equal((await call(h,'draft',{ctx,cookie:sessionCookie})).status,401);
 user=null;assert.equal((await call(h,'draft',{ctx,cookie:sessionCookie})).status,401);
 user={id:'verified-user',email:config.JD_STUDIO_EMAIL};
 const before=checks;await call(h,'public',{ctx,cookie:sessionCookie});assert.equal(checks,before);
 assert.equal((await call(h,'draft',{ctx:prod,cookie:sessionCookie})).status,401);
 assert.equal((await (await call(h,'public',{ctx:prod})).json()).content,null);
});
test('Identity-only mode rejects the old password and cookies, preserving the existing archive',async()=>{
 const ctx={deploy:{context:'deploy-preview',id:'identity-only-test',published:false}};
 const old=handler(),cookie=await login(old,ctx),doc=C.seed();
 assert.equal((await call(old,'draft',{ctx,cookie,value:doc})).status,200);
 const h=makeHandler({env:k=>k==='JD_STUDIO_AUTH_MODE'?'identity':k==='JD_STUDIO_PASSWORD'?undefined:config[k],storeFor,secure:false,verifyIdentity:async()=>({id:'valid',email:config.JD_STUDIO_EMAIL})});
 assert.equal((await call(h,'login',{ctx,value:{email:config.JD_STUDIO_EMAIL,password:config.JD_STUDIO_PASSWORD}})).status,403);
 assert.equal((await call(h,'draft',{ctx,cookie})).status,401);
 assert.deepEqual((await (await call(h,'draft',{ctx,cookie:'nf_jwt=test'})).json()).content,doc);
});
test('Identity callback redirects only to the same-origin workspace, ignores normal navigation',async()=>{
 const vm=await import('node:vm');const js=await readFile(new URL('../identity-redirect.js',import.meta.url),'utf8');
 for(const hash of ['#invite_token=test-token','#recovery_token=test-token','#work']){
  let target=null;vm.runInNewContext(js,{URL,URLSearchParams,location:{href:'https://preview.example.invalid/'+hash,hash,replace:u=>target=u}});
  assert.equal(target,hash==='#work'?null:'https://preview.example.invalid/creative-studio.html'+hash);
 }
});

test('floating navigation has a close button, bilingual controls and a compact accessible email in both views',async()=>{
 for(const page of ['index.html','creative-preview.html']){
  const html=await readFile(new URL('../'+page,import.meta.url),'utf8');
  assert.match(html,/<div class="identity-panel" id="identityPanel" aria-hidden="true" inert>/);
  assert.match(html,/<button[^>]+id="identityClose"[^>]+aria-label="Chiudi navigazione"/);
  assert.match(html,/<a href="#work">Work<\/a>/);
  assert.match(html,/<a class="mail" href="mailto:jacopodoris@gmail.com" aria-label="Scrivi a Jacopo Doris"[^>]*>@<\/a>/);
  assert.doesNotMatch(html,/<a href="#work">Index <span>01/);
  assert.equal((html.match(/data-jd-language="it"/g)||[]).length,2);
 }
 const css=await readFile(new URL('../bureau-preview.css',import.meta.url),'utf8');
 assert.match(css,/perspective\(1100px\) rotateX\(var\(--tilt-x\)\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/width:min\(286px,calc\(100vw - 24px\)\)/);
 assert.match(css,/\.identity-veil\{display:none\}/);
 assert.doesNotMatch(css,/body\.identity-open>main\{transform:scale/);
});
test('floating navigation interactions: hover, close, pin, escape, tilt limits and reduced motion',async()=>{
 const vm=await import('node:vm');const nodes={};let doc;
 function element(){const cls=new Set(),handlers={},attrs={},props={};return {handlers,attrs,props,children:[],classList:{add:x=>cls.add(x),remove:x=>cls.delete(x),contains:x=>cls.has(x)},style:{setProperty:(a,v)=>props[a]=v},setAttribute:(a,v)=>attrs[a]=v,querySelectorAll(){return this.children},addEventListener:(a,f)=>handlers[a]=f,contains(x){return x===this||this.children.includes(x)},focus(){doc.activeElement=this},getBoundingClientRect:()=>({left:60,top:40,width:286,height:260})}}
 for(const k of ['identity','identityTrigger','identityPanel','identityVeil','identityClose','projectDialog','closeDialog'])nodes[k]=element();
 nodes.identityTrigger.getBoundingClientRect=()=>({left:60,top:40,bottom:75,width:55,height:35});
 const link=element();nodes.identityPanel.children=[link,nodes.identityClose];nodes.identity.children=[nodes.identityTrigger,nodes.identityPanel,nodes.identityClose,nodes.identityVeil,link];
 const body=element(),documentEvents={},windowEvents={},timers=new Map();let seq=0,reduce=false;
 doc={body,activeElement:null,querySelector:s=>nodes[s.slice(1)],querySelectorAll:()=>[],addEventListener:(a,f)=>documentEvents[a]=f};
 const ctx={document:doc,window:{innerWidth:1000,innerHeight:900,matchMedia:q=>({get matches(){return q.includes('reduced-motion')?reduce:true}}),addEventListener:(a,f)=>windowEvents[a]=f},setTimeout:f=>{timers.set(++seq,f);return seq},clearTimeout:id=>timers.delete(id)};
 const flush=()=>{for(const [id,f] of [...timers]){timers.delete(id);f()}};
 vm.runInNewContext(await readFile(new URL('../bureau-preview.js',import.meta.url),'utf8'),ctx);
 const trigger=nodes.identityTrigger,panel=nodes.identityPanel,close=nodes.identityClose,identity=nodes.identity,veil=nodes.identityVeil;
 assert.equal(panel.inert,true);assert.equal(trigger.attrs['aria-expanded'],'false');
 trigger.handlers.pointerenter({pointerType:'mouse'});flush();assert.equal(panel.inert,false);assert.equal(body.classList.contains('identity-open'),true);assert.equal(identity.props['--panel-x'],'60px');assert.equal(identity.props['--panel-y'],'83px');
 panel.handlers.pointermove({pointerType:'mouse',clientX:9999,clientY:-9999});assert.equal(identity.props['--tilt-x'],'1deg');assert.equal(identity.props['--tilt-y'],'1deg');
 panel.handlers.pointerleave({pointerType:'mouse'});flush();assert.equal(panel.inert,true);
 trigger.handlers.click();assert.equal(doc.activeElement,close);documentEvents.pointerdown({target:panel});flush();assert.equal(panel.inert,false);
 reduce=true;panel.handlers.pointermove({pointerType:'mouse',clientX:9999,clientY:9999});assert.equal(identity.props['--tilt-x'],'0deg');
 documentEvents.keydown({key:'Escape',preventDefault(){}});assert.equal(panel.inert,true);assert.equal(doc.activeElement,trigger);
 trigger.handlers.click();documentEvents.pointerdown({target:element()});assert.equal(panel.inert,true);
 trigger.handlers.click();close.handlers.click();assert.equal(body.classList.contains('identity-open'),false);
 trigger.handlers.click();link.handlers.click();assert.equal(panel.inert,true);assert.equal(trigger.attrs['aria-expanded'],'false');
});

test('captions are never permanently displayed by click focus or coarse-pointer layout',async()=>{
 const css=await readFile(new URL('../creative-public.css',import.meta.url),'utf8');
 assert.doesNotMatch(css,/\.has-project:focus-within\s+\.project-open-label/);
 assert.doesNotMatch(css,/@media\(hover:none\).*\.has-project \.project-open-label\{opacity:1\}/);
 assert.match(css,/\.home-project-trigger:focus-visible \.project-open-label/);
 assert.match(css,/\.home-item\.is-name-revealed \.project-open-label/);
 assert.match(css,/data-jd-pointer="touch".*\.project-open-label\{opacity:0\}/);
});
test('touch project caption reveals on first tap, closes on scroll/outside and opens on second tap; mouse and keyboard open immediately',async()=>{
 const vm=await import('node:vm');let opened=0;
 class N{
  constructor(tag){this.tagName=tag;this.children=[];this.className='';this.attributes={};this.events={};this.style={setProperty(){}};this.classList={add:s=>this.classList.toggle(s,true),toggle:(s,f)=>{const a=new Set(this.className.split(' ').filter(Boolean));if(f??!a.has(s))a.add(s);else a.delete(s);this.className=[...a].join(' ')},contains:s=>this.className.split(' ').includes(s)}}
  append(...nodes){for(const node of nodes)this.children.push(...(node.tagName==='fragment'?node.children:[node]))}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  setAttribute(a,v){this.attributes[a]=v}
  addEventListener(a,fn){this.events[a]=fn}
  querySelector(s){return s==='#dialogNum'?num:null}
  contains(n){return n===this||this.children.some(c=>c.contains(n))}
  showModal(){this.open=true;opened++}
 }
 const num=new N('span'),gallery=new N('gallery'),dialog=new N('dialog'),de={},we={},document={body:{dataset:{}},createElement:t=>new N(t),createDocumentFragment:()=>new N('fragment'),querySelector:s=>s==='.projects'?gallery:s==='#projectDialog'?dialog:null,addEventListener:(k,fn)=>de[k]=fn};
 const ctx={document,location:{search:'?layout=edit'},URL,URLSearchParams,console,addEventListener:(k,fn)=>we[k]=fn};ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(await readFile(new URL('../creative-model.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(await readFile(new URL('../creative-public.js',import.meta.url),'utf8'),ctx);
 const image=W.createHome('one','image','Nome progetto');image.cover.src='assets/img/1.jpg';image.home.opens=true;image.description='Descrizione';
 ctx.JDRenderCreative({projects:[image]});
 const nodes=n=>[n,...n.children.flatMap(nodes)],card=nodes(gallery).find(n=>n.classList.contains('home-item')),trigger=nodes(card).find(n=>n.classList.contains('home-project-trigger'));
 const event=(type,detail=1)=>({pointerType:type,detail,target:trigger,preventDefault(){}});
 const tap=()=>{de.pointerdown(event('touch'));card.events.pointerdown(event('touch'));trigger.onclick(event('touch'))};
 assert.equal(card.classList.contains('is-name-revealed'),false);
 tap();assert.equal(card.classList.contains('is-name-revealed'),true);assert.equal(opened,0);
 we.scroll();assert.equal(card.classList.contains('is-name-revealed'),false);
 tap();de.pointerdown({pointerType:'touch',target:new N('outside')});assert.equal(card.classList.contains('is-name-revealed'),false);
 tap();tap();assert.equal(opened,1);assert.equal(card.classList.contains('is-name-revealed'),false);
 dialog.open=false;trigger.onclick(event('mouse'));assert.equal(opened,2);
 dialog.open=false;de.keydown({key:'Tab'});trigger.onclick(event('',0));assert.equal(opened,3);
});
