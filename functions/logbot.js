/**
 * HONGTA · Lumi Sales — บอทบันทึกบทสนทนา (记录机器人)
 * ────────────────────────────────────────────────────────────
 * หน้าที่เดียว: นั่งฟังในกลุ่ม → จดลง Firestore + Google Sheet → ตอบคำถามเฉพาะคนในบริษัท (แชทส่วนตัว)
 *
 * 🔇 กฎเหล็ก: **ห้ามส่งอะไรเข้ากลุ่มเด็ดขาด** ไม่ว่ากรณีใด
 *    ในไฟล์นี้ทุกจุดที่ตอบกลับจะเช็ค `src.type === "user"` ก่อนเสมอ
 *    (กลุ่มช่าง / กลุ่มขาย / กลุ่มลูกค้า = เก็บอย่างเดียว เงียบสนิท)
 *
 * ⚠️ แยกจาก `lineWebhook` (Lumi ACC) สนิท — คนละ channel คนละไฟล์ พังตัวไหนอีกตัวไม่กระทบ
 *
 * 🔑 กุญแจอยู่ใน Firestore `lumiSettings/logbot` **ไม่ใช้ defineSecret**
 *    เพราะ secret ที่ยังไม่ได้ตั้งค่าจะทำให้ deploy ล้มทั้งก้อน (ดูแพตเทิร์น lumiSettings/access)
 *    ⇒ deploy ผ่านก่อน แล้วค่อยวางค่าทีหลัง ไม่ต้อง deploy ซ้ำ
 *
 *    lumiSettings/logbot = {
 *      channelSecret : "…",              // ตรวจลายเซ็นว่ามาจาก LINE จริง
 *      channelToken  : "…",              // ใช้ถามชื่อคน/ชื่อกลุ่ม + ตอบแชทส่วนตัว
 *      sheetUrl      : "https://docs.google.com/spreadsheets/d/…",   // หรือ sheetId
 *      sheetTab      : "log",            // ชื่อแท็บในชีต (ไม่ใส่ = log)
 *      askUserIds    : ["U…", "U…"],     // ✅ ใครถามได้บ้าง — ไม่อยู่ในลิสต์ = ไม่ตอบ (fail-closed)
 *      adminUserIds  : ["U…"],           // 🛡 แอดมินผู้ช่วย (คุณเจสซี่กดตั้งจากในไลน์ได้)
 *      keepDays      : 180,              // 🧹 เก็บใน Firestore กี่วัน (ไม่ใส่ = 180 วัน ≈ 6 เดือน)
 *      enabled       : true,             // false = หยุดเก็บชั่วคราว
 *      mailLog       : true,             // 📧 เก็บอีเมลฝ่ายขายด้วยไหม — 2026-09-08 เปลี่ยนเป็น**ปิดเป็นค่าตั้งต้น** (ไม่ใส่ = ปิด · ใส่ true = เปิดกลับ)
 *      mailSelf      : ["hongta.sales@gmail.com"]   // 📧 อีเมลของบริษัทเอง ใช้แยก「เข้า/ออก」(ไม่ใส่ = ค่าตั้งต้น)
 *      reportTo      : [{uid:"U…", lang:"th"}, {uid:"U…", lang:"zh"}]  // 📊 ใครได้รายงานประจำวัน + ภาษา
 *      techGroups    : ["ช่าง"],          // 🔧 คำที่อยู่ในชื่อกลุ่มช่าง (ไม่ใส่ = นับเป็นกลุ่มขายหมด)
 *      reportHour    : 9,                // 🕘 ส่งรายงานหลังกี่โมง (เวลาไทย) ไม่ใส่ = 9
 *      dailyReport   : false,            // 🔌 ปิดรายงานประจำวันชั่วคราว
 *    }
 *
 * 📧 อีเมลฝ่ายขายเข้ามาทาง `mailIngest` (functions/index.js) ที่ Google Apps Script ยิงเข้ามา
 *    แล้วถูกเก็บลง `lumiChatLog` **ที่เดียวกับแชทกลุ่ม** ⇒ ถามลูมิ เซลส์ ทีเดียวได้ทั้งแชทและเมล
 *    (ดูวิธีตั้งฝั่ง Gmail ที่ `functions/MAIL-GAS.md`)
 *
 * 🧹 ข้อมูลเก่ากว่า keepDays จะถูกลบออกจาก Firestore อัตโนมัติ **แต่ยังอยู่ครบใน Google Sheet ตลอดไป**
 *    (เจ้าของสั่ง 2026-08-10: Firestore เก็บ 6 เดือน เก่ากว่านั้นไปดูในชีต — กันพื้นที่บวมระยะยาว)
 *    ลบแบบเกาะไปกับ webhook ชั่วโมงละครั้ง **ไม่ใช้ Cloud Scheduler** → ไม่ต้องเปิด API เพิ่ม ไม่เสี่ยง deploy ล้ม
 *
 * 📄 Google Sheet: **ไม่ต้องใช้ refresh token / OAuth** — ให้คนสร้างชีตเปล่าเองแล้ว
 *    แชร์ให้อีเมล service account ของโปรเจกต์เป็น Editor (service account เขียนไฟล์ที่คนอื่นสร้างได้
 *    ติดแค่ตอน "สร้างไฟล์เอง" เพราะโควตา Drive = 0)
 */
const crypto = require("crypto");
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const { GoogleAuth } = require("google-auth-library");

try { admin.app(); } catch (e) { admin.initializeApp(); }
const db = admin.firestore();

const ANTHROPIC_API_KEY = defineSecret("ANTHROPIC_API_KEY"); // ตัวเดิมที่ตั้งค่าไว้แล้ว — ไม่ใช่ secret ใหม่
const MAIL_INGEST_SECRET = defineSecret("MAIL_INGEST_SECRET"); // 📧 ตัวเดิมที่ index.js ใช้ — ไม่ใช่ secret ใหม่
const CLAUDE_MODEL = "claude-haiku-4-5-20251001";
const TZ_OFFSET_MS = 7 * 3600 * 1000;   // Asia/Bangkok
const LOG_COL = "lumiChatLog";

// ═══════════ ⚙️ ค่าตั้งค่า (Firestore, แคช 60 วิ) ═══════════
let _cfg = null, _cfgAt = 0;
async function cfg() {
  if (_cfg && Date.now() - _cfgAt < 60000) return _cfg;
  try {
    const s = await db.collection("lumiSettings").doc("logbot").get();
    _cfg = (s.exists && s.data()) || {};
    _cfgAt = Date.now();
  } catch (e) {
    console.error("logbot cfg", String((e && e.message) || e));
    if (!_cfg) _cfg = {};
  }
  return _cfg;
}
function sheetIdOf(c) {
  if (c.sheetId) return String(c.sheetId).trim();
  const m = String(c.sheetUrl || "").match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/);
  return m ? m[1] : "";
}

// ═══════════ 🕒 เวลาแบบไทย ═══════════
function thaiParts(ms) {
  const d = new Date(ms + TZ_OFFSET_MS);
  return {
    y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(),
    hh: d.getUTCHours(), mm: d.getUTCMinutes(),
  };
}
const p2 = (n) => String(n).padStart(2, "0");
function fmtThai(ms) {                       // 10/08/2569 14:32
  const t = thaiParts(ms);
  return `${p2(t.d)}/${p2(t.m)}/${t.y + 543} ${p2(t.hh)}:${p2(t.mm)}`;
}
function fmtTime(ms) { const t = thaiParts(ms); return `${p2(t.hh)}:${p2(t.mm)}`; }
function fmtDay(ms) { const t = thaiParts(ms); return `${p2(t.d)}/${p2(t.m)}/${t.y + 543}`; }
// เที่ยงคืนไทยของวันที่ระบุ → epoch ms
function bkkMidnight(y, m, d) { return Date.UTC(y, m - 1, d) - TZ_OFFSET_MS; }

// ═══════════ 📞 LINE API (เฉพาะที่จำเป็น) ═══════════
async function lineGet(path, token) {
  try {
    const r = await fetch("https://api.line.me/v2/bot" + path, { headers: { authorization: "Bearer " + token } });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}
// 🔇 ตอบได้เฉพาะแชทส่วนตัวเท่านั้น — ผู้เรียกต้องเช็ค src.type === "user" มาแล้ว
async function lineReply(replyToken, text, token) {
  if (!replyToken || !text) return false;
  try {
    const r = await fetch("https://api.line.me/v2/bot/message/reply", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ replyToken, messages: [{ type: "text", text: String(text).slice(0, 4900) }] }),
    });
    return r.ok;
  } catch (e) { console.error("logbot reply", String(e && e.message)); return false; }
}
// ส่งการ์ด/ปุ่ม (Flex) — แชทส่วนตัวเท่านั้นเช่นกัน
async function lineReplyMsgs(replyToken, messages, token) {
  const arr = (Array.isArray(messages) ? messages : [messages]).filter(Boolean).slice(0, 5);
  if (!replyToken || !arr.length) return false;
  try {
    const r = await fetch("https://api.line.me/v2/bot/message/reply", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ replyToken, messages: arr }),
    });
    if (!r.ok) console.error("logbot replyMsgs", r.status, (await r.text()).slice(0, 250));
    return r.ok;
  } catch (e) { console.error("logbot replyMsgs", String(e && e.message)); return false; }
}
// แจ้งคนที่เพิ่งได้/ถูกถอดสิทธิ์ (ส่งเข้าแชทส่วนตัวของเขา — ถ้าเขายังไม่แอดบอท จะส่งไม่ได้ ไม่เป็นไร)
async function linePush(to, text, token) {
  if (!to || !text) return false;
  try {
    const r = await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ to, messages: [{ type: "text", text: String(text).slice(0, 4900) }] }),
    });
    return r.ok;
  } catch (e) { return false; }
}

