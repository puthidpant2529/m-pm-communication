/* M-PM Smart Communication: service worker (ใช้งานออฟไลน์ + รองรับ OneSignal) */
try{importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js')}catch(e){}
const C='mpm-v10';
const SHELL=['./','index.html','manifest.webmanifest','config.json','content.json','img/gcme-logo-white.png','img/bg-scenes.svg','icons/icon-192.png',
 'css/theme.css','css/dialogs.css','css/layout.css','css/home.css','css/cards.css','css/story.css',
 'js/core.js','js/log.js','js/install.js','js/ui-onboarding.js','js/ui-home.js','js/ui-story.js','js/app.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!=='mpm-img').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==location.origin)return;
 const fresh=r.mode==='navigate'||/\.(json|html|css|js)$/.test(u.pathname)||u.pathname.endsWith('/');
 if(fresh){
  e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r.mode==='navigate'?'index.html':r,cp));return res})
   .catch(()=>caches.match(r.mode==='navigate'?'index.html':r,{ignoreSearch:true})));
 }else{
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})));
 }
});
