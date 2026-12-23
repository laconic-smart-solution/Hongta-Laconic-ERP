// =============================================================
// Firebase Config - หงต๋าอินทีเรีย
// =============================================================
// วิธีกรอกค่า:
//   1) เข้า https://console.firebase.google.com
//   2) เลือก/สร้าง Project ของบริษัท
//   3) คลิกไอคอน </> (Add app → Web)
//   4) Copy ค่าจาก firebaseConfig มาวางทับด้านล่างนี้
//   5) เปิด Authentication → Sign-in method → เปิดใช้ Google
//   6) เปิด Firestore Database → Create database (Production mode)
// =============================================================

export const firebaseConfig = {
  apiKey: "AIzaSyBzQoHMoDvP9WwY16svwx1N2LXzSGlnx2k",
  authDomain: "hongta-tracker.web.app",   // ✅ 2026-07-17 已在 GCP OAuth client 注册 web.app redirect URI 后切换 — 同域=手机/桌面登录都稳(popup+redirect都不被浏览器拦)
  projectId: "hongta-tracker",
  storageBucket: "hongta-tracker.firebasestorage.app",
  messagingSenderId: "775482042701",
  appId: "1:775482042701:web:09454a0333a79a37752f04",
  measurementId: "G-X902TPW0WP"
};

// อีเมลที่ได้สิทธิ์เข้าใช้ระบบ
// อาร์เรย์ว่าง [] = อนุญาตทุกคนที่มี Google account
// ถ้าต้องการจำกัดเฉพาะพนักงาน ให้ใส่อีเมล เช่น:
//   export const ALLOWED_EMAILS = ["a@gmail.com", "b@gmail.com"];
export const ALLOWED_EMAILS = [];

// 👑 ผู้ดูแลถาวร · 永久管理员
// อีเมลในรายการนี้เป็น "ผู้ดูแล" เสมอ — ตั้ง/แก้สิทธิ์คนอื่นได้ และตัดสิทธิ์ตัวเองไม่หลุด
// (กันเหนียวไม่ให้เผลอล็อกตัวเองออกจากระบบ) เพิ่มอีเมลเจ้าของบริษัทได้ที่นี่
export const SUPER_ADMINS = ["thanapornxie@gmail.com"];

// รายชื่อฝ่ายงาน (ใช้ใน dropdown ผู้รับผิดชอบ)
export const DEPARTMENTS = [
  "ฝ่ายขาย",
  "ฝ่ายบัญชี",
  "ฝ่ายการเงิน",
  "ฝ่ายจัดซื้อ",
  "ฝ่ายออกแบบ",
  "ฝ่ายผลิต/หน้างาน",
  "ฝ่ายไอที",
  "ผู้บริหาร"
];
