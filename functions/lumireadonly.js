/**
 * 📖 lumiReadonly — API อ่านอย่างเดียว เฉพาะล็อกแชทกลุ่ม Lumi (ให้ AI ผู้ช่วยของ Jessie ใช้: oh / แน็ค)
 * 📖 只读接口：只给 Jessie 的助理 AI 读「Lumi 群聊记录」(独立于管家 butler-readonly)
 *
 * 规格 (owner 2026-10-22):
 *  1) 只读 HTTPS, 只能读 lumiChatLog, GET only
 *  2) 多把独立 Bearer 密钥 (oh 一把 / แน็ค 一把), 各自单独作废换新, 不和管家共用。
 *     ⭐ 能看哪些群由「哪把钥匙」在服务端决定 (chatId 白名单绑在密钥上), 调用方不能传参数决定。
 *       - 两人共同 8 群 (SCOPE base)
 *       - oh 多看 1 群: หงต๋า admin (SCOPE oh = base + admin)
 *       - 都不能看: บัญชี/บุคคล/HR/ออมสิน/จัดซื้อ/私聊。新群不自动加(要改这里再部署)。
 *  3) 参数: since(ISO,必填) + until(ISO,可选); 单次最多 800 条, 按 createdAt 排序; 不全表读
 *  4) 只返回: createdAt / chatName / who / msgType / text / fileName / tag  (不返回 userId)
 *  5) 每次调用记日志 (lumiApiAccessLog: 哪把钥匙 key / 时间 / 条数 / 来源IP)
 *
 * 🔑 密钥不写在代码/git 里, 只存 sha256。改/废: 更新 lumiSettings/readonlyApi.keys[].keyHash
 *    或把该把 enabled=false (或全局 enabled=false) — 免重新部署。
 *    群的定义(哪个scope含哪些群)在本文件里 → 加群要改代码+重新部署("owner说了才加")。
 */
const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const crypto = require("crypto");

try { admin.app(); } catch (e) { admin.initializeApp(); }
const db = admin.firestore();

const LOG_COL = "lumiChatLog";
const ACCESS_LOG_COL = "lumiApiAccessLog";
const KEY_DOC = db.collection("lumiSettings").doc("readonlyApi");
const MAX_LIMIT = 800;

// ✅ 群定义 (chatId=LINE groupId → 群名)。新群不自动加 — 要加须改这里再重新部署 (owner 2026-10-22)
const GROUPS = {
  C1b80291f2f5be13f051d9eb352f1c65f: "ฝ่ายขายหงต๋า อินทีเรีย",
  Cf3954f75e6e684c2ba98075462db24cc: "MGR-HongTa",
  C65cde9078d622c93e3d77d55e6259393: "hongta&zen corp",
  C2e4b2abca93d3bab7cac23a09b07ec1d: "Room Design x Hongta",
  Ce179c05ad1060d755ad23f8f7a16535d: "TPC FC x HONGTA",
  C120d93a352faea839586ebd390fb0a97: "Bonus suki Big C ตรัง",
  Cd08ab6647946e8bc2dfb3c2a8f5c58ac: "101 x หงต๋า อินทีเรีย",
  C4f17e20066bc5233d106a2267b18c3aa: "ความคืบหน้าติดตามลูกหนี้เก่า",
  C85175398d831c90e7038f4c7a14d9883: "SALE_HT",   // 👈 共同群(oh+แน็ค) owner 2026-10-23
  C73a0db6e566ba38b2504c274eab3060f: "หงต๋า admin",   // 👈 只 oh 能看
};
const BASE_8 = [
  "C1b80291f2f5be13f051d9eb352f1c65f", "Cf3954f75e6e684c2ba98075462db24cc",
  "C65cde9078d622c93e3d77d55e6259393", "C2e4b2abca93d3bab7cac23a09b07ec1d",
  "Ce179c05ad1060d755ad23f8f7a16535d", "C120d93a352faea839586ebd390fb0a97",
  "Cd08ab6647946e8bc2dfb3c2a8f5c58ac", "C4f17e20066bc5233d106a2267b18c3aa",
  "C85175398d831c90e7038f4c7a14d9883",   // SALE_HT (共同群, oh+แน็ค) owner 2026-10-23
];
// 🔐 scope → 允许的 chatId 集合 (服务端绑定在密钥上)
const SCOPES = {
  base: new Set(BASE_8),
  oh: new Set([...BASE_8, "C73a0db6e566ba38b2504c274eab3060f"]),
};

const sha256 = s => crypto.createHash("sha256").update(String(s), "utf8").digest("hex");
function hashEq(a, b) {
  const A = Buffer.from(String(a), "hex"), B = Buffer.from(String(b), "hex");
  return A.length === B.length && A.length > 0 && crypto.timingSafeEqual(A, B);
}

