/* app.js — สลับหน้า ปุ่มลัด และเริ่มแอป (boot) · โหลดเป็นไฟล์สุดท้าย */
function nav(view){
 const L=[['home','หน้าแรก','home'],['all','หมวดหมู่','grid'],['search','ค้นหา','search']];
 const on=k=>(k==='home'&&view==='home')||(k==='all'&&(view==='all'||view==='item'))||(k==='search'&&view==='search');
 const h=L.map(([k,l,i])=>`<a href="#${k}" class="${on(k)?'on':''}">${ic(i)}<span>${l}</span></a>`).join('');
 document.getElementById('menu').innerHTML=h;document.getElementById('bottom').innerHTML=h;
}
function route(){
 try{if('speechSynthesis' in window)speechSynthesis.cancel()}catch(e){}
 const h=location.hash.slice(1)||'home';if(!h.startsWith('item-')||h.slice(5)!==cur){endRead();cur=null}
 /* คำค้นใช้เฉพาะตอนค้นหา: ออกจากหน้าค้นหาแล้วล้างทิ้ง ยกเว้นกดกลับมาจากเรื่องที่เปิดจากผลค้นหา */
 if(h.startsWith('item-')){nav('item');item(h.slice(5));prevView='item'}
 else if(h==='all'){if(prevView!=='item'||lastList!=='all')query='';lastList='all';nav('all');all('all');prevView='all'}
 else if(h==='search'){if(prevView!=='item'||lastList!=='search'){query='';filter='all'}lastList='search';nav('search');all('search');if(!query)document.getElementById('q').focus();prevView='search'}
 else{nav('home');home();prevView='home';lastList='all';query=''}
 window.scrollTo(0,0);
}
app.addEventListener('click',e=>{
 const g=e.target.closest('[data-go]');if(g){location.hash=g.dataset.go;return}
 const t=e.target.closest('[data-cat]');if(t){filter=t.dataset.cat;query='';location.hash='all';return}
 const f=e.target.closest('[data-filter]');if(f){filter=f.dataset.filter;document.querySelectorAll('.chip').forEach(b=>b.classList.toggle('on',b===f));drawList()}
});
/* ขนาดตัวอักษร: ใหญ่ (ค่าเริ่มต้น ออกแบบให้ช่าง) · กลาง · เล็ก — จำไว้ในเครื่อง */
const FS=[['ใหญ่',1],['กลาง',.88],['เล็ก',.78]];
function applyFs(k){const f=FS[k]||FS[0];app.style.zoom=f[1]===1?'':f[1];document.getElementById('foot').style.zoom=app.style.zoom;document.getElementById('fszL').textContent=f[0]}
let fsK=0;try{fsK=+localStorage.getItem('mpm-fs')||0}catch(e){}applyFs(fsK);
document.getElementById('fsz').onclick=()=>{fsK=(fsK+1)%FS.length;try{localStorage.setItem('mpm-fs',fsK)}catch(e){}applyFs(fsK)};
/* ส่งคำถาม */
document.addEventListener('submit',async e=>{
 const f=e.target.closest('.qbox');if(!f)return;e.preventDefault();
 const t=f.querySelector('textarea'),msg=f.querySelector('.qmsg'),b=f.querySelector('button'),text=t.value.trim();
 if(text.length<3){msg.className='qmsg no';msg.textContent='พิมพ์คำถามก่อนกดส่ง';t.focus();return}
 if(!(user&&user.emp)){onboard();return}
 b.disabled=true;msg.className='qmsg';msg.textContent='กำลังส่ง…';
 const item=f.dataset.item||'';log('question',item);
 const ok=await sendQ({a:'q',emp:user.emp,site:user.site,item,title:f.dataset.title||'',text,src:SRC,device:device+(standalone?'-app':''),at:stamp()});
 t.value='';b.disabled=false;msg.className='qmsg ok';
 msg.textContent=ok?'ส่งคำถามแล้ว ✓ ทีมจะตอบกลับผ่านหัวหน้างาน':'บันทึกคำถามไว้แล้ว ✓ จะส่งให้เองเมื่อมีอินเทอร์เน็ต';
});
addEventListener('online',()=>flushQQ());document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')flushQQ()});
const sheet=document.getElementById('sheet');
sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.classList.remove('open')});
addEventListener('keydown',e=>{if(e.key!=='Tab')return;const d=document.querySelector('.modal.open,.zoom.open,.sheet.open');if(!d)return;const f=[...d.querySelectorAll('button,a[href],input,select')].filter(x=>x.offsetParent);if(!f.length)return;const a=document.activeElement,i=f.indexOf(a);if(e.shiftKey&&(i<=0)){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&(i===-1||i===f.length-1)){e.preventDefault();f[0].focus()}});
addEventListener('keydown',e=>{if(e.key==='Escape'){sheet.classList.remove('open');closeZ();document.getElementById('howto').classList.remove('open')}});
let wasWide=matchMedia('(min-width:860px)').matches;
addEventListener('resize',()=>{const w=matchMedia('(min-width:860px)').matches;if(w!==wasWide){wasWide=w;if((location.hash.slice(1)||'home')==='home')home()}});
/* ประกาศจาก content.json + ประกาศจาก Admin (เปิดแอปจากสำเนาในเครื่องทันที แล้วอัปเดตเบื้องหลัง) */
let BASE=[];
function setItems(ad){const td=tdISO(),ids=new Set(BASE.map(x=>x.id));ITEMS=[...BASE,...ad.filter(x=>!ids.has(x.id))].filter(x=>!x.expires||td<=x.expires);byDate=[...ITEMS].sort((a,b)=>b.date.localeCompare(a.date))}
async function refreshAdmin(){const before=JSON.stringify(LS.get(AC,[])),ad=await apiContent();if(JSON.stringify(ad)===before)return;
 setItems(ad);const typing=document.activeElement&&/INPUT|TEXTAREA/.test(document.activeElement.tagName);if(!typing&&!document.querySelector('.modal.open,.zoom.open,.sheet.open'))route();
 if('caches' in window)caches.open('mpm-img2').then(c=>Promise.all(ad.filter(x=>x.img).map(x=>c.match(x.img).then(m=>m||fetch(x.img,{mode:'no-cors'}).then(res=>c.put(x.img,res)).catch(()=>{}))))).catch(()=>{})}
