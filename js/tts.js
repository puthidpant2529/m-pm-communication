/* tts.js — เสียงอ่านประกาศ: เลือกเสียงไทยที่ดีที่สุดในเครื่อง แปลงตัวย่อเป็นคำพูด แล้วอ่านทีละประโยค */
const TTS=(()=>{
 const MON={'ม.ค.':'มกราคม','ก.พ.':'กุมภาพันธ์','มี.ค.':'มีนาคม','เม.ย.':'เมษายน','พ.ค.':'พฤษภาคม','มิ.ย.':'มิถุนายน',
  'ก.ค.':'กรกฎาคม','ส.ค.':'สิงหาคม','ก.ย.':'กันยายน','ต.ค.':'ตุลาคม','พ.ย.':'พฤศจิกายน','ธ.ค.':'ธันวาคม'};
 const MONS=Object.values(MON).join('|');
 // คำย่อภาษาอังกฤษที่คนพูดกันจริง (ตัวที่ไม่อยู่ในนี้ เสียงในเครื่องจะสะกดเอง)
 const WORDS={WFH:'เวิร์กฟรอมโฮม',OT:'โอที',SAP:'แซป',HR:'เอชอาร์',PM:'พีเอ็ม',GCME:'จีซีเอ็มอี',GC:'จีซี',KM:'เคเอ็ม',ESG:'อีเอสจี',
  PDPA:'พีดีพีเอ',IRPC:'ไออาร์พีซี',TA:'ทีเอ',SHE:'เอสเอชอี',MD:'เอ็มดี',OpEx:'โอเปกซ์',LINE:'ไลน์',Line:'ไลน์',App:'แอป',app:'แอป',
  OA:'โอเอ',QR:'คิวอาร์',KPI:'เคพีไอ',PPE:'พีพีอี',IT:'ไอที',HSE:'เอชเอสอี',Teams:'ทีมส์',SuccessFactors:'ซักเซสแฟกเตอร์ส',
  Timesheet:'ไทม์ชีต',Budget:'บัดเจ็ต',Owner:'โอนเนอร์',Pulse:'พัลส์',Survey:'เซอร์เวย์',Turnaround:'เทิร์นอะราวด์',
  'M-MM':'เอ็ม เอ็มเอ็ม','M-PM':'เอ็ม พีเอ็ม','C-RE-CA':'ซี อาร์อี ซีเอ'};
 const time=(h,m)=>{h=+h;m=+m;return ' '+h+' นาฬิกา'+(m?' '+m+' นาที':'')+' '};
 function norm(s){
  s=String(s||'');
  s=s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200B}]/gu,' ');              // อีโมจิ
  for(const k in MON)s=s.split(k).join(' '+MON[k]+' ');                                     // ม.ค. → มกราคม
  s=s.replace(new RegExp('('+MONS+')\\s*(\\d{2})(?![\\d:.])','g'),(x,m,y)=>m+' 25'+y);              // มกราคม 70 → มกราคม 2570
  s=s.replace(/(\d{1,2})[:.](\d{2})\s*(?:น\.|นาฬิกา)?(?=\s*[–—-]|\s|$|[^\d])/g,(x,h,m)=>+h<25&&+m<60?time(h,m):x); // 09:00 → 9 นาฬิกา
  s=s.replace(/\s*[–—]\s*|(?<=\d)\s*-\s*(?=\d)|(?<=[ก-๙.])\s+-\s+(?=\d)/g,' ถึง ');            // ช่วงวันที่/เวลา
  s=s.replace(/(\d)\s*%/g,'$1 เปอร์เซ็นต์').replace(/(?<=[ก-๙\d])\s*\/\s*(?=[ก-๙])/g,' ต่อ ').replace(/\s+\/\s+/g,' หรือ ');
  s=s.replace(/[A-Za-z][A-Za-z-]*[A-Za-z]|[A-Za-z]{1,2}/g,w=>WORDS[w]??WORDS[w.toUpperCase()]??w);
  s=s.replace(/ๆ/g,' ๆ ').replace(/[()[\]"“”'‘’*_#]/g,', ').replace(/[!?]+/g,'. ').replace(/\s*[·•|]\s*/g,'. ');
  return s.replace(/\s+/g,' ').replace(/\s+([,.])/g,'$1').replace(/([,.]){2,}/g,'$1').trim();
 }
 // แบ่งเป็นประโยคสั้น ๆ: อ่านลื่นกว่า และ Chrome บน Android ไม่ตัดเสียงกลางคัน
 function chunks(s){
  const out=[];for(let p of s.split(/(?<=[.!?])\s+|\n+/)){p=p.trim().replace(/^[,.]\s*/,'');if(!p)continue;
   while(p.length>160){let c=p.lastIndexOf(' ',160);if(c<60)c=160;out.push(p.slice(0,c));p=p.slice(c).trim()}out.push(p)}
  return out;
 }
 const score=v=>{const n=(v.name+' '+(v.voiceURI||'')).toLowerCase();
  return (/premium/.test(n)?60:0)+(/enhanced/.test(n)?50:0)+(/natural|neural/.test(n)?45:0)+(/online/.test(n)?20:0)+(/google/.test(n)?15:0)
   +(/compact|espeak/.test(n)?-30:0)+(v.localService===false?5:0)+(v.lang.toLowerCase().replace('_','-')==='th-th'?3:0)};
 let voice=null;
 function pick(){try{const vs=speechSynthesis.getVoices().filter(v=>v.lang&&/^th/i.test(v.lang));
  voice=vs.sort((a,b)=>score(b)-score(a))[0]||null}catch(e){voice=null}return voice}
 if('speechSynthesis' in window){pick();try{speechSynthesis.addEventListener('voiceschanged',pick)}catch(e){}}
 const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 let run=0;
 function speak(text,onend){
  const s=speechSynthesis,id=++run;s.cancel();const v=voice||pick();const parts=chunks(norm(text));let n=0;
  const next=()=>{if(id!==run)return;if(n>=parts.length){onend&&onend();return}
   const u=new SpeechSynthesisUtterance(parts[n++]);u.lang='th-TH';if(v)u.voice=v;u.rate=isIOS?.95:1;u.pitch=1;
   u.onend=()=>setTimeout(next,n<parts.length?180:0);u.onerror=e=>{if(id===run&&e.error!=='interrupted'&&e.error!=='canceled')onend&&onend()};s.speak(u)};
  next();return v;
 }
 function stop(){run++;try{speechSynthesis.cancel()}catch(e){}}
 // iPhone ที่ยังไม่มีเสียงแบบ Enhanced → บอกวิธีให้เสียงดีขึ้น
 const tip=v=>isIOS&&v&&!/enhanced|premium/i.test(v.name+' '+(v.voiceURI||''))
  ?'เสียงจะเป็นธรรมชาติขึ้น ถ้าดาวน์โหลด Kanya (Enhanced): การตั้งค่า › การช่วยการเข้าถึง › เนื้อหาที่พูด › เสียง › ไทย':'';
 return {norm,chunks,speak,stop,pick,tip,score};
})();
