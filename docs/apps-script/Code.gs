/**
 * ตัวกลางของแอป M-MM Smart Communication (Google Apps Script)
 *
 * อยู่ในไฟล์ "รายชื่อพนักงาน (ห้ามแชร์)" ใน Google Drive ส่วนตัวของผู้ดูแล
 * หน้าที่:
 *   1. who  : แอปส่งรหัสพนักงานมา → ตอบกลับแค่ "ชื่อจริง" และ "SM ที่สังกัด" ของคนนั้น
 *   2. q    : แอปส่งคำถามมา → บันทึกลงแท็บ "คำถาม"
 *             (ถ้าเปิดสวิตช์ในแท็บ "ตั้งค่า" จะส่งอีเมลถึง SM ที่สังกัดด้วย)
 *   3. post : Admin ส่งประกาศจากหน้า admin.html (ต้องใส่รหัสผ่าน Admin ช่อง B4 แท็บ "ตั้งค่า")
 *             แนบแค่รูปก็ได้ → เก็บรูปแบบส่วนตัว + เพิ่มแถวสถานะ "รอ AI" ในแท็บ "ประกาศ" + แจ้งอีเมลผู้ดูแล (B3)
 *             Claude สรุป + ปิดทับรูป → สถานะ "รออนุมัติ" → ผู้ดูแลติ๊กอนุมัติ → รูปถูกเปิดให้แอปเห็น
 *   4. content : แอปขอประกาศ → ส่งเฉพาะแถวที่ติ๊ก "อนุมัติ" และยังไม่หมดอายุ
 * รายชื่อทั้งหมดอยู่ในไฟล์นี้เท่านั้น ไม่อยู่ในแอปหรือ GitHub
 *
 * วิธีติดตั้ง: ส่วนขยาย › Apps Script › วางโค้ดนี้ › Deploy › New deployment ›
 *             Web app · Execute as: Me · Who has access: Anyone › คัดลอก Web app URL
 * แก้โค้ดภายหลัง: Deploy › Manage deployments › ✏️ › Version: New version (URL เดิม)
 * ครั้งแรกที่ใช้ส่วน Admin: เลือกฟังก์ชัน setupAdmin แล้วกด Run หนึ่งครั้ง (ขอสิทธิ์ Drive + สร้างโฟลเดอร์/แท็บ)
 */

const SH_ROSTER = 'รายชื่อ', SH_Q = 'คำถาม', SH_SET = 'ตั้งค่า', SH_ANN = 'ประกาศ';
const IMG_FOLDER = 'รูปประกาศจาก Admin';
const TZ = 'Asia/Bangkok';
const CATS = ['policy', 'measure', 'survey', 'safety', 'event'];
const RE_DATE = /^\d{4}-\d{2}-\d{2}$/;
const LIMIT_PER_MIN = 60;           // กันคนไล่เดารหัส: ถามชื่อได้ไม่เกิน 60 ครั้งต่อนาที ทั้งระบบ
const RE_EMP = /^[29]\d{7}$/;        // รหัสพนักงาน 8 หลัก ขึ้นต้น 2 หรือ 9

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.a === 'who') return out_(who_(String(p.emp || '').trim()));
  if (p.a === 'content') return out_(content_());
  return out_({ ok: true, app: 'M-MM Smart Communication' });
}

function doPost(e) {
  let d = {};
  try { d = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, err: 'bad' }); }
  if (d.a === 'q') return out_(question_(d));
  if (d.a === 'post') return out_(post_(d));
  if (d.a === 'mine') return out_(mine_(d));
  if (d.a === 'cancel') return out_(cancel_(d));
  return out_({ ok: false, err: 'unknown' });
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- 1. ถามชื่อจากรหัสพนักงาน ---------- */
function who_(emp) {
  if (!RE_EMP.test(emp)) return { ok: false, err: 'format' };
  if (busy_()) return { ok: false, err: 'busy' };
  const r = roster_()[emp];
  if (!r) return { ok: true, found: false };
  return { ok: true, found: true, name: r[0], sm: r[1] };
}

function busy_() {
  const c = CacheService.getScriptCache(), k = 'n' + Math.floor(Date.now() / 60000);
  const n = Number(c.get(k) || 0) + 1;
  c.put(k, String(n), 120);
  return n > LIMIT_PER_MIN;
}

