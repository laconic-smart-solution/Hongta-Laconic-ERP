# Legacy Firebase rules (old tracker)

> These are the original rules for the old Vanilla JS + Firebase tracker, kept for reference.
> [AGENTS.md](../AGENTS.md) wins wherever the two differ. In particular, pushing straight to
> `main` is no longer allowed: every change goes through a pull request into `develop`.

---

# HONGTA Tracker — 开发规则 / กฎการพัฒนา

给协作开发者(อั้ง)和她的 AI 助手(Codex)看。ไว้ให้ผู้ร่วมพัฒนา (อั้ง) และ AI ผู้ช่วย (Codex) อ่านก่อนแก้โค้ด。
项目负责人 / เจ้าของโปรเจกต์: Jessie。

## 项目 / โปรเจกต์
Vanilla JS + Firebase (Firestore / Auth / Hosting)。主要文件:`app.js`(~16000+ 行)+ `index.html` + `firebase-config.js`。**无构建步骤**,改完直接就是成品。
เว็บ vanilla JS + Firebase ไม่มีขั้นตอน build แก้ไฟล์ตรง ๆ ได้เลย。

---

## 💳 已升级 Blaze (2026-07-16) / อัปเกรดเป็น Blaze แล้ว — 阅读量规则放宽

项目已升级 **Firebase Blaze(按量付费)**:每天前 5 万次读取依然免费,超出按量计费(极便宜,每 10 万读 ≈ 1 泰铢),**系统永远不会再因额度锁死**。
โปรเจกต์อัปเกรดเป็น **Blaze** แล้ว: อ่าน 5 หมื่นแรก/วันยังฟรี เกินคิดเงินตามจริง (ถูกมาก) **ระบบไม่ล็อกเพราะโควตาอีกต่อไป**。

**现在的规则 / กฎตอนนี้:**

1. **需要读取的功能可以放心做了**(新增 onSnapshot / getDocs / 统计页等,以前因额度被搁置的,现在都可以提)。
   ฟีเจอร์ที่ต้องอ่านข้อมูลเพิ่ม **ทำได้แล้ว** (ที่เคยพับไว้เพราะโควตา เสนอ/ทำได้เลย)。

2. **但仍不要浪费**:能用缓存(`persistentLocalCache`)就用缓存,不要写死循环读取、不要重复订阅同一 collection — 超出部分是真金白银(虽然便宜)。
   แต่**อย่าเปลือง**: ใช้แคชได้ให้ใช้ อย่าอ่านวนซ้ำ/subscribe ซ้ำซ้อน — ส่วนเกินเสียเงินจริง (แม้ถูกมาก)。

3. 一次性**全量扫描**(1800+张)做数据处理前,还是先想清楚是否必要(现在只是花小钱,不再锁系统)。
   จะสแกนทั้งหมดครั้งใหญ่ ให้คิดก่อนว่าจำเป็นไหม (ตอนนี้แค่เสียเงินนิดหน่อย ไม่ล็อกระบบแล้ว)。

---

## 🔒 部署 / การ Deploy

- **อั้ง 只能 push 到 GitHub,不能 deploy 上线。** 部署密钥只在 Jessie 的电脑。
  อั้ง push ขึ้น GitHub ได้ แต่ **deploy เองไม่ได้** คีย์ deploy อยู่แค่เครื่อง Jessie。
- **流程 / ขั้นตอน:** อั้ง 改代码 → push 到 GitHub 新分支 → 告诉 Jessie → Jessie + Codex 审查 → 通过后 Jessie 部署上线。
  แก้โค้ด → push branch ใหม่ขึ้น GitHub → บอก Jessie → Jessie + Codex ตรวจ → ผ่านแล้ว Jessie เป็นคน deploy。
- **不要动大框架** (权限系统 / 数据结构 / 核心流程),要改先问 Jessie。
  อย่าแตะโครงสร้างใหญ่ (ระบบสิทธิ์ / โครงสร้างข้อมูล / flow หลัก) จะแก้ให้ถาม Jessie ก่อน。