// ── ชื่อกลุ่ม (จำลง Firestore ยิงถาม LINE ครั้งเดียวตลอดชีพ) ──
const _gName = {};
async function groupNameOf(chatType, chatId, token) {
  if (!chatId || chatType === "user") return "";
  if (_gName[chatId]) return _gName[chatId];
  try {
    const snap = await db.collection("lumiLogChats").doc(chatId).get();
    const nm = snap.exists && snap.data() && snap.data().name;
    if (nm) { _gName[chatId] = nm; return nm; }
  } catch (e) {}
  let name = "";
  if (chatType === "group" && token) {
    const j = await lineGet(`/group/${chatId}/summary`, token);
    name = (j && j.groupName) || "";
  }
  if (!name) name = chatType === "room" ? "ห้องแชท" : "กลุ่มไม่ทราบชื่อ";
  _gName[chatId] = name;
  try {
    await db.collection("lumiLogChats").doc(chatId).set(
      { name, chatType, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  } catch (e) {}
  return name;
}

// ── ชื่อคนพูด (จำลง Firestore เหมือนกัน) ──
const _uName = {};
async function displayNameOf(userId, chatType, chatId, token) {
  if (!userId) return "";
  if (_uName[userId]) return _uName[userId];
  try {
    const snap = await db.collection("lumiLogNames").doc(userId).get();
    const nm = snap.exists && snap.data() && snap.data().name;
    if (nm) { _uName[userId] = nm; return nm; }
  } catch (e) {}
  let name = "";
  if (token) {
    const path = chatType === "group" ? `/group/${chatId}/member/${userId}`
      : chatType === "room" ? `/room/${chatId}/member/${userId}`
        : `/profile/${userId}`;
    const j = await lineGet(path, token);
    name = (j && j.displayName) || "";
  }
  if (!name) return "";   // ถามไม่ได้ = ไม่จำ ไว้ลองใหม่รอบหน้า
  _uName[userId] = name;
  try {
    await db.collection("lumiLogNames").doc(userId).set(
      { name, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  } catch (e) {}
  return name;
}

// ═══════════ 🏷 ป้ายอัตโนมัติ + เลขงาน ═══════════
//   จับด้วยคำ ไม่ใช้ AI — ฟรี เร็ว และเปิดชีตกรองดูได้ทันทีว่างานไหนมีปัญหา/ลูกค้าทวงบ่อย
const TAGS = [
  { tag: "🔴 บ่น/ปัญหา", kw: ["บ่น", "ช้า", "ยังไม่ได้", "ยังไม่มา", "ยังไม่ส่ง", "เสีย", "ชำรุด", "พัง", "แตก", "ผิด", "ไม่ตรง", "ไม่ครบ", "ร้องเรียน", "ไม่พอใจ", "ปัญหา", "ติดปัญหา", "รอนาน", "แก้ให้", "เคลม"] },
  { tag: "📌 ทวงถาม", kw: ["ตามงาน", "ทวง", "ถึงไหน", "เมื่อไหร่", "เมื่อไร", "อัพเดท", "อัปเดต", "update", "ได้ยัง", "เสร็จยัง", "ยังไงต่อ", "ขอทราบ"] },
  { tag: "✅ ส่งงาน", kw: ["ติดตั้งเสร็จ", "ส่งงาน", "งานเสร็จ", "เรียบร้อย", "จบงาน", "ส่งมอบ", "ปิดงาน", "ติดตั้งแล้ว", "เก็บงาน"] },
  { tag: "💰 ราคา/ใบเสนอ", kw: ["ราคา", "เสนอราคา", "ใบเสนอ", "ใบสั่ง", "มัดจำ", "วางบิล", "ใบแจ้งหนี้", "โอนแล้ว", "ชำระ"] },
];
function autoTag(text) {
  const t = String(text || "").toLowerCase();
  if (!t) return "";
  for (const row of TAGS) for (const k of row.kw) if (t.includes(k.toLowerCase())) return row.tag;
  return "💬 ทั่วไป";
}
// เลขงานที่พูดถึง (SO/QT/IV/PO) — ใช้ตอบ「งานไหนลูกค้าพูดบ่อย」
function refsIn(text) {
  const out = [];
  const re = /\b(SO|QT|IV|PO|RE)[\s\-_]?(\d{4,})/gi;
  let m;
  while ((m = re.exec(String(text || "")))) out.push((m[1] + m[2]).toUpperCase());
  return [...new Set(out)].slice(0, 5);
}

// ═══════════ 📄 Google Sheet (ต่อท้ายแถว) ═══════════
let _gauth = null;
async function sheetAccessToken() {
  if (!_gauth) _gauth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  const client = await _gauth.getClient();
  const t = await client.getAccessToken();
  return (t && (t.token || t)) || "";
}
async function sheetAppend(rows, c) {
  const id = sheetIdOf(c);
  if (!id || !rows.length) return false;   // ยังไม่ได้วางลิงก์ชีต = ข้ามไป (Firestore ยังจดครบ)
  const tab = String(c.sheetTab || "log").replace(/'/g, "");
  try {
    const token = await sheetAccessToken();
    if (!token) return false;
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(`'${tab}'!A:H`)}` +
      ":append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS";
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ values: rows }),
    });
    if (!r.ok) { console.error("sheetAppend", r.status, (await r.text()).slice(0, 300)); return false; }
    return true;
  } catch (e) { console.error("sheetAppend", String((e && e.message) || e)); return false; }
}

// ═══════════ 📝 บันทึก 1 ข้อความ ═══════════
const TYPE_TH = {
  text: "ข้อความ", image: "รูป", video: "วิดีโอ", audio: "เสียง", file: "ไฟล์",
  sticker: "สติกเกอร์", location: "ตำแหน่ง",
};
// แถวในชีต 8 ช่อง — สร้างจากระเบียนใน Firestore เสมอ ⇒ ตอนจดใหม่กับตอนตามเก็บย้อนหลัง **ได้แถวหน้าตาเดียวกันเป๊ะ**
function rowOf(rec) {
  return [fmtThai(rec.ts), rec.chatName || "", rec.who || "", rec.typeTh || "",
    rec.text || "", rec.fileName || "", rec.tag || "", (rec.refs || []).join(" ")];
}

async function logEvent(ev, c, token) {
  const src = ev.source || {};
  const chatType = src.type || "";
  const chatId = src.groupId || src.roomId || src.userId || "";
  if (!chatId) return null;

  const ms = Number(ev.timestamp) || Date.now();
  const msg = ev.message || {};
  const mType = ev.type === "message" ? (msg.type || "") : ev.type;
  const text = msg.type === "text" ? String(msg.text || "") : "";
  // 📎 ไฟล์/รูป: จดแค่「ใครส่งอะไร เมื่อไหร่」ไม่โหลดตัวไฟล์ (เจ้าของสั่ง — ตัวไฟล์ไปเปิดดูในกลุ่มเอง)
  const fileName = msg.type === "file" ? String(msg.fileName || "")
    : msg.type === "image" ? (msg.imageSet ? `รูปชุด ${msg.imageSet.index}/${msg.imageSet.total}` : "รูป")
      : msg.type === "video" ? "วิดีโอ" : msg.type === "audio" ? "เสียง" : "";

  const chatName = await groupNameOf(chatType, chatId, token);
  const who = await displayNameOf(src.userId || "", chatType, chatId, token);

  const rec = {
    ts: ms, day: fmtDay(ms),
    chatType, chatId, chatName,
    userId: src.userId || "", who,
    msgType: mType, typeTh: TYPE_TH[mType] || mType,
    text, fileName,
    tag: text ? autoTag(text) : (fileName ? "📎 ส่งไฟล์" : ""),
    refs: refsIn(text),
    imageSetId: (msg.imageSet && msg.imageSet.id) || "",
    sheetOk: false,                     // 🏳 ยังไม่ได้ลงชีต — ลงสำเร็จเมื่อไหร่ค่อยพลิกเป็น true (ดู flushSheetBacklog)
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  // กันซ้ำ: LINE ยิงซ้ำได้ตอน timeout → ใช้ messageId เป็น doc id
  const docId = msg.id ? `m_${msg.id}` : `e_${chatId}_${ms}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await db.collection(LOG_COL).doc(docId).create(rec);
  } catch (e) {
    if (e && (e.code === 6 || String(e.message || "").includes("ALREADY_EXISTS"))) return null;  // ซ้ำ = ข้าม ไม่เขียนชีตซ้ำ
    console.error("logEvent", String((e && e.message) || e));
    return null;
  }
  return { id: docId, row: rowOf(rec) };
}

// เหตุการณ์เข้า/ออกกลุ่ม — จดไว้ให้รู้ว่าเริ่มเก็บกลุ่มไหนตั้งแต่เมื่อไหร่ (ย้อนหลังก่อนหน้านี้ไม่มี)
async function logJoinLeave(ev, token) {
  const src = ev.source || {};
  const chatId = src.groupId || src.roomId || "";
  if (!chatId) return null;
  const ms = Number(ev.timestamp) || Date.now();
  const chatName = await groupNameOf(src.type || "group", chatId, token);
  const note = ev.type === "join" ? "🟢 บอทเข้ากลุ่ม — เริ่มเก็บข้อมูลตั้งแต่นี้" : "⚪ บอทออกจากกลุ่ม — หยุดเก็บ";
  const docId = `j_${chatId}_${ms}`;
  const rec = {
    ts: ms, day: fmtDay(ms), chatType: src.type || "group", chatId, chatName,
    userId: "", who: "ระบบ", msgType: ev.type, typeTh: "ระบบ",
    text: note, fileName: "", tag: "⚙️ ระบบ", refs: [],
    sheetOk: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  };
  try {
    await db.collection(LOG_COL).doc(docId).create(rec);
  } catch (e) { return null; }
  return { id: docId, row: rowOf(rec) };
}

// ═══════════ 📧 อีเมลฝ่ายขาย (hongta.sales) — เก็บถาวรลง「บันทึกเดียวกับแชท」═══════════
//   ที่มา: ระบบมีทางรับเมลอยู่แล้ว = `mailIngest` (functions/index.js) รับจาก Google Apps Script
//   **แต่ของเดิมไม่ได้「เก็บ」เมล** — มันแค่เอาเมลที่ยัง*ไม่อ่าน*มาทำใบเตือนงาน (`mailTracking`)
//   พอมีคนเปิดอ่านใน Gmail แถวนั้นถูกปิดอัตโนมัติ ⇒ **ย้อนดูไม่ได้ ถามไม่ได้ ไม่เหลืออะไรเลย**
//   ⇒ ตรงนี้คือที่เก็บถาวร + เป็นตาให้「ลูมิ เซลส์」อ่านเมลได้เหมือนที่อ่านแชทกลุ่ม
//
//   ⭐ ทำไมยัดลง `lumiChatLog` คอลเลกชันเดิม ไม่สร้างคอลเลกชัน/แท็บใหม่:
//     ① ชีต · ธง `sheetOk` · ตามเก็บแถวตกหล่น · ลบของเก่าตาม `keepDays` · ถาม-ตอบ
//        **ได้ใช้ของเดิมทั้งชุดทันที** ไม่ต้องเขียนซ้ำอีกรอบ (และไม่มีทางหลุดซิงก์กัน)
//     ② **Sheets API สร้างแท็บใหม่เองไม่ได้** — แยกแท็บ = ต้องรอคนไปสร้างก่อน ไม่งั้นเขียนไม่ลง
//        (บทเรียนเดียวกับตอนตัดสินใจไม่แยกแท็บตามกลุ่ม) · จะดูเฉพาะเมล กรองคอลัมน์「กลุ่ม」เอา
//   🔇 ไม่ส่งอะไรกลับไลน์/กลับเมล — จดอย่างเดียว · ห่อ try/catch ทั้งก้อน พังห้ามลามไป mailIngest เดิม
const MAIL_CHAT_NAME = "📧 เมลฝ่ายขาย";
const MAIL_SELF_DEFAULT = ["hongta.sales@gmail.com"];

// "คุณเอ <a@b.com>" → { name:"คุณเอ", addr:"a@b.com" } · ไม่มีชื่อ = ใช้ชื่อหน้า @
function parseAddr(s) {
  const raw = String(s || "").trim();
  const m = raw.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  const addr = String(m ? m[2] : raw).trim().toLowerCase();
  let name = String(m ? m[1] : "").trim().replace(/^["']+|["']+$/g, "");
  if (!name) name = addr.split("@")[0] || addr;
  return { name, addr };
}

// ✂️ ตัด「ข้อความเดิมที่ถูกลากกลับมาด้วย」ของเมลตอบกลับ — ไม่ตัด เธรดยาว ๆ จะกินโควตาและกลบเนื้อความจริง
function stripQuoted(s) {
  let t = String(s || "").replace(/\r\n?/g, "\n");
  const cuts = [
    /\n[^\n]{0,150}(wrote|เขียนว่า|写道|已写道)\s*:\s*\n/i,
    /\n-{2,}\s*(Original Message|Forwarded message|ข้อความต้นฉบับ|原始邮件)/i,
    /\nFrom:[^\n]+\n(Sent|Date):/i,
    /\n_{10,}\n/,
  ];
  for (const re of cuts) {
    const m = t.match(re);
    if (m && m.index > 0) t = t.slice(0, m.index);   // เจอตั้งแต่ตัวแรก = ทั้งฉบับเป็นของเก่า ⇒ ไม่ตัด
  }
  t = t.split("\n").filter((ln) => !/^\s*>/.test(ln)).join("\n");
  return t.replace(/\n{3,}/g, "\n\n").trim();
}

// วันเวลาของเมล — GAS ส่ง ISO มา · อ่านไม่ออก/เพี้ยนไปอนาคต = ใช้เวลาปัจจุบันแทน (ดีกว่าตกหล่น)
function mailTime(v) {
  const ms = Date.parse(String(v || ""));
  if (!ms || Number.isNaN(ms)) return Date.now();
  if (ms > Date.now() + 86400000 || ms < 946684800000) return Date.now();   // < ปี 2000 หรือล่วงหน้า > 1 วัน
  return ms;
}

// ═══ 🏢 จับคู่「อีเมลผู้ส่ง → ชื่อลูกค้าในระบบ」═══
//   ทำไมต้องมี: คำถามจริงของเจ้าของคือ「ลูกค้า**เจ้าไหน**ส่งเมลมาวันนี้」
//   ถ้าไม่จับคู่ บอทจะตอบได้แค่「คุณนก <nok@pt.co.th>」ซึ่งไม่ใช่คำตอบที่เธอถาม
//   ⭐ ฐานลูกค้ามีช่องอีเมลอยู่แล้ว (`customers.email` หลายอันคั่นด้วยขึ้นบรรทัด) — ใช้ของเดิม ไม่สร้างตารางใหม่
//   💰 ประหยัดโควตาอ่าน: แคช 6 ชม./อินสแตนซ์ + ดึงเฉพาะลูกค้าที่มีอีเมล (ไม่ได้ก็ค่อยดึงทั้งหมด)
const FREE_MAIL_DOMAINS = new Set(["gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "yahoo.co.th",
  "live.com", "icloud.com", "msn.com", "hotmail.co.th", "windowslive.com", "qq.com", "163.com"]);
// ═══ 🏢 ชื่อบริษัทจาก「โดเมนอีเมลองค์กร」— ใช้เมื่อจับคู่ใบลูกค้าไม่ได้ ═══
//   เจ้าของสั่ง 2026-08-18:「phaphatsorn_s@haier.co.th ก็คือลูกค้า haier — บริษัทใหญ่มีเมลองค์กรอยู่แล้ว」
//   ⚠️ **ไม่ใช่การเดาชื่อลูกค้า** — ค่านี้ไม่ถูกเขียนลงช่อง `customer` (ช่องนั้นสงวนไว้ให้ของที่ตรงกับใบลูกค้าจริง)
//      แต่เก็บแยกเป็น `org` + ขึ้นบรรทัด「บริษัท(จากโดเมน)」ให้ชัดว่ามาจากโดเมน ไม่ได้มาจากฐานข้อมูล
//      ⇒ ถามว่า「haier ส่งอะไรมาบ้าง」ตอบได้ทันที โดยไม่ต้องรอกรอกอีเมลในใบลูกค้าให้ครบก่อน
//   🚫 โดเมนฟรี (gmail/hotmail) ใช้ไม่ได้อยู่แล้ว · โดเมนระบบ/ธนาคาร/ผู้ให้บริการ ตัดออกด้วย
//      ไม่งั้น「ธนาคารกรุงศรี」「google」จะโผล่ปนกับลูกค้าจริงเวลาถาม
const NON_ORG_DOMAINS = new Set([
  "google.com", "googlemail.com", "accounts.google.com", "gmail.google.com", "docs.google.com",
  "krungsri.com", "citi.com", "scb.co.th", "kasikornbank.com", "bangkokbank.com", "ktb.co.th",
  "line.me", "facebookmail.com", "microsoft.com", "office365.com", "outlook.office365.com",
]);
// ส่วนท้ายที่เป็น「ประเภทโดเมน/ประเทศ」 ไม่ใช่ชื่อบริษัท — ตัดทิ้งจากท้ายไปเรื่อย ๆ
const DOMAIN_TAIL = new Set(["com", "net", "org", "co", "th", "asia", "biz", "info", "edu", "gov", "ac", "or", "in",
  "io", "jp", "cn", "sg", "hk", "my", "vn", "id", "tw", "kr", "us", "uk", "au", "de", "fr", "nl", "email"]);
// "phaphatsorn_s@haier.co.th" → "haier" · "x@mail.minorfood-gbs.net" → "minorfood" (ผ่าน ORG_ALIAS) · ฟรี/ระบบ → ""
// ชื่อโดเมนบางเจ้ามีตัวห้อยที่ไม่ใช่ชื่อบริษัท — เจ้าของบอกเองว่าอันไหนคืออะไร (ไม่เดา ใส่มือ)
const ORG_ALIAS = { "minorfood-gbs": "minorfood" };   // owner 2026-08-18
function orgOfDomain(addr) {
  const dom = String(addr || "").trim().toLowerCase().split("@")[1] || "";
  if (!dom || FREE_MAIL_DOMAINS.has(dom) || NON_ORG_DOMAINS.has(dom)) return "";
  const parts = dom.split(".").filter(Boolean);
  while (parts.length > 1 && DOMAIN_TAIL.has(parts[parts.length - 1])) parts.pop();   // ตัด .co.th / .com ทิ้ง
  const label = parts[parts.length - 1] || "";                                        // เหลือหลายชั้น = เอาชั้นท้ายสุด (ตัด mail. / mx. ออกไปเอง)
  if (!label || label.length < 2 || /^\d+$/.test(label)) return "";   // กันเลข IP / ชื่อสั้นจนไม่มีความหมาย
  return ORG_ALIAS[label] || label;
}

let _custIdx = null, _custIdxAt = 0;
async function custIndex() {
  if (_custIdx && Date.now() - _custIdxAt < 6 * 3600000) return _custIdx;
  const byAddr = new Map();          // อีเมลเป๊ะ ๆ → "ชื่อลูกค้า สาขา"
  const domHit = new Map();          // โดเมน → Set(ชื่อลูกค้า) · ถ้าเจ้าเดียวค่อยใช้ได้
  try {
    let snap = null;
    try { snap = await db.collection("customers").where("email", "!=", "").get(); }
    catch (e) { snap = await db.collection("customers").get(); }   // ไม่มี index ก็ถอยไปดึงทั้งหมด
    snap.docs.forEach((d) => {
      const c = d.data() || {};
      const name = String(c.customerName || "").trim();
      if (!name) return;
      const label = [name, String(c.branch || "").trim()].filter(Boolean).join(" ");
      String(c.email || "").split(/[\n,;]+/).forEach((raw) => {
        const addr = String(raw || "").trim().toLowerCase();
        if (!addr.includes("@")) return;
        if (!byAddr.has(addr)) byAddr.set(addr, label);
        const dom = addr.split("@")[1] || "";
        if (!dom || FREE_MAIL_DOMAINS.has(dom)) return;            // gmail ฯลฯ ใช้เดาไม่ได้ ทุกคนใช้เหมือนกัน
        if (!domHit.has(dom)) domHit.set(dom, new Set());
        domHit.get(dom).add(name);
      });
    });
  } catch (e) { console.error("custIndex", String((e && e.message) || e)); }
  const byDomain = new Map();
  domHit.forEach((names, dom) => { if (names.size === 1) byDomain.set(dom, [...names][0]); });   // โดเมนที่มีลูกค้าเจ้าเดียวเท่านั้น
  _custIdx = { byAddr, byDomain, size: byAddr.size };
  _custIdxAt = Date.now();
  console.log(`logbot mail: ดัชนีลูกค้า ${byAddr.size} อีเมล · ${byDomain.size} โดเมน`);
  return _custIdx;
}
// 🚫 ไม่เจอ = คืน "" แล้วปล่อยให้บอทตอบเป็นอีเมลผู้ส่งไป **ห้ามเดาชื่อลูกค้าเอง**
function customerOf(addr, idx) {
  const a = String(addr || "").trim().toLowerCase();
  if (!a || !idx) return "";
  return idx.byAddr.get(a) || idx.byDomain.get(a.split("@")[1] || "") || "";
}

// ═══ 📮 เมลตีกลับ / 🤖 เมลอัตโนมัติ ═══
//   ที่มา 2026-08-18: พอเริ่มเก็บเมลจริง 149 ฉบับ พบว่า **47 ฉบับ (32%) เป็นเมลระบบ**
//   (mailer-daemon 23 · google account 24) ⇒ ถาม「วันนี้ลูกค้าส่งอะไรมา」แล้วขยะกลบของจริง + กินโควตา AI
//   ⭐ **ไม่ทิ้ง** — เมลตีกลับคือของมีค่าที่สุด (ใช้ไล่ได้ว่าประกาศ/ใบวางบิลส่งไม่ถึงใคร)
//      แค่ติดป้ายให้กรองในชีตได้ + สอน AI ให้ข้ามตอนสรุปเรื่องลูกค้า
const TAG_BOUNCE = "📮 ตีกลับ", TAG_SYSTEM = "🤖 ระบบ";
const RE_BOUNCE_SUBJ = /delivery status notification|undeliverable|mail delivery (failed|subsystem)|returned mail|delivery has failed|ส่งไม่สำเร็จ|ตีกลับ/i;
const RE_AUTO_USER = /^(no-?reply|noreply|do-?not-?reply|donotreply|notification|notifications|alert|alerts|automated|mailer|postmaster|mailer-daemon)([._-]|\b)/i;
// ดึง「ปลายทางที่ส่งไม่ถึง + เพราะอะไร」ออกจากเนื้อเมลตีกลับ
function bounceInfo(body) {
  const t = String(body || "");
  const m = t.match(/Final-Recipient:\s*rfc822;\s*([^\s<>]+@[^\s<>]+)/i)
    || t.match(/Your message to\s+([^\s<>]+@[^\s<>]+)\s+couldn/i)
    || t.match(/delivering your message to\s+([^\s<>]+@[^\s<>]+?)[.\s]/i);
  const addr = m ? String(m[1]).trim().replace(/[.,;]+$/, "").toLowerCase() : "";
  const lo = t.toLowerCase();
  let why = "";
  if (/address not found|does not exist|user unknown|\b5\.1\.1\b|\b5\.4\.1\b|\b5\.1\.3\b/.test(lo)) why = "ไม่มีอีเมลนี้แล้ว";
  else if (/only accepts messages from people in its organization/.test(lo)) why = "กลุ่มปลายทางรับเฉพาะคนในองค์กร";
  else if (/\b5\.2\.1\b|mailbox (is )?(disabled|full)|over quota/.test(lo)) why = "กล่องปลายทางถูกปิด/เต็ม";
  else if (/did not accept our requests to connect|timed out/.test(lo)) why = "โดเมน/เซิร์ฟเวอร์ปลายทางไม่ตอบ";
  else if (/blocked|spam|policy/.test(lo)) why = "ปลายทางบล็อก";
  return { addr, why };
}
// "" = เมลปกติ · "bounce" = ตีกลับ · "system" = อัตโนมัติ (ไม่ใช่คนพิมพ์)
function mailKind(fromAddr, subject, body) {
  const a = String(fromAddr || "").toLowerCase();
  const user = a.split("@")[0] || "", dom = a.split("@")[1] || "";
  if (/^(mailer-daemon|postmaster)\b/.test(user) || RE_BOUNCE_SUBJ.test(String(subject || ""))) return "bounce";
  if (RE_BOUNCE_SUBJ.test(String(body || "").slice(0, 200))) return "bounce";
  if (RE_AUTO_USER.test(user) || NON_ORG_DOMAINS.has(dom)) return "system";
  return "";
}

// เมล 1 ฉบับ → ระเบียนหน้าตาเดียวกับแชท 1 บรรทัด (ใช้ rowOf/ชีต/ถาม-ตอบ ตัวเดิมได้เลย)
function mailRecOf(m, mailbox, c, idx) {
  if (!m) return null;
  const self = (Array.isArray(c && c.mailSelf) ? c.mailSelf : MAIL_SELF_DEFAULT)
    .map((x) => String(x || "").trim().toLowerCase()).filter(Boolean);
  const from = parseAddr(m.from);
  const to = String(m.to || "").replace(/\s+/g, " ").trim();
  const subject = String(m.subject || "").replace(/\s+/g, " ").trim();
  const body = stripQuoted(m.bodyText || m.body || m.snippet || "");
  if (!subject && !body) return null;                    // ไม่มีอะไรให้เก็บ
  const ms = mailTime(m.date);
  const fromCust = customerOf(from.addr, idx);
  // ขาเข้า/ขาออก: เชื่อ GAS ก่อน (มันรู้ว่าเมลอยู่กล่องไหน) ไม่มีค่อยเดาจากผู้ส่ง
  let out = m.direction ? String(m.direction) === "out" : self.some((a) => a && from.addr === a);
  // 🛡 ผู้ส่งเป็นอีเมลของเราเอง = ขาออกเสมอ ไม่ว่า GAS จะป้ายมาว่าอะไร (เราส่งเองแท้ ๆ ป้ายเป็นขาเข้าไม่ได้)
  if (!out && self.includes(from.addr)) out = true;
  // 🛡 กันป้ายผิด: ผู้ส่งเป็น**อีเมลลูกค้าในฐานข้อมูล** = เมลเข้าแน่นอน (เราส่งจากอีเมลลูกค้าไม่ได้)
  //    ⇒ ต่อให้ฝั่ง GAS ป้ายมาผิดก็แก้กลับให้ถูก · เคสจริงที่กันไว้: สคริปต์ใช้ `Session.getActiveUser()`
  //    ซึ่งคืนค่า**ว่าง**เวลารันจากทริกเกอร์ แล้ว `indexOf("")` = 0 ⇒ เมลทุกฉบับกลายเป็น「ส่งออก」
  if (out && fromCust && !self.includes(from.addr)) out = false;
  const box = String(mailbox || "sales");

  const files = (Array.isArray(m.attachments) ? m.attachments : [])
    .map((a) => String((a && a.name) || a || "").trim()).filter(Boolean).slice(0, 10);

  // 🏢 ขาเข้าเทียบจากผู้ส่ง · ขาออกเทียบจากผู้รับ (เมลที่เราส่งไป「ลูกค้าเจ้าไหน」ก็ต้องรู้เหมือนกัน)
  const customer = out ? (to.split(/[,;]/).map((x) => customerOf(parseAddr(x).addr, idx)).find(Boolean) || "")
    : fromCust;

  // 🏢 จับกับใบลูกค้าไม่ได้ → ใช้ชื่อบริษัทจากโดเมนองค์กรแทน (ดู orgOfDomain ด้านบน)
  //    ขาออกไล่จากผู้รับทีละคน เอาคนแรกที่ได้ชื่อบริษัท (คนแรกอาจเป็น cc ภายใน/โดเมนฟรี)
  const org = customer ? ""
    : (out ? (to.split(/[,;]/).map((x) => orgOfDomain(parseAddr(x).addr)).find(Boolean) || "")
      : orgOfDomain(from.addr));

  // 📮🤖 เมลตีกลับ / เมลอัตโนมัติ — ติดป้ายให้กรองได้ + ดึง「ส่งไม่ถึงใคร เพราะอะไร」ขึ้นมาไว้บรรทัดแรก
  //    (เนื้อเมลตีกลับยาวมาก ถ้าไม่ดึงขึ้นมา จะโดนตัดที่ 700 ตัวอักษรตอนส่งให้ AI แล้วตอบไม่ได้)
  const kind = mailKind(from.addr, subject, body);
  const bnc = kind === "bounce" ? bounceInfo(subject + " " + (m.bodyText || m.body || "")) : { addr: "", why: "" };
  // เมลตีกลับ: ใช้บริษัทของ**ปลายทางที่ส่งไม่ถึง** (ผู้ส่งคือ mailer-daemon ไม่มีความหมาย)
  const orgFinal = org || (bnc.addr ? orgOfDomain(bnc.addr) : "");

  const text = [
    bnc.addr ? `ส่งไม่ถึง: ${bnc.addr}${bnc.why ? ` (${bnc.why})` : ""}` : "",
    customer ? `ลูกค้า: ${customer}` : (orgFinal ? `บริษัท(จากโดเมน): ${orgFinal}` : ""),
    `หัวข้อ: ${subject || "(ไม่มีหัวข้อ)"}`,
    out ? (to ? `ถึง ${to}` : "") : (from.addr ? `จาก ${from.addr}` : ""),
    body,
  ].filter(Boolean).join("\n").slice(0, 3000);

  const tagRaw = autoTag(`${subject} ${body}`);
  const rec = {
    ts: ms, day: fmtDay(ms),
    chatType: "mail",
    chatId: `mail:${box}`,
    chatName: box === "sales" ? MAIL_CHAT_NAME : `📧 เมล ${box}`,
    userId: "", who: from.name,
    msgType: "mail", typeTh: out ? "อีเมลส่งออก" : "อีเมลเข้า",
    text, fileName: files.join(", "),
    tag: kind === "bounce" ? TAG_BOUNCE : kind === "system" ? TAG_SYSTEM
      : (!tagRaw || tagRaw === "💬 ทั่วไป" ? "📧 อีเมล" : tagRaw),
    refs: refsIn(`${subject} ${body}`),
    mailFrom: from.addr, mailTo: to.slice(0, 300), mailSubject: subject.slice(0, 300), customer, org: orgFinal,
    mailKind: kind, bounceTo: bnc.addr, bounceWhy: bnc.why,
    threadId: String(m.threadId || ""),
    sheetOk: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  };
  // กันซ้ำ: GAS ส่งช่วงเวลาทับกันทุกรอบตั้งใจ (กันตกหล่น) ⇒ ต้องกันซ้ำที่ id ของเมล
  const gid = String((m.gmailId || m.id) || "").trim();
  const docId = gid ? `g_${gid.replace(/[^A-Za-z0-9_-]/g, "")}`
    : `x_${ms}_${crypto.createHash("sha1").update(`${from.addr}|${subject}`).digest("hex").slice(0, 12)}`;
  return { id: docId, rec };
}

// 📥 ทางเข้าจาก mailIngest — คืนจำนวนเมล**ใหม่**ที่เพิ่งเก็บได้ (ที่เคยเก็บแล้วไม่นับ ไม่เขียนชีตซ้ำ)
exports.archiveMail = async function (list, mailbox) {
  try {
    const arr = (Array.isArray(list) ? list : []).slice(0, 200);
    if (!arr.length) return 0;
    const c = await cfg();
    // 🔌 ปิดเก็บอีเมลเป็นค่าตั้งต้น (อั้ง 2026-09-08: ไม่มีคนใช้ + เปลืองโทเคน)
    //    ใส่ lumiSettings/logbot.mailLog = true = กลับมาเก็บลงบันทึกได้ทันทีไม่ต้อง deploy
    //    ⚠️ แต่รายงาน 9 โมง + ถาม-ตอบ ถูกตัดให้ดูเฉพาะไลน์แล้ว ⇒ ถ้าจะเอาเมลกลับเข้ารายงานด้วย ต้องแก้โค้ดคืน
    if (c.mailLog !== true) return 0;
    const idx = await custIndex();                // 🏢 ดัชนีลูกค้า (แคช 6 ชม. · พังก็ได้ดัชนีเปล่า ไม่ล้ม)
    const items = [];
    for (const m of arr) {
      try {
        const it = mailRecOf(m, mailbox, c, idx);
        if (!it) continue;
        try {
          await db.collection(LOG_COL).doc(it.id).create(it.rec);
        } catch (e) {
          if (e && (e.code === 6 || String((e && e.message) || "").includes("ALREADY_EXISTS"))) continue;   // เก็บไปแล้ว
          throw e;
        }
        items.push({ id: it.id, row: rowOf(it.rec) });
      } catch (e) { console.error("archiveMail item", String((e && e.message) || e)); }
    }
    await appendAndMark(items, c);
    await flushSheetBacklog(c);                   // 🧯 มีแถวเก่าตกค้างก็ตามเก็บให้ครบ
    if (items.length) console.log(`logbot mail: เก็บอีเมลใหม่ ${items.length} ฉบับ (${mailbox || "sales"})`);
    return items.length;
  } catch (e) { console.error("archiveMail", String((e && e.message) || e)); return 0; }
};

// ═══════════ 📄→🏳 ลงชีตแล้วปักธง + ตามเก็บแถวที่ตกหล่น ═══════════
//   ปัญหาที่แก้: เดิมถ้า `sheetAppend` พลาด (เน็ตสะดุด / Sheets API ล่มชั่วคราว) แถวนั้น**หายจากชีตถาวร**
//   เพราะ LINE ยิงซ้ำมาก็โดนกันซ้ำด้วย messageId ไปแล้ว ⇒ ไม่มีใครลองใหม่ให้
//   ท่าแก้: ทุกระเบียนติดธง `sheetOk` · ลงชีตสำเร็จค่อยพลิกเป็น true · แถวที่ธงยัง false ให้รอบต่อ ๆ ไปตามไปเติม
//   ⇒ ได้ทั้ง **ไม่ซ้ำ** (พลิกธงแล้วไม่ถูกหยิบอีก) และ **ครบ** (พลาดกี่ครั้งก็ตามเก็บจนได้)
//   ⚠️ ลำดับสำคัญ: **ลงชีตก่อน แล้วค่อยพลิกธง** — ถ้าพลิกก่อนแล้วชีตพลาด แถวนั้นจะหายถาวร (แย่กว่าซ้ำ)

async function markSheeted(ids) {
  if (!ids.length) return;
  // ลองซ้ำได้ 2 ครั้ง — ถ้าพลิกธงไม่สำเร็จ รอบหน้าจะเติมซ้ำ (แถวเดียวกันโผล่ 2 หน) จึงพยายามให้สำเร็จ
  for (let i = 0; i < 2; i++) {
    try {
      const b = db.batch();
      // ใช้ set(merge) ไม่ใช่ update() — `update` จะล้มทั้งชุดถ้ามีสักแถวที่โดนลบไปแล้ว
      // ⇒ ธงไม่ถูกพลิก ⇒ รอบหน้าเติมซ้ำ = แถวซ้ำในชีต · set(merge) ไม่มีทางล้มด้วยเหตุนี้
      ids.forEach((id) => b.set(db.collection(LOG_COL).doc(id), { sheetOk: true }, { merge: true }));
      await b.commit();
      return;
    } catch (e) {
      if (i) console.error("markSheeted", String((e && e.message) || e));
    }
  }
}

// items = [{ id, row }] — ลงชีตทั้งชุด สำเร็จค่อยปักธง · ล้มเหลว = ปล่อยธง false ไว้ เดี๋ยว flush มาเก็บเอง
async function appendAndMark(items, c) {
  const list = (items || []).filter(Boolean);
  if (!list.length) return;
  const ok = await sheetAppend(list.map((x) => x.row), c);
  if (ok) await markSheeted(list.map((x) => x.id));
}

// 🧯 ตามเก็บแถวที่ยังไม่ขึ้นชีต — เกาะไปกับ webhook ที่มีทราฟฟิกอยู่แล้ว **ไม่ใช้ Cloud Scheduler**
//   · จำกัด 200 แถว/รอบ + ทุก 5 นาที ⇒ ไม่ถ่วงเวลาที่บอทตอบ
//   · ล็อกด้วย transaction กันหลายอินสแตนซ์เติมชุดเดียวกันพร้อมกัน (= กันแถวซ้ำในชีต)
//   · ไม่ใช้ orderBy ในคิวรี **ตั้งใจ** — จะได้ไม่ต้องสร้าง composite index (index ไม่มี = คิวรีพัง)
//     เรียงตามเวลาในหน่วยความจำแทน ได้ผลเหมือนกันเพราะหยิบทีละ 200 แถว
//   · ระเบียนเก่าก่อนฟีเจอร์นี้ไม่มีฟิลด์ `sheetOk` ⇒ คิวรีไม่หยิบมา (ถูกแล้ว มันลงชีตไปแล้ว)
let _flushAt = 0;
async function flushSheetBacklog(c) {
  if (!sheetIdOf(c)) return;                          // ยังไม่ได้วางลิงก์ชีต = ไม่มีอะไรให้เติม
  if (Date.now() - _flushAt < 300000) return;         // กันยิงซ้ำในอินสแตนซ์เดิม (5 นาที)
  _flushAt = Date.now();
  const ref = db.collection("lumiSettings").doc("logbotState");
  try {
    const mine = await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const last = (s.exists && Number(s.data().lastFlushAt)) || 0;
      if (Date.now() - last < 300000) return false;
      tx.set(ref, { lastFlushAt: Date.now() }, { merge: true });
      return true;
    });
    if (!mine) return;
    const snap = await db.collection(LOG_COL).where("sheetOk", "==", false).limit(200).get();
    if (snap.empty) return;
    const items = snap.docs
      .map((d) => ({ id: d.id, ts: Number(d.data().ts) || 0, row: rowOf(d.data()) }))
      .sort((a, b) => a.ts - b.ts);
    const ok = await sheetAppend(items.map((x) => x.row), c);
    if (!ok) return;                                   // ยังลงไม่ได้ = ปล่อยไว้ รอบหน้าลองใหม่
    await markSheeted(items.map((x) => x.id));
    console.log(`logbot flush: เติมแถวที่ตกหล่นลงชีต ${items.length} แถว`);
  } catch (e) { console.error("flushSheetBacklog", String((e && e.message) || e)); }
}

// ═══════════ 🤝 เก็บ log แทน Lumi ACC ในกลุ่มที่ Lumi ACC อยู่ ═══════════
//   ทำไมต้องมี: LINE บังคับว่า **1 กลุ่ม มี Official Account ได้แค่ตัวเดียว**
//   ⇒ กลุ่มไหนมี Lumi ACC อยู่แล้ว เชิญ Lumi Sales เข้าไม่ได้เลย (คำเชิญค้าง「กำลังเชิญ」ตลอด ไม่มี error)
//   ⇒ เจ้าของสั่ง 2026-08-12: กลุ่มที่มี Lumi ACC ให้ Lumi ACC อยู่ต่อ แล้ว**จดเอง**เหมือน Lumi Sales
//      (แยกกลุ่มใช้งาน: กลุ่มไหนมี Acc ก็ใช้ Acc · กลุ่มที่ไม่มี Acc ค่อยเชิญ Lumi Sales เข้าไป)
//   ⇒ ลงที่เดียวกันทั้งหมด: Firestore `lumiChatLog` + ชีตเดิม ⇒ ถามผ่าน「ลูมิ เซลส์」ได้เหมือนเดิม
//
//   ⚠️ `token` ต้องเป็น **channel token ของ Lumi ACC** เพราะตัวที่อยู่ในกลุ่มคือ Lumi ACC
//      ถ้าส่ง token ของ Lumi Sales มา จะถามชื่อกลุ่ม/ชื่อคนไม่ได้ (LINE ตอบ 404 → ได้แถวที่ไม่มีชื่อ)
//   🔇 ฟังก์ชันนี้ **ไม่ส่งอะไรกลับเข้าไลน์เลย** ไม่ว่ากรณีใด — จดอย่างเดียว
//   🛡 ห่อ try/catch ทั้งก้อน: log พังห้ามลามไปทำ Lumi ACC ตอบไม่ได้
//   🧹 ไม่เรียก maybePurge ที่นี่ตั้งใจ — เส้นทางนี้ต้องเร็ว (Lumi ACC ต้องตอบทันที) ปล่อยให้ webhook
//      ของ Lumi Sales เก็บกวาดตามเดิม (มันยังรับแชทส่วนตัวอยู่ ยังไงก็ได้ทำงานชั่วโมงละครั้ง)
exports.logFromAcc = async function (events, token) {
  try {
    const list = Array.isArray(events) ? events : [];
    if (!list.length || !token) return;
    const c = await cfg();
    if (c.enabled === false) return;        // ปิดทั้งระบบเก็บ log
    if (c.accLog === false) return;         // ปิดเฉพาะฝั่ง Lumi ACC (ไม่ตั้ง = เปิด)
    const items = [];
    for (const ev of list) {
      try {
        // 💬 แชทส่วนตัวกับ Lumi ACC = คนคุยกับผู้ช่วยเรื่องใบงาน ไม่ใช่บทสนทนาขาย ⇒ ไม่เก็บ
        const st = (ev.source && ev.source.type) || "";
        if (st !== "group" && st !== "room") continue;
        let it = null;
        if (ev.type === "join" || ev.type === "leave") it = await logJoinLeave(ev, token);
        else if (ev.type === "message") it = await logEvent(ev, c, token);
        if (it) items.push(it);
      } catch (e) { console.error("logFromAcc event", String((e && e.message) || e)); }
    }
    await appendAndMark(items, c);
    await flushSheetBacklog(c);   // 🧯 มีแถวเก่าตกค้างก็เก็บให้ครบ (5 นาที/ครั้ง ปกติจบใน query เดียว)
  } catch (e) { console.error("logFromAcc", String((e && e.message) || e)); }
};

// ═══════════ 🧹 ลบข้อมูลเก่าใน Firestore อัตโนมัติ (Google Sheet ยังเก็บครบตลอดไป) ═══════════
//   เกาะไปกับ webhook ที่มีทราฟฟิกอยู่แล้ว **ไม่ใช้ Cloud Scheduler** → ไม่ต้องเปิด API เพิ่ม ไม่เสี่ยง deploy ล้ม
//   ล็อกด้วย transaction กันหลายอินสแตนซ์ลบพร้อมกัน · ลบทีละ 400 แถว ไม่ให้ request ยาวจน LINE timeout
let _purgeAt = 0;
async function maybePurge(c) {
  const days = Number(c.keepDays);
  const keep = days > 0 ? days : 180;                 // ไม่ตั้งค่า = 6 เดือน
  if (Date.now() - _purgeAt < 3600000) return;        // กันยิงซ้ำในอินสแตนซ์เดิม
  _purgeAt = Date.now();
  const ref = db.collection("lumiSettings").doc("logbotState");
  try {
    const mine = await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const last = (s.exists && Number(s.data().lastPurgeAt)) || 0;
      if (Date.now() - last < 3600000) return false;
      tx.set(ref, { lastPurgeAt: Date.now() }, { merge: true });
      return true;
    });
    if (!mine) return;
    const cutoff = Date.now() - keep * 86400000;
    const snap = await db.collection(LOG_COL).where("ts", "<", cutoff).limit(400).get();
    if (snap.empty) return;
    const b = db.batch();
    snap.docs.forEach((d) => b.delete(d.ref));
    await b.commit();
    console.log(`logbot purge: ลบ ${snap.size} แถวที่เก่ากว่า ${keep} วัน (ชีตยังเก็บครบ)`);
  } catch (e) { console.error("purge", String((e && e.message) || e)); }
}

// ═══════════ 🔑 สิทธิ์ 2 ชั้น — กดจากในไลน์ได้เลย ไม่ต้องเข้า Firebase ═══════════
//   👑 เจ้าของ (คุณเจสซี่)  → ฝังในโค้ด **ถอดไม่ได้** กันเจ้าของถูกล็อกออกจากระบบตัวเอง
//                             (แพตเทิร์นเดียวกับ OWNER_UIDS ของ Lumi ACC) · แต่งตั้ง/ถอดแอดมินผู้ช่วยได้คนเดียว
//   🛡 แอดมินผู้ช่วย        → คุณเจสซี่กดแต่งตั้ง · เปิด/ปิดสิทธิ์ถามแทนเธอได้ **แต่ตั้งแอดมินต่อไม่ได้**
//   👥 คนที่ถามข้อมูลได้     → แอดมินกดเปิดให้
const OWNER_UID = "Ufe1724e6ad663f0f05009fe051b00955";   // คุณเจสซี่
const isOwner = (uid) => !!uid && uid === OWNER_UID;
const _arr = (v) => (Array.isArray(v) ? v : []).map((x) => String(x || "").trim()).filter(Boolean);
function isAdmin(uid, c) { return !!uid && (isOwner(uid) || _arr(c.adminUserIds).includes(uid)); }
function canAsk(uid, c) { return !!uid && (isAdmin(uid, c) || _arr(c.askUserIds).includes(uid)); }

// รายชื่อคนที่บอทเคยเห็น (พูดในกลุ่ม หรือเคยทักส่วนตัว) + คนที่มีสิทธิ์อยู่แล้ว
async function knownPeople(filter) {
  const out = new Map();
  try {
    const snap = await db.collection("lumiLogNames").orderBy("name").limit(300).get();
    snap.docs.forEach((d) => out.set(d.id, (d.data() && d.data().name) || d.id.slice(0, 8)));
  } catch (e) { console.error("knownPeople", String(e && e.message)); }
  const c = await cfg();
  [...(_arr(c.adminUserIds)), ...(_arr(c.askUserIds)), OWNER_UID].forEach((u) => { if (!out.has(u)) out.set(u, "(ยังไม่รู้ชื่อ) " + u.slice(0, 8)); });
  let rows = [...out.entries()].map(([uid, name]) => ({ uid, name }));
  const f = String(filter || "").trim().toLowerCase();
  if (f) rows = rows.filter((r) => r.name.toLowerCase().includes(f));
  rows.sort((a, b) => (isOwner(b.uid) ? 1 : 0) - (isOwner(a.uid) ? 1 : 0) || a.name.localeCompare(b.name, "th"));
  return rows;
}

const PAGE = 8;
function pbtn(label, data, primary) {
  // ไม่ใส่ displayText → กดแล้วไม่มีข้อความโผล่ในแชท (การ์ดใหม่เด้งมาแทนอย่างเดียว สะอาดกว่า)
  return { type: "button", style: primary ? "primary" : "secondary", height: "sm", flex: 4, adjustMode: "shrink-to-fit", action: { type: "postback", label, data } };
}
function permCard(rows, c, viewerUid, page, filter) {
  const owner = isOwner(viewerUid);
  const total = rows.length;
  const start = page * PAGE;
  const slice = rows.slice(start, start + PAGE);
  const body = [
    { type: "text", text: "🔑 จัดการสิทธิ์ · ลูมิ เซลส์", weight: "bold", size: "md" },
    { type: "text", text: owner ? "👑 คุณเป็นเจ้าของ — แต่งตั้งแอดมินได้" : "🛡 คุณเป็นแอดมินผู้ช่วย — เปิด/ปิดสิทธิ์ถามได้", size: "xxs", color: "#888888", wrap: true },
    { type: "separator", margin: "md" },
  ];
  if (!slice.length) body.push({ type: "text", text: "ไม่พบชื่อที่ค้นหา 🥺", size: "sm", margin: "md" });
  for (const r of slice) {
    const you = isOwner(r.uid), adm = isAdmin(r.uid, c) && !you, ask = canAsk(r.uid, c);
    const icon = you ? "👑" : adm ? "🛡" : ask ? "✅" : "⛔";
    const btns = [];
    if (you) {
      btns.push({ type: "text", text: "ถอดไม่ได้", size: "xxs", color: "#aaaaaa", flex: 8, align: "end", gravity: "center" });
    } else {
      const u = encodeURIComponent(r.uid);
      btns.push(ask ? pbtn("ปิดสิทธิ์", `lb=revoke&u=${u}`) : pbtn("เปิดสิทธิ์", `lb=grant&u=${u}`, true));
      if (owner) btns.push(adm ? pbtn("ถอดแอดมิน", `lb=unadmin&u=${u}`) : pbtn("ตั้งแอดมิน", `lb=admin&u=${u}`));
    }
    body.push({
      type: "box", layout: "horizontal", margin: "md", spacing: "xs", alignItems: "center",
      contents: [{ type: "text", text: `${icon} ${r.name}`, size: "sm", flex: 9, wrap: true, gravity: "center" }, ...btns],
    });
  }
  const nav = [];
  const q = encodeURIComponent(filter || "");
  if (page > 0) nav.push(pbtn("◀ ก่อนหน้า", `lb=page&p=${page - 1}&q=${q}`));
  if (start + PAGE < total) nav.push(pbtn("ถัดไป ▶", `lb=page&p=${page + 1}&q=${q}`));
  const footer = [{ type: "text", text: `ทั้งหมด ${total} คน · หน้า ${page + 1}\nพิมพ์「สิทธิ์ ชื่อ」เพื่อค้นหา · คนที่ยังไม่มีชื่อ ให้เขาทักบอทส่วนตัว 1 ครั้งก่อน`, size: "xxs", color: "#888888", wrap: true }];
  if (nav.length) footer.unshift({ type: "box", layout: "horizontal", spacing: "sm", contents: nav });
  return {
    type: "flex", altText: "จัดการสิทธิ์ ลูมิ เซลส์",
    contents: { type: "bubble", size: "giga", body: { type: "box", layout: "vertical", contents: body }, footer: { type: "box", layout: "vertical", spacing: "sm", contents: footer } },
  };
}

async function showPermCard(replyToken, viewerUid, token, page, filter) {
  const c = await cfg();
  const rows = await knownPeople(filter);
  const maxPage = Math.max(0, Math.ceil(rows.length / PAGE) - 1);
  await lineReplyMsgs(replyToken, [permCard(rows, c, viewerUid, Math.min(Math.max(0, page || 0), maxPage), filter || "")], token);
}

// เขียนบันทึกว่าใครแก้สิทธิ์ให้ใครเมื่อไหร่ (ไว้ตรวจย้อนหลัง)
async function audit(byUid, action, targetUid) {
  try {
    await db.collection("lumiLogAudit").add({
      ts: Date.now(), day: fmtDay(Date.now()), byUid, action, targetUid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (e) {}
}

async function handlePermPostback(ev, token, apiKey) {
  const uid = (ev.source && ev.source.userId) || "";
  const raw = String((ev.postback && ev.postback.data) || "");
  if (!raw.startsWith("lb=")) return;
  const q = new URLSearchParams(raw);
  const act = q.get("lb") || "";
  const c = await cfg();
  if (!isAdmin(uid, c)) return;                     // ไม่ใช่แอดมิน = เงียบสนิท ไม่บอกด้วยซ้ำว่ามีเมนูนี้

  if (act === "rpt") { await handleReportPostback(ev, q, uid, token, apiKey); return; }   // 📊 การ์ดตั้งค่ารายงาน
  if (act === "page") { await showPermCard(ev.replyToken, uid, token, +(q.get("p") || 0), q.get("q") || ""); return; }

  const target = String(q.get("u") || "").trim();
  if (!target) return;
  if (isOwner(target)) { await lineReply(ev.replyToken, "👑 คุณเจสซี่เป็นเจ้าของระบบ ถอดสิทธิ์ไม่ได้ค่ะ", token); return; }
  if ((act === "admin" || act === "unadmin") && !isOwner(uid)) {
    await lineReply(ev.replyToken, "🛡 การแต่งตั้ง/ถอดแอดมิน ทำได้เฉพาะคุณเจสซี่คนเดียวค่ะ", token); return;
  }

  const ref = db.collection("lumiSettings").doc("logbot");
  const AU = admin.firestore.FieldValue.arrayUnion, AR = admin.firestore.FieldValue.arrayRemove;
  const patch =
    act === "grant" ? { askUserIds: AU(target) } :
      act === "revoke" ? { askUserIds: AR(target), adminUserIds: AR(target) } :   // ปิดสิทธิ์ถาม = ถอดแอดมินไปด้วย
        act === "admin" ? { adminUserIds: AU(target), askUserIds: AU(target) } :
          act === "unadmin" ? { adminUserIds: AR(target) } : null;
  if (!patch) return;
  try { await ref.set(patch, { merge: true }); } catch (e) { console.error("perm write", String(e && e.message)); await lineReply(ev.replyToken, "บันทึกไม่สำเร็จ ลองใหม่อีกทีนะคะ 🥺", token); return; }
  _cfgAt = 0;                                        // ล้างแคชให้มีผลทันที
  await audit(uid, act, target);

  // 📣 บอกเจ้าตัวด้วย (ถ้าเขายังไม่แอดบอทเป็นเพื่อน จะส่งไม่ได้ ไม่เป็นไร)
  const note = act === "grant" ? "🔓 คุณได้รับสิทธิ์ถามข้อมูลจาก「ลูมิ เซลส์」แล้วค่ะ ทักมาถามได้เลย เช่น「อาทิตย์นี้ลูกค้าบ่นเรื่องอะไรบ้าง」"
    : act === "admin" ? "🛡 คุณเจสซี่ตั้งให้คุณเป็นแอดมินผู้ช่วยของ「ลูมิ เซลส์」แล้วค่ะ พิมพ์「สิทธิ์」เพื่อจัดการได้เลย"
      : act === "unadmin" ? "🛡 สิทธิ์แอดมินผู้ช่วยของคุณถูกถอดแล้วค่ะ (ยังถามข้อมูลได้ตามปกติ)"
        : "🔒 สิทธิ์ถามข้อมูลของคุณถูกปิดแล้วค่ะ";
  await linePush(target, note, token);
  await showPermCard(ev.replyToken, uid, token, 0, "");
}

// ═══════════ 🔎 ถาม-ตอบ (แชทส่วนตัว เฉพาะคนในลิสต์) ═══════════
// อ่านช่วงเวลาจากคำถาม: 10/8/69 · วันนี้ · เมื่อวาน · อาทิตย์นี้ · เดือนนี้ · ไม่ระบุ = 7 วันล่าสุด
function windowOf(q) {
  const now = Date.now();
  const t = thaiParts(now);
  const todayStart = bkkMidnight(t.y, t.m, t.d);
  const m = String(q || "").match(/(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{2,4})/);
  if (m) {
    const d = +m[1], mo = +m[2];
    let y = +m[3];
    if (y < 100) y += y >= 60 ? 2500 : 2600;   // 69 → 2569
    if (y > 2400) y -= 543;                     // พ.ศ. → ค.ศ.
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      const s = bkkMidnight(y, mo, d);
      return { from: s, to: s + 86400000, label: `${p2(d)}/${p2(mo)}/${y + 543}` };
    }
  }
  const s = String(q || "");
  if (/เมื่อวาน|昨天/.test(s)) return { from: todayStart - 86400000, to: todayStart, label: "เมื่อวาน" };
  if (/วันนี้|今天/.test(s)) return { from: todayStart, to: now, label: "วันนี้" };
  if (/เดือนนี้|本月/.test(s)) return { from: bkkMidnight(t.y, t.m, 1), to: now, label: "เดือนนี้" };
  if (/อาทิตย์นี้|สัปดาห์นี้|7\s*วัน|本周/.test(s)) return { from: todayStart - 6 * 86400000, to: now, label: "7 วันล่าสุด" };
  if (/เดือนที่แล้ว|30\s*วัน/.test(s)) return { from: todayStart - 29 * 86400000, to: now, label: "30 วันล่าสุด" };
  return { from: todayStart - 6 * 86400000, to: now, label: "7 วันล่าสุด" };
}

async function fetchLogs(win) {
  const snap = await db.collection(LOG_COL)
    .where("ts", ">=", win.from).where("ts", "<", win.to)
    .orderBy("ts", "asc").limit(900).get();
  // 📧 อั้ง 2026-09-08: ตัดอีเมลออกจากบริบทที่ส่งให้ AI — ลูมิ เซลส์ ตอบจาก**ไลน์อย่างเดียว**
  return snap.docs.map((d) => d.data()).filter((r) => r.chatType !== "mail");
}
function renderLogs(rows) {
  const lines = [];
  let day = "";
  for (const r of rows) {
    if (r.day !== day) { day = r.day; lines.push(`── ${day} ──`); }
    const mail = r.chatType === "mail";
    const body = r.text || (r.fileName ? `[ส่ง${r.typeTh}: ${r.fileName}]` : `[${r.typeTh}]`);
    // 📧 เมลยาวกว่าแชทมาก — ตัดเท่ากันจะเหลือแค่หัวข้อ ตอบคำถามเรื่องเนื้อความไม่ได้
    const cap = mail ? 700 : 220;
    const att = mail && r.fileName ? ` [ไฟล์แนบ: ${r.fileName}]` : "";
    lines.push(`${fmtTime(r.ts)} [${r.chatName}] ${r.who || "ไม่ทราบชื่อ"}${mail ? ` (${r.typeTh})` : ""}: ` +
      `${String(body).replace(/\s+/g, " ").slice(0, cap)}${att}`);
  }
  let out = lines.join("\n");
  // 📏 เพดานความยาวที่ส่งให้ AI · กลับมา 22,000 หลังเลิกอ่านอีเมล (อั้ง 2026-09-08)
  //    (เคยขยายเป็น 60,000 ตอนยังเก็บอีเมล — เมล 1 ฉบับกินที่ ~700 ตัวอักษร ไลน์บรรทัดละ ~220)
  //    ⚠️ ถ้ายังล้น **ต้องบอกให้รู้ว่าตัดไปกี่บรรทัด** — เดิมตัดเงียบ ๆ แล้ว AI ตอบเต็มปากว่า「มีเท่านี้」
  //       ทั้งที่ของเก่ากว่านั้นหายไปแล้ว = ตอบผิดโดยไม่มีใครรู้
  const MAX = 22000;
  if (out.length > MAX) {
    const kept = out.slice(-MAX);
    const dropped = lines.length - kept.split("\n").length;
    out = `(⚠️ ช่วงนี้ข้อมูลเยอะมาก ตัดของเก่ากว่านี้ออก ${dropped} บรรทัด — เหลือเฉพาะช่วงท้ายที่ใหม่กว่า)\n` + kept;
  }
  return out;
}

async function askClaude(question, logText, label, apiKey) {
  const system =
    "คุณคือผู้ช่วยวิเคราะห์ข้อมูลภายในบริษัท HONGTA (หงต๋า) ชื่อ「ลูมิ เซลส์」\n" +
    "หน้าที่: อ่าน「บันทึกบทสนทนาในกลุ่มไลน์」ที่ให้มา แล้วตอบคำถามของหัวหน้า/เซลอย่างตรงประเด็น\n" +
    "กติกา:\n" +
    "1. ตอบจากบันทึกที่ให้มาเท่านั้น ห้ามเดา ห้ามแต่งเพิ่ม\n" +
    "2. ถ้าข้อมูลไม่พอ ให้บอกตรง ๆ ว่าไม่พบในช่วงเวลานั้น และแนะนำให้ระบุวันที่/กลุ่มให้แคบลง\n" +
    "3. อ้างอิงให้ชัดว่า ใคร · กลุ่มไหน · วันเวลาไหน\n" +
    "4. ถ้าถามจำนวน (กี่งาน/กี่ครั้ง) ให้ไล่นับแล้วแสดงรายการสั้น ๆ ประกอบ\n" +
    "5. ตอบภาษาไทย กระชับ อ่านง่าย ใช้บูลเล็ตได้ ไม่ต้องทักทายยืดยาว\n" +
    "6. บันทึกนี้ไม่มีตัวไฟล์/รูป มีแต่ข้อมูลว่าใครส่งอะไรเมื่อไหร่ — ถ้าเขาอยากดูรูป ให้บอกว่าไปเปิดดูในกลุ่มนั้นตามวันเวลาที่ระบุ\n" +
    "7. ถ้าบรรทัดแรกของบันทึกบอกว่า「ตัดของเก่าออก N บรรทัด」 ให้บอกผู้ถามด้วยว่าช่วงนั้นข้อมูลเยอะจนดูไม่ครบ " +
    "ห้ามตอบว่า「มีแค่นี้」เด็ดขาด และแนะนำให้ระบุวันให้แคบลง\n" +
    "8. 📧 บันทึกนี้**ไม่มีอีเมลแล้ว** (เลิกเก็บ 2026-09-08 — ไม่มีคนใช้) ⇒ ถ้าถูกถามเรื่องอีเมล ให้บอกตรง ๆ ว่าดูให้ไม่ได้ ต้องไปเปิดใน Gmail เอง";
  const body = {
    model: CLAUDE_MODEL, max_tokens: 1200, system,
    messages: [{ role: "user", content: `ช่วงเวลาที่ดึงมา: ${label}\n\n=== บันทึกแชทกลุ่มไลน์ ===\n${logText || "(ไม่มีข้อมูลในช่วงนี้)"}\n=== จบบันทึก ===\n\nคำถาม: ${question}` }],
  };
  for (let i = 0; i < 2; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify(body), signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (r.status === 429 || r.status === 529) { await new Promise((s) => setTimeout(s, 1500)); continue; }
      if (!r.ok) { console.error("claude", r.status); return ""; }
      const j = await r.json();
      return (j.content || []).map((x) => x.text || "").join("").trim();
    } catch (e) { clearTimeout(timer); console.error("claude", String(e && e.message)); }
  }
  return "";
}

async function answerDm(ev, c, token, apiKey) {
  const q = String((ev.message && ev.message.text) || "").trim();
  if (!q || !ev.replyToken) return;
  if (!apiKey) { await lineReply(ev.replyToken, "ยังตั้งค่าสมองของบอทไม่เสร็จค่ะ 🙏", token); return; }
  const win = windowOf(q);
  let rows = [];
  try { rows = await fetchLogs(win); } catch (e) { console.error("fetchLogs", String(e && e.message)); }
  const ans = await askClaude(q, renderLogs(rows), win.label, apiKey);
  await lineReply(ev.replyToken,
    ans || `ยังตอบไม่ได้ค่ะ 🙏 ลองถามใหม่อีกครั้ง หรือระบุวันที่ให้ชัดขึ้น เช่น「10/8/69 ช่างส่งงานกี่งาน」·「อาทิตย์นี้มีเมลลูกค้าเรื่องอะไรบ้าง」`, token);
}

// ═══════════ 🚪 Webhook ═══════════
exports.lineLogWebhook = onRequest(
  { region: "asia-southeast1", secrets: [ANTHROPIC_API_KEY], cors: false, minInstances: 1 },   // 🔥 留1个常驻实例, 免冷启动超时(LINE webhook 要秒回) owner 2026-08-11
  async (req, res) => {
    if (req.method !== "POST") { res.status(200).send("ok"); return; }

    const c = await cfg();
    const chSecret = String(c.channelSecret || "");
    if (!chSecret) { console.warn("logbot: ยังไม่ได้วาง channelSecret ใน lumiSettings/logbot"); res.status(200).send("no config"); return; }

    // 1) ตรวจลายเซ็น (timingSafeEqual กันช่องโหว่เวลา)
    const sig = req.get("x-line-signature") || "";
    const expected = crypto.createHmac("sha256", chSecret).update(req.rawBody).digest("base64");
    const a = Buffer.from(sig), b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) { res.status(403).send("bad signature"); return; }

    if (c.enabled === false) { res.status(200).send("paused"); return; }

    const token = String(c.channelToken || "");
    const events = (req.body && req.body.events) || [];
    const sheetItems = [];

    // ทำงานให้เสร็จก่อนตอบ 200 (gen2: ตอบแล้ว CPU จะถูกหยุด งานที่ค้างจะไม่จบ)
    for (const ev of events) {
      try {
        const src = ev.source || {};
        const isDm = src.type === "user";

        if (ev.type === "join" || ev.type === "leave") {
          const it = await logJoinLeave(ev, token);
          if (it) sheetItems.push(it);
          continue;
        }
        // 🔘 ปุ่มบนการ์ดจัดการสิทธิ์ — แชทส่วนตัวเท่านั้น (ในกลุ่มไม่มีการ์ดนี้อยู่แล้ว)
        if (ev.type === "postback") { if (isDm) await handlePermPostback(ev, token, ANTHROPIC_API_KEY.value()); continue; }
        if (ev.type !== "message") continue;

        // 📝 จดทุกข้อความ ทุกกลุ่ม ทุกคน (รวมลูกค้า/คนนอก — คือสิ่งที่ต้องการเอาไปวิเคราะห์)
        const it = await logEvent(ev, c, token);
        if (it) sheetItems.push(it);

        // 💬 ตอบเฉพาะแชทส่วนตัวเท่านั้น — ในกลุ่มเงียบสนิทเสมอ ไม่มีข้อยกเว้น
        if (!isDm || !ev.message || ev.message.type !== "text") continue;
        const uid = src.userId || "";
        const txt = String(ev.message.text || "").trim();
        // 🔑 เมนูจัดการสิทธิ์ (แอดมินเท่านั้น) — ต้องดักก่อนส่งเข้า AI ไม่งั้นจะถูกตีความเป็นคำถาม
        const mPerm = txt.match(/^(?:สิทธิ์|สิทธิ|จัดการสิทธิ์|permission|权限)\s*(.*)$/i);
        if (mPerm && isAdmin(uid, c)) { await showPermCard(ev.replyToken, uid, token, 0, mPerm[1] || ""); continue; }
        // 📊 เมนูตั้งค่ารายงานประจำวัน (แอดมินเท่านั้น) — ดักก่อนส่งเข้า AI เหมือนกัน
        const mRpt = txt.match(/^(?:รายงาน|报告)s*(.*)$/i);
        if (mRpt && isAdmin(uid, c)) {
          const rest = String(mRpt[1] || "").trim();
          const mg = rest.match(/^(?:กลุ่ม|群)s+(.+)$/);
          if (mg) {
            const r = await toggleTechGroup(mg[1], c);
            await lineReply(ev.replyToken,
              r ? `🔧 ${r.added ? "เพิ่ม" : "เอาออก"}「${String(mg[1]).trim()}」แล้วค่ะ
กลุ่มช่างตอนนี้: ${r.list.length ? r.list.join(" · ") : "(ไม่มี)"}`
                : "พิมพ์แบบนี้ค่ะ「รายงาน กลุ่ม ช่าง」", token);
            continue;
          }
          await showReportCard(ev.replyToken, token, 0, rest);
          continue;
        }
        if (canAsk(uid, c)) await answerDm(ev, c, token, ANTHROPIC_API_KEY.value());
      } catch (e) {
        console.error("logbot event", String((e && e.message) || e));
      }
    }

    await appendAndMark(sheetItems, c);
    await flushSheetBacklog(c); // 🧯 ตามเก็บแถวที่ยังไม่ขึ้นชีต (5 นาทีละครั้ง)
    await maybePurge(c);        // 🧹 เก็บกวาดข้อมูลเก่า (ชั่วโมงละครั้ง ไม่รบกวนงานหลัก)
    res.status(200).send("ok");
  }
);

// ═══════════════════════════════════════════════════════════════════
// 📊 รายงานประจำวัน 9 โมงเช้า · 每日 9 点汇总
// ═══════════════════════════════════════════════════════════════════
//   เจ้านายสั่งผ่านอั้ง 2026-08-19:「สรุปว่าเมื่อวานส่งเมลหาลูกค้าเจ้าไหน เรื่องอะไร
//   ลูกค้าเจ้าไหนส่งงาน/ถามอะไรมา มีใครตอบยัง · ไลน์มีใครตามงาน/บ่นอะไร
//   ช่างติดตั้งงานไหนวันไหน ติดปัญหาอะไร · และปัญหาที่เจอบ่อย
//   ส่งจีนกลางให้คุณพอล ไทยให้อั้งกับคุณเจสซี่」
//
//   🕘 **ไม่ใช้ Cloud Scheduler** — เกาะสคริปต์ Gmail ที่วิ่งทุก 15 นาทีอยู่แล้ว
//      (แพตเทิร์นเดียวกับ maybePurge/flushSheetBacklog ที่เกาะ webhook)
//      ⇒ ไม่ต้องขอเปิด API ใหม่ในกูเกิลคลาวด์ · ฝั่งสคริปต์เติมแค่บรรทัดเดียว
//      เซิร์ฟเวอร์เป็นคนตัดสินเองว่า「ถึง 9 โมง(เวลาไทย)แล้วยัง · วันนี้ส่งไปหรือยัง」
//      ⇒ โซนเวลาของสคริปต์ตั้งผิดก็ไม่พัง
//
//   🔒 กันส่งซ้ำด้วย transaction บน lumiSettings/logbotState.reportDay
//      (สคริปต์ยิงมา 4 ครั้ง/ชม. แต่ส่งได้วันละหน)

const REPORT_HOUR = 9;                 // เวลาไทย · ปรับได้ที่ lumiSettings/logbot.reportHour
const REPORT_STATE = "logbotState";

// ── ลำดับขั้นของใบงาน (ตรงกับ STAGES ใน app.js) ──
const PROJ_STAGES = [
  ["QT", "ใบเสนอราคา", "报价单"],
  ["PO", "ใบสั่งซื้อ", "客户订单"],
  ["SO", "ใบสั่งขาย", "销售单"],
  ["AI", "แจ้งหนี้มัดจำ", "订金发票"],
  ["STEP", "ติดตั้ง", "安装"],
  ["CM", "ใบส่งมอบ", "送货单"],
  ["CAPEX", "Capex/GR", "收货单"],
  ["IV", "ใบแจ้งหนี้", "发票"],
  ["BI", "วางบิล", "账单"],
  ["PAID", "รับชำระแล้ว", "已收款"],
];

// เลขเอกสารทุกขั้นของใบงานหนึ่งใบ (ตัดขีด/ช่องว่าง + ตัวใหญ่ ให้ตรงกับ refsIn)
function normDoc(s) { return String(s || "").trim().toUpperCase().replace(/[\s\-_]/g, ""); }
function docNosOf(p) {
  const out = new Set();
  const add = (v) => { const n = normDoc(v); if (n.length >= 5) out.add(n); };
  add(p.docNumber);
  const st = p.stages || {};
  Object.keys(st).forEach((k) => add(st[k] && st[k].docNumber));
  return [...out];
}
// ขั้นล่าสุดที่ใบงานเดินมาถึง — ใช้บอกว่า「ค้างอยู่ตรงไหน」
function projStage(p) {
  const st = p.stages || {};
  let hit = null;
  PROJ_STAGES.forEach(([k, th, zh]) => { if (String((st[k] || {}).docNumber || "").trim()) hit = { th, zh }; });
  return hit || { th: "", zh: "" };
}

// 💰 ดัชนีใบงาน: เลขเอกสาร → ลูกค้า/สาขา/ยอดเงิน/ขั้นล่าสุด · แคช 6 ชม./อินสแตนซ์
//    (แพตเทิร์นเดียวกับ custIndex — ไม่แคชจะกินโควตาอ่านหลายพัน/วัน)
let _projIdx = null, _projIdxAt = 0;
async function projIndex() {
  if (_projIdx && Date.now() - _projIdxAt < 6 * 3600 * 1000) return _projIdx;
  const byDoc = new Map();
  try {
    const snap = await db.collection("projects").get();
    snap.docs.forEach((d) => {
      const p = d.data() || {};
      const who = [String(p.customer || "").trim(), String(p.branch || "").trim()].filter(Boolean).join(" ");
      const info = { who, value: Number(p.value) || 0, stage: projStage(p), pid: d.id };
      docNosOf(p).forEach((n) => { if (!byDoc.has(n)) byDoc.set(n, info); });   // ใบแรกที่เจอชนะ
    });
  } catch (e) { console.error("projIndex", String((e && e.message) || e)); }
  _projIdx = byDoc; _projIdxAt = Date.now();
  console.log(`logbot report: ดัชนีใบงาน ${byDoc.size} เลขเอกสาร`);
  return _projIdx;
}
const money = (n) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });

