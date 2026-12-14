/* ui-story.js — หน้าอ่านเรื่อง กล่องสอบถาม ปุ่มไม่เข้าใจ ขยายภาพ */
/* การ์ด "ไม่เข้าใจเรื่องไหน?" หน้าแรก: เลือกส่วนงาน แล้วส่งอีเมลถามผู้จัดการส่วน (รายชื่ออยู่ใน config.json → contacts) */
function helpHTML(){
 const L=(CFG.contacts||[]).filter(c=>/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(c.email||''));let sel='';try{sel=localStorage.getItem('mpm-sec')||''}catch(e){}
 const c=L.find(x=>x.code===sel);
 const body=`เรื่องที่ไม่เข้าใจ: \nคำถาม: \n\nจาก: รหัสพนักงาน ${(user&&user.emp)||''} ไซต์ ${(user&&user.site)||''}`;
 return `<section class="contacts help" aria-label="ไม่เข้าใจ"><div class="h p">${ic('help')}ไม่เข้าใจเรื่องไหน?</div><p class="hp">ถามหัวหน้างานได้เลย หรือเปิดเรื่องนั้นแล้วกด <b>“ไม่เข้าใจเรื่องนี้”</b></p>
 ${L.length?`<label class="hp" for="secSel">หรือส่งอีเมลถามผู้จัดการส่วน</label><select id="secSel" class="secsel"><option value="">เลือกส่วนงานของคุณ</option>${L.map(x=>`<option value="${esc(x.code)}"${x.code===sel?' selected':''}>${esc(x.section)}</option>`).join('')}</select>
 ${c?`<a class="askb" data-ask="email-${esc(c.code)}" href="mailto:${esc(c.email)}?subject=${encodeURIComponent('สอบถามจากแอป M-PM Smart Communication')}&body=${encodeURIComponent(body)}">${ic('mail')}<span>ส่งอีเมลถาม ${esc(c.name)}<small>${esc(c.email)}</small></span></a>`:''}`:''}</section>`}
function contactsHTML(i){
 if(!i)return helpHTML();
 const a=i.ask||{},em=/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(a.email||'')?a.email:'',tel=(a.tel||'').replace(/[^\d+]/g,'');
 const who=a.unit?`ผู้รับผิดชอบเรื่องนี้: <b>${esc(a.unit)}</b>`:'';
 const body=`เรื่อง: ${i.title}\nคำถาม: \n\nจาก: รหัสพนักงาน ${(user&&user.emp)||''} ไซต์ ${(user&&user.site)||''}`;
 const mail=em?`<a class="askb" data-ask="email" href="mailto:${esc(em)}?subject=${encodeURIComponent('สอบถาม: '+i.title)}&body=${encodeURIComponent(body)}">${ic('mail')}<span>ส่งอีเมลถาม<small>${esc(em)}</small></span></a>`:'';
 const call=tel.length>=9?`<a class="askb" data-ask="tel" href="tel:${esc(tel)}">${ic('phone')}<span>โทรถาม<small>${esc(a.unit||'')}</small></span></a>`:'';
 const conf=confused.has(i.id);
 return `<section class="contacts ask" aria-label="สอบถามเรื่องนี้"><div class="h p">${ic('help')}สอบถามเรื่องนี้</div>
 ${who?`<p class="hp">${who}</p>`:''}${mail||call?`<div class="askrow">${mail}${call}</div>`:`<p class="hp">ถามหัวหน้างานได้เลย</p>`}
 <button class="confb ${conf?'done':''}" id="confused" ${conf?'disabled':''}>${conf?ic('check')+'บันทึกแล้ว ทีมจะอธิบายเพิ่มให้':'ไม่เข้าใจเรื่องนี้'}</button></section>`;
}
/* ตารางในเรื่อง เช่น วันหยุด: rows = [{d:'YYYY-MM-DD', t:'ชื่อวัน'}] · วันที่ผ่านไปแล้วจะจางลง และไฮไลต์วันถัดไป */
function rowsHTML(i){
 if(!i.rows||!i.rows.length)return '';const td=tdISO();let nx=false;
 return `<section class="rows c-${i.cat}"><div class="q">${esc(i.rowsTitle||'รายการ')}</div><table>${i.rows.map((r,k)=>{const past=r.d&&r.d<td,next=!past&&!nx&&r.d?(nx=true):false;return `<tr class="${past?'past':''}${next?' next':''}"><td class="n">${k+1}</td><td class="d">${r.d?dLong(r.d):''}</td><td>${esc(r.t)}${next?'<span class="when">ถัดไป</span>':''}</td></tr>`}).join('')}</table></section>`}
