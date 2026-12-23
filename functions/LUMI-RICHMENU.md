# 🔘 Lumi Rich Menu — คู่มือตั้งเมนูล่าง (สำหรับคุณเจสซี่)

เมนูล่างถาวรใน LINE (ส่วน ① ของฟีเจอร์ "กดไม่ต้องพิมพ์") ต้องตั้งผ่าน LINE Messaging API
**โค้ดฝั่ง Lumi รองรับปุ่มพวกนี้แล้ว** (postback) — เหลือแค่สร้าง Rich Menu + อัปรูป + ตั้งเป็นค่าเริ่มต้น

## ปุ่ม 6 ช่อง (ตาราง 3 คอลัมน์ × 2 แถว)
| ตำแหน่ง | ปุ่ม | postback data |
|---|---|---|
| แถวบน ซ้าย | 🙋 งานของฉัน | `act=mine` |
| แถวบน กลาง | 📋 งานทั้งหมด | `act=all` |
| แถวบน ขวา | ✅ งานที่เสร็จ | `act=donelist` |
| แถวล่าง ซ้าย | 💰 ยอดค้างรับ | `act=owing` |
| แถวล่าง กลาง | 📧 เมลวันนี้ | `act=mailtoday` |
| แถวล่าง ขวา | ❓ วิธีใช้ | `act=help` |

## ขั้นตอน (curl — แทน `$TOKEN` = LINE_CHANNEL_TOKEN)

**1) สร้าง Rich Menu** (รูปขนาด 2500×1686, ช่องละ 833×843)
```bash
curl -s -X POST https://api.line.me/v2/bot/richmenu \
 -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
 -d '{
  "size":{"width":2500,"height":1686},
  "selected":true,
  "name":"lumi-tasks",
  "chatBarText":"เมนู Lumi 🌟",
  "areas":[
   {"bounds":{"x":0,"y":0,"width":833,"height":843},"action":{"type":"postback","data":"act=mine","displayText":"งานของฉัน"}},
   {"bounds":{"x":833,"y":0,"width":834,"height":843},"action":{"type":"postback","data":"act=all","displayText":"งานทั้งหมด"}},
   {"bounds":{"x":1667,"y":0,"width":833,"height":843},"action":{"type":"postback","data":"act=donelist","displayText":"งานที่เสร็จ"}},
   {"bounds":{"x":0,"y":843,"width":833,"height":843},"action":{"type":"postback","data":"act=owing","displayText":"ยอดค้างรับ"}},
   {"bounds":{"x":833,"y":843,"width":834,"height":843},"action":{"type":"postback","data":"act=mailtoday","displayText":"เมลวันนี้"}},
   {"bounds":{"x":1667,"y":843,"width":833,"height":843},"action":{"type":"postback","data":"act=help","displayText":"วิธีใช้"}}
  ]
 }'
# → ได้ richMenuId กลับมา
```

**2) อัปรูปเมนู** (PNG/JPEG 2500×1686 — วาด 6 ช่องตามตารางข้างบน ใส่ไอคอน+ข้อความ)
```bash
curl -s -X POST https://api-data.line.me/v2/bot/richmenu/<richMenuId>/content \
 -H "Authorization: Bearer $TOKEN" -H "Content-Type: image/png" \
 --data-binary @richmenu.png
```

**3) ตั้งเป็นเมนูเริ่มต้นให้ทุกคน**
```bash
curl -s -X POST https://api.line.me/v2/bot/user/all/richmenu/<richMenuId> \
 -H "Authorization: Bearer $TOKEN"
```

## หมายเหตุ
- ถ้าไม่อยากใช้ postback จะตั้งเป็น `{"type":"message","text":"งานของฉัน"}` ก็ได้ — โค้ดรองรับทั้งพิมพ์และปุ่ม
- เมนูนี้ตั้งครั้งเดียว ไม่ต้อง deploy functions ใหม่ทุกครั้ง
- อยากได้เมนูต่างกันต่อกลุ่ม (เช่น กลุ่มบัญชีเห็น "ยอดค้าง", กลุ่มขายไม่เห็น) ทำได้ด้วย `richmenu/bulk/link` — บอกมาถ้าต้องการ