// ── ช่วงเวลา「เมื่อวานทั้งวัน」ตามเวลาไทย ──
function yesterdayWindow(now) {
  const t = thaiParts(now);
  const todayStart = bkkMidnight(t.y, t.m, t.d);
  const from = todayStart - 86400000;
  return { from, to: todayStart, dayTh: fmtDay(from), dayZh: (() => { const y = thaiParts(from); return `${y.y}/${p2(y.m)}/${p2(y.d)}`; })() };
}

// กลุ่มไหนคือ「กลุ่มช่าง」— ตั้งชื่อได้ทีหลังใน lumiSettings/logbot.techGroups (ไม่ต้องแก้โค้ด)
//   เทียบแบบ「มีคำนี้อยู่ในชื่อกลุ่ม」⇒ ใส่แค่ `ช่าง` ก็จับได้ทุกกลุ่มที่มีคำว่าช่าง
function isTechGroup(chatName, c) {
  const keys = _arr(c && c.techGroups).map((s) => String(s).trim().toLowerCase()).filter(Boolean);
  if (!keys.length) return false;
  const n = String(chatName || "").toLowerCase();
  return keys.some((k) => n.includes(k));
}

// ── ติดป้ายเลขเอกสาร + ยอดเงินให้บรรทัดหนึ่ง ⇒ AI หยิบไปใช้ได้เลย ห้ามเดาเอง ──
function tagDocs(text, idx, seen) {
  const refs = refsIn(text);
  const tags = [];
  for (const r of refs) {
    const info = idx.get(normDoc(r));
    if (!info) { tags.push(`[${r}|ไม่พบในระบบ]`); continue; }
    if (seen && !seen.has(info.pid)) seen.set(info.pid, info.value);          // นับยอดใบละครั้ง
    tags.push(`[${r}|${info.who || "-"}|${info.value ? money(info.value) + " บาท" : "-"}|${info.stage.th || "-"}]`);
  }
  return tags.join(" ");
}

