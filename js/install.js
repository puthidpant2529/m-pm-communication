/* install.js — ติดตั้งเป็นแอป แจ้งเตือน (OneSignal) และการ์ดชวนติดตั้งในหน้าแรก */
/* ติดตั้งแอป */
let deferredPrompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;if((location.hash.slice(1)||'home')==='home')drawPromo()});
addEventListener('appinstalled',()=>{log('install');LS.set('mpm-inst',1);deferredPrompt=null;drawPromo()});
if(standalone&&!LS.get('mpm-inst',0)){LS.set('mpm-inst',1);setTimeout(()=>log('install'),1500)}
const extURL=()=>{const u=new URL(location.href);u.searchParams.set('openExternalBrowser','1');return u.href};
function howTo(kind){
 const box=document.getElementById('howBox');
 box.innerHTML=kind==='ios'?`<h2 id="howT">ติดตั้งแอปบน iPhone</h2><p>ใช้ Safari เปิดหน้านี้ แล้วทำตามนี้</p><ol><li>กดปุ่ม <b>แชร์</b> (สี่เหลี่ยมมีลูกศรชี้ขึ้น)<br><small>ไม่เห็นปุ่มแชร์? กด <b>≡</b> หรือ <b>⋯</b> ข้างช่องชื่อเว็บก่อน แล้วจะเจอ <b>แชร์</b></small></li><li>เลื่อนลง กด <b>เพิ่มไปยังหน้าจอโฮม</b></li><li>ถ้ามีสวิตช์ <b>เปิดเป็นเว็บแอป</b> ให้เปิดไว้ แล้วกด <b>เพิ่ม</b></li><li>เปิดแอป <b>M-PM Smart</b> จากหน้าจอโฮม</li></ol><div class="row"><button class="p1" id="howX">เข้าใจแล้ว</button></div>`
 :`<h2 id="howT">ติดตั้งแอปบน Android</h2><p>ใช้ Chrome เปิดหน้านี้ แล้วทำตามนี้</p><ol><li>กดปุ่ม <b>⋮</b> มุมขวาบน</li><li>กด <b>ติดตั้งแอป</b> หรือ <b>เพิ่มลงในหน้าจอหลัก</b></li><li>กด <b>ติดตั้ง</b></li><li>เปิดแอป <b>M-PM Smart</b> จากหน้าจอหลัก</li></ol><div class="row"><button class="p1" id="howX">เข้าใจแล้ว</button></div>`;
 const m=document.getElementById('howto');m.classList.add('open');const x=document.getElementById('howX');x.onclick=()=>m.classList.remove('open');x.focus();
}
document.getElementById('howto').addEventListener('click',e=>{if(e.target.id==='howto')e.currentTarget.classList.remove('open')});

/* แจ้งเตือน (OneSignal) */
let osReady=false;
function initPush(){
 if(!CFG.onesignalAppId||!('Notification' in window)||(isIOS&&!standalone))return;
 window.OneSignalDeferred=window.OneSignalDeferred||[];
 const sc=document.createElement('script');sc.src='https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';sc.defer=true;document.head.appendChild(sc);
 const base=new URL('./',location.href).pathname;
 OneSignalDeferred.push(async OS=>{
  try{await OS.init({appId:CFG.onesignalAppId,serviceWorkerPath:base.slice(1)+'sw.js',serviceWorkerParam:{scope:base},notifyButton:{enable:false},promptOptions:{slidedown:{prompts:[]}}});
   osReady=true;if(user&&user.emp)OS.User.addTags({emp:user.emp,site:user.site||''});
   OS.Notifications.addEventListener('permissionChange',g=>{if(g){log('notif_on');drawPromo()}});
   drawPromo();
  }catch(e){}
 });
}
async function askPush(){
 try{await new Promise(r=>OneSignalDeferred.push(async OS=>{await OS.Notifications.requestPermission();r()}))}catch(e){}
 drawPromo();
}

/* การ์ดชวนติดตั้ง / เปิดแจ้งเตือน (หน้าแรก) */
function drawPromo(){
 const el=document.getElementById('promo');if(!el)return;
 const cards=[];
 const hidden=LS.get('mpm-hide',{});
 if(!standalone&&device!=='desktop'&&!hidden.inst){
  if(isLINE)cards.push(`<div class="pcard"><span class="pi">${ic('dl')}</span><span class="pt"><b>ติดตั้งเป็นแอป</b><small>เปิดใน${isIOS?' Safari':' Chrome'} ก่อน</small></span><span class="pb"><a class="go" href="${esc(extURL())}" target="_blank" rel="noopener">เปิดในเบราว์เซอร์</a><button class="no" data-hide="inst">ไว้ทีหลัง</button></span></div>`);
  else if(deferredPrompt)cards.push(`<div class="pcard"><span class="pi">${ic('dl')}</span><span class="pt"><b>ติดตั้งเป็นแอป</b><small>เปิดได้จากหน้าจอมือถือ ไม่ต้องหาลิงก์</small></span><span class="pb"><button class="go" id="doInstall">ติดตั้งแอป</button><button class="no" data-hide="inst">ไว้ทีหลัง</button></span></div>`);
  else cards.push(`<div class="pcard"><span class="pi">${ic('dl')}</span><span class="pt"><b>ติดตั้งเป็นแอป</b><small>เปิดได้จากหน้าจอมือถือ ไม่ต้องหาลิงก์</small></span><span class="pb"><button class="go" id="doHow">ดูวิธี</button><button class="no" data-hide="inst">ไว้ทีหลัง</button></span></div>`);
 }
 if(osReady&&window.Notification&&Notification.permission==='default'&&!hidden.notif)
  cards.push(`<div class="pcard n"><span class="pi">${ic('bell')}</span><span class="pt"><b>เปิดการแจ้งเตือน</b><small>ไม่พลาดเรื่องด่วนและเรื่องความปลอดภัย</small></span><span class="pb"><button class="go" id="doPush">เปิดแจ้งเตือน</button><button class="no" data-hide="notif">ไว้ทีหลัง</button></span></div>`);
 el.innerHTML=cards.join('');el.style.display=cards.length?'':'none';
 const di=document.getElementById('doInstall');if(di)di.onclick=async()=>{deferredPrompt.prompt();try{await deferredPrompt.userChoice}catch(e){}deferredPrompt=null;drawPromo()};
 const dh=document.getElementById('doHow');if(dh)dh.onclick=()=>howTo(isIOS?'ios':'android');
 const dp=document.getElementById('doPush');if(dp)dp.onclick=askPush;
 el.querySelectorAll('[data-hide]').forEach(b=>b.onclick=()=>{const h=LS.get('mpm-hide',{});h[b.dataset.hide]=1;LS.set('mpm-hide',h);drawPromo()});
}
