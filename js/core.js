/* core.js — หมวด สถานะการอ่าน และตัวช่วยที่ทุกไฟล์ใช้ร่วมกัน */
/* เนื้อหาอยู่ใน content.json และการตั้งค่าอยู่ใน config.json (แก้ไฟล์นั้น ไม่ต้องแก้ไฟล์นี้) */
const CATS={policy:{th:'นโยบาย',full:'นโยบายบริษัท',q:['เรื่องอะไร','กระทบเราอย่างไร','มีผลเมื่อไร']},
 measure:{th:'มาตรการ',full:'มาตรการ',q:['ต้องทำอะไร','ใครทำ','ตั้งแต่เมื่อไร']},
 survey:{th:'แบบสำรวจ',full:'แบบสำรวจ',q:['ทำไมต้องตอบ','ใช้เวลา','ปิดรับ']},
 safety:{th:'ความปลอดภัย',full:'ความปลอดภัย',q:['เกิดอะไร','บทเรียน','ป้องกันอย่างไร']},
 event:{th:'กิจกรรม',full:'ข่าวและกิจกรรม',q:[]}};
let ITEMS=[],CFG={};

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=(n,cls='i')=>`<svg class="${cls}" viewBox="0 0 24 24"><use href="#i-${n}"/></svg>`;
let read=new Set();try{read=new Set(JSON.parse(localStorage.getItem('mpm-read')||'[]'))}catch(e){}
function LS0(k){try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(e){return []}}
const save=()=>{try{localStorage.setItem('mpm-read',JSON.stringify([...read]))}catch(e){}};
/* seen = เปิดอ่านแล้ว · read = กดรับทราบ/ตอบแล้ว */
let confused=new Set(LS0('mpm-confused'));
let seen=new Set();try{seen=new Set(JSON.parse(localStorage.getItem('mpm-seen')||'[]'))}catch(e){}read.forEach(x=>seen.add(x));
const saveSeen=()=>{try{localStorage.setItem('mpm-seen',JSON.stringify([...seen]))}catch(e){}};
let byDate=[];
const unread=()=>byDate.filter(i=>!seen.has(i.id));
const day=d=>{const [y,m,dd]=d.split('-').map(Number);return new Date(y,m-1,dd).toLocaleDateString('th-TH',{day:'numeric',month:'short'})};
let filter='all',query='';
/* คำที่ช่างพิมพ์ต่างกันแต่หมายถึงเรื่องเดียวกัน: พิมพ์คำไหนในกลุ่มก็หาเจอ */
const SYN=[['ot','โอที','ล่วงเวลา','ค่าล่วงเวลา'],['pvd','กองทุนสำรองเลี้ยงชีพ','กองทุนสำรอง','กองทุน','สำรองเลี้ยงชีพ'],['เคลม','ค่ารักษา','ค่ารักษาพยาบาล','ประกัน','ประกันสุขภาพ','allianz','awp'],['วันหยุด','วันหยุดประเพณี','holiday','ปฏิทิน'],['เงินเดือน','payroll','ค่าจ้าง'],['ลาพักร้อน','พักร้อน'],['sap','successfactors','ซักเซส'],['ความปลอดภัย','safety','เซฟตี้'],['แบบสำรวจ','survey','แบบประเมิน']];
const alts=w=>{const g=SYN.find(x=>x.includes(w));return g||[w]};
const hay=i=>[i.title,i.summary,i.key,i.keys,CATS[i.cat]&&CATS[i.cat].full,(i.rows||[]).map(r=>r.t).join(' ')].join(' ').toLowerCase();
const match=(i,t)=>{const h=hay(i);return t.split(/\s+/).filter(Boolean).every(w=>alts(w).some(a=>h.includes(a)))};
/* วันนี้ และนับวันถึงกำหนด (เวลาเครื่อง) */
const tdISO=()=>{const t=new Date();return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`};
const daysTo=d=>{const [y,m,dd]=d.split('-').map(Number),t=new Date();return Math.round((new Date(y,m-1,dd)-new Date(t.getFullYear(),t.getMonth(),t.getDate()))/864e5)};
/* ป้ายนับถอยหลัง: due = วันสุดท้ายที่ต้องทำ · on = วันจัดงาน */
function when(i){
 if(i.due){const n=daysTo(i.due);if(n<0)return null;return {t:n===0?'วันนี้วันสุดท้าย':`เหลือ ${n} วัน`,hot:n<=3}}
 if(i.on){const n=daysTo(i.on);if(n<0)return null;return {t:n===0?'วันนี้':n===1?'พรุ่งนี้':`อีก ${n} วัน`,hot:n<=1}}
 return null}
const whenHTML=i=>{const w=when(i);return w?`<span class="when${w.hot?' hot':''}">${w.t}</span>`:''};
const dLong=d=>{const [y,m,dd]=d.split('-').map(Number);return new Date(y,m-1,dd).toLocaleDateString('th-TH',{weekday:'short',day:'numeric',month:'short'})};
let prevView='home',lastList='all';
/* ตัวกลาง (Google Apps Script ในไฟล์รายชื่อส่วนตัวของผู้ดูแล — docs/apps-script/Code.gs)
   ถามชื่อจากรหัสพนักงาน และรับคำถาม · รายชื่อพนักงานไม่ได้อยู่ในแอป */
const apiOn=()=>!!(CFG&&/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(CFG.api||''));
async function apiWho(emp){
 if(!apiOn()||navigator.onLine===false)return null;const c=new AbortController(),t=setTimeout(()=>c.abort(),6000);
 try{const r=await fetch(CFG.api+'?a=who&emp='+encodeURIComponent(emp),{signal:c.signal});const j=await r.json();return j&&j.ok?j:null}catch(e){return null}finally{clearTimeout(t)}}
/* คำถามที่ยังส่งไม่ได้ (ไม่มีเน็ต / ตัวกลางยังไม่เปิด) เก็บไว้ในเครื่อง แล้วส่งให้เองภายหลัง */
/* ประกาศจาก Admin (อนุมัติแล้วในชีต) ผ่านตัวกลาง · เก็บสำเนาล่าสุดไว้ใช้ตอนออฟไลน์ */
const AC='mpm-ac';
async function apiContent(){
 const cached=()=>LS.get(AC,[]);
 if(!apiOn()||navigator.onLine===false)return cached();
 try{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),20000);
  const r=await fetch(CFG.api+'?a=content',{signal:ctl.signal});clearTimeout(t);const j=await r.json();
  if(!j||!j.ok||!Array.isArray(j.items))return cached();
  const ok=j.items.filter(x=>x&&/^a-[\w-]+$/.test(x.id||'')&&CATS[x.cat]&&x.title&&/^\d{4}-\d{2}-\d{2}$/.test(x.date||'')&&(!x.img||/^https:\/\/drive\.google\.com\/thumbnail\?/.test(x.img)));
  LS.set(AC,ok);return ok}catch(e){return cached()}}
const QQ='mpm-qq';
async function flushQQ(){
 if(!apiOn()||navigator.onLine===false)return false;let q=LS.get(QQ,[]);
 while(q.length){try{const r=await fetch(CFG.api,{method:'POST',body:JSON.stringify(q[0])});const j=await r.json();if(!j.ok&&j.err!=='bad')return false}catch(e){return false}q.shift();LS.set(QQ,q)}
 return true}
async function sendQ(p){const q=LS.get(QQ,[]);q.push(p);LS.set(QQ,q.slice(-50));return flushQQ()}
const app=document.getElementById('app');