// ── เก็บวัตถุดิบทั้งหมดของรายงาน ──
async function collectReport(c, now) {
  const win = yesterdayWindow(now);
  const idx = await projIndex();
  const seen = new Map();                       // pid → value (กันนับยอดซ้ำ)

  const snap = await db.collection(LOG_COL)
    .where("ts", ">=", win.from).where("ts", "<", win.to)
    .orderBy("ts", "asc").limit(1200).get();
  const rows = snap.docs.map((d) => d.data());

  // แชทส่วนตัวกับบอทไม่ใช่บทสนทนางาน — ตัดออกจากรายงาน
  // 📧 อีเมล: เลิกอ่านแล้ว (อั้ง 2026-09-08) ⇒ รายงานเหลือเฉพาะไลน์
  const line = rows.filter((r) => r.chatType !== "mail" && r.chatType !== "user");

  const lineOf = (r) => {
    const body = String(r.text || "").replace(/\s+/g, " ").slice(0, 260);
    return `${fmtTime(r.ts)} ${r.who || "-"}: ${body} ${tagDocs(r.text || "", idx, seen)}`.trim();
  };

  // ── 🔁 ปัญหาที่เจอบ่อย 30 วัน (เฉพาะกลุ่มช่าง ถ้ายังไม่ตั้งชื่อกลุ่มก็ดูทุกกลุ่ม) ──
  let hist = [];
  try {
    const h = await db.collection(LOG_COL)
      .where("ts", ">=", win.to - 30 * 86400000).where("ts", "<", win.to)
      .orderBy("ts", "asc").limit(1500).get();
    hist = h.docs.map((d) => d.data())
      .filter((r) => r.chatType !== "mail" && r.chatType !== "user" && String(r.text || "").trim())
      .filter((r) => !_arr(c.techGroups).length || isTechGroup(r.chatName, c))
      .map((r) => `${r.day} ${r.chatName || "-"} ${r.who || "-"}: ${String(r.text).replace(/\s+/g, " ").slice(0, 160)}`)
      .slice(-700);
  } catch (e) { console.error("report hist", String((e && e.message) || e)); }

  const sales = line.filter((r) => !isTechGroup(r.chatName, c));
  const tech = line.filter((r) => isTechGroup(r.chatName, c));

  // ⚠️ ต้องสร้างข้อความให้ครบ**ก่อน** แล้วค่อยรวมยอด — tagDocs เป็นตัวเติม seen
  //    (เคยพลาด: คิดยอดก่อน .map() ⇒ seen ยังว่าง ยอดรวมออกมา 0 เสมอ)
  const text = {
    sales: sales.map((r) => `[${r.chatName}] ${lineOf(r)}`).join(String.fromCharCode(10)).slice(0, 8000),
    tech: tech.map((r) => `[${r.chatName}] ${lineOf(r)}`).join(String.fromCharCode(10)).slice(0, 8000),
    hist: hist.join(String.fromCharCode(10)).slice(0, 14000),
  };

  let total = 0;
  seen.forEach((v) => { total += v; });

  // 🏃 จำนวนงานในหน้า「รันงานวันนี้」ของเมื่อวาน — อ่านจากสแนปช็อตที่เว็บเขียนไว้ (runDaily/{YYYY-MM-DD})
  //    ไม่คำนวณกติกาหน้ารันงานซ้ำที่นี่ (กติกาอยู่ใน app.js ที่เดียว) · ไม่มีสแนปช็อต = ไม่มีใครเปิดหน้านั้นเมื่อวาน
  //    昨天跑单数: 读网页写的快照, 不在这里重算规则
  let run = null;
  try {
    const y = thaiParts(win.from);
    const snapR = await db.collection("runDaily").doc(`${y.y}-${p2(y.m)}-${p2(y.d)}`).get();
    if (snapR.exists) { const q = snapR.data() || {}; run = { total: Number(q.total) || 0, active: Number(q.active) || 0, done: Number(q.done) || 0, rush: Number(q.rush) || 0 }; }
  } catch (e) { console.error("report runDaily", String((e && e.message) || e)); }

  return { win, total, text, run };
}
// ── 🤖 ให้ Claude ย่อยเป็นบรรทัดสั้น ๆ ทั้งไทยและจีน (ตัวเลข/ยอดเงินคำนวณจากโค้ด ไม่ให้ AI คิดเอง) ──
const REPORT_SYS = [
  "คุณคือผู้ช่วยสรุปงานประจำวันของบริษัท หงต๋า อินทีเรีย (ผลิต-ติดตั้งป้ายและงานตกแต่ง)",
  "ข้อมูลที่ได้รับคือบันทึกแชทกลุ่มไลน์ของ**เมื่อวาน** และประวัติกลุ่มช่าง 30 วัน (ไม่มีอีเมลแล้ว — เลิกอ่าน 2026-09-08)",
  "",
  "กติกาที่ห้ามฝ่าฝืน:",
  "1. ตอบเป็น JSON ล้วน ๆ เท่านั้น ห้ามมีคำอธิบายหรือ markdown ครอบ",
  "2. ⛔ ห้ามแต่งเลขเอกสาร ชื่อลูกค้า หรือยอดเงินขึ้นมาเอง — ใช้ได้เฉพาะที่อยู่ในวงเล็บเหลี่ยม",
  "   รูปแบบ [เลขเอกสาร|ลูกค้า สาขา|ยอดเงิน|ขั้นล่าสุด] · ถ้าเขียนว่า「ไม่พบในระบบ」ให้ใส่แค่เลขเอกสาร ห้ามใส่ยอดเงิน",
  "3. บรรทัดไหนไม่มีวงเล็บเหลี่ยม = ไม่มีเลขเอกสาร ⇒ เขียนแค่ชื่อลูกค้ากับเรื่อง ห้ามเดายอดเงิน",
  "4. เขียนสั้นที่สุดเท่าที่ยังรู้เรื่อง แต่ละบรรทัดไม่เกิน 60 ตัวอักษร",
  "5. ฝั่ง zh ให้แปลเป็น**จีนกลาง**ที่คนจีนอ่านรู้เรื่องจริง (ไม่ใช่แปลคำต่อคำ) แต่**เลขเอกสารและตัวเลขคงเดิม**",
  "6. ถ้าหมวดไหนไม่มีข้อมูล ให้ส่ง [] ห้ามแต่งเติม",
  "",
  "โครงสร้าง JSON ที่ต้องตอบ (ทั้ง th และ zh หน้าตาเหมือนกัน):",
  '{ "th": { "sales":["ทวงถาม 3 · เรื่อง"],',
  '          "techNow":["SO... สาขา · ทีมช่าง · สถานะ"], "techNext":["20/08 · SO... สาขา"],',
  '          "techIssue":["สาขา · ปัญหา"], "top":[{"n":"หน้างานไม่พร้อม","c":6}] },',
  '  "zh": { ... } }',
  "",
  "จำนวนบรรทัดสูงสุด: sales 3 · techNow 4 · techNext 3 · techIssue 3 · top 4",
  "top = ปัญหาหน้างานที่เจอซ้ำบ่อยที่สุดใน 30 วัน พร้อมจำนวนครั้งที่นับได้จริงจากบันทึก เรียงมากไปน้อย",
].join("\n");