// รายชื่อที่ "ใช้งาน" เท่านั้น: { รหัส: [ชื่อ, SM] } เก็บในแคช 10 นาที (แก้ชีตแล้วมีผลภายใน 10 นาที)
function roster_() {
  const c = CacheService.getScriptCache(), hit = c.get('roster');
  if (hit) return JSON.parse(hit);
  const v = SpreadsheetApp.getActive().getSheetByName(SH_ROSTER).getDataRange().getValues();
  const m = {};
  for (let i = 1; i < v.length; i++) {
    const id = String(v[i][0]).trim();
    if (!id || String(v[i][3]).trim() !== 'ใช้งาน') continue;
    m[id] = [String(v[i][1]).trim(), String(v[i][2]).trim()];
  }
  const s = JSON.stringify(m);
  if (s.length < 90000) c.put('roster', s, 600);
  return m;
}

/* ---------- 2. รับคำถาม ---------- */
function question_(d) {
  const emp = String(d.emp || '').trim();
  const text = String(d.text || '').trim().slice(0, 1000);
  if (!RE_EMP.test(emp) || !text) return { ok: false, err: 'bad' };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const r = roster_()[emp] || ['', ''];
    const set = settings_();
    const sm = r[1];
    const to = sm && set.sm[sm] ? set.sm[sm].email : set.fallback;
    let mailed = '';
    if (set.send && to) {
      try {
        MailApp.sendEmail({
          to: to,
          name: 'M-MM Smart Communication',
          subject: 'คำถามจากแอป M-MM Smart Communication' + (d.title ? ': ' + clip_(d.title, 80) : ''),
          body: [
            'มีคำถามจากพนักงานผ่านแอป M-MM Smart Communication',
            '',
            'จาก: ' + (r[0] ? 'คุณ' + r[0] + ' ' : '') + '(รหัส ' + emp + ')',
            'ไซต์: ' + clip_(d.site, 60),
            'เรื่อง: ' + (d.title ? clip_(d.title, 120) : 'ทั่วไป'),
            '',
            'คำถาม:',
            text,
            '',
            'บันทึกไว้ในชีต "คำถาม" แล้ว ตอบกลับพนักงานผ่านหัวหน้างาน และจดคำตอบในช่อง "สถานะ / คำตอบ"'
          ].join('\n')
        });
        mailed = to;
      } catch (x) {
        mailed = 'ส่งไม่สำเร็จ: ' + x.message;
      }
    }
    SpreadsheetApp.getActive().getSheetByName(SH_Q).appendRow([
      new Date(), cell_(d.at, 30), "'" + emp, cell_(r[0], 60), cell_(sm, 10), cell_(d.site, 60),
      cell_(d.title || d.item, 120), cell_(text, 1000), cell_(d.src, 20), cell_(d.device, 30), mailed, ''
    ]);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ตั้งค่า: B2 = ส่งอีเมลอัตโนมัติ (TRUE/FALSE), B3 = อีเมลสำรอง/ผู้ดูแล, B4 = รหัสผ่าน Admin,
//         แถว 6 ลงไป = SM | ส่วนงาน | ชื่อ | อีเมล
function settings_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SH_SET);
  const v = sh.getDataRange().getValues();
  const s = { send: v[1] && v[1][1] === true, fallback: String((v[2] && v[2][1]) || '').trim(),
              pin: String((v[3] && v[3][1]) || '').trim(), sm: {} };
  for (let i = 5; i < v.length; i++) {
    const code = String(v[i][0]).trim(), email = String(v[i][3]).trim();
    if (code && /@/.test(email)) s.sm[code] = { name: String(v[i][2]).trim(), email: email };
  }
  return s;
}

function clip_(x, n) { return String(x || '').slice(0, n); }
// กันข้อความที่ขึ้นต้นด้วย = + - @ ไม่ให้ชีตตีความเป็นสูตร
function cell_(x, n) { const s = clip_(x, n); return /^[=+\-@]/.test(s) ? "'" + s : s; }

