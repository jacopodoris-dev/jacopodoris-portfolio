(function(){
  'use strict';
  function format(r){return r>1.10?'horizontal':r<0.90?'vertical':'square'}
  function compatible(a,b){return !!a&&!!b&&format(a.ratio)===format(b.ratio)&&Math.max(a.ratio,b.ratio)/Math.min(a.ratio,b.ratio)<=1.25}
  function rowRank(row,items){return row.length===2?0:format(items[row[0]].ratio)==='vertical'?2:1}
  function orderRows(rows,items){return rows.slice().sort((a,b)=>rowRank(a,items)-rowRank(b,items))}
  function auto(ids,items){
    let rest=ids.slice(), pairs=[];
    while(rest.length>1){
      let best=null;
      for(let i=0;i<rest.length;i++)for(let j=i+1;j<rest.length;j++){
        let a=items[rest[i]],b=items[rest[j]];
        if(!compatible(a,b))continue;
        let diff=Math.abs(Math.log(a.ratio/b.ratio));
        if(!best||diff<best.diff-1e-10)best={i,j,diff};
      }
      if(!best)break;
      pairs.push([rest[best.i],rest[best.j]]);
      rest=rest.filter((_,i)=>i!==best.i&&i!==best.j);
    }
    pairs.sort((a,b)=>ids.indexOf(a[0])-ids.indexOf(b[0]));
    return orderRows(pairs.concat(rest.map(id=>[id])),items);
  }
  function normalize(config,ids,items){
    if(!Array.isArray(config))return auto(ids,items);
    let used=new Set(),rows=[];
    for(const raw of config){
      if(!Array.isArray(raw))continue;
      let row=[];
      for(const id of raw){
        if(!ids.includes(id)||used.has(id))continue;
        if(!row.length||row.length===1&&compatible(items[row[0]],items[id])){
          row.push(id);used.add(id);
        }
        if(row.length===2)break;
      }
      if(row.length)rows.push(row);
    }
    return orderRows(rows.concat(auto(ids.filter(id=>!used.has(id)),items)),items)
  }
  function changePartner(rows,index,partner,items){
    const first=rows[index][0],old=rows[index][1];
    if(partner===old||!old&&!partner)return rows;
    if(partner&&(!items[partner]||partner===first||!compatible(items[first],items[partner])))return rows;
    let next=rows.map((row,i)=>i===index?[first,...(partner?[partner]:[])]:row.filter(id=>id!==partner)).filter(r=>r.length);
    if(old)next.push([old]);
    return orderRows(next,items);
  }
  if(typeof module==='object'&&module.exports){module.exports={format,compatible,auto,normalize,changePartner,rowRank};return}
  const gallery=document.querySelector('.projects');
  if(!gallery)return;
  const nodes=[...gallery.querySelectorAll('.project[data-project]')],ids=nodes.map(n=>n.dataset.project);
  const items=Object.fromEntries(nodes.map(n=>{
    const im=n.querySelector('img'),w=im.naturalWidth||Number(im.getAttribute('width')),h=im.naturalHeight||Number(im.getAttribute('height'));
    return [n.dataset.project,{node:n,ratio:w>0&&h>0?w/h:1,title:n.querySelector('.overlay strong').textContent,src:im.getAttribute('src')}];
  }));
  let rows=normalize(window.JD_BUREAU_LAYOUT,ids,items);
  const editor=document.querySelector('#layout-editor'),editing=new URLSearchParams(location.search).get('layout')==='edit';
  const storageKey='jd-bureau-layout-draft-v1';
  if(editing){
    try{const saved=localStorage.getItem(storageKey);if(saved)rows=normalize(JSON.parse(saved),ids,items)}catch{}
  }
  function renderGallery(){
    const frag=document.createDocumentFragment();
    for(const row of rows){
      const wrap=document.createElement('div');wrap.className='project-row'+(row.length===1?' project-row-single':'');
      row.forEach(id=>wrap.append(items[id].node));frag.append(wrap)
    }
    gallery.replaceChildren(frag)
  }
  const names={horizontal:'Orizzontale',vertical:'Verticale',square:'Quadrata'};
  function el(tag,cls,txt){let e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e}
  function button(label,fn,disabled=false){const b=el('button','layout-button',label);b.type='button';b.disabled=disabled;b.addEventListener('click',fn);return b}
  function update(message){
    if(editing)try{localStorage.setItem(storageKey,JSON.stringify(rows))}catch{}
    renderGallery();renderEditor();
    if(editing)document.querySelector('#layout-status').textContent=message||'Anteprima aggiornata. Esporta per pubblicare.';
  }
  function move(i,d){
    const j=i+d;if(j<0||j>=rows.length||rowRank(rows[i],items)!==rowRank(rows[j],items))return;
    [rows[i],rows[j]]=[rows[j],rows[i]];update();
  }
  function renderEditor(){
    if(!editing||!editor)return;
    const host=editor.querySelector('#layout-rows');host.replaceChildren();
    rows.forEach((row,i)=>{
      const section=el('section','layout-row-editor');
      const heading=el('div','layout-row-heading');
      heading.append(el('strong','', 'Riga '+(i+1)+' · '+names[format(items[row[0]].ratio)]),el('span','',row.length===1?'Immagine singola':'Coppia'));
      section.append(heading);
      const thumbs=el('div','layout-thumbnails');
      row.forEach(id=>{const box=el('div','layout-thumbnail');const im=document.createElement('img');im.src=items[id].src;im.alt='';box.append(im,el('span','',items[id].title));thumbs.append(box)});
      section.append(thumbs);
      const controls=el('div','layout-controls');
      const label=el('label','layout-select-label','Abbina a');
      const select=document.createElement('select');select.setAttribute('aria-label','Abbinamento per '+items[row[0]].title);
      select.append(new Option('Nessuna · lascia da sola',''));
      ids.filter(id=>id!==row[0]&&compatible(items[row[0]],items[id])).forEach(id=>select.append(new Option(items[id].title+' · '+items[id].ratio.toFixed(2),id)));
      select.value=row[1]||'';
      select.addEventListener('change',()=>{rows=changePartner(rows,i,select.value,items);update()});
      label.append(select);controls.append(label);
      controls.append(button('Scambia',()=>{rows[i].reverse();update()},row.length!==2));
      controls.append(button('↑',()=>move(i,-1),i===0||rowRank(rows[i-1],items)!==rowRank(row,items)));
      controls.lastChild.setAttribute('aria-label','Sposta riga '+(i+1)+' in alto');
      controls.append(button('↓',()=>move(i,1),i===rows.length-1||rowRank(rows[i+1],items)!==rowRank(row,items)));
      controls.lastChild.setAttribute('aria-label','Sposta riga '+(i+1)+' in basso');
      section.append(controls);host.append(section)
    })
  }
  renderGallery();
  if(editing&&editor){
    editor.hidden=false;renderEditor();
    document.querySelector('#layout-auto').addEventListener('click',()=>{rows=auto(ids,items);update('Abbinamenti automatici ripristinati nell’anteprima.')});
    document.querySelector('#layout-published').addEventListener('click',()=>{rows=normalize(window.JD_BUREAU_LAYOUT,ids,items);update('Configurazione pubblicata ripristinata nell’anteprima.')});
    document.querySelector('#layout-export').addEventListener('click',()=>{
      const config='/* Layout editoriale Jacopo Doris */\nwindow.JD_BUREAU_LAYOUT = '+JSON.stringify(rows,null,2)+';\n';
      const url=URL.createObjectURL(new Blob([config],{type:'text/javascript'}));
      const a=document.createElement('a');a.href=url;a.download='bureau-layout-config.js';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
      document.querySelector('#layout-status').textContent='File di configurazione esportato. Sostituiscilo nel repository per pubblicare.';
    });
    if(location.hash==='#layout-editor')requestAnimationFrame(()=>editor.scrollIntoView());
  }
})();