function reportUser(d) {
  const t = d.text;
  return [
    `วันที่สรุป: ${d.win.dayTh}`,
    "", "=== 💬 ไลน์ กลุ่มขาย ===", t.sales || "(ไม่มี)",
    "", "=== 🔧 ไลน์ กลุ่มช่าง ===", t.tech || "(ไม่มี)",
    "", "=== 🔁 ประวัติกลุ่มช่าง 30 วัน (ใช้สรุปปัญหาที่เจอบ่อยเท่านั้น) ===", t.hist || "(ไม่มี)",
  ].join("\n");
}

async function askReport(d, apiKey) {
  const body = {
    model: CLAUDE_MODEL, max_tokens: 3000, system: REPORT_SYS,
    messages: [{ role: "user", content: reportUser(d) }],
  };
  for (let i = 0; i < 2; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000);
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify(body), signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (r.status === 429 || r.status === 529) { await new Promise((s) => setTimeout(s, 2000)); continue; }
      if (!r.ok) { console.error("report claude", r.status); continue; }
      const j = await r.json();
      const raw = (j.content || []).map((x) => x.text || "").join("").trim();
      const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
      if (s < 0 || e <= s) { console.error("report claude: ไม่ใช่ JSON"); continue; }
      return JSON.parse(raw.slice(s, e + 1));
    } catch (e2) { clearTimeout(timer); console.error("report claude", String(e2 && e2.message)); }
  }
  return null;
}

