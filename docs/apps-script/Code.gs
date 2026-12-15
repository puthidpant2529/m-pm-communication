/**
 * ตัวกลางของแอป M-PM Smart Communication (Google Apps Script)
 *
 * อยู่ในไฟล์ "รายชื่อพนักงาน (ห้ามแชร์)" ใน Google Drive ส่วนตัวของผู้ดูแล
 * หน้าที่:
 *   1. who  : แอปส่งรหัสพนักงานมา → ตอบกลับแค่ "ชื่อจริง" และ "SM ที่สังกัด" ของคนนั้น
 *   2. q    : แอปส่งคำถามมา → บันทึกลงแท็บ "คำถาม"
 *             (ถ้าเปิดสวิตช์ในแท็บ "ตั้งค่า" จะส่งอีเมลถึง SM ที่สังกัดด้วย)
 * รายชื่อทั้งหมดอยู่ในไฟล์นี้เท่านั้น ไม่อยู่ในแอปหรือ GitHub
 *
 * วิธีติดตั้ง: ส่วนขยาย › Apps Script › วางโค้ดนี้ › Deploy › New deployment ›
 *             Web app · Execute as: Me · Who has access: Anyone › คัดลอก Web app URL
 * แก้โค้ดภายหลัง: Deploy › Manage deployments › ✏️ › Version: New version (URL เดิม)
 */

const SH_ROSTER = 'รายชื่อ', SH_Q = 'คำถาม', SH_SET = 'ตั้งค่า';
const LIMIT_PER_MIN = 60;           // กันคนไล่เดารหัส: ถามชื่อได้ไม่เกิน 60 ครั้งต่อนาที ทั้งระบบ
const RE_EMP = /^[29]\d{7}$/;        // รหัสพนักงาน 8 หลัก ขึ้นต้น 2 หรือ 9

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.a === 'who') return out_(who_(String(p.emp || '').trim()));
  return out_({ ok: true, app: 'M-PM Smart Communication' });
}

function doPost(e) {
  let d = {};
  try { d = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, err: 'bad' }); }
  if (d.a === 'q') return out_(question_(d));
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

// ตั้งค่า: B2 = ส่งอีเมลอัตโนมัติ (TRUE/FALSE), B3 = อีเมลสำรอง, แถว 6 ลงไป = SM | ส่วนงาน | ชื่อ | อีเมล
function settings_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SH_SET);
  const v = sh.getDataRange().getValues();
  const s = { send: v[1] && v[1][1] === true, fallback: String((v[2] && v[2][1]) || '').trim(), sm: {} };
  for (let i = 5; i < v.length; i++) {
    const code = String(v[i][0]).trim(), email = String(v[i][3]).trim();
    if (code && /@/.test(email)) s.sm[code] = { name: String(v[i][2]).trim(), email: email };
  }
  return s;
}

function clip_(x, n) { return String(x || '').slice(0, n); }
// กันข้อความที่ขึ้นต้นด้วย = + - @ ไม่ให้ชีตตีความเป็นสูตร
function cell_(x, n) { const s = clip_(x, n); return /^[=+\-@]/.test(s) ? "'" + s : s; }

/* ทดสอบในหน้า Apps Script: เลือก testWho แล้วกด Run */
function testWho() { Logger.log(JSON.stringify(who_('ใส่รหัสพนักงานที่จะทดสอบ'))); }
