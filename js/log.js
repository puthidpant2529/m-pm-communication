/* log.js — ระบุอุปกรณ์/ผู้ใช้ และบันทึก Log ไป Google Form  ⚠️ ส่วนวัดผล แก้เมื่อจำเป็นเท่านั้น */
/* ===== การติดตั้ง / ผู้ใช้ / บันทึกการใช้งาน ===== */
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const UA=navigator.userAgent||'';
const isIOS=/iphone|ipad|ipod/i.test(UA)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isAndroid=/android/i.test(UA);
const isLINE=/\bLine\//i.test(UA);
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const device=isIOS?'ios':isAndroid?'android':'desktop';
let devId=LS.get('mpm-dev','');if(!devId){devId=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)).slice(0,13);LS.set('mpm-dev',devId)}
let user=LS.get('mpm-user',null);
const SRC=(()=>{let v=new URLSearchParams(location.search).get('src');if(v&&/^(line|qr|push|app|email|web)$/.test(v)){try{sessionStorage.setItem('mpm-src',v)}catch(e){}}else{try{v=sessionStorage.getItem('mpm-src')}catch(e){}}return v||(standalone?'app':'web')})();
const pend=[];
/* คิว Log ที่ยังส่งไม่ได้ (ไม่มีเน็ต/สัญญาณหลุด) เก็บไว้ในเครื่อง แล้วส่งให้ครบเมื่อกลับมาออนไลน์ */
const QK='mpm-q',QMAX=500;
const qGet=()=>LS.get(QK,[]),qSet=q=>LS.set(QK,q.slice(-QMAX));
const stamp=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`};
function post(body){return fetch(CFG.form.url,{method:'POST',mode:'no-cors',body:new URLSearchParams(body),keepalive:true})}
let flushing=false;
async function flushQ(){
 const f=CFG.form;if(flushing||!f||!f.url||navigator.onLine===false)return;
 let q=qGet();if(!q.length)return;
 flushing=true;
 try{while(q.length){await post(q[0]);q.shift();qSet(q)}}catch(e){}   /* หยุดเมื่อส่งไม่ผ่าน ไว้ลองใหม่รอบหน้า */
 flushing=false;
}
function log(action,item='',secs=''){
 const f=CFG.form;if(!f||!f.url||!f.fields)return;
 if(!(user&&user.emp)){if(pend.length<50)pend.push([action,item,secs,stamp()]);return}
 const at=arguments[3]||stamp();
 const v={emp:(user&&user.emp)||('dev-'+devId),site:(user&&user.site)||'',item,action,src:SRC,device:device+(standalone?'-app':''),secs:secs===''?'':String(secs),at};
 const body=[];for(const k in f.fields)if(f.fields[k])body.push([f.fields[k],v[k]??'']);
 const keep=()=>{const q=qGet();q.push(body);qSet(q)};
 if(navigator.onLine===false||qGet().length){keep();flushQ();return}   /* ออฟไลน์ หรือมีคิวค้าง → ต่อคิว ให้ลำดับเวลาไม่สลับ */
 try{post(body).catch(keep)}catch(e){keep()}
}
addEventListener('online',flushQ);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')flushQ()});
setInterval(flushQ,60000);
let cur=null,t0=0;
function endRead(){if(cur&&t0){const sec=Math.round((Date.now()-t0)/1000);if(sec>=3)log('read',cur,Math.min(sec,1800))}t0=0}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')endRead();else if(cur)t0=Date.now()});
addEventListener('pagehide',endRead);
/* บันทึกการกดต่างๆ */
document.addEventListener('click',e=>{
 const a=e.target.closest('a');if(!a)return;
 if(a.classList.contains('golink'))log('survey_click',cur||'',a.querySelector('small')?a.querySelector('small').textContent:'');
 else if(a.dataset.ask)log('ask',cur||'',a.dataset.ask);
 else if((a.getAttribute('href')||'').startsWith('tel:'))log('call',cur||'home');
},true);
let sT=0;document.addEventListener('input',e=>{if(e.target.id==='q'){clearTimeout(sT);sT=setTimeout(()=>{const v=e.target.value.trim();if(v.length>=2)log('search',v.slice(0,60))},1500)}});
