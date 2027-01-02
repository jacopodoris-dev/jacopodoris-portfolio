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
// Floating navigation: hover preview, click/keyboard pin, touch tap.
const identity=document.querySelector('#identity'),trigger=document.querySelector('#identityTrigger'),panel=document.querySelector('#identityPanel'),veil=document.querySelector('#identityVeil'),dismiss=document.querySelector('#identityClose');
if(identity&&trigger&&panel&&veil&&dismiss){
 const fine=window.matchMedia('(hover: hover) and (pointer: fine)'),reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 let opened=false,pinned=false,openTimer=null,closeTimer=null,blocked=false;
 const cancelOpen=()=>{clearTimeout(openTimer);openTimer=null};
 const cancelClose=()=>{clearTimeout(closeTimer);closeTimer=null};
 const tilt=(x=0,y=0)=>{identity.style.setProperty('--tilt-x',x+'deg');identity.style.setProperty('--tilt-y',y+'deg')};
 const position=()=>{const r=trigger.getBoundingClientRect();const width=Math.min(510,window.innerWidth-32);identity.style.setProperty('--panel-x',Math.max(16,Math.min(r.left-12,window.innerWidth-width-16))+'px');identity.style.setProperty('--panel-y',Math.max(12,r.top-12)+'px')};
 function setOpen(next,{pin=false,restore=false}={}){
  cancelOpen();cancelClose();
  if(next){position();opened=true;pinned=pinned||pin;panel.inert=false;identity.classList.add('is-open');document.body.classList.add('identity-open');}
  else{opened=false;pinned=false;tilt();identity.classList.remove('is-open');document.body.classList.remove('identity-open');if(restore||panel.contains(document.activeElement)){blocked=true;trigger.focus({preventScroll:true})}panel.inert=true}
  trigger.setAttribute('aria-expanded',String(next));panel.setAttribute('aria-hidden',String(!next));
 }
 function scheduleClose(){if(pinned)return;cancelClose();closeTimer=setTimeout(()=>{if(!pinned)setOpen(false)},420)}
 setOpen(false);
 trigger.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&fine.matches&&!blocked){cancelClose();cancelOpen();openTimer=setTimeout(()=>setOpen(true),180)}});
 identity.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){blocked=false;cancelOpen();if(opened)scheduleClose()}});
 panel.addEventListener('pointerenter',cancelClose);
 panel.addEventListener('pointerleave',e=>{tilt();if(e.pointerType==='mouse')scheduleClose()});
 veil.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&opened)scheduleClose()});
 veil.addEventListener('click',()=>setOpen(false,{restore:true}));
 trigger.addEventListener('click',()=>{if(opened&&pinned){setOpen(false,{restore:true});return}setOpen(true,{pin:true});dismiss.focus({preventScroll:true})});
 dismiss.addEventListener('click',()=>setOpen(false,{restore:true}));
 panel.addEventListener('pointermove',e=>{if(!opened||e.pointerType!=='mouse'||!fine.matches||reduced.matches)return;const r=panel.getBoundingClientRect();if(!r.width||!r.height)return;const bound=n=>Math.max(-2.2,Math.min(2.2,n));tilt(bound((.5-(e.clientY-r.top)/r.height)*4.4),bound(((e.clientX-r.left)/r.width-.5)*4.4))});
 identity.addEventListener('focusout',e=>{if(opened&&e.relatedTarget&&!identity.contains(e.relatedTarget))setOpen(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened){e.preventDefault();setOpen(false,{restore:true})}});
 panel.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setOpen(false,{restore:true})));
 window.addEventListener('resize',()=>{if(opened)position()});
 window.addEventListener('scroll',()=>{if(opened&&!pinned)setOpen(false)},{passive:true});
}
})();