/* ปุ่มอ่านเรื่องถัดไปที่ยังไม่ได้อ่าน */
function nextHTML(){const u=unread();return u.length?`<a class="btn nextb" href="#item-${u[0].id}"><span>เรื่องถัดไป<small>ยังไม่ได้อ่านอีก ${u.length} เรื่อง</small></span>${ic('chev')}</a>`:`<a class="btn nextb done" href="#home">${ic('check')}<span>อ่านครบทุกเรื่องแล้ว<small>กลับหน้าแรก</small></span></a>`}
function item(id){
 const i=ITEMS.find(x=>x.id===id);if(!i){location.hash='all';return}
 const c=CATS[i.cat],done=read.has(i.id);if(cur!==i.id){cur=i.id;t0=Date.now();log('view',i.id)}if(!seen.has(i.id)){seen.add(i.id);saveSeen()}
 app.innerHTML=`<article class="doc c-${i.cat}"><a class="back" href="#${lastList}">${ic('back')}${lastList==='search'?'กลับไปหน้าค้นหา':'กลับไปเรื่องทั้งหมด'}</a><br><span class="tag">${c.full}</span>
 <h1>${esc(i.title)}</h1><div class="metarow"><span>ประกาศ ${day(i.date)} · อ่าน 1 นาที</span>${whenHTML(i)}<button class="listen" id="listen">${ic('vol')}<span>กดฟังเสียงอ่าน</span></button></div><div class="say" id="say" aria-live="polite"></div>
 <div class="read"><section class="sum">${i.key?`<p class="key"><span>ต้องรู้</span>${esc(i.key)}</p>`:''}<div class="q">สรุปสั้นๆ</div><p>${esc(i.summary)}</p>${i.cat==='survey'&&i.progress!=null?`<div class="prog"><i style="width:${i.progress}%"></i></div><div class="note">ตอบแล้ว ${i.progress}% ของทีม</div>`:''}${i.links&&i.links.length?`<div class="links">${i.links.map(l=>/^https?:\/\//.test(l.url||'')?`<a class="btn golink" href="${esc(l.url)}" target="_blank" rel="noopener">${ic('ext')}<span>ตอบแบบสำรวจ<small>${esc(l.label)}</small></span></a>`:`<span class="btn golink off" aria-disabled="true">${ic('ext')}<span>ตอบแบบสำรวจ<small>${esc(l.label)} · รอใส่ลิงก์</small></span></span>`).join('')}</div>`:''}${i.source?`<div class="note" style="margin-top:10px">ที่มา: ${esc(i.source)}</div>`:''}</section>
 ${rowsHTML(i)}
 ${i.img?`<button class="thumb" id="zoomOpen" aria-label="ดูภาพ Infographic ขนาดใหญ่"><img src="${esc(i.img)}" alt="Infographic: ${esc(i.title)}" onerror="this.parentNode.classList.add('noimg')"><span class="offimg">ยังโหลดภาพไม่ได้ ต่ออินเทอร์เน็ตแล้วเปิดใหม่อีกครั้ง</span><span class="zoomhint">${ic('zoom')}กดเพื่อขยายภาพ</span></button>`:''}</div>
 <div class="acts"><button class="ok ${done?'done':''}" id="ack">${done?ic('check')+'รับทราบแล้ว':i.cat==='survey'?'ตอบแบบสำรวจแล้ว':'รับทราบแล้ว'}</button>${i.cat==='survey'?`<span class="note" style="align-self:center">หรือสแกน QR Code ในภาพ (กดขยายภาพก่อน)</span>`:''}${nextHTML()}</div>
 ${contactsHTML(i)}</article>`;
 const cb=document.getElementById('confused');if(cb)cb.onclick=()=>{if(confused.has(i.id))return;confused.add(i.id);LS.set('mpm-confused',[...confused]);log('confused',i.id);item(id)};
 document.getElementById('ack').onclick=()=>{if(!read.has(i.id))log('ack',i.id);read.add(i.id);save();item(id)};
 const zo=document.getElementById('zoomOpen');if(zo)zo.onclick=()=>{if(zo.classList.contains('noimg'))return;log('zoom',i.id);openZoom(i,i.doc?2:1)};
 const say=document.getElementById('say'),lb=document.getElementById('listen');
 lb.onclick=()=>{
  if(!('speechSynthesis' in window)){say.textContent='เครื่องนี้ยังไม่รองรับเสียงอ่าน';return}
  try{const s=speechSynthesis;const stop=()=>{lb.dataset.on='';say.textContent='';lb.lastChild.textContent='กดฟังเสียงอ่าน'};
   if(lb.dataset.on||s.speaking){s.cancel();stop();return}
   log('listen',i.id);const u=new SpeechSynthesisUtterance(i.title+'. '+i.summary);u.lang='th-TH';u.rate=.9;
   const v=s.getVoices().find(v=>v.lang&&v.lang.toLowerCase().startsWith('th'));if(v)u.voice=v;
   u.onend=stop;u.onerror=stop;lb.dataset.on='1';
   s.speak(u);say.textContent=v?'กำลังอ่าน… กดอีกครั้งเพื่อหยุด':'กำลังอ่าน… ถ้าไม่มีเสียง ให้ติดตั้งเสียงภาษาไทยในตั้งค่ามือถือ';lb.lastChild.textContent='หยุดอ่าน';
  }catch(e){say.textContent='เปิดเสียงอ่านไม่ได้ในหน้านี้'}
 };
}
let zs=1;
function openZoom(i,s){const z=document.getElementById('zoom');document.getElementById('zimg').src=i.img;document.getElementById('zimg').alt='Infographic: '+i.title;zs=s||1;applyZ();z.classList.add('open');document.getElementById('zclose').focus()}
function applyZ(){const im=document.getElementById('zimg');im.style.width=zs===1?'':(zs*100)+'%';im.style.maxWidth=zs===1?'':'none';im.style.maxHeight=zs===1?'':'none';document.getElementById('zlvl').textContent=Math.round(zs*100)+'%'}
document.getElementById('zin').onclick=()=>{zs=Math.min(3,zs+0.5);applyZ()};
document.getElementById('zout').onclick=()=>{zs=Math.max(1,zs-0.5);applyZ()};
document.getElementById('zimg').ondblclick=()=>{zs=zs>1?1:2;applyZ()};
const closeZ=()=>document.getElementById('zoom').classList.remove('open');
document.getElementById('zclose').onclick=closeZ;