async function boot(){
 const get=async f=>{const r=await fetch(f,{cache:'no-cache'});if(!r.ok)throw new Error(f);return r.json()};
 try{const [cfg,ct]=await Promise.all([get('config.json'),get('content.json')]);CFG=cfg;CFG._updated=ct.updated;BASE=ct.items||[];setItems(LS.get(AC,[]))}
 catch(e){app.innerHTML='<div class="hello"><h1>โหลดข้อมูลไม่ได้</h1><p>ตรวจสอบอินเทอร์เน็ต แล้วลองเปิดใหม่อีกครั้ง</p></div>';return}
  log('open_app');
 addEventListener('hashchange',route);route();foot();
 if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;let rl=0;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!rl&&!document.querySelector('input:focus,textarea:focus,.modal.open')){rl=1;location.reload()}});navigator.serviceWorker.register('sw.js').then(r=>r.update()).catch(()=>{})}
 initPush();
 if('caches' in window)caches.open('mpm-img2').then(c=>Promise.all(ITEMS.filter(x=>x.img).map(x=>c.match(x.img).then(m=>m||(/^https:/.test(x.img)?fetch(x.img,{mode:'no-cors'}).then(res=>c.put(x.img,res)):c.add(x.img)).catch(()=>{}))))).catch(()=>{});
 if(!(user&&user.emp))setTimeout(()=>onboard(),400);else fillWho();
 flushQQ();refreshAdmin();
}
boot();
