# 📋 ส่งงานให้ Jessie · 交接给 Jessie — LINE 会计助手 (lineWebhook)

> ไทย · 中文 · สรุปให้ Jessie อ่านคนเดียวจบ / 一页看完

---

## นี่คืออะไร / 这是什么
บอท LINE ที่ตอบคำถามเรื่องยอดค้างรับ/ลูกหนี้จากข้อมูลในระบบ HONGTA แบบ **อ่านอย่างเดียว ไม่เขียนทับข้อมูล**。
一个 LINE 机器人, 在群里回答「欠款/应收/旧账」类问题, 数据来自 HONGTA, **只读, 从不改数据**。
Cloud Function `lineWebhook` (codebase `linebot`) · region `asia-southeast1` · project `hongta-tracker` (Blaze)。

---

## สถานะ / 状态
โค้ดผ่านการรีวิว **8 ข้อ** แล้ว。เจอ **3 blocker แก้จบบน branch `feat/line-accounting-bot`**:
代码已过 **8 项检查**, 发现并修好 **3 个 blocker** (都在 branch `feat/line-accounting-bot`):

- **B1 — ตอบไม่ชัวร์บน gen2 / gen2 上回复不可靠** → แก้เป็น「ทำงานเสร็จแล้วค่อยตอบ」(respond-after-work)。
- **B2 — ไม่มีระบบกันคนนอก / 无访问控制** → เพิ่ม allowlist `LINE_ALLOWED_IDS` (ตอบเฉพาะ id ที่อนุญาต)。
- **B3 — ตัวเลขไม่ตรงเว็บ / 数字跟网站对不上** → แก้ logic `orderType` / `outstanding` / `AR` ให้ตรงกับ app.js。

**เสริมความแข็งแรง / 额外加固:**
- ลายเซ็น LINE ตรวจแบบ timing-safe / 签名校验用 timing-safe 比较。
- ไม่ส่ง error ดิบเข้าแชท / 不把原始报错吐进聊天。
- เรียก Claude มี timeout + retry / 调 Claude 带超时 + 重试。
- ต่อท้ายข้อความเตือน「มุมมองระบบ」แบบคงที่ / 固定加「系统视角」免责脚注 (ไม่ใช่ตัวเลขบัญชีทางการ / 非会计官方数)。

---

## ⚠️ สิ่งที่ Jessie ต้องทำเอง / Jessie 必须自己做的事

### (a) 🔴 เปลี่ยน token/key ที่หลุด — ด่วน / 轮换泄漏的密钥 — 优先
LINE token กับ Anthropic key **เคยถูกวางในแชทมาก่อน = ถือว่าหลุดแล้ว**。
之前在聊天里贴过的 LINE token 和 Anthropic key **视为已泄漏**。
- ออก **LINE Channel access token ใหม่** (LINE Developers → Messaging API → Reissue)。
- ออก **Anthropic API key ใหม่** (console.anthropic.com → API Keys → สร้างใหม่ + ลบอันเก่า)。
- เอาค่าใหม่ไปตั้งเป็น secret ในข้อ (c) / 用新值去设 (c) 里的 secret。

### (b) Jessie เป็นคน deploy เอง / 只能 Jessie 部署
บัญชีของอั้ง **ไม่มีสิทธิ์** ใน `hongta-tracker` (403 ทุกอย่าง)。คำสั่ง `secrets:set` + `deploy` ทั้งหมดต้องรันบนเครื่อง Jessie。
อั้ง 的账号在此项目 **全部 403**, 所有 `secrets:set` 和 `deploy` 都得 Jessie 自己跑。

### (c) ตั้ง 4 secret / 设 4 个 secret
```
firebase functions:secrets:set LINE_CHANNEL_SECRET   # LINE 后台 Basic settings → Channel secret
firebase functions:secrets:set LINE_CHANNEL_TOKEN    # ใหม่จากข้อ (a) / (a) 里的新 token
firebase functions:secrets:set ANTHROPIC_API_KEY     # ใหม่จากข้อ (a) / (a) 里的新 key (sk-ant-...)
firebase functions:secrets:set LINE_ALLOWED_IDS      # groupId การเงิน (+ userId Jessie ถ้าจะแชทเดี่ยว), คั่นด้วย comma
```

