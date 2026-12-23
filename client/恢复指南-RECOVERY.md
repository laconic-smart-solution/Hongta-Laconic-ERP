# 🆘 HONGTA Tracker — 系统恢复指南 (Disaster Recovery)

> 这份文件 + 整个代码文件夹 + 一份数据备份 = 你的「救命包」。
> 三样都在，这个网站就**永远不会真的丢**。请把它们另存到安全的地方（Google Drive / U盘）。

---

## 一、这个系统由 3 块组成

| 块 | 是什么 | 在哪 |
|---|---|---|
| **① 代码** | 网站本身（就是几个文件） | 这个文件夹：`index.html` `app.js` `styles.css` `firebase-config.js` `firestore.rules` `firebase.json` |
| **② Firebase 项目** | Google 提供的网址托管 + 数据库 + 登录 | 云端，项目名 `hongta-tracker`（在 thanapornxie@gmail.com 名下） |
| **③ 数据** | 你的所有单据/客户/设置 | Firebase 的 Firestore 数据库里 |

**网址：** https://hongta-tracker.web.app

**Firebase 项目信息（重建用）：**
- Project ID: `hongta-tracker`
- 拥有者账号: `thanapornxie@gmail.com`（永久管理员 SUPER_ADMIN）
- 配置都在 `firebase-config.js` 里（这是公开配置，不是密码，安全）

---

## 二、老板平时要保管的 3 样（最重要！）

1. **整个代码文件夹的副本**（打包成 zip，存 Drive/U盘）。代码 = 网站，留着它网站就能重建。
2. **数据备份**：在系统里点 **「📤 ส่งออก · 一键导出(我的格式)」** 导出 Excel，**每周导一次**，存好。这份 Excel 不依赖网站，就算网站全没了，数据也在。
3. **这份恢复指南**（跟代码放一起）。

> 只要这 3 样在，最坏情况也只是「重新部署一次」，不会真的全丢。

---

## 三、万一系统蹦了，怎么重建（给技术人员 / 未来的 AI 助理）

### 情况 A：网站打不开 / 代码出错（项目还在）
1. 装工具：安装 [Node.js LTS](https://nodejs.org) → 命令行执行 `npm install -g firebase-tools`
2. 把代码文件夹放到电脑，命令行 `cd` 进去
3. 登录：`firebase login`（用 thanapornxie@gmail.com）
4. 重新部署网站：`firebase deploy --only hosting --project hongta-tracker`
5. （如需）部署数据库规则：`firebase deploy --only firestore:rules --project hongta-tracker`
6. → 网站回来。数据没动过，原样都在。

### 情况 B：数据被误删 / 损坏（要还原数据）
- 在系统里用 **「导入(我的格式)」** 把最近一次导出的 **Excel 备份** 导回去即可。
- 注意：「清空并导入」会先清空再导入（仅 thanapornxie 可用 + 双重确认）。

### 情况 C：整个 Firebase 项目都没了（最坏）
1. 去 https://console.firebase.google.com 用 thanaporn 账号**新建一个项目**
2. 开启 **Authentication → Google 登录** + **Firestore Database（Production 模式）** + **Hosting**
3. 把新项目的 firebaseConfig 配置**复制覆盖** `firebase-config.js` 里的值
4. 按「情况 A」重新部署代码
5. 按「情况 B」把 Excel 备份数据导回去
6. → 一个全新的、一模一样的网站就重建好了

---

## 四、想要"自动备份"（不靠人记得导）
升级到 Firebase Blaze 后，可加**每天自动备份**（数据自动导到云端另存）+ **审计日志**。
费用很低（详见与助理讨论的方案），是把系统从"好用"变成"可托付"的关键一步。

---

## 五、给未来 AI 助理 / 开发者的提示
- 部署细节（服务账号 / REST 发布规则的变通做法）见助理的记忆笔记。
- 版本号在 `index.html` 三处（`styles.css?v=` / `app.js?v=` / 页面副标题 `v…`），改动后记得 `node --check app.js`。
- `SUPER_ADMINS` 在 `firebase-config.js`，要和 `firestore.rules` 保持一致。

---
*最后更新：2026-06（v4.51）*