// ── 🎨 การ์ด Flex (แบบที่อั้งเคาะ 2026-08-19: หัวดำ · ไลน์เขียว · ปัญหาบ่อยชมพูอมแดง)
//    2026-09-08 ตัดบล็อกอีเมล(น้ำเงิน)ออก — เลิกอ่านเมลแล้ว ──
const RC = {
  head: "#2C2C2A", headTx: "#F1EFE8", headSub: "#B4B2A9",
  line: "#0F6E56", lineTx: "#E1F5EE", lineMid: "#0F6E56", lineBar: "#5DCAA5", lineBar2: "#1D9E75",
  top: "#993556", topTx: "#FBEAF0", topNum: "#993556",
  warnBg: "#FAEEDA", warnTx: "#854F0B", warnBody: "#633806",
  gray: "#5F5E5A", muted: "#888780", body: "#3D3D3A", ink: "#1A1A18",
};
const txt = (text, o) => Object.assign({ type: "text", text: String(text || " "), size: "xs", color: RC.body, wrap: true }, o || {});
const bar = (label, bg, tone) => ({
  type: "box", layout: "vertical", backgroundColor: bg, paddingAll: "9px", paddingStart: "14px", paddingEnd: "14px",
  contents: [txt(label, { size: "sm", weight: "bold", color: tone })],
});
const pad = (contents) => ({ type: "box", layout: "vertical", paddingAll: "12px", paddingStart: "14px", paddingEnd: "14px", spacing: "sm", contents });
const accent = (color, contents) => ({
  type: "box", layout: "vertical", borderWidth: "3px", borderColor: color, paddingStart: "10px", spacing: "xs",
  contents, cornerRadius: "0px",
});
const arr = (v, n) => (Array.isArray(v) ? v : []).slice(0, n);