### (d) คำสั่ง deploy — ระวัง `--only` / 部署命令 — 注意 `--only`
```
firebase deploy --only functions:linebot
```
> ⚠️⚠️ **ต้องมี `--only functions:linebot` เสมอ**。ถ้าพิมพ์ `firebase deploy` เฉย ๆ จะ **redeploy เว็บจริงทั้งเว็บ** (firebase.json มี hosting block)!
> 必须带 `--only functions:linebot`。光打 `firebase deploy` 会**把整个线上网站重新部署**!

### (e) ตั้งค่าใน LINE console / LINE 后台设置
- LINE Developers → Robotหงต่า → Messaging API: Webhook URL = URL ของฟังก์ชัน, กด **Verify** (ต้องได้ 200), เปิด **Use webhook = ON**。
- LINE Official Account Manager → ปิด「ตอบกลับอัตโนมัติ / 自动回复」และ「ข้อความต้อนรับ / 欢迎消息」, เปิด「Webhook」。

### (f) หา groupId การเงิน แล้วตั้ง LINE_ALLOWED_IDS / 找财务群 groupId 再设 secret
1. หลัง deploy รอบแรก บอทจะ log `ev.source` ลง **Cloud Logging**。
2. ลากบอทเข้า**กลุ่มการเงิน** → พิมพ์อะไรก็ได้ 1 ข้อความ。
3. เปิด Logging (Firebase Console → Functions → lineWebhook → Logs) หา `groupId` (`Cxxxx...`)。
4. เอา `groupId` (+ `,` `userId` ของ Jessie ถ้าจะแชทเดี่ยว) ใส่ `LINE_ALLOWED_IDS`。
5. **deploy ซ้ำอีกรอบ** (เปลี่ยน secret ต้อง deploy ใหม่ถึงมีผล)。
   部署后从 Cloud Logging 里的 `ev.source` 捞财务群 `groupId`, 填进 `LINE_ALLOWED_IDS`, **再 deploy 一次** 才生效。

---

## ✅ Checklist (ไล่ตามลำดับ / 按顺序打勾)
- [ ] (a) ออก LINE token + Anthropic key ใหม่ / 轮换 LINE token + Anthropic key
- [ ] (c) ตั้ง 4 secret (LINE_ALLOWED_IDS ใส่ค่าชั่วคราวไปก่อนก็ได้)
- [ ] (d) `firebase deploy --only functions:linebot`  ← ห้ามลืม `--only`
- [ ] ได้ URL ฟังก์ชัน / 拿到函数 URL
- [ ] (e) ตั้ง Webhook URL + Verify 200 + Use webhook ON + ปิด auto-reply
- [ ] (f) ลากบอทเข้ากลุ่มการเงิน → หา `groupId` จาก Cloud Logging
- [ ] (f) ตั้ง `LINE_ALLOWED_IDS` ด้วย groupId จริง → **deploy ซ้ำ**
- [ ] ทดสอบในกลุ่มที่อนุญาต / 在授权群里测试 (กลุ่มอื่นต้องไม่ตอบ / 未授权不回)

---

## 🔒 หมายเหตุความปลอดภัย / 安全备注
ถ้ายังไม่ได้ตั้ง `LINE_ALLOWED_IDS` บอทจะ **ไม่ตอบใครเลย** (fail-closed ตั้งใจ) — กันข้อมูลหนี้ลูกค้ารั่ว (PDPA)。
未设 `LINE_ALLOWED_IDS` 时机器人 **谁都不回** (fail-closed, 故意的), 防客户欠款数据泄漏 (PDPA)。

รายละเอียดคำสั่งเต็ม ดูที่ `DEPLOY-NOTES.md` / 完整命令见 `DEPLOY-NOTES.md`。
