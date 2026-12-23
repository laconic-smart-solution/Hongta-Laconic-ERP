/**
 * HONGTA · จัดการรหัสผ่านพนักงาน (员工密码管理)
 * ────────────────────────────────────────────────────────────
 * ทำไมต้องมีไฟล์นี้:
 *   การ "ตั้งรหัสผ่านให้บัญชีคนอื่น" ทำจากเบราว์เซอร์ไม่ได้เด็ดขาด (ถ้าทำได้ = ใครก็ยึดบัญชีคนอื่นได้)
 *   Firebase ให้ทำได้เฉพาะฝั่งเซิร์ฟเวอร์ด้วย Admin SDK เท่านั้น → จึงต้องเป็น Cloud Function
 *
 * ⭐ จุดสำคัญที่สุด: **uid ไม่เปลี่ยน**
 *   `admin.auth().updateUser(uid, {password})` = "เติมรหัสผ่าน" ให้บัญชีเดิมที่มีอยู่แล้ว
 *   ไม่ได้สร้างบัญชีใหม่ ⇒ users/{uid}, สิทธิ์, ชื่อผู้รับผิดชอบในใบงาน ยังผูกกับคนเดิมครบทุกอย่าง
 *   หลังจากนี้คนเดิมเข้าได้ทั้ง 2 ทาง (Google เดิม + อีเมล/รหัสผ่าน) เป็นบัญชีเดียวกัน
 *   ⇒ 不新建账号, 只是给现有账号加上密码; uid/权限/数据全部不动
 *
 * 🔒 ใครสั่งได้: เฉพาะอีเมลใน SUPER_ADMINS ข้างล่าง (ตรวจจากโทเคนที่ Firebase ออกให้ ปลอมไม่ได้)
 *
 * 🚀 วิธี deploy (คุณเจสซี่):  firebase deploy --only functions:authAdmin
 *    ไม่แตะ hosting / ไม่แตะฟังก์ชันไลน์ — พังตัวนี้ตัวอื่นไม่กระทบ
 */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

// 👑 ผู้ที่กดสั่งได้ — ต้องตรงกับ SUPER_ADMINS ใน firebase-config.js (แก้ต้องแก้ทั้ง 2 ที่)
const SUPER_ADMINS = ["thanapornxie@gmail.com"];

// 🔐 รหัสผ่านตั้งต้น — ต้องตรงกับ DEFAULT_PASSWORD ใน app.js
const DEFAULT_PASSWORD = "123456789";

const db = () => admin.firestore();

function _requireSuper(req) {
  const email = String(req.auth?.token?.email || "").trim().toLowerCase();
  if (!email) throw new HttpsError("unauthenticated", "ต้องเข้าสู่ระบบก่อน · 请先登录");
  if (!SUPER_ADMINS.includes(email)) {
    throw new HttpsError("permission-denied", "เฉพาะผู้ดูแลระบบเท่านั้น · 仅限系统管理员");
  }
  return email;
}

exports.authAdmin = onCall({ region: "asia-southeast1" }, async (req) => {
  const by = _requireSuper(req);
  const action = String(req.data?.action || "");

  // ══ 1) แจกรหัสตั้งต้นให้ทุกคนที่ยังไม่เคยตั้งรหัสของตัวเอง (กดครั้งเดียวตอนเปิดใช้ระบบรหัสผ่าน) ══
  //    ⚠️ กดซ้ำได้ไม่พัง: ใครมี passwordChangedAt แล้ว = ตั้งรหัสของตัวเองไปแล้ว → **ข้าม ไม่ทับ**
  //       ถ้าไม่มีกติกาข้อนี้ กดปุ่มซ้ำทีเดียว = รหัสทุกคนถูกดีดกลับเป็น 123456789 พร้อมกันทั้งบริษัท
  //    重复点也安全: 已经自己改过密码的人会被跳过, 不会被打回初始密码
  if (action === "seedAll") {
    const res = { total: 0, seeded: 0, skipped: 0, failed: 0, skippedEmails: [], failedEmails: [] };
    let pageToken;
    do {
      const page = await admin.auth().listUsers(1000, pageToken);
      for (const u of page.users) {
        res.total++;
        if (!u.email) { res.skipped++; continue; }          // ไม่มีอีเมล = ล็อกอินด้วยรหัสผ่านไม่ได้อยู่แล้ว
        try {
          const snap = await db().doc(`users/${u.uid}`).get();
          if (snap.exists && snap.data().passwordChangedAt) { // ตั้งรหัสเองไปแล้ว → ห้ามแตะ
            res.skipped++; res.skippedEmails.push(u.email); continue;
          }
          await admin.auth().updateUser(u.uid, { password: DEFAULT_PASSWORD });
          await db().doc(`users/${u.uid}`).set({
            mustChangePassword: true,                        // ธงบังคับตั้งรหัสใหม่ตอนเข้าครั้งแรก
            passwordSeededAt: new Date().toISOString(),
            passwordSeededBy: by,
          }, { merge: true });
          res.seeded++;
        } catch (e) {
          res.failed++; res.failedEmails.push(`${u.email}: ${e.message || e}`);
        }
      }
      pageToken = page.pageToken;
    } while (pageToken);
    return res;
  }

  // ══ 2) รีเซ็ตรหัสของคนเดียว กลับเป็น 123456789 (ใช้ตอนพนักงานลืมรหัสแล้วเข้าอีเมลตัวเองไม่ได้) ══
  if (action === "resetOne") {
    const uid = String(req.data?.uid || "");
    if (!uid) throw new HttpsError("invalid-argument", "ไม่ได้ระบุว่าจะรีเซ็ตของใคร · 未指定用户");
    const u = await admin.auth().getUser(uid);            // เจอ/ไม่เจอ ให้ Firebase ตอบเอง
    await admin.auth().updateUser(uid, { password: DEFAULT_PASSWORD });
    await db().doc(`users/${uid}`).set({
      mustChangePassword: true,
      // ⚠️ ต้องล้าง passwordChangedAt ด้วย ไม่งั้นคนนี้จะเป็น "ตั้งรหัสเองแล้ว" ทั้งที่รหัสเป็นตัวกลาง
      //    (และจะถูกข้ามตอนกดแจกรหัสรอบหน้า) · 必须清掉, 否则状态对不上
      passwordChangedAt: admin.firestore.FieldValue.delete(),
      passwordResetAt: new Date().toISOString(),
      passwordResetBy: by,
    }, { merge: true });
    return { ok: true, email: u.email || "", uid };
  }

  throw new HttpsError("invalid-argument", "คำสั่งไม่ถูกต้อง · 无效指令: " + action);
});
