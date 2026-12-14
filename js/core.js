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
const app=document.getElementById('app');
