# LINE 会计助手 — 部署笔记 (给 Jessie / อั้ง / Claude, 不给非技术看)

独立 Cloud Function `lineWebhook` (codebase `linebot`), region `asia-southeast1`, 只读 Firestore `projects`。
用 `--only functions:linebot` 部署, **不碰 hosting 主站**。项目: `hongta-tracker` (已 Blaze)。

> ⚠️ **只有 Jessie 能部署。** อั้ง 的账号对 `hongta-tracker` 没有 IAM 权限 (全部 403)，
> 所以下面所有 `secrets:set` 和 `deploy` 命令**必须在 Jessie 自己的电脑 / 账号上跑**。
> มีแค่ Jessie เท่านั้นที่ deploy ได้ — บัญชีของอั้งไม่มีสิทธิ์ (403 ทุกคำสั่ง) คำสั่ง `secrets:set` และ `deploy` ต้องรันบนเครื่อง Jessie เอง。

## 一次性: 设 4 个 Secret (owner 自己粘, 值别进 git/聊天)
```
firebase functions:secrets:set LINE_CHANNEL_SECRET   # LINE 后台 Basic settings → Channel secret
firebase functions:secrets:set LINE_CHANNEL_TOKEN    # LINE 后台 Messaging API → Channel access token (long-lived)
firebase functions:secrets:set ANTHROPIC_API_KEY     # console.anthropic.com → API Keys (sk-ant-...)
firebase functions:secrets:set LINE_ALLOWED_IDS      # 允许提问的 groupId / userId, 逗号分隔 (见下)
```
`LINE_ALLOWED_IDS` = 允许发问者的 LINE `groupId` / `userId` 列表, 逗号分隔 (财务群的 groupId, 可再加 Jessie 的 userId 供单聊)。
机器人**只回**列表里的来源, 其他一律不理。
`LINE_ALLOWED_IDS` = รายชื่อ groupId/userId ที่อนุญาต คั่นด้วย comma (groupId ของกลุ่มการเงิน + จะใส่ userId ของ Jessie ไว้แชทเดี่ยวก็ได้)。บอทตอบเฉพาะ id ในลิสต์นี้เท่านั้น。

> 🔑 **groupId 一开始不知道** — 先按下面「发现 groupId」步骤从 Cloud Logging 里捞出来, 再回来设这个 secret。
> ตอนแรกยังไม่รู้ groupId → ทำขั้นตอน「หา groupId」ด้านล่างก่อน แล้วค่อยกลับมา set secret นี้。

## 部署顺序 / ลำดับการติดตั้ง (全程 Jessie 跑)
1. **设 4 个 secret** (上面; `LINE_ALLOWED_IDS` 先随便填 Jessie 自己 userId 或留占位, 等下再改)。
2. **部署 / deploy:**
   ```
   cd functions
   npm install
   cd ..
   firebase deploy --only functions:linebot
   ```
   > ⚠️⚠️ **命令必须带 `--only functions:linebot`**。
   > 光打 `firebase deploy` 会**把整个线上网站 (hosting) 重新部署一遍** — firebase.json 里有 hosting 块。别省这段!
   > ต้องมี `--only functions:linebot` เสมอ — ถ้าพิมพ์ `firebase deploy` เฉย ๆ จะ **redeploy เว็บจริงทั้งเว็บ** (firebase.json มี hosting) ห้ามตัดทิ้ง!
3. **拿到 URL** (形如): `https://asia-southeast1-hongta-tracker.cloudfunctions.net/lineWebhook`
4. **接 LINE** (见下「接 LINE」)。
5. **发现财务群 groupId** (见下「发现 groupId」) → 用它设 `LINE_ALLOWED_IDS`。
6. **改了 secret 要重新部署一次** (`firebase deploy --only functions:linebot`) 才生效。
   เปลี่ยน secret แล้วต้อง deploy ซ้ำอีกรอบถึงจะมีผล。
7. **测试** (见下「测试」)。

## 接 LINE
LINE Developers → Robotหงต่า → Messaging API:
- Webhook URL = 上面的函数 URL, 点 **Verify** 应回 200
- **Use webhook = ON**
- LINE Official Account Manager → 关掉「自动回复」「欢迎消息」, 开「Webhook」

## 发现 groupId / หา groupId (设 LINE_ALLOWED_IDS 用)
- 部署后, 机器人会把每条进来消息的 `ev.source` 写进 **Cloud Logging** (Firebase Console → Functions → lineWebhook → Logs, 或 GCP Logging)。
- 把机器人拉进**财务群**, 在群里随便发一句 → 到 Logging 里找 `ev.source`, 里面的 `groupId` (形如 `Cxxxxxxxx...`) 就是财务群 id。单聊则是 `userId` (`Uxxxxxxxx...`)。
- 把这个 `groupId` (要单聊再加逗号 + Jessie 的 `userId`) 填进 `LINE_ALLOWED_IDS`, 然后**重新部署**。
- หลัง deploy บอทจะ log `ev.source` ลง Cloud Logging → ลากบอทเข้ากลุ่มการเงิน พิมพ์อะไรก็ได้ → เปิด Logging หา `groupId` แล้วเอามาใส่ `LINE_ALLOWED_IDS` แล้ว deploy ใหม่。

## 测试
在**已授权**的财务群里 @机器人 或单聊问: 「ยอดค้างรับตอนนี้เท่าไร」「ใครค้างเยอะสุด」「有旧账吗」。
未授权的群/人发问 → 机器人**不回**, 正常。

## 🔒 安全 (别删这段) / ความปลอดภัย
- **没设 `LINE_ALLOWED_IDS` = 机器人谁都不回** (fail-closed, 故意的)。宁可不回, 也不能把**客户欠款数据**泄漏给没授权的 LINE 用户 (PDPA)。
  ถ้าไม่ได้ set `LINE_ALLOWED_IDS` บอทจะ**ไม่ตอบใครเลย** (fail-closed ตั้งใจ) — ยอมไม่ตอบ ดีกว่าปล่อยข้อมูลหนี้ลูกค้ารั่วไปหาคนที่ไม่ได้รับอนุญาต (PDPA)。
- 只读, 从不写 HONGTA 数据。

## 注意
- 3分钟缓存, 省读取。1800+单每次全量读一遍(缓存内不重读)。
- 数字口径照搬 app.js: value/currentStage/gotPaid/isAR(SN+IV+未收)。= 「系统视角」, 非会计账官方数, 对账另做。
- 模型 claude-haiku-4-5-20251001。改模型/额度 owner 自己在 console 弄。
