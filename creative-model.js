(function(root){'use strict';
const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const image=(src,w,h)=>({id:id(),type:'image',src,alt:'',naturalWidth:w,naturalHeight:h,x:10,y:10,w:80,h:80,rotation:0,fit:'contain',focusX:50,focusY:50});
const text=(value='Scrivi qui')=>({id:id(),type:'text',text:value,x:12,y:12,w:76,h:22,rotation:0,size:36,color:'#202523',align:'left',font:'Arial',weight:'400'});
const seed=()=>({version:1,projects:[['01','Form & Space','Visual research','8.jpg',1280,720],['02','Objects in Light','Art direction','12.jpg',1679,1080],['03','Publication Studies','Editorial design','87_1.jpg',921,553],['04','Chromatic Research','Visual research','1.jpg',669,851],['05','Material Experiments','Object studies','15.jpg',1920,1080],['06','Editorial Archive','Publication','90_1.jpg',921,553]].map(([id,title,category,file,w,h])=>({id,title,category,description:'',visible:true,solo:false,partner:'',cover:{src:'assets/img/'+file,alt:title,w,h,rotation:0,fit:'contain',focusX:50,focusY:50},height:75,autoLayout:true,blocks:[]}))});
const ratio=p=>{const c=p.cover||{};return Math.abs((c.rotation||0)%180)===90?(c.h||1)/(c.w||1):(c.w||1)/(c.h||1)};
const format=r=>r>1.10?'horizontal':r<.90?'vertical':'square';
const compatible=(a,b)=>format(ratio(a))===format(ratio(b))&&Math.max(ratio(a),ratio(b))/Math.min(ratio(a),ratio(b))<=1.25;
function rows(projects){const all=projects.filter(p=>p.visible&&p.cover?.src),pairs=[],singles=[];let rest=all.slice();for(const a of all){if(!rest.includes(a)||a.solo||!a.partner)continue;const b=rest.find(b=>b.id===a.partner&&!b.solo&&compatible(a,b));if(b){pairs.push([a,b]);rest=rest.filter(x=>x!==a&&x!==b)}}for(const a of rest.filter(p=>p.solo||p.partner))singles.push([a]);rest=rest.filter(p=>!p.solo&&!p.partner);while(rest.length>1){let best=null;for(let i=0;i<rest.length;i++)for(let j=i+1;j<rest.length;j++){if(!compatible(rest[i],rest[j]))continue;const diff=Math.abs(Math.log(ratio(rest[i])/ratio(rest[j])));if(!best||diff<best.diff-1e-10)best={i,j,diff}}if(!best)break;pairs.push([rest[best.i],rest[best.j]]);rest=rest.filter((_,i)=>i!==best.i&&i!==best.j)}pairs.sort((a,b)=>all.indexOf(a[0])-all.indexOf(b[0]));singles.push(...rest.map(x=>[x]));return pairs.concat(singles.sort((a,b)=>(format(ratio(a[0]))==='vertical')-(format(ratio(b[0]))==='vertical')||all.indexOf(a[0])-all.indexOf(b[0])))}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,Number(v)||0));
function cleanUrl(s){if(typeof s!=='string')return '';if(/^\/\.netlify\/functions\/jd-studio\?op=media&id=[a-f0-9]{64}\.(jpg|png|gif|webp|avif|mp4|webm)$/.test(s))return s;return /^(assets\/img\/[\w.-]+|https:\/\/[^\s]+|blob:[^\s]+|data:image\/(?:png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=]+|private:[\w/.-]+)$/.test(s)?s:''}
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
function media(c,src){const img=el('img');img.src=cleanUrl(src||c.src);img.alt=c.alt||'';img.style.objectFit=c.fit==='cover'?'cover':'contain';img.style.objectPosition=`${clamp(c.focusX??50,0,100)}% ${clamp(c.focusY??50,0,100)}%`;img.style.transform=`rotate(${clamp(c.rotation,-360,360)}deg)`;return img}
function blockNode(b,src){const node=el('div','jd-block jd-'+b.type);node.style.cssText=`left:${clamp(b.x,0,100)}%;top:${clamp(b.y,0,100)}%;width:${clamp(b.w,.1,100)}%;height:${clamp(b.h,.1,100)}%;transform:rotate(${clamp(b.rotation,-360,360)}deg)`;if(b.type==='text'){const t=el('div','jd-text',b.text||'');t.style.fontSize=clamp(b.size,8,144)/10+'cqw';t.style.color=/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#202523';t.style.fontFamily=['Arial','Georgia','Courier New'].includes(b.font)?b.font:'Arial';t.style.fontWeight=b.weight==='700'?'700':'400';t.style.textAlign=['left','center','right'].includes(b.align)?b.align:'left';node.append(t)}else if(b.type==='link'){const a=el('a','home-link',b.text||(root.JDI?.t('Apri collegamento')||'Apri collegamento'));a.href=safeLink(b.url)||'#';a.target='_blank';a.rel='noopener noreferrer';node.append(a)}else if(b.type==='space'){node.append(el('div','home-space'))}else if(b.type==='video'){const v=el('video');v.src=cleanUrl(src||b.src);v.controls=true;v.preload='metadata';node.append(v)}else {const im=media({...b,rotation:0},src);node.append(im)}return node}
const types={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif',mp4:'video/mp4',webm:'video/webm'};
function fileType(file){const ext=String(file.name||'').split('.').pop().toLowerCase(),declared=String(file.type||'').toLowerCase().split(';')[0];const mime=({'image/jpg':'image/jpeg','image/pjpeg':'image/jpeg','image/x-png':'image/png','image/x-webp':'image/webp','image/x-avif':'image/avif'})[declared]||declared;if(Object.values(types).includes(mime))return mime;return !mime||mime==='application/octet-stream'?types[ext]||'':''}
const homeKind=p=>p.home?.kind||'image';
const homeOpens=p=>p.home?.opens!==false;
const homeReady=p=>!!(p.visible&&(homeKind(p)==='image'?p.cover?.src:homeKind(p)==='video'?p.home.src:homeKind(p)==='text'?p.home.text?.trim():homeKind(p)==='link'?safeLink(p.home.url):homeKind(p)==='space'));
function safeLink(s){if(typeof s!=='string'||s.length>2000)return '';try{const u=new URL(s);return (u.protocol==='https:'||u.protocol==='http:')&&!u.username&&!u.password?u.href:''}catch{return ''}}
// A cover, title/category or blank spacer alone is not an extra page.
function hasProjectContent(p){
 if(!p||!homeOpens(p)||homeKind(p)==='space')return false;
 if(typeof p.description==='string'&&p.description.trim())return true;
 if(Object.values(p.localized||{}).some(l=>typeof l?.description==='string'&&l.description.trim()))return true;
 return (p.blocks||[]).some(b=>{
  if(b.type==='text')return typeof b.text==='string'&&!!b.text.trim()&&!['Scrivi qui','Write here'].includes(b.text.trim());
  if(b.type==='image')return !!cleanUrl(b.src)&&!(homeKind(p)==='image'&&b.src===p.cover?.src);
  if(b.type==='video')return !!cleanUrl(b.src)&&!(homeKind(p)==='video'&&b.src===p.home?.src);
  if(b.type==='link')return !!safeLink(b.url)&&!(homeKind(p)==='link'&&safeLink(b.url)===safeLink(p.home?.url));
  return false;
 });
}
function homeNode(p){const k=homeKind(p),h=p.home||{};if(k==='image'){const img=media(p.cover);img.loading='lazy';return img}if(k==='video'){const v=el('video','home-video');v.src=cleanUrl(h.src);v.controls=true;v.preload='metadata';v.playsInline=true;return v}if(k==='text'){const t=el('div','home-text',h.text||'');t.style.fontSize=clamp(h.size||20,12,72)+'px';t.style.textAlign=['left','center','right'].includes(h.align)?h.align:'left';return t}if(k==='link'){const a=el('a','home-link',h.text||p.title||(root.JDI?.t('Apri collegamento')||'Apri collegamento'));a.href=safeLink(h.url)||'#';a.target='_blank';a.rel='noopener noreferrer';return a}const s=el('div','home-space');s.style.height=clamp(h.space||40,12,400)+'px';s.setAttribute('aria-hidden','true');return s}
function flowNode(b){const n=blockNode(b);n.classList.add('flow-block');n.style.cssText='';if(b.type==='text'){n.firstChild.style.fontSize=clamp(b.size||36,12,72)/2+'px';n.firstChild.style.transform='none'}return n}
// Optional editorial layout: previous archives remain unchanged until enabled.
const designDefaults={enabled:false,spacing:'balanced',frame:'classic',motion:false};
function design(doc){return {...designDefaults,...doc?.editorialDesign}}
function editorialSettings(p){return {width:p.home?.width||(p.solo?4:2),placement:'auto',gap:0,...p.editorial}}
function editorialRows(projects){
 const result=[];let row=[],used=0;
 const flush=()=>{if(row.length)result.push(row);row=[];used=0};
 for(const p of projects.filter(homeReady)){
  const s=editorialSettings(p),width=Math.max(1,Math.min(4,Math.round(Number(s.width)||2)));
  if(s.placement!=='auto'||s.gap>0){flush();const start=s.placement==='right'?5-width:s.placement==='center'?1+(4-width)/2:1;result.push([{p,width,start,gap:s.gap||0}]);continue}
  if(used+width>4)flush();
  row.push({p,width,start:used+1,gap:0});used+=width;if(used===4)flush();
 }
 flush();return result;
}
function editorialValid(d){
 const g=d.editorialDesign;
 if(g!==undefined&&(!g||typeof g.enabled!=='boolean'||!['compact','balanced','airy'].includes(g.spacing)||!['classic','wide'].includes(g.frame)||typeof g.motion!=='boolean'))return false;
 return d.projects.every(p=>{const s=p.editorial;return s===undefined||!!s&&Number.isInteger(s.width)&&s.width>=1&&s.width<=4&&['auto','left','center','right'].includes(s.placement)&&[0,24,64,120].includes(s.gap)});
}
// Optional localized metadata. Preserve original authored text and all media.
function localizedProject(p,lang){
 const l=p.localized?.[lang]||{}, fallback=key=>typeof l[key]==='string'&&l[key].trim()?l[key]:p[key];
 return {...p,title:fallback('title'),description:fallback('description')};
}
function localizationValid(d){
 return d.projects.every(p=>{const x=p?.localized;if(x===undefined)return true;if(!x||typeof x!=='object'||Array.isArray(x))return false;
 return Object.entries(x).every(([lang,l])=>['it','en'].includes(lang)&&l&&typeof l==='object'&&!Array.isArray(l)&&Object.entries(l).every(([key,v])=>['title','description'].includes(key)&&typeof v==='string'&&v.length<=(key==='title'?250:20000)));
 });
}
const api={localizedProject,localizationValid,design,editorialSettings,editorialRows,editorialValid,fileType,id,image,text,seed,ratio,format,compatible,rows,clamp,cleanUrl,el,media,blockNode,homeKind,homeOpens,homeReady,hasProjectContent,safeLink,homeNode,flowNode};if(typeof module==='object')module.exports=api;else root.JDC=api;
})(typeof window==='undefined'?globalThis:window);