/* ---------- 3. Admin ส่งประกาศ ---------- */
// คอลัมน์แท็บ "ประกาศ" (A–U) · สถานะ: รอ AI → (Claude สรุป + ปิดทับรูป) → รออนุมัติ → ผู้ดูแลติ๊ก T → ขึ้นแอป
const ANN_HEAD = ['รหัสเรื่อง', 'ส่งเมื่อ', 'ผู้ส่ง', 'สถานะ', 'ข้อความจาก Admin', 'หมวด', 'หัวข้อ',
  'ต้องรู้ (1 บรรทัด)', 'สรุป', 'ด่วน', 'ต้องทำภายใน', 'วันจัดงาน', 'หมดอายุ', 'ที่มา', 'หน่วยงานที่ถามได้',
  'คำค้นเพิ่ม', 'เป็นเอกสาร (ซูม 200%)', 'รูปต้นฉบับ (ส่วนตัว)', 'รูปที่ลงแอป (ปิดทับแล้ว)',
  '✅ อนุมัติ (ผู้ดูแลติ๊ก)', 'หมายเหตุ', 'ลายนิ้วมือรูป (ตรวจซ้ำ)', '⚡ อนุมัติทันที (ไม่รอ AI)'];
const ANN_CB = [10, 17, 20, 23];         // คอลัมน์ช่องติ๊ก: ด่วน, เป็นเอกสาร, อนุมัติ, อนุมัติทันที
const ST_AI = 'รอ AI', ST_OK = 'รออนุมัติ', ST_CANCEL = 'ยกเลิกโดย Admin';
const RE_HASH = /^[0-9a-f]{16}$/;
const isCancel_ = x => /^ยกเลิก/.test(String(x || '').trim());   // "ยกเลิก" (ผู้ดูแลเลือก) หรือ "ยกเลิกโดย Admin"

// ตรวจรหัสผ่าน Admin (กันเดารหัส: ผิดเกิน 10 ครั้งใน 10 นาที หยุดรับชั่วคราว)
function pinErr_(d, set) {
  if (!set.pin || set.pin.length < 4) return 'off';
  const c = CacheService.getScriptCache(), fk = 'pinfail' + Math.floor(Date.now() / 600000);
  if (Number(c.get(fk) || 0) >= 10) return 'busy';
  if (String(d.pin || '').trim() !== set.pin) { c.put(fk, String(Number(c.get(fk) || 0) + 1), 1200); return 'pin'; }
  return '';
}
// ความต่างของลายนิ้วมือรูป (dHash 64 บิต) · ≤ 8 = รูปเดียวกันหรือเกือบเหมือน
function hamming_(a, b) {
  let n = 0;
  for (let i = 0; i < 16; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { n += x & 1; x >>= 1; } }
  return n;
}
const iso_ = x => x instanceof Date ? Utilities.formatDate(x, TZ, "yyyy-MM-dd'T'HH:mm:ss") : String(x || '');

/* รายการประกาศที่ Admin ส่ง (60 วันล่าสุด) ให้หน้า Admin แสดงสถานะ */
function mine_(d) {
  const err = pinErr_(d, settings_());
  if (err) return { ok: false, err: err };
  const sh = SpreadsheetApp.getActive().getSheetByName(SH_ANN);
  const out = [], since = Date.now() - 60 * 864e5, today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  if (sh) {
    const v = sh.getDataRange().getValues();
    for (let i = v.length - 1; i >= 1 && out.length < 40; i--) {
      const r = v[i];
      if (!String(r[0]).trim()) continue;
      if (r[1] instanceof Date && r[1].getTime() < since) continue;
      const exp = r[12] instanceof Date ? Utilities.formatDate(r[12], TZ, 'yyyy-MM-dd') : String(r[12] || '');
      out.push({ id: String(r[0]), sent: iso_(r[1]), by: String(r[2] || ''), status: String(r[3] || ''), note: String(r[4] || ''),
        title: String(r[6] || ''), live: !isCancel_(r[3]) && ((r[19] === true && !!String(r[6]).trim()) || r[22] === true) && !(exp && exp < today) });
    }
  }
  return { ok: true, items: out };
}

