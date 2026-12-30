(()=>{'use strict';const projects={
'01':{title:'Form & Space',category:'Visual research',image:'assets/img/8.jpg'},
'02':{title:'Objects in Light',category:'Art direction',image:'assets/img/12.jpg'},
'03':{title:'Publication Studies',category:'Editorial design',image:'assets/img/87_1.jpg'},
'04':{title:'Chromatic Research',category:'Visual research',image:'assets/img/1.jpg'},
'05':{title:'Material Experiments',category:'Object studies',image:'assets/img/15.jpg'},
'06':{title:'Editorial Archive',category:'Publication',image:'assets/img/90_1.jpg'}
};const dialog=document.querySelector('#projectDialog');const close=document.querySelector('#closeDialog');function openProject(id){const p=projects[id];if(!p)return;document.querySelector('#dialogNum').textContent=id+' / Selected work';document.querySelector('#dialogTitle').textContent=p.title;document.querySelector('#dialogCategory').textContent=p.category;document.querySelector('#dialogRole').textContent=p.category;const image=document.querySelector('#dialogImage');image.src=p.image;image.alt=p.title;dialog.showModal()}document.querySelectorAll('[data-project]').forEach(a=>a.addEventListener('click',e=>{
 e.preventDefault();
 if(window.matchMedia('(hover: none)').matches && !a.classList.contains('is-revealed')){
  document.querySelectorAll('.project.is-revealed').forEach(p=>p.classList.remove('is-revealed'));
  a.classList.add('is-revealed');
  return;
 }
 openProject(a.dataset.project);
}));
document.addEventListener('click',e=>{
 if(!e.target.closest('.project')) document.querySelectorAll('.project.is-revealed').forEach(p=>p.classList.remove('is-revealed'));
});close.addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
// Accessible interaction: hover on desktop, tap/click on touch and keyboard.
const identity=document.querySelector('#identity');
const trigger=document.querySelector('#identityTrigger');
const panel=document.querySelector('#identityPanel');
if(identity&&trigger&&panel){
  const setOpen=(open)=>{
    identity.classList.toggle('is-open',open);
    trigger.setAttribute('aria-expanded',String(open));
    panel.setAttribute('aria-hidden',String(!open));
    panel.querySelectorAll('a').forEach(a=>{a.tabIndex=open?0:-1});
  };
  let closeTimer=null;
  const cancelClose=()=>{if(closeTimer!==null){clearTimeout(closeTimer);closeTimer=null}};
  const scheduleClose=()=>{cancelClose();closeTimer=setTimeout(()=>{setOpen(false);closeTimer=null},320)};
  setOpen(false);
  identity.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){cancelClose();setOpen(true)}});
  identity.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')scheduleClose()});
  panel.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){cancelClose();setOpen(true)}});
  trigger.addEventListener('click',()=>{cancelClose();setOpen(!identity.classList.contains('is-open'))});
  trigger.addEventListener('focus',()=>{cancelClose();setOpen(true)});
  identity.addEventListener('focusout',e=>{if(!identity.contains(e.relatedTarget))scheduleClose()});
  document.addEventListener('click',e=>{if(!identity.contains(e.target)){cancelClose();setOpen(false)}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){setOpen(false);trigger.blur()}});
  panel.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{cancelClose();setOpen(false)}));
}
})();