// 🔑 读密钥配置 (缓存 60 秒)。结构: { enabled, keys:[{label, keyHash, scope, enabled}] }
let _cache = { at: 0, enabled: false, keys: [] };
async function keyConfig() {
  if (Date.now() - _cache.at < 60000) return _cache;
  try {
    const snap = await KEY_DOC.get();
    const d = snap.exists ? snap.data() : {};
    _cache = { at: Date.now(), enabled: d.enabled !== false, keys: Array.isArray(d.keys) ? d.keys : [] };
  } catch (e) { console.error("lumiReadonly keyConfig", String((e && e.message) || e)); }
  return _cache;
}
// 比对 token → 返回匹配到的那把 {label, scope} 或 null
function matchKey(cfg, token) {
  const h = sha256(token);
  let hit = null;
  for (const k of cfg.keys) {
    if (k && k.enabled !== false && k.keyHash && hashEq(h, k.keyHash)) hit = { label: k.label || "?", scope: SCOPES[k.scope] ? k.scope : "base" };
  }
  return hit;
}

function clientIp(req) {
  const xf = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return xf || req.ip || req.connection?.remoteAddress || "";
}
function toIso(v) {
  try {
    if (!v) return "";
    if (typeof v.toDate === "function") return v.toDate().toISOString();
    if (v instanceof Date) return v.toISOString();
    return String(v);
  } catch (e) { return ""; }
}

exports.lumiReadonly = onRequest(
  { region: "asia-southeast1", cors: true, memory: "256MiB", timeoutSeconds: 60 },
  async (req, res) => {
    res.set("Cache-Control", "no-store");
    const ip = clientIp(req);

    if (req.method === "OPTIONS") { res.status(204).send(""); return; }
    if (req.method !== "GET") { res.status(405).json({ ok: false, error: "method_not_allowed", msg: "GET only" }); return; }

    // 鉴权: 哪把钥匙 → 哪个 scope (服务端决定群)
    const auth = String(req.get("authorization") || "");
    const m = auth.match(/^Bearer\s+(.+)$/i);
    const token = m ? m[1].trim() : "";
    const cfg = await keyConfig();
    if (!cfg.enabled || !cfg.keys.length) { res.status(503).json({ ok: false, error: "disabled", msg: "API disabled / no keys configured" }); return; }
    const who = token ? matchKey(cfg, token) : null;
    if (!who) { res.status(401).json({ ok: false, error: "unauthorized", msg: "bad or missing Bearer token" }); return; }
    const allowedSet = SCOPES[who.scope];

    // 参数
    const sinceRaw = String(req.query.since || "").trim();
    const untilRaw = String(req.query.until || "").trim();
    if (!sinceRaw) { res.status(400).json({ ok: false, error: "missing_since", msg: "query param 'since' (ISO datetime) is required" }); return; }
    const since = new Date(sinceRaw);
    if (isNaN(since.getTime())) { res.status(400).json({ ok: false, error: "bad_since", msg: "'since' must be ISO datetime e.g. 2026-10-01T00:00:00Z" }); return; }
    let until = null;
    if (untilRaw) {
      until = new Date(untilRaw);
      if (isNaN(until.getTime())) { res.status(400).json({ ok: false, error: "bad_until", msg: "'until' must be ISO datetime" }); return; }
    }
    let limit = parseInt(req.query.limit, 10);
    if (!(limit > 0)) limit = MAX_LIMIT;
    if (limit > MAX_LIMIT) limit = MAX_LIMIT;

    let read = 0, ok = false;
    try {
      let q = db.collection(LOG_COL)
        .where("createdAt", ">=", admin.firestore.Timestamp.fromDate(since))
        .orderBy("createdAt", "asc");
      if (until) q = q.where("createdAt", "<=", admin.firestore.Timestamp.fromDate(until));
      q = q.limit(limit);
      const snap = await q.get();
      read = snap.size;

      const messages = [];
      let lastCreatedAt = "";
      snap.forEach(doc => {
        const d = doc.data();
        lastCreatedAt = toIso(d.createdAt) || lastCreatedAt;
        if (!allowedSet.has(String(d.chatId || ""))) return;   // 这把钥匙没权限的群 → 丢弃
        messages.push({
          createdAt: toIso(d.createdAt),
          chatName: d.chatName || GROUPS[String(d.chatId)] || "",
          who: d.who || "",
          msgType: d.msgType || "",
          text: d.text || "",
          fileName: d.fileName || "",
          tag: d.tag || "",
        });
      });
      const hasMore = read >= limit;
      ok = true;
      res.status(200).json({
        ok: true, count: messages.length, read, limit,
        since: since.toISOString(), until: until ? until.toISOString() : null,
        hasMore, nextSince: hasMore ? lastCreatedAt : null,
        messages,
      });
    } catch (e) {
      console.error("lumiReadonly query", String((e && e.message) || e));
      res.status(500).json({ ok: false, error: "query_failed", msg: String((e && e.message) || e) });
    }

    try {
      await db.collection(ACCESS_LOG_COL).add({
        at: admin.firestore.FieldValue.serverTimestamp(),
        key: who.label, scope: who.scope,
        ip, ua: String(req.get("user-agent") || "").slice(0, 200),
        since: sinceRaw, until: untilRaw || "", limit, read, ok,
      });
    } catch (e) { console.error("lumiReadonly accesslog", String((e && e.message) || e)); }
  }
);