/* Admin ยกเลิกประกาศที่ส่งผิด (ถ้าขึ้นแอปแล้ว จะเอาลงภายใน 1 นาที) */
function cancel_(d) {
  const set = settings_(), err = pinErr_(d, set);
  if (err) return { ok: false, err: err };
  const id = String(d.id || '').trim();
  if (!/^a-[\w-]+$/.test(id)) return { ok: false, err: 'bad' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return cancelRow_(id, String(d.reason || '').trim(), d.by, set); } finally { lock.releaseLock(); }
}
function cancelRow_(id, reason, by, set) {
  const sh = SpreadsheetApp.getActive().getSheetByName(SH_ANN);
  if (!sh) return { ok: false, err: 'notfound' };
  const v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() !== id) continue;
    if (isCancel_(v[i][3])) return { ok: true, id: id, already: true };
    const wasLive = v[i][19] === true || v[i][22] === true;
    const note = [String(v[i][20] || '').trim(), 'ยกเลิกโดย Admin' + (by ? ' (' + clip_(by, 60) + ')' : '') + ' ' +
      Utilities.formatDate(new Date(), TZ, 'd/M HH:mm') + (reason ? ': ' + clip_(reason, 200) : '')].filter(String).join(' · ');
    sh.getRange(i + 1, 4).setValue(ST_CANCEL);
    sh.getRange(i + 1, 20).setValue(false);
    sh.getRange(i + 1, 23).setValue(false);
    sh.getRange(i + 1, 21).setValue(cell_(note, 600));
    CacheService.getScriptCache().remove('content');
    if (wasLive && set.fallback) {
      try { MailApp.sendEmail({ to: set.fallback, name: 'M-MM Smart Communication', subject: 'Admin เอาประกาศลงจากแอป: ' + clip_(String(v[i][6] || id), 80),
        body: 'ประกาศ ' + id + ' ที่อนุมัติแล้ว ถูก Admin ยกเลิก และถูกเอาลงจากแอปแล้ว' + (reason ? '\nเหตุผล: ' + reason : '') }); } catch (x) {}
    }
    return { ok: true, id: id, wasLive: wasLive };
  }
  return { ok: false, err: 'notfound' };
}

