# ตั้งค่าครั้งแรก (ทำครั้งเดียว ประมาณ 30 นาที)

## 1. Google Form สำหรับเก็บ Log (10 นาที)

1. ไปที่ forms.google.com **ด้วยบัญชีที่ใช้ทำงาน** (ไม่ใช้บัญชีส่วนตัวที่แชร์กับคนอื่น) แล้วสร้างฟอร์มเปล่า ตั้งชื่อว่า `M-PM Log`
2. เพิ่มคำถามแบบ **คำตอบสั้น** 7 ข้อ เรียงตามนี้
   `รหัสพนักงาน` · `ไซต์` · `เรื่อง` · `การกระทำ` · `ช่องทาง` · `อุปกรณ์` · `เวลาอ่าน (วินาที)`
   ไม่ต้องตั้งเป็นคำถามบังคับ
3. ไปที่ **การตั้งค่า → คำตอบ** แล้วปิด "เก็บอีเมล" และปิด "จำกัด 1 คำตอบ" (ต้องให้ทุกคนส่งได้โดยไม่ต้องล็อกอิน)
4. ไปที่แท็บ **คำตอบ** แล้วกด **ลิงก์กับชีต** เพื่อสร้าง Google Sheet
   - ตั้งค่าแชร์ Sheet เป็น **จำกัด** เฉพาะคนที่จำเป็น ห้ามตั้งเป็น "ทุกคนที่มีลิงก์" (Sheet มีรหัสพนักงาน)
5. กด ⋮ แล้วเลือก **รับลิงก์ที่กรอกไว้ล่วงหน้า** ใส่ค่า a, b, c, d, e, f, g ลงช่อง 1–7 แล้วกด **รับลิงก์**
6. ส่งลิงก์ที่ได้ให้ Claude ในโปรเจกต์ แล้ว Claude จะแปลงใส่ `config.json` ให้ ซึ่งจะออกมาหน้าตาประมาณนี้

```json
"form": {
  "url": "https://docs.google.com/forms/d/e/XXXXXXXX/formResponse",
  "fields": {
    "emp": "entry.111", "site": "entry.222", "item": "entry.333", "action": "entry.444",
    "src": "entry.555", "device": "entry.666", "secs": "entry.777"
  }
}
```

## 2. OneSignal สำหรับแจ้งเตือน (15 นาที, ฟรี)

1. สมัครที่ onesignal.com (แพ็กเกจ Free)
2. **New App** → ตั้งชื่อ `M-PM สื่อสาร` → เลือก **Web**
3. Integration เลือก **Typical Site**
   - Site URL: `https://puthidpant2529.github.io`
   - Auto Resubscribe: เปิด
   - Default icon: ใช้ `icons/icon-192.png`
4. ข้ามขั้นตอนอัปโหลดไฟล์ Service Worker ไปเลย เพราะ `sw.js` ในโปรเจกต์นี้รองรับ OneSignal อยู่แล้ว
5. คัดลอก **App ID** ส่งให้ Claude เพื่อใส่ใน `config.json` → `"onesignalAppId": "xxxxxxxx-...."`

**การส่งแจ้งเตือน:** ไปที่ OneSignal → Messages → New Push
- ใส่หัวข้อ ข้อความสั้น และ Launch URL `https://puthidpant2529.github.io/m-pm-communication/?src=push#item-<id>`
- ส่งเฉพาะไซต์ได้ด้วย Filter → User Tag → `site` = `NatureWorks`

> iPhone รับแจ้งเตือนได้เมื่อใช้ iOS 16.4 ขึ้นไป และต้อง **ติดตั้งแอปลงหน้าจอโฮม** ก่อน
> Android รับได้ทั้งในแอปและใน Chrome

## 3. ส่งให้ทีม

- โพสต์ในกลุ่ม LINE ด้วยลิงก์ `https://puthidpant2529.github.io/m-pm-communication/?src=line&openExternalBrowser=1`
- ติดโปสเตอร์วิธีติดตั้งพร้อม `qr/qr-poster.png` ที่ห้องพักช่าง
- ใน Toolbox Talk ครั้งแรก ให้หัวหน้าไซต์พาทุกคนติดตั้งพร้อมกัน (ใช้เวลาประมาณ 5 นาที)
