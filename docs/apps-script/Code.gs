/**
 * ตัวกลางของแอป M-PM Smart Communication (Google Apps Script)
 *
 * อยู่ในไฟล์ "รายชื่อพนักงาน (ห้ามแชร์)" ใน Google Drive ส่วนตัวของผู้ดูแล
 * หน้าที่:
 *   1. who  : แอปส่งรหัสพนักงานมา → ตอบกลับแค่ "ชื่อจริง" และ "SM ที่สังกัด" ของคนนั้น
 *   2. q    : แอปส่งคำถามมา → บันทึกลงแท็บ "คำถาม"
 *             (ถ้าเปิดสวิตช์ในแท็บ "ตั้งค่า" จะส่งอีเมลถึง SM ที่สังกัดด้วย)
 *   3. post : Admin ส่งประกาศจากหน้า admin.html (ต้องใส่รหัสผ่าน Admin ช่อง B4 แท็บ "ตั้งค่า")
 *             → เก็บรูปในโฟลเดอร์ "รูปประกาศจาก Admin" + เพิ่มแถวในแท็บ "ประกาศ" + แจ้งอีเมลผู้ดูแล (B3)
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
  return out_({ ok: true, app: 'M-PM Smart Communication' });
}

function doPost(e) {
  let d = {};
  try { d = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, err: 'bad' }); }
  if (d.a === 'q') return out_(question_(d));
  if (d.a === 'post') return out_(post_(d));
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
          name: 'M-PM Smart Communication',
          subject: 'คำถามจากแอป M-PM Smart Communication' + (d.title ? ': ' + clip_(d.title, 80) : ''),
          body: [
            'มีคำถามจากพนักงานผ่านแอป M-PM Smart Communication',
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
// คอลัมน์แท็บ "ประกาศ" (A–S)
const ANN_HEAD = ['รหัสเรื่อง', 'ส่งเมื่อ', 'ผู้ส่ง', 'หมวด', 'หัวข้อ', 'ต้องรู้ (1 บรรทัด)', 'สรุป',
  'ด่วน', 'ต้องทำภายใน', 'วันจัดงาน', 'หมดอายุ', 'ที่มา', 'หน่วยงานที่ถามได้', 'คำค้นเพิ่ม',
  'เป็นเอกสาร (ซูม 200%)', 'รูป', 'ปิดทับข้อมูลส่วนบุคคลแล้ว', '✅ อนุมัติ (ผู้ดูแลติ๊ก)', 'หมายเหตุ'];

function post_(d) {
  const set = settings_();
  if (!set.pin || set.pin.length < 4) return { ok: false, err: 'off' };
  const c = CacheService.getScriptCache(), fk = 'pinfail' + Math.floor(Date.now() / 600000);
  if (Number(c.get(fk) || 0) >= 10) return { ok: false, err: 'busy' };
  if (String(d.pin || '').trim() !== set.pin) { c.put(fk, String(Number(c.get(fk) || 0) + 1), 1200); return { ok: false, err: 'pin' }; }
  const it = d.item || {};
  const cat = CATS.indexOf(it.cat) >= 0 ? it.cat : '';
  const title = clip_(String(it.title || '').trim(), 100), summary = clip_(String(it.summary || '').trim(), 700);
  const dt = x => RE_DATE.test(String(x || '')) ? String(x) : '';
  if (!cat || !title || !summary || !dt(it.expires) || it.pdpa !== true) return { ok: false, err: 'bad' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const now = new Date();
    const id = 'a-' + Utilities.formatDate(now, TZ, 'yyMMdd-HHmmss');
    let img = '';
    if (d.img && d.img.b64) {
      const type = /^image\/(jpeg|png|webp)$/.test(d.img.type) ? d.img.type : 'image/jpeg';
      const bytes = Utilities.base64Decode(String(d.img.b64));
      if (bytes.length > 8 * 1024 * 1024) return { ok: false, err: 'big' };
      const f = imgFolder_().createFile(Utilities.newBlob(bytes, type, id + (type === 'image/png' ? '.png' : '.jpg')));
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); // รูปที่ปิดทับแล้วเท่านั้น (ให้แอปแสดงได้)
      img = f.getUrl();
    }
    const txt = (x, n) => cell_(String(x || '').trim(), n);
    const row = [id, now, txt(d.by, 60), cat, txt(title, 100), txt(it.key, 100), txt(summary, 700),
      it.urgent === true, dt(it.due), dt(it.on), dt(it.expires), txt(it.source, 120), txt(it.unit, 80),
      txt(it.keys, 120), it.doc === true, img, true, false, ''];
    // เขียนต่อจากแถวสุดท้ายที่มี "รหัสเรื่อง" (ไม่ใช้ appendRow เพราะช่องติ๊กว่างทำให้แถวไปโผล่ท้ายชีต)
    const sh = annSheet_(), n = sh.getRange('A1:A').getValues().filter(r => String(r[0]).trim()).length + 1;
    sh.getRange(n, 1, 1, row.length).setValues([row]);
    const cb = SpreadsheetApp.newDataValidation().requireCheckbox().build();
    [8, 15, 17, 18].forEach(col => sh.getRange(n, col).setDataValidation(cb));
    if (set.fallback) {
      try {
        const ss = SpreadsheetApp.getActive();
        MailApp.sendEmail({
          to: set.fallback, name: 'M-PM Smart Communication',
          subject: 'ประกาศใหม่รออนุมัติ: ' + clip_(title, 80),
          body: ['มีประกาศใหม่จาก Admin' + (d.by ? ' (' + clip_(d.by, 60) + ')' : '') + ' รออนุมัติ', '',
            'หัวข้อ: ' + title, 'ต้องรู้: ' + clip_(it.key, 100), '', summary, '',
            'อนุมัติ: เปิดแท็บ "ประกาศ" แล้วติ๊กช่อง "อนุมัติ" ของแถว ' + id + ' (ขึ้นแอปภายใน 1 นาที)',
            ss.getUrl() + '#gid=' + annSheet_().getSheetId()].join('\n')
        });
      } catch (x) { /* ส่งอีเมลไม่ได้ ไม่เป็นไร แถวบันทึกแล้ว */ }
    }
    return { ok: true, id: id };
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
      if (r[17] !== true || CATS.indexOf(s(r[3])) < 0 || !s(r[4])) continue;
      const exp = ds(r[10]);
      if (exp && exp < today) continue;
      const it = { id: s(r[0]) || 'a-row' + (i + 1), cat: s(r[3]), date: ds(r[1]) || today, title: s(r[4]), summary: s(r[6]) };
      if (s(r[5])) it.key = s(r[5]);
      if (ds(r[8])) it.due = ds(r[8]);
      if (ds(r[9])) it.on = ds(r[9]);
      if (exp) it.expires = exp;
      if (r[7] === true) { it.urgent = true; it.urgentUntil = it.on || it.due || exp || today; }
      if (s(r[11])) it.source = s(r[11]);
      if (s(r[12])) it.ask = { unit: s(r[12]) };
      if (s(r[13])) it.keys = s(r[13]);
      if (r[14] === true) it.doc = true;
      const m = s(r[15]).match(/[-\w]{25,}/);
      if (m) it.img = 'https://drive.google.com/thumbnail?id=' + m[0] + '&sz=w2000';
      items.push(it);
    }
  }
  const out = { ok: true, items: items };
  c.put('content', JSON.stringify(out), 60);   // แก้/ติ๊กในชีตแล้ว แอปเห็นภายใน 1 นาที
  return out;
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