function post_(d) {
  const set = settings_(), perr = pinErr_(d, set);
  if (perr) return { ok: false, err: perr };
  const it = d.item || {};
  const cat = CATS.indexOf(it.cat) >= 0 ? it.cat : '';
  const title = clip_(String(it.title || '').trim(), 100), summary = clip_(String(it.summary || '').trim(), 700);
  const dt = x => RE_DATE.test(String(x || '')) ? String(x) : '';
  const hasImg = !!(d.img && d.img.b64);
  if (!hasImg && !(title && summary)) return { ok: false, err: 'bad' };
  // Admin กรอกเองครบ + ยืนยันปิดทับรูปแล้ว → ข้ามขั้น AI ไปรออนุมัติเลย
  const self = !!(cat && title && summary && dt(it.expires) && (!hasImg || it.pdpa === true));
  const hash = RE_HASH.test(String(d.hash || '')) ? String(d.hash) : '';
  const replaces = /^a-[\w-]+$/.test(String(d.replaces || '')) ? String(d.replaces) : '';
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    // ตรวจรูปซ้ำกับประกาศที่ส่งมาแล้ว (120 วัน ไม่นับที่ยกเลิก และไม่นับเรื่องที่กำลังส่งฉบับแก้ไขแทน)
    if (hash && d.force !== true) {
      const sh0 = SpreadsheetApp.getActive().getSheetByName(SH_ANN);
      const v0 = sh0 ? sh0.getDataRange().getValues() : [], since = Date.now() - 120 * 864e5;
      for (let i = v0.length - 1; i >= 1; i--) {
        const r = v0[i], h = String(r[21] || '');
        if (!RE_HASH.test(h) || isCancel_(r[3]) || String(r[0]) === replaces) continue;
        if (r[1] instanceof Date && r[1].getTime() < since) continue;
        if (hamming_(h, hash) <= 8) return { ok: false, err: 'dup', dup: { id: String(r[0]), sent: iso_(r[1]), by: String(r[2] || ''), status: String(r[3] || ''), title: String(r[6] || ''), live: r[19] === true } };
      }
    }
    const now = new Date(), used = annSheet_().getRange('A1:A').getValues().map(r => String(r[0]).trim());
    let id = 'a-' + Utilities.formatDate(now, TZ, 'yyMMdd-HHmmss');
    for (let k = 2; used.indexOf(id) >= 0; k++) id = 'a-' + Utilities.formatDate(now, TZ, 'yyMMdd-HHmmss') + '-' + k;  // ส่ง 2 เรื่องในวินาทีเดียว
    let img = '';
    if (hasImg) {
      const type = /^image\/(jpeg|png|webp)$/.test(d.img.type) ? d.img.type : 'image/jpeg';
      const bytes = Utilities.base64Decode(String(d.img.b64));
      if (bytes.length > 8 * 1024 * 1024) return { ok: false, err: 'big' };
      // เก็บแบบส่วนตัว (ยังไม่แชร์) · รูปจะเปิดให้แอปเห็นได้เมื่อผู้ดูแลติ๊กอนุมัติเท่านั้น
      img = imgFolder_().createFile(Utilities.newBlob(bytes, type, id + '-original' + (type === 'image/png' ? '.png' : '.jpg'))).getUrl();
    }
    const txt = (x, n) => cell_(String(x || '').trim(), n);
    const row = [id, now, txt(d.by, 60), self ? ST_OK : ST_AI, txt(d.note, 500), cat, txt(title, 100),
      txt(it.key, 100), txt(summary, 700), it.urgent === true, dt(it.due), dt(it.on), dt(it.expires),
      txt(it.source, 120), txt(it.unit, 80), txt(it.keys, 120), it.doc === true, img, self ? img : '', false,
      replaces ? 'ฉบับแก้ไขแทน ' + replaces : '', hash, false];
    // เขียนต่อจากแถวสุดท้ายที่มี "รหัสเรื่อง" (ไม่ใช้ appendRow เพราะช่องติ๊กว่างทำให้แถวไปโผล่ท้ายชีต)
    const sh = annSheet_(), n = sh.getRange('A1:A').getValues().filter(r => String(r[0]).trim()).length + 1;
    sh.getRange(n, 1, 1, row.length).setValues([row]);
    const cb = SpreadsheetApp.newDataValidation().requireCheckbox().build();
    ANN_CB.forEach(col => sh.getRange(n, col).setDataValidation(cb));
    if (replaces) cancelRow_(replaces, 'ส่งฉบับแก้ไขแล้ว (' + id + ')', d.by, set);
    if (set.fallback) {
      try {
        const ss = SpreadsheetApp.getActive();
        MailApp.sendEmail({
          to: set.fallback, name: 'M-MM Smart Communication',
          subject: (self ? 'ประกาศใหม่รออนุมัติ: ' + clip_(title, 80) : 'ประกาศใหม่จาก Admin (รอ Claude สรุป)'),
          body: ['มีประกาศใหม่จาก Admin' + (d.by ? ' (' + clip_(d.by, 60) + ')' : ''), '',
            self ? 'หัวข้อ: ' + title + '\n\n' + summary : 'ข้อความจาก Admin: ' + (clip_(d.note, 500) || '-'), '',
            self ? 'อนุมัติ: ติ๊กช่อง "อนุมัติ" ของแถว ' + id + ' (ขึ้นแอปภายใน 1 นาที)'
                 : 'Claude จะสรุปและปิดทับข้อมูลส่วนบุคคลให้ในรอบถัดไป (หรือพิมพ์ "สรุปคิว" ในแชท) แล้วสถานะจะเป็น "รออนุมัติ"\nเรื่องด่วน: ดูรูปต้นฉบับ (คอลัมน์ R) แล้วติ๊ก "⚡ อนุมัติทันที" (คอลัมน์ W) ขึ้นแอปภายใน 1 นาที',
            ss.getUrl() + '#gid=' + sh.getSheetId()].join('\n')
        });
      } catch (x) { /* ส่งอีเมลไม่ได้ ไม่เป็นไร แถวบันทึกแล้ว */ }
    }
    return { ok: true, id: id, ai: !self, replaced: replaces || undefined };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- 4. ส่งประกาศที่อนุมัติแล้วให้แอป ---------- */
function content_() {
  const c = CacheService.getScriptCache(), hit = c.get('content');
  if (hit) return JSON.parse(hit);
  const sh = SpreadsheetApp.getActive().getSheetByName(SH_ANN);
  const items = [], today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  if (sh) {
    const v = sh.getDataRange().getValues();
    const ds = x => x instanceof Date ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd') : (RE_DATE.test(String(x).trim()) ? String(x).trim() : '');
    const s = x => String(x == null ? '' : x).trim();
    for (let i = 1; i < v.length; i++) {
      const r = v[i];
      // T = อนุมัติปกติ (ต้องมีหัวข้อ+สรุปแล้ว) · W = ⚡ อนุมัติทันที (ขึ้นเลย แม้ Claude ยังไม่สรุป)
      const now_ = r[22] === true, ok_ = r[19] === true && CATS.indexOf(s(r[5])) >= 0 && !!s(r[6]) && !!s(r[8]);
      if (isCancel_(r[3]) || !(ok_ || now_)) continue;
      let exp = ds(r[12]);
      if (!exp && now_) { const e = new Date(r[1] instanceof Date ? r[1] : new Date()); e.setDate(e.getDate() + 14); exp = Utilities.formatDate(e, TZ, 'yyyy-MM-dd'); }
      if (exp && exp < today) continue;
      const note = s(r[4]);
      const it = { id: s(r[0]) || 'a-row' + (i + 1), cat: CATS.indexOf(s(r[5])) >= 0 ? s(r[5]) : 'measure', date: ds(r[1]) || today,
        title: s(r[6]) || clip_(note, 60) || 'ประกาศใหม่ (ดูรายละเอียดในภาพ)', summary: s(r[8]) || note || 'ดูรายละเอียดในภาพประกาศ' };
      if (now_ && !s(r[6])) { it.urgent = true; it.urgentUntil = exp; it.doc = true; }
      if (s(r[7])) it.key = s(r[7]);
      if (ds(r[10])) it.due = ds(r[10]);
      if (ds(r[11])) it.on = ds(r[11]);
      if (exp) it.expires = exp;
      if (r[9] === true) { it.urgent = true; it.urgentUntil = it.on || it.due || exp || today; }
      if (s(r[13])) it.source = s(r[13]);
      if (s(r[14])) it.ask = { unit: s(r[14]) };
      if (s(r[15])) it.keys = s(r[15]);
      if (r[16] === true) it.doc = true;
      // ปกติใช้ "รูปที่ลงแอป" (ปิดทับแล้ว) · อนุมัติทันทีแต่ยังไม่มี → ใช้รูปต้นฉบับ (ผู้ดูแลตรวจแล้วจึงติ๊ก W)
      const m = (s(r[18]) || (now_ ? s(r[17]) : '')).match(/[-\w]{25,}/);
      if (m && share_(m[0])) it.img = 'https://drive.google.com/thumbnail?id=' + m[0] + '&sz=w2000';
      items.push(it);
    }
  }
  const out = { ok: true, items: items };
  c.put('content', JSON.stringify(out), 60);   // แก้/ติ๊กในชีตแล้ว แอปเห็นภายใน 1 นาที
  return out;
}

// เปิดรูปที่อนุมัติแล้วให้ "ทุกคนที่มีลิงก์ดูได้" (ทำครั้งเดียวต่อรูป)
function share_(id) {
  const c = CacheService.getScriptCache();
  if (c.get('sh:' + id)) return true;
  try {
    const f = DriveApp.getFileById(id);
    if (f.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    c.put('sh:' + id, '1', 21600);
    return true;
  } catch (x) { return false; }
}

function annSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SH_ANN);
  if (!sh) {
    sh = ss.insertSheet(SH_ANN);
    sh.appendRow(ANN_HEAD);
    sh.setFrozenRows(1);
  }
  return sh;
}

function imgFolder_() {
  const ss = SpreadsheetApp.getActive();
  const parent = DriveApp.getFileById(ss.getId()).getParents().next();
  const it = parent.getFoldersByName(IMG_FOLDER);
  return it.hasNext() ? it.next() : parent.createFolder(IMG_FOLDER);
}

/* รันครั้งแรกครั้งเดียว: ขอสิทธิ์ Drive, สร้างโฟลเดอร์รูป และแท็บ "ประกาศ" */
function setupAdmin() {
  const f = imgFolder_(); annSheet_();
  Logger.log('พร้อมใช้: โฟลเดอร์รูป ' + f.getUrl() + ' · รหัสผ่าน Admin ' + (settings_().pin ? 'ตั้งแล้ว' : 'ยังไม่ได้ตั้ง (ใส่ที่ช่อง B4 แท็บ ตั้งค่า)'));
}

/* ทดสอบในหน้า Apps Script: เลือก testWho แล้วกด Run */
function testWho() { Logger.log(JSON.stringify(who_('ใส่รหัสพนักงานที่จะทดสอบ'))); }