### 🔁 铁律:**每次 deploy 前一定先 push** / กฎเหล็ก: **push ก่อน deploy ทุกครั้ง**
- Jessie 端部署前,**必须先 `git add` + `git commit` + `git push origin main`**,再 `firebase deploy`。**绝不能直接部署而不入 git** —— 否则 GitHub 落后于线上,อั้ง 看不到最新代码,合并时会冲突/丢改动。
  ก่อน deploy ทุกครั้ง Jessie **ต้อง `git add`+`git commit`+`git push origin main` ก่อน** แล้วค่อย `firebase deploy` **ห้าม deploy ตรงๆ โดยไม่เข้า git** ไม่งั้น GitHub จะตามหลังเว็บจริง อั้งมองไม่เห็นโค้ดล่าสุด → merge ชนกัน/งานหาย。
- **原则: GitHub main 永远 = 线上部署版本。** หลักการ: GitHub main = เวอร์ชันบนเว็บจริงเสมอ。
- อั้ง 每次开始新工作前先 `git fetch` + 确认基于最新 main。 อั้งก่อนเริ่มงานใหม่ ให้ `git fetch` เช็คว่าอิงจาก main ล่าสุดก่อนเสมอ。

---

## 🔐 安全 & 纪律 / ความปลอดภัย & วินัย

- 绝不把**数据文件**(`*.xlsx *.csv` 客户/订单/报表数据)、任何**密钥**提交到 GitHub(已在 `.gitignore`)。
  ห้าม commit ไฟล์ข้อมูล (*.xlsx *.csv) และ key ใด ๆ ขึ้น GitHub。
- 每次改完 JS **一定跑** `node --experimental-vm-modules check.mjs` 确认语法没错再 push。**⚠️ 别再用 `node --check`** — 它有盲区(2026-07-17 事故: i18n 里中文引号写成 ASCII `"` 嵌在字符串里, node --check 显示通过, 但浏览器整个模块解析失败 → 全公司按钮全死一整天)。
  แก้เสร็จ **ต้องรัน** `node --experimental-vm-modules check.mjs` ก่อน push。**ห้ามใช้ `node --check` เดี่ยว ๆ** — มันมีจุดบอด (เหตุการณ์ 17 ก.ค.: เครื่องหมายคำพูด `"` ซ้อนใน string จากงานแปล ทำระบบล่มทั้งวันแต่ node --check ผ่าน)。
- **字符串里要用中文引号写「引用」时,用 「」或『』, 千万别用 ASCII 双引号 `"` 嵌套**。ใน string ถ้าจะใส่เครื่องหมายคำพูด ให้ใช้ 「」 ห้ามใช้ `"` ซ้อน。
- **只填空字段,不覆盖已有数据**(除非 Jessie 明确要求)。ให้กรอกเฉพาะช่องว่าง อย่าทับข้อมูลเดิม。
- 权限一律用权限表里的勾选(PERM_CAPS + permCan),**不要硬编码**新权限。สิทธิ์ใช้ checkbox ในตารางสิทธิ์เสมอ อย่า hardcode。
- 删除工单只有 thanaporn + Paul;清空数据只有 thanaporn + 双重确认。

---

## 📝 改动记录(给管家看) / บันทึกการแก้ไข (ให้ผู้ดูแลอ่าน)

每次替 Jessie **改代码并上线**、用脚本**直接改 Firestore 数据**、或**改系统设置**之后,往 `D:\Jessie大家庭\管家记录\tracker-改动记录.md` 末尾**追加一行**:

`日期 时间 | 类型(代码上线 / 数据修改 / 设置) | 版本号 | 单号 | 做了什么、为谁或因为什么`

- **只追加,不删改旧条目**;最新写在最下面。
- **不写客户联系方式、不写密钥**;金额可以写。
- 管家每天 08:00 和 17:00 读这个文件,把 Tracker 的改动报给 Jessie。

ทุกครั้งที่แก้โค้ดแล้ว deploy / แก้ข้อมูล Firestore ด้วยสคริปต์ / หรือแก้ตั้งค่าระบบ ให้ **เพิ่มหนึ่งบรรทัด** ต่อท้ายไฟล์ `D:\Jessie大家庭\管家记录\tracker-改动记录.md` (เพิ่มอย่างเดียว ห้ามลบ/แก้ของเดิม; ห้ามเขียนข้อมูลติดต่อลูกค้าและ key; เขียนจำนวนเงินได้)。