function reportFlex(d, r, lang) {
  const th = lang !== "zh";
  const L = th
    ? { title: "รายงานประจำวัน", org: "หงต๋า อินทีเรีย", money: "มูลค่างานที่เกี่ยวข้อง", baht: "฿",
        line: "ไลน์", gSales: "กลุ่มขาย", gTech: "กลุ่มช่าง",
        now: "ติดตั้งวันนี้", next: "นัดติดตั้งข้างหน้า", issue: "ปัญหาหน้างานวันนี้", top: "ปัญหาที่เจอบ่อย · 30 วัน",
        times: "ครั้ง", ask: "อยากรู้เพิ่ม พิมพ์ถามในแชทนี้ได้เลย", none: "ไม่มี",
        run: "งานรันเมื่อวาน", runNone: "ไม่มีใครเปิดหน้ารันงาน", runUnit: "งาน", runDone: "คุยแล้ว", runOpen: "ยังไม่ติ๊ก", runRush: "ด่วน" }
    : { title: "每日汇总", org: "泓大室内装饰", money: "涉及工程金额", baht: "铢",
        line: "LINE", gSales: "销售群", gTech: "技工群",
        now: "今日安装", next: "后续安装排期", issue: "今日现场问题", top: "常见问题 · 30 天",
        times: "次", ask: "想了解更多，直接在此对话框提问", none: "无",
        run: "昨日跑单", runNone: "昨天没人打开跑单页", runUnit: "单", runDone: "已讨论", runOpen: "未勾选", runRush: "加急" };

  const lineRows = (list, color, n) => {
    const items = arr(list, n || 3);
    if (!items.length) return [txt(L.none, { color: RC.muted })];
    return items.map((s) => txt(s, { color: color || RC.body }));
  };

  const body = [
    // หัวการ์ด
    { type: "box", layout: "vertical", backgroundColor: RC.head, paddingAll: "12px", paddingStart: "14px", paddingEnd: "14px",
      contents: [txt(L.title, { size: "md", weight: "bold", color: RC.headTx }), txt(`${th ? d.win.dayTh : d.win.dayZh} · ${L.org}`, { size: "xxs", color: RC.headSub })] },
    // ยอดรวม
    { type: "box", layout: "horizontal", paddingAll: "8px", paddingStart: "14px", paddingEnd: "14px", alignItems: "center",
      contents: [txt(L.money, { flex: 5, color: RC.gray }), txt(`${money(d.total)} ${L.baht}`, { flex: 4, size: "md", weight: "bold", align: "end", color: RC.ink })] },
    // 🏃 งานรันเมื่อวาน (จากสแนปช็อต runDaily) — เจ้าของสั่ง 2026-09-12 ไว้เทียบกับจำนวนไฟล์ในไดรฟ์
    { type: "box", layout: "horizontal", paddingAll: "8px", paddingStart: "14px", paddingEnd: "14px", alignItems: "center",
      contents: [txt(`🏃 ${L.run}`, { flex: 5, color: RC.gray }),
        txt(d.run ? `${d.run.total} ${L.runUnit} · ${L.runDone} ${d.run.done} · ${L.runOpen} ${d.run.active}${d.run.rush ? ` · ⚡${L.runRush} ${d.run.rush}` : ""}` : L.runNone,
            { flex: 6, size: "xs", weight: d.run ? "bold" : "regular", align: "end", color: d.run ? RC.ink : RC.muted })] },
    { type: "separator" },
    // ───── ไลน์ ─────
    bar(L.line, RC.line, RC.lineTx),
    pad([
      txt(L.gSales, { size: "xxs", weight: "bold", color: RC.lineMid }),
      accent(RC.lineBar, lineRows(r.sales, RC.body, 3)),
      txt(L.gTech, { size: "xxs", weight: "bold", color: RC.lineMid }),
      accent(RC.lineBar2, [
        txt(L.now, { size: "xxs", color: RC.muted }), ...lineRows(r.techNow, RC.body, 4),
        txt(L.next, { size: "xxs", color: RC.muted }), ...lineRows(r.techNext, RC.body, 3),
      ]),
      { type: "box", layout: "vertical", backgroundColor: RC.warnBg, cornerRadius: "6px", paddingAll: "10px", spacing: "xs",
        contents: [txt(`${L.issue} ${arr(r.techIssue, 3).length}`, { size: "xxs", weight: "bold", color: RC.warnTx }), ...lineRows(r.techIssue, RC.warnBody, 3)] },
    ]),
    // ───── ปัญหาที่เจอบ่อย ─────
    bar(L.top, RC.top, RC.topTx),
    pad(arr(r.top, 4).length
      ? arr(r.top, 4).map((x) => ({ type: "box", layout: "horizontal", contents: [
          txt(x && x.n, { flex: 6, color: RC.body }),
          txt(`${(x && x.c) || 0} ${L.times}`, { flex: 3, align: "end", weight: "bold", color: RC.topNum, size: "sm" }),
        ] }))
      : [txt(L.none, { color: RC.muted })]),
  ];

  return {
    type: "flex", altText: `${L.title} ${th ? d.win.dayTh : d.win.dayZh}`,
    contents: {
      type: "bubble", size: "giga",
      body: { type: "box", layout: "vertical", paddingAll: "0px", spacing: "none", contents: body },
      footer: { type: "box", layout: "vertical", paddingAll: "10px", paddingStart: "14px", paddingEnd: "14px",
        contents: [txt(L.ask, { size: "xxs", color: RC.muted })] },
    },
  };
}

