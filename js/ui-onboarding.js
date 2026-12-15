/* ui-onboarding.js — ลงทะเบียนครั้งแรก หน้าข้อมูลส่วนบุคคล และท้ายหน้า */
/* ลงทะเบียนครั้งแรก */
function onboard(force){
 const reg=!!(user&&user.emp);if(reg&&!force)return;
 const m=document.getElementById('onb'),e=document.getElementById('fEmp'),st=document.getElementById('fSite'),er=document.getElementById('fErr');
 st.innerHTML=`<option value="">เลือกไซต์</option>`+(CFG.sites||[]).map(x=>`<option${user&&user.site===x?' selected':''}>${esc(x)}</option>`).join('');
 e.value=(user&&user.emp)||'';er.textContent='';m.classList.add('open');setTimeout(()=>e.focus(),50);
 document.getElementById('fOk').onclick=()=>{
  const emp=e.value.replace(/[๐-๙]/g,d=>'๐๑๒๓๔๕๖๗๘๙'.indexOf(d)).replace(/[\s-]/g,'');
  if(!emp){er.textContent='กรุณาใส่รหัสพนักงาน';e.focus();return}
  if(!/^\d+$/.test(emp)){er.textContent='รหัสพนักงานต้องเป็นตัวเลขเท่านั้น';e.focus();return}
  if(!/^[29]/.test(emp)){er.textContent='รหัสพนักงานต้องขึ้นต้นด้วย 2 หรือ 9';e.focus();return}
  if(emp.length!==8){er.textContent=`รหัสพนักงานต้องมี 8 หลัก (ตอนนี้ใส่ ${emp.length} หลัก)`;e.focus();return}
  if(!st.value){er.textContent='กรุณาเลือกไซต์';st.focus();return}
  user={emp,site:st.value,at:new Date().toISOString().slice(0,10)};LS.set('mpm-user',user);m.classList.remove('open');
  pend.splice(0).forEach(a=>log(...a));log('register');
  try{if(osReady)OneSignalDeferred.push(OS=>OS.User.addTags({emp:user.emp,site:user.site}))}catch(x){}
  foot();
 };
 const sk=document.getElementById('fSkip');sk.style.display=reg?'':'none';sk.onclick=()=>{if(reg)m.classList.remove('open')};
}
function privacy(){
 const box=document.getElementById('howBox');
 box.innerHTML=`<h2 id="howT">ข้อมูลส่วนบุคคลในแอปนี้</h2>
 <ol class="pv"><li><b>เก็บอะไร</b> รหัสพนักงาน ไซต์ เรื่องที่เปิด การกดในแอป (อ่าน รับทราบ ฟังเสียง ไม่เข้าใจ) คำที่พิมพ์ค้นหา เวลาที่อ่าน ช่องทางที่เข้ามา และประเภทมือถือ · <b>ไม่เก็บ</b> ชื่อ เบอร์โทร ตำแหน่งที่อยู่ รูปภาพ หรือรายชื่อในเครื่อง</li>
 <li><b>ใช้ทำอะไร</b> วัดผลการสื่อสารของหน่วยงาน และเตือนซ้ำเมื่อยังไม่ได้อ่านเรื่องด่วน <b>ไม่ใช้ประเมินผลงานหรือพิจารณาโทษรายบุคคล</b></li>
 <li><b>ใครเห็น</b> เฉพาะผู้ดูแลโครงการ M-PM-PM</li>
 <li><b>เก็บนานแค่ไหน</b> ลบเมื่อจบโครงการทดลอง</li>
 <li><b>ขอดู แก้ไข หรือลบข้อมูล</b> แจ้งหัวหน้างานหรือผู้จัดการส่วน M-PM-PM</li></ol>
 <div class="row"><button class="p1" id="howX">เข้าใจแล้ว</button><button class="p2" id="wipe">ลบข้อมูลในเครื่องนี้</button></div>`;
 const m=document.getElementById('howto');m.classList.add('open');document.getElementById('howX').onclick=()=>m.classList.remove('open');document.getElementById('howX').focus();
 document.getElementById('wipe').onclick=()=>{['mpm-user','mpm-read','mpm-seen','mpm-confused','mpm-dev','mpm-hide','mpm-inst','mpm-sec','mpm-fs'].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});location.replace(location.pathname)};
}
document.addEventListener('click',e=>{const a=e.target.closest('.pdpa');if(a){e.preventDefault();privacy()}});
function foot(){
 const f=document.getElementById('foot');
 f.innerHTML=`${user&&user.emp?`รหัสพนักงาน ${esc(user.emp)} · ${esc(user.site)} · `:''}<button id="chgUser">เปลี่ยน</button><br>อัปเดตเนื้อหา ${CFG._updated?day(CFG._updated):''} · <a href="#" class="pdpa">ข้อมูลส่วนบุคคล</a>`;
 document.getElementById('chgUser').onclick=()=>onboard(true);
}
