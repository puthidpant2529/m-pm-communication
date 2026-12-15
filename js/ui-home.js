/* ui-home.js — หน้าแรก หน้ารวมเรื่อง ค้นหา */
function itemHTML(i){return `<a class="item c-${i.cat}" href="#item-${i.id}"><div><span class="tag">${CATS[i.cat].th}</span>${seen.has(i.id)?'':'<span class="dot" title="ยังไม่ได้อ่าน"></span>'}<h3>${esc(i.title)}</h3><div class="meta">${i.cat==='survey'&&i.close?`ปิดรับ ${esc(i.close)}${i.progress!=null?` · ตอบแล้ว ${i.progress}%`:''}`:`${day(i.date)} · อ่าน 1 นาที`}${whenHTML(i)}</div></div>${i.img?`<img class="th" src="${esc(i.img)}" alt="" loading="lazy">`:''}${ic('chev')}</a>`}

function home(){
 const td=tdISO();
 const u=byDate.find(i=>i.urgent&&(!i.urgentUntil||td<=i.urgentUntil)),n=unread().length;
 /* เรื่องด่วนที่กดรับทราบแล้ว ย่อเป็นแถบเล็ก ไม่ต้องเห็นกล่องส้มซ้ำทุกครั้ง */
 const urg=!u?'':read.has(u.id)?`<a class="urg-done" href="#item-${u.id}">${ic('check')}<span>รับทราบเรื่องด่วนแล้ว<small>${esc(u.title)}</small></span></a>`:`<section class="urg"><div class="h p">${ic('alert')}เรื่องด่วน</div><h2>${esc(u.title)}</h2>${whenHTML(u)}<button data-go="item-${u.id}">อ่านเลย</button></section>`;
 /* วันหยุดถัดไป: ดึงจากเรื่องที่มีตารางวันหยุด (rows ที่มีวันที่) */
 const hi=byDate.find(i=>i.rows&&i.rows.some(r=>r.d)),hn=hi&&hi.rows.find(r=>r.d&&r.d>=td);
 const hol=hn?`<a class="nexthol" href="#item-${hi.id}">${ic('event')}<span><small>วันหยุดถัดไป</small><b>${dLong(hn.d)} ${hn.d.slice(0,4)==td.slice(0,4)?'':Number(hn.d.slice(0,4))+543} · ${esc(hn.t)}</b></span><span class="when">${daysTo(hn.d)===0?'วันนี้':`อีก ${daysTo(hn.d)} วัน`}</span></a>`:'';
 const badge=k=>{const c=byDate.filter(i=>i.cat===k&&!(k==='survey'?read:seen).has(i.id)).length;return k==='survey'&&c?'ต้องตอบ':c?`ใหม่ ${c}`:''};
 app.innerHTML=`<div class="hello"><h1>สวัสดีครับ${user&&user.name?` คุณ${esc(user.name)}`:''}</h1><p>${new Date().toLocaleDateString('th-TH',{weekday:'long',day:'numeric',month:'long'})}</p><p class="note">เวอร์ชันทดลอง</p></div>
 <div class="promo" id="promo" style="display:none"></div>
 <div class="r1">${urg}
 <button class="new" id="readNew">${n?`${ic('book')}<span>อ่านเรื่องใหม่ ${n} เรื่อง<small>เรียงจากเรื่องล่าสุด</small></span>`:`${ic('check')}<span>อ่านครบทุกเรื่องแล้ว<small>ขอบคุณครับ</small></span>`}</button>
 <div class="d-contacts" style="display:contents">${matchMedia('(min-width:860px)').matches?contactsHTML():''}</div></div>
 ${hol}
 <div class="lab"><h2>เลือกหมวด</h2></div>
 <div class="tiles">${Object.entries(CATS).map(([k,c])=>{const b=badge(k);return `<button class="tile c-${k}" data-cat="${k}"><span class="tp"><span class="sq">${ic(k)}</span>${b?`<span class="badge">${b}</span>`:''}</span><span class="p">${c.th}</span></button>`}).join('')}</div>
 <div class="lab latest-lab"><h2>เรื่องล่าสุด</h2><a href="#all">ดูทั้งหมด</a></div>
 <div class="latest">${byDate.slice(0,3).map(itemHTML).join('')}</div>
 <div class="m-contacts" style="margin-top:20px">${contactsHTML()}</div>`;
 drawPromo();document.getElementById('readNew').onclick=()=>{const f=unread()[0];location.hash=f?'item-'+f.id:'all'};
}
function all(mode){
 app.innerHTML=`<h1 style="font-size:clamp(28px,3.4vw,36px)">${mode==='search'?'ค้นหาเรื่อง':'เรื่องทั้งหมด'}</h1>
 <label class="search">${ic('search')}<input id="q" type="search" placeholder="พิมพ์คำที่อยากหา เช่น วันหยุด โอที" aria-label="ค้นหาเรื่อง" value="${esc(query)}"></label>
 <div class="chips">${[['all','ทั้งหมด'],...Object.entries(CATS).map(([k,c])=>[k,c.th])].map(([k,l])=>`<button class="chip ${filter===k?'on':''}" data-filter="${k}">${l}</button>`).join('')}</div>
 <p class="note" id="count"></p><div class="list" id="list"></div>`;
 const q=document.getElementById('q');q.oninput=()=>{query=q.value;drawList()};drawList();
}
function drawList(){
 const t=query.trim().toLowerCase();
 const rows=byDate.filter(i=>(filter==='all'||i.cat===filter)&&(!t||match(i,t)));
 document.getElementById('count').textContent=`${rows.length} เรื่อง · เรียงจากล่าสุด`;
 document.getElementById('list').innerHTML=rows.length?rows.map(itemHTML).join(''):`<div class="empty">${t?`<b>ยังไม่มีเรื่อง “${esc(query.trim())}” ในแอป</b><br>ถามหัวหน้างานได้เลย หรือลองพิมพ์คำอื่น<small>ทีมเห็นคำที่ค้นหา และใช้เลือกเรื่องที่จะลงในแอปต่อไป</small>`:'ยังไม่มีเรื่องในหมวดนี้'}</div>`;
}