// ── ส่งการ์ดเข้าไลน์ (push = ส่งได้โดยไม่ต้องรอให้ใครทักก่อน) ──
async function linePushMsgs(to, messages, token) {
  const list = (Array.isArray(messages) ? messages : [messages]).filter(Boolean).slice(0, 5);
  if (!to || !list.length) return false;
  try {
    const r = await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ to, messages: list }),
    });
    if (!r.ok) console.error("logbot pushMsgs", r.status, (await r.text()).slice(0, 250));
    return r.ok;
  } catch (e) { console.error("logbot pushMsgs", String(e && e.message)); return false; }
}

// ── 🔒 จองสิทธิ์ส่งของวันนี้ (transaction) — สคริปต์ยิงมาหลายรอบ แต่ส่งได้วันละหน ──
async function claimReportDay(dayKey) {
  const ref = db.collection("lumiSettings").doc(REPORT_STATE);
  try {
    return await db.runTransaction(async (t) => {
      const s = await t.get(ref);
      const cur = (s.exists && s.data()) || {};
      if (String(cur.reportDay || "") === dayKey) return false;      // ส่งไปแล้ว
      t.set(ref, { reportDay: dayKey, reportAt: Date.now() }, { merge: true });
      return true;
    });
  } catch (e) { console.error("claimReportDay", String((e && e.message) || e)); return false; }
}

// ═══ 📊 ตัวหลัก — เรียกจาก endpoint dailyReport ═══
//   force = true → ส่งทันทีไม่สนเวลา (ไว้ทดสอบ) แต่ยังกันส่งซ้ำวันเดียวกัน
exports.maybeDailyReport = async function (apiKey, force) {
  const c = await cfg();
  if (c.enabled === false) return { skipped: "paused" };
  if (c.dailyReport === false) return { skipped: "ปิดรายงานไว้" };       // 🔌 ปิดได้ไม่ต้อง deploy

  const now = Date.now();
  const t = thaiParts(now);
  const hour = Number(c.reportHour) >= 0 ? Number(c.reportHour) : REPORT_HOUR;
  if (!force && t.hh < hour) return { skipped: "ยังไม่ถึงเวลา" };

  const win = yesterdayWindow(now);
  const dayKey = win.dayTh;
  if (!force && !(await claimReportDay(dayKey))) return { skipped: "วันนี้ส่งไปแล้ว" };

  const to = (Array.isArray(c.reportTo) ? c.reportTo : []).filter((x) => x && x.uid);   // ⚠️ ห้ามใช้ _arr() — มันแปลงเป็น string ทิ้ง object
  if (!to.length) return { skipped: "ยังไม่ได้ตั้ง reportTo" };
  const token = String(c.channelToken || "");
  if (!token || !apiKey) return { skipped: "ยังตั้งค่าไม่ครบ" };

  const d = await collectReport(c, now);
  const r = await askReport(d, apiKey);
  if (!r) { if (!force) await claimReportDay("");
    return { skipped: "AI สรุปไม่สำเร็จ" }; }                          // ปลดล็อกให้รอบหน้าลองใหม่

  let sent = 0;
  for (const p of to) {
    const lang = String(p.lang || "th").toLowerCase() === "zh" ? "zh" : "th";
    const part = (r[lang] || r.th || r.zh || {});
    const ok = await linePushMsgs(String(p.uid), [reportFlex(d, part, lang)], token);
    if (ok) sent++;
  }
  console.log(`logbot report ${dayKey}: ส่ง ${sent}/${to.length} คน · ยอดงานที่เกี่ยวข้อง ${d.total}`);
  return { ok: true, day: dayKey, sent, total: d.total };
};


// ═══════════ 📊 การ์ดตั้งค่ารายงาน — กดในไลน์ ไม่ต้องเข้า Firebase ═══════════
//   เหตุผลเดียวกับการ์ดสิทธิ์: Firebase Console มีคุณเจสซี่คนเดียวที่เข้าได้ = คอขวด
//   อั้งบอก 2026-08-19「ไม่อยากรบกวนเจ้านายบ่อย ๆ」⇒ ย้ายทุกค่าที่ต้องปรับเรื่อย ๆ มากดในไลน์
//   ⇒ หลัง deploy รอบนี้ **ไม่ต้องรบกวนคุณเจสซี่อีกเลย** สำหรับเรื่องรายงาน
//   พิมพ์「รายงาน」ในแชทส่วนตัว (แอดมินเท่านั้น)

const LANG_TH = "th", LANG_ZH = "zh";
const rtOf = (c) => (Array.isArray(c.reportTo) ? c.reportTo : []).filter((x) => x && x.uid).map((x) => ({ uid: String(x.uid), lang: String(x.lang || LANG_TH).toLowerCase() === LANG_ZH ? LANG_ZH : LANG_TH }));
const rtLangOf = (c, uid) => { const h = rtOf(c).find((x) => x.uid === uid); return h ? h.lang : ""; };

async function saveCfg(patch) {
  await db.collection("lumiSettings").doc("logbot").set(patch, { merge: true });
  _cfgAt = 0;                                   // ล้างแคช 60 วิ ให้การ์ดใบถัดไปเห็นค่าใหม่ทันที
}
function reportHourOf(c) { const h = Number(c.reportHour); return h >= 0 && h <= 23 ? h : REPORT_HOUR; }

function reportCard(rows, c, page, filter) {
  const on = c.dailyReport !== false;
  const hour = reportHourOf(c);
  const tech = _arr(c.techGroups);
  const total = rows.length, start = page * PAGE, slice = rows.slice(start, start + PAGE);
  const body = [
    { type: "text", text: "📊 ตั้งค่ารายงานประจำวัน", weight: "bold", size: "md" },
    { type: "text", text: `${on ? "🟢 เปิดอยู่" : "🔴 ปิดอยู่"} · ส่งหลัง ${p2(hour)}:00 น. · ผู้รับ ${rtOf(c).length} คน`, size: "xxs", color: "#888888", wrap: true },
    { type: "text", text: `🔧 กลุ่มช่าง: ${tech.length ? tech.join(" · ") : "(ยังไม่ได้ตั้ง — นับเป็นกลุ่มขายหมด)"}`, size: "xxs", color: "#888888", wrap: true },
    { type: "box", layout: "horizontal", margin: "md", spacing: "xs", contents: [
      pbtn(on ? "ปิดรายงาน" : "เปิดรายงาน", "lb=rpt&a=toggle", !on),
      pbtn("− ชม.", "lb=rpt&a=hour&v=-1"),
      pbtn("+ ชม.", "lb=rpt&a=hour&v=1"),
    ] },
    { type: "box", layout: "horizontal", margin: "xs", spacing: "xs", contents: [pbtn("📤 ส่งรายงานตอนนี้เลย", "lb=rpt&a=now", true)] },
    { type: "separator", margin: "md" },
  ];
  if (!slice.length) body.push({ type: "text", text: "ไม่พบชื่อที่ค้นหา 🥺", size: "sm", margin: "md" });
  for (const r of slice) {
    const lang = rtLangOf(c, r.uid);
    const u = encodeURIComponent(r.uid);
    const icon = lang === LANG_ZH ? "🇨🇳" : lang === LANG_TH ? "🇹🇭" : "⛔";
    const btns = [lang ? pbtn("ไม่รับ", `lb=rpt&a=off&u=${u}`) : pbtn("ให้รับ", `lb=rpt&a=on&u=${u}`, true)];
    if (lang) btns.push(pbtn(lang === LANG_ZH ? "→ ไทย" : "→ 中文", `lb=rpt&a=lang&u=${u}`));
    body.push({ type: "box", layout: "horizontal", margin: "md", spacing: "xs", alignItems: "center",
      contents: [{ type: "text", text: `${icon} ${r.name}`, size: "sm", flex: 9, wrap: true, gravity: "center" }, ...btns] });
  }
  const nav = [];
  const q = encodeURIComponent(filter || "");
  if (page > 0) nav.push(pbtn("◀ ก่อนหน้า", `lb=rpt&a=page&p=${page - 1}&q=${q}`));
  if (start + PAGE < total) nav.push(pbtn("ถัดไป ▶", `lb=rpt&a=page&p=${page + 1}&q=${q}`));
  const footer = [{ type: "text", size: "xxs", color: "#888888", wrap: true,
    text: `ทั้งหมด ${total} คน · หน้า ${page + 1}\nพิมพ์「รายงาน ชื่อ」ค้นหา · 「รายงาน กลุ่ม ช่าง」เพิ่ม/เอาออกคำของกลุ่มช่าง\nคนที่ยังไม่มีชื่อ ให้เขาทักบอทส่วนตัว 1 ครั้งก่อน` }];
  if (nav.length) footer.unshift({ type: "box", layout: "horizontal", spacing: "sm", contents: nav });
  return {
    type: "flex", altText: "ตั้งค่ารายงานประจำวัน",
    contents: { type: "bubble", size: "giga", body: { type: "box", layout: "vertical", contents: body }, footer: { type: "box", layout: "vertical", spacing: "sm", contents: footer } },
  };
}

async function showReportCard(replyToken, token, page, filter) {
  const c = await cfg();
  const rows = await knownPeople(filter);
  await lineReplyMsgs(replyToken, [reportCard(rows, c, Math.max(0, page || 0), filter || "")], token);
}

// 🔧 เพิ่ม/เอาออกคำของกลุ่มช่าง — พิมพ์คำเดิมซ้ำ = เอาออก (สลับไปมา)
async function toggleTechGroup(word, c) {
  const w = String(word || "").trim();
  if (!w) return null;
  const cur = _arr(c.techGroups);
  const hit = cur.some((x) => x.toLowerCase() === w.toLowerCase());
  const next = hit ? cur.filter((x) => x.toLowerCase() !== w.toLowerCase()) : [...cur, w];
  await saveCfg({ techGroups: next });
  return { added: !hit, list: next };
}

async function handleReportPostback(ev, q, uid, token, apiKey) {
  const act = String(q.get("a") || "");
  // ⚠️ ต้องอ่านค่าสดทุกครั้ง — cfg() แคช 60 วิ ถ้าใช้ของเก่าแล้วเขียนทับ `reportTo` ทั้งลิสต์
  //    คนที่เพิ่งถูกเพิ่มไปเมื่อครู่จะหายไปเงียบ ๆ (เทสต์ t-report จับได้)
  _cfgAt = 0;
  const c = await cfg();
  if (act === "page") { await showReportCard(ev.replyToken, token, +(q.get("p") || 0), q.get("q") || ""); return; }
  if (act === "toggle") { await saveCfg({ dailyReport: c.dailyReport === false }); await showReportCard(ev.replyToken, token, 0, ""); return; }
  if (act === "hour") {
    const h = (reportHourOf(c) + (Number(q.get("v")) || 0) + 24) % 24;
    await saveCfg({ reportHour: h });
    await showReportCard(ev.replyToken, token, 0, ""); return;
  }
  if (act === "now") {
    await lineReply(ev.replyToken, "📤 กำลังสร้างรายงานให้ค่ะ รอสักครู่นะคะ…", token);
    const out = await exports.maybeDailyReport(apiKey, true);
    if (!out || !out.ok) await linePush(uid, `ยังส่งไม่ได้ค่ะ 🙏 (${(out && out.skipped) || "ไม่ทราบสาเหตุ"})`, token);
    return;
  }
  const target = String(q.get("u") || "").trim();
  if (!target) return;
  const list = rtOf(c).filter((x) => x.uid !== target);
  if (act === "on") list.push({ uid: target, lang: LANG_TH });
  else if (act === "lang") { const cur = rtLangOf(c, target); list.push({ uid: target, lang: cur === LANG_ZH ? LANG_TH : LANG_ZH }); }
  // act === "off" → ไม่ต้อง push กลับ = เอาออก
  await saveCfg({ reportTo: list });
  await showReportCard(ev.replyToken, token, 0, "");
}

// ═══════════ 🚪 Endpoint — สคริปต์ Gmail เคาะมาทุก 15 นาที ═══════════
//   POST พร้อมหัว x-mail-secret (ตัวเดียวกับ mailIngest)
//   ใส่ {"force":true} เพื่อสั่งส่งทันทีตอนทดสอบ
exports.dailyReport = onRequest(
  { region: "asia-southeast1", secrets: [ANTHROPIC_API_KEY, MAIL_INGEST_SECRET], cors: false },
  async (req, res) => {
    if (req.method !== "POST") { res.status(200).send("ok"); return; }
    if ((req.get("x-mail-secret") || "") !== MAIL_INGEST_SECRET.value()) { res.status(403).send("bad secret"); return; }
    try {
      const out = await exports.maybeDailyReport(ANTHROPIC_API_KEY.value(), !!(req.body && req.body.force));
      res.status(200).json(out);
    } catch (e) {
      console.error("dailyReport", String((e && e.message) || e));
      res.status(200).json({ error: String((e && e.message) || e) });
    }
  }
);
