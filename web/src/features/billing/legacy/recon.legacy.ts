// @ts-nocheck
/**
 * Testing account-check / reconcile bar predicates, ported verbatim from client/app.js.
 * Write actions (Express upload/save/clear/notes, amount-fill, autofill) are intentionally omitted.
 * Express file status is read-only from localStorage key hongta_recon_express_v2 (Testing does not write this to the store).
 */
const VAT_RATE = 0.07;
const CLOSE_STATUSES = ["รับชำระเรียบร้อย", "ลดหนี้", "ยกเลิก", "หนี้เสีย"];
const _RECON_EXP_KEY = "hongta_recon_express_v2";
let _reconExp = null;   // { so:{fileName,at,note,rows}, ar:{...}, bi:{...}, re:{...} }
let _recArGate = {};
let _recExpWhy = new Map();

function _recNormSO(s) { return String(s || "").trim().toUpperCase().replace(/[\s_]/g, ""); }

function _orderTypeOf(p) {
  if (p.orderType) return p.orderType;
  const dn = String(p.docNumber || p.stages?.SO?.docNumber || "").toUpperCase().trim();
  for (const t of ["SN", "SX", "SF", "SS"]) if (dn.startsWith(t)) return t;
  if (dn.startsWith("STOCK")) return "Stock";
  return "SO";
}

function docLabel(p) { return (p?.docNumber || "").trim() || (p?.stages?.QT?.docNumber || "").trim() || "-"; }

function _recSoOK(s) { return /^(SO|SN)\d{5,}$/i.test(String(s || "").replace(/[\s\-_.]/g, "")); }
function _recSoNo(p) {
  const st = String(p?.stages?.SO?.docNumber || "").trim();
  return _recSoOK(st) ? st : "";
}
// 🚩 ใบที่ "มีเลขในขั้น SO แต่รูปแบบไม่ถูก" — ไม่เข้าการ์ดกระทบยอด แต่ต้องโชว์ให้ไปแก้ ไม่ปล่อยหาย
function _recSoBroken(p) {
  const st = String(p?.stages?.SO?.docNumber || "").trim();
  return !!st && !_recSoOK(st);
}
// 🧾 ใบนี้ไม่คิด VAT ไหม — SN ไม่มี VAT (เจ้าของยืนยัน 2026-07-31 + พิสูจน์จากไฟล์ Express)
//    ⭐ 2026-08-17 เจ้าของเพิ่มกติกา:「QT ใบเดียวออกได้ทั้ง SO และ SN ⇒ ตอนเปิด QT ต้องติ๊ก『ไม่มี VAT』เองได้」
//       ⇒ ธง `noVat` ที่คนติ๊กในใบงาน **ชนะทุกอย่าง** เพราะตอนเปิด QT ยังไม่มีเลข SO/SN ให้เดา
//       ใบเก่าไม่มีฟิลด์นี้ (undefined) → ตกไปใช้กติกาเดิม (เดาจากเลข SN / ประเภทออเดอร์) เหมือนเดิมเป๊ะ
//    工单上手动勾的 noVat 优先; 没勾过的老单沿用原来的 SN 判断
function _recNoVat(p) {
  if (typeof p?.noVat === "boolean") return p.noVat;
  const no = _recSoNo(p);
  if (/^SN/i.test(no)) return true;
  return (typeof _orderTypeOf === "function") && _orderTypeOf(p) === "SN";
}
function _recMoney(p) {
  const _r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const gross = Number(p?.priceGross) || 0, disc = Number(p?.priceDiscount) || 0;
  const pv = Number(p?.priceVat) || 0, pf = Number(p?.priceFinal) || 0;
  const hasBreakdown = pf > 0 || gross > 0;
  let preVat, vat, inclVat, src;
  if (hasBreakdown) {                                    // 🟢 บัญชีกรอกบิลจริง
    preVat = _r2(gross - disc);
    vat = pv || _r2(preVat * VAT_RATE);
    inclVat = pf || _r2(preVat + vat);
    src = "กรอกจริง · 实填";
  } else {                                               // 🟡 งานเก่า → คำนวณย้อน (value = รวม VAT)
    inclVat = Number(p?.value) || 0;
    // ⭐ ใบที่ **ติ๊กธง「ไม่มี VAT」เอง** (ใบใหม่ตั้งแต่ 2026-08-17) — ยอดงานไม่มี VAT ปนอยู่แล้ว ห้ามถอดออกอีก ไม่งั้นยอดหด 7%
    //    ⚠️ ใบ SN เก่าที่ยังไม่มีธง (noVat = undefined) **ต้องถอดเหมือนเดิม** — กระทบยอดกับ Express แล้วตรงเป๊ะทุกใบ (2026-07-31)
    //    老单(没有 noVat 字段)照旧除1.07; 只有手动勾过的新单才直接用
    preVat = (p?.noVat === true) ? _r2(inclVat) : _r2(inclVat / (1 + VAT_RATE));
    vat = _r2(inclVat - preVat);
    src = "ประมาณ(จากยอดคงค้าง) · 估算(按未收金额)";
  }
  if (_recNoVat(p)) { vat = 0; inclVat = preVat; src += " · SN ไม่คิด VAT·SN不含税"; }
  return { preVat, vat, inclVat, src };
}
// 💵 แปลงยอดของ「ใบงานใบนี้」ไปมาระหว่าง「รวม VAT」กับ「ก่อน VAT」 (อั้งสั่ง 2026-09-01: หน้าอนุมัติ/ฟอร์มขอแก้ยอด ให้พูดภาษาเดียวกัน = ก่อน VAT)
//    ⚠️ ช่อง「ยอดงาน」(p.value) ในฐานข้อมูล **รวม VAT อยู่แล้ว** (ยืนยันจากกล่องแยกราคาบิล: ราคาสุทธิ = (รวม−ส่วนลด)+VAT7% แล้วเซ็ตเป็นยอดงาน)
//       ⇒ เวลาจะโชว์/รับค่าเป็น「ก่อน VAT」ต้องผ่าน 2 ตัวนี้เสมอ ห้ามหาร 1.07 เองกระจายทั่วไฟล์
//    🧾 ใบที่ไม่คิด VAT (SN / ติ๊กธง「ไม่มี VAT」) → ก่อน VAT = รวม VAT (ห้ามถอดอีก ไม่งั้นยอดหด 7%)
//    p.value 本来含税; 显示/输入「税前」一律走这两个函数; 不含税单(SN/勾了noVat)两者相等
function _preVatOf(p, incl) { const n = Number(incl) || 0; return Math.round((_recNoVat(p) ? n : n / (1 + VAT_RATE)) * 100) / 100; }
function _inclVatOf(p, pre) { const n = Number(pre) || 0; return Math.round((_recNoVat(p) ? n : n * (1 + VAT_RATE)) * 100) / 100; }
// 🧾 ฐานยอดของ SO ใบเดียว — **ตัวเลขชุดเดียว** ใช้ทั้งตอนเทียบกับการ์ด ① และตอนโชว์/ส่งออก (ห้ามคิดคนละฐาน)
//    net  = ยอดหลังหักส่วนลดท้ายบิล = `_recMoney(p).preVat` (ตัวที่ทั้งหน้าจอ/ไฟล์ส่งออกใช้อยู่)
//    disc = ส่วนลดท้ายบิล (`priceDiscount`) · gross = ยอดก่อนหักส่วนลด (= net + disc)
//    ⚠️ ใบที่ยังไม่มีข้อมูลแยกบิล (priceGross/priceFinal ว่าง = งานเก่าที่กรอกแค่ยอดงาน) → ไม่มีอะไรบอกว่ามีส่วนลด
//       ⇒ disc = 0, gross = net = พฤติกรรมเดิมเป๊ะ (ห้ามเดาว่ามีส่วนลด)
//    单张SO的金额基准(全站统一): net=减整单折扣后, disc=整单折扣, gross=折扣前; 老单没有分项数据 → disc=0(与以前一致)
function _recSoBasis(p) {
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const net = _recMoney(p).preVat;
  const hasBreakdown = (Number(p?.priceFinal) || 0) > 0 || (Number(p?.priceGross) || 0) > 0;
  if (!hasBreakdown) return { net, disc: 0, gross: net, hasBreakdown: false };
  const disc = Math.max(0, r2(Number(p?.priceDiscount) || 0));
  return { net, disc, gross: r2(net + disc), hasBreakdown: true };
}
// 🧭 อธิบายส่วนต่างของการ์ด ① (SO ยังไม่มี IV) — ไล่ทีละข้อแบบเดียวกับ `_recDiffWhy` ของการ์ด ②
//    ⭐ ต้นตอ (เจ้าของแจ้ง 2026-10-27 · SO6802744 / SO6900629): ไฟล์ SO คงค้างของ Express รวมยอดจาก **บรรทัดสินค้า**
//       ส่วนระบบเทียบด้วย **ยอดหลังหักส่วนลดท้ายบิล** ⇒ ส่วนลดท้ายบิลไม่เคยถูกหักฝั่ง Express เลย
//       ใบที่มีส่วนลดท้ายบิลจึงขึ้นว่า「ยอดไม่ตรงกัน」ทั้งที่ยอดถูก (ต่างกันเท่ากับส่วนลดพอดี)
//    ⇒ ถ้าส่วนต่าง = ส่วนลดท้ายบิลของใบนั้นพอดี = อธิบายได้ ไม่ใช่ยอดต่างจริง (ยังโชว์ในกอง ไม่ได้ตัดทิ้ง)
//    ⛔ ไม่เดา/ไม่ hardcode เลข SO: ใช้เฉพาะตัวเลขของใบนั้นเอง + tolerance < 1 บาท (ตัวเดียวกับ `_recDiffWhy`)
//    ⛔ ไม่เขียนทับยอดในใบงาน (กฎ 只填空字段) — คิดโชว์อย่างเดียว
//    工单①的差额原因: Express明细合计(折扣前) vs 系统减整单折扣后 → 差额正好等于折扣 = 可解释, 不算真差额
function _recSoDiffWhy(p, hit) {
  const near = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 1;   // เพี้ยนไม่ถึง 1 บาท = ถือว่าตรง
  const B = n => "฿" + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString();
  const { net, disc, gross } = _recSoBasis(p);
  const expAmt = Number(hit?.amt) || 0;                 // ผลรวมคอลัมน์「จำนวนเงิน」จากบรรทัดสินค้าในไฟล์ Express
  if (near(net, expAmt)) return { ok: true, tag: "ตรง · 一致", why: `ยอดตรงกับไฟล์ Express ${B(expAmt)} · 与Express一致` };
  // ⭐ ยอด **ก่อนหักส่วนลด** ของระบบ ตรงกับยอดรายการสินค้าใน Express ⇒ ที่ต่างคือส่วนลดท้ายบิลล้วน ๆ
  if (disc > 0 && near(gross, expAmt)) {
    return { ok: true, tag: "อธิบายได้ด้วยส่วนลดท้ายบิล · 差额=整单折扣",
      why: `ระบบเทียบด้วยยอดหลังหักส่วนลด ${B(net)} แต่ Express รวมจากรายการสินค้า ${B(expAmt)} (ก่อนหักส่วนลด) — ต่าง ${B(disc)} = ส่วนลดท้ายบิลพอดี ⇒ ไม่ใช่ยอดต่างจริง · 差额正好是整单折扣` };
  }
  return { ok: false, tag: "⚠ ต่างจริง · 真差额",
    why: `ต่าง ${B(net - expAmt)} — ${disc > 0 ? `ไม่เท่ากับส่วนลดท้ายบิล ${B(disc)} ` : "ระบบไม่มีส่วนลดท้ายบิลให้อธิบาย "}⇒ ต้องเปิด SO/IV ตัวจริงเทียบ · 无法用整单折扣解释` };
}

// ═══ 📥 จับคู่กับไฟล์ SO คงค้างจาก Express ═══
// เก็บไว้ในเครื่องคนที่อัป (localStorage) — ไม่เขียน Firestore เพราะ settings/{id} ให้เขียนได้เฉพาะ admin
// 存在本机 localStorage(不写 Firestore: settings 只有 admin 能写)
// 🎯 กติกาที่เจ้าของวางไว้ 2026-08-01:
//    ตัวเทียบจริงมี 2 ตัว ต้องตรง 100% → เลข SO (การ์ด ①) กับ เลข IV/ลูกหนี้ (การ์ด ②)
//    ไฟล์ใบวางบิล (BI) กับ ใบเสร็จ (RE) "ไม่ใช่ตัวเทียบ" แต่เป็นหลักฐานไว้ตอบว่า "ทำไมไม่ตรง"
//    เพราะข้อมูลออนไลน์ยังไม่ครบ (เพิ่งย้ายเข้าระบบ) ที่ไม่ตรงส่วนใหญ่ = Express เดินไปออก IV/BI แล้ว แต่ระบบเรายังไม่รู้
//    对账基准只有 SO 和 IV(应收), 必须 100% 一致; BI/RE 文件只作为"为什么不一致"的证据
// ⚠️ เจ้าของยืนยัน 2026-08-01: เลขที่ต่อด้วย「-」= ใบเดียวกัน (แตกบรรทัดรายการ) ยอดรวมกันได้
//    แต่ต่อด้วย「.」= คนละใบ ห้ามรวม → ห้ามตัดจุดทิ้งตอนปรับเลขให้เทียบกัน
//    (ในไฟล์ใบวางบิลจริงมี 3 เลขฐานที่โผล่ทั้งแบบมีจุดและไม่มีจุด ถ้าตัดจุดจะกลายเป็นใบเดียวกัน)
//    「-」= 同一单的行号(可合计) · 「.」= 不同单据(不能合并)
// 🧩 重构批text: _recNormSO 已搬到 shared/text.js（见顶部 import）
const _recNum = s => Number(String(s == null ? "" : s).replace(/[",\s]/g, "")) || 0;
// 📅 Express ส่งวันที่ออกมาได้ทั้งปี 2 หลัก (15/07/69) และ 4 หลัก (15/07/2569) แล้วแต่รายงาน/วิธีส่งออก — เก็บเป็น dd/mm/yy แบบเดิมเสมอ
//    Express日期有2位和4位年份两种, 统一存成 dd/mm/yy
const _REC_DATE = /^\d{2}\/\d{2}\/\d{2}(?:\d{2})?$/, _REC_MONEY = /^-?[\d,]+\.\d{2}$/;
const _recD2 = d => String(d || "").trim().replace(/^(\d{2}\/\d{2}\/)\d{2}(\d{2})$/, "$1$2");
// 🔤 Express ส่งไฟล์ออกมาเป็นรหัสไทยเก่า TIS-620 ไม่ใช่ UTF-8 — ถ้าอ่านเป็น UTF-8 ตรงๆ หัวตารางจะกลายเป็นขยะแล้วหาคอลัมน์ไม่เจอ
function _recDecode(buf) {
  const u8 = new Uint8Array(buf);
  try { const utf = new TextDecoder("utf-8", { fatal: false }).decode(u8); if (!utf.includes("�")) return utf; } catch (e) {}
  let s = "";
  for (let i = 0; i < u8.length; i++) { const c = u8[i]; s += (c >= 0xA1 && c <= 0xFB) ? String.fromCharCode(0x0E00 + (c - 0xA0)) : String.fromCharCode(c); }
  return s;
}
function _recCsvCells(line) {
  const out = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    // ⚠️ Express ไม่ escape เครื่องหมาย " ในข้อความ (เช่น ชื่อสินค้า「อักษรไฟ PUNTHAI"H40cm」= นิ้ว) — เดิมสลับโหมดทุกครั้งที่เจอ "
    //    ⇒ ช่องหลังจากนั้นถูกกลืนรวมเป็นช่องเดียว ยอดเงินของแถวนั้นหาย (ไฟล์ SO 2/10/69 หาย 13 แถว ฿134,750)
    //    กติกา: " เปิดช่องได้เฉพาะต้นช่อง · ปิดช่องได้เฉพาะเมื่อตามด้วย , หรือจบบรรทัด · นอกนั้นเป็นตัวอักษรธรรมดา
    //    Express不转义文本里的引号: 只有在栏首才算开引号, 后面跟逗号或行尾才算闭引号
    if (c === '"') {
      if (!q && cur === "") { q = true; continue; }
      if (q && (i + 1 === line.length || line[i + 1] === ",")) { q = false; continue; }
      cur += c; continue;
    }
    if (c === "," && !q) { out.push(cur); cur = ""; continue; }
    cur += c;
  }
  out.push(cur);
  return out.map(x => x.trim());
}
// 🏷 จำแนกว่าไฟล์ที่ลากมาคือรายงานอะไร (ดูหัวรายงาน 6 บรรทัดแรก) — ผู้ใช้ไม่ต้องเลือกเอง
// 🆕 2026-10-02 (อั้งส่งไฟล์จริง 5 ไฟล์ที่เว็บอ่านไม่ออก): Express ออกรายงานเดียวกันได้หลายหน้าตา — หัวอังกฤษ / คั่นจุลภาค / ปี 4 หลัก / เรียงคนละแบบ
//    ⇒ ตัวจำแนกดูทั้งชื่อไทยและอังกฤษ · ตัวอ่านแต่ละตัวรับได้ทั้งแบบเดิมและแบบใหม่ (แบบเดิมไม่แตะ)
//    ⇒ เพิ่มชนิดที่ 5「ทะเบียน IV」(รายงานใบกำกับสินค้า) เป็นหลักฐาน: IV ใบไหนถูกยกเลิก (*) / เก็บเงินแล้ว (Y)
//    ⚠️ ivr ต้องอยู่ก่อน so — คำว่า「ใบสั่งขาย」โผล่ในหัวรายงานอื่นได้
//    同一报表Express可导出多种格式(英文表头/逗号分隔/4位年份), 识别器和解析器两种都认; 新增第5种「发票登记」作证据
const _RECON_KINDS = [
  { kind: "ivr", re: /รายงานใบกำกับสินค้า/, label: "ทะเบียน IV (ใบกำกับสินค้า) · 发票登记", use: "หลักฐานอธิบาย · 证据", basis: "incl" },
  { kind: "so", re: /สินค้าค้างส่ง|ใบสั่งขาย/, label: "SO คงค้าง · 未结SO", use: "เทียบการ์ด ① · 对①", basis: "pre" },
  { kind: "ar", re: /ลูกหนี้คงค้าง|A\/R\s*Balance/i, label: "ลูกหนี้คงค้าง · 应收明细", use: "เทียบการ์ด ② / 2.1 / 2.2 / ③ · 对②", basis: "incl" },
  { kind: "bi", re: /ใบวางบิล/, label: "ใบวางบิล · 放单", use: "หลักฐานอธิบาย · 证据", basis: "incl" },
  { kind: "re", re: /รับชำระหนี้/, label: "รับชำระหนี้ · 收款", use: "หลักฐานอธิบาย · 证据", basis: "incl" },
];
function _recKindOf(lines) { const head = lines.slice(0, 6).join(" "); return _RECON_KINDS.find(k => k.re.test(head)) || null; }
// ① ไฟล์ SO คงค้าง = ตาราง CSV จริง แต่มีหัวรายงาน 7 แถว + หัวตารางซ้ำทุกหน้า + 1 SO แตกได้หลายแถว (ต้องรวมยอด)
//    มี 2 แบบ: 「เรียงตามใบสั่งขาย」ชื่อลูกค้าอยู่ในแถวเดียวกัน · 「แยกตามลูกค้า」ชื่อลูกค้าเป็นแถวหัวกลุ่มของตัวเอง (ชื่อ + รหัสลูกค้า)
//    ⚠️ แบบแยกตามลูกค้า Express ตัดหัวคอลัมน์กลางคำ →「วันที่ส่งขอเ」「ลขที่ใบสั่งขาย」จึงหาด้วย「ลขที่ใบสั่งขา」(ไม่มี เ นำหน้า)
function _recParseSO(lines) {
  const hdrLine = lines.find(l => l.includes("ลขที่ใบสั่งขา"));
  if (!hdrLine) return { rows: [], err: "ไม่เจอหัวตาราง「เลขที่ใบสั่งขาย」· 找不到表头" };
  const hdr = _recCsvCells(hdrLine);
  const iSO = hdr.findIndex(h => /ลขที่ใบสั่งขา/.test(h)), iAmt = hdr.findIndex(h => /จำนวนเงิน/.test(h));
  const iCus = hdr.findIndex(h => /ชื่อลูกค้า/.test(h));
  let iQt = hdr.findIndex(h => /QT/.test(h));
  if (iQt < 0) iQt = hdr.findIndex(h => /^อ้างอิง/.test(h));
  if (iSO < 0 || iAmt < 0) return { rows: [], err: "ไม่เจอคอลัมน์เลขที่ SO หรือจำนวนเงิน · 缺SO号/金额列" };
  const map = new Map();
  let curCust = "";                                              // ชื่อลูกค้าจากแถวหัวกลุ่ม (แบบแยกตามลูกค้า)
  for (const l of lines) {
    const c = _recCsvCells(l);
    if (iCus >= 0 && c.length === 3 && !c[0] && c[iCus] && c[2]) { curCust = c[iCus]; continue; }
    // 📏 กฎจากเจ้าของ: "ถ้ามี - ต่อท้าย แปลว่าเลขข้างหน้าจะเป็นอะไรก็ตาม คือเลขที่ SO"
    //    → ตัดเฉพาะ「-ลำดับรายการ」ท้ายสุดออก ที่เหลือทั้งก้อนคือเลขที่ใบ (จุดจึงติดมาด้วยเสมอ = คนละใบ)
    //    SO6400895-  1 → SO6400895 · SO6601980.1-  1 → SO6601980.1 · SO6601980.1-  2 → SO6601980.1 (รวมยอดกับบรรทัดก่อน)
    const _cell = String(c[iSO] || "").trim();
    const m = _cell.match(/^(.+?)\s*-\s*\d+$/);
    if (!m || !/^S[ON]\d{4,}/i.test(m[1])) continue;
    const k = _recNormSO(m[1]);
    const cust = (iCus >= 0 && c[iCus]) || curCust;
    const cur = map.get(k) || { key: m[1].toUpperCase(), amt: 0, cust: cust || "", ref: iQt >= 0 ? (c[iQt] || "") : "", n: 0 };
    cur.amt += _recNum(c[iAmt]); cur.n++;
    if (!cur.cust && cust) cur.cust = cust;
    map.set(k, cur);
  }
  return { rows: [...map.values()].map(r => ({ ...r, amt: Math.round(r.amt * 100) / 100 })) };
}
// ② ไฟล์ลูกหนี้คงค้าง = รายงานพิมพ์ 2 ระดับ · แถวหลักเป็น IV/SR/DR ได้ · แถวย่อย = ตัดยอดโดย SR/DR/RE
// ⭐ ใบลดหนี้ (SR/CN) ใน Express มี 2 แบบ — เจ้าของอธิบายไว้ 2026-08-05 · นับจากไฟล์จริง 5/8/69 ยืนยันแล้วทั้งคู่:
//    แบบ ① 「หักจาก IV เลย」      → โผล่เป็น **แถวลูก「ตัดยอดโดย」** ใต้ IV ⇒ ยอดคงค้างของ IV นั้นลดลงแล้ว (ไฟล์จริงมี 6 แถว)
//    แบบ ② 「เก็บไว้ตัดตอนรับชำระ」→ โผล่เป็น **แถวหลักของตัวเอง ยอดคงค้างติดลบ** + ท้ายบรรทัดอ้างอิงเลข IV ที่ออกมาจาก
//        (ไฟล์จริงมี 5 ใบ เช่น SR6900008 −14,980 จาก IV2600831 · DR6900001 +251.45 ก็เป็นแบบนี้ ฝั่งเพิ่มหนี้)
//    ⇒ ต้องแยก `credits` ออกจาก `rows` ไม่งั้นเลข SRxxxx ถูกเอาไปหาในช่อง IV ของเรา แล้วตกกอง「มีแต่ใน Express」ทุกใบ
//    减账单在 Express 有两种: ①直接冲 IV(子行) ②挂着等收款时冲(独立主行,余额为负) — 必须分开存
function _recParseAR(lines) {
  const rows = [], subs = [], credits = [];
  let lastMain = "";                                             // แถวหลักล่าสุด (IV หรือ SR/DR) — แถวลูกเกาะกับตัวนี้
  for (const l0 of lines) {
    // 🆕 แบบคั่นจุลภาค (A/R Balance Detail Report · 2026-10-02): แต่ละช่องเป็นเซลล์ของตัวเอง ปี 4 หลัก ไม่มีคอลัมน์ BI
    //    แถวหลัก = มีเซลล์วันที่ **ก่อน** เลขเอกสาร · แถวลูก「Apply by」= เลขเอกสารแล้ว **ตามด้วย** วันที่ + ยอด
    //    แถวหลักที่เป็น RE/RN (ใบเสร็จรับไม่ครบ มี ! นำ) ไม่ใช่ใบแจ้งหนี้ → ไม่เก็บ แต่ต้องขยับ lastMain กันแถวลูกเกาะผิดใบ
    //    逗号分隔格式: 主行=日期在单号前; 子行=单号后跟日期和金额; RE/RN主行不收但要移动lastMain
    const c = _recCsvCells(l0);
    if (c.length >= 9) {
      const isDoc = x => /^(?:IV|SR|DR|CN|RE|RN)\d{5,}(?:[.-]\w+)?$/.test(x);
      const iDate = c.findIndex(x => _REC_DATE.test(x));
      // ⚠️ หาเลขเอกสาร **หลัง** ช่องวันที่เท่านั้น — ช่องแรกเป็นคำอธิบาย/อ้างอิง ซึ่งบางใบพิมพ์เลข IV ล้วน ๆ ไว้
      let iDoc = iDate >= 0 ? c.findIndex((x, i) => i > iDate && isDoc(x)) : -1;
      const isMain = iDoc >= 0;
      if (!isMain) iDoc = c.findIndex((x, i) => i > 0 && isDoc(x));
      if (iDoc < 0) continue;
      if (isMain) {
        lastMain = c[iDoc];
        if (/^R/i.test(c[iDoc])) continue;
        const rest = c.slice(iDoc + 1);
        const nums = rest.filter(x => _REC_MONEY.test(x)).map(_recNum);
        const row = {
          key: c[iDoc], date: _recD2(c[iDate]),
          billAmt: nums[0] || 0, paidAmt: nums[1] || 0,
          amt: nums.length >= 3 ? nums[2] : (nums[0] || 0),
          bi: rest.find(x => /^BI\d{5,}/.test(x)) || "",
          so: rest.find(x => /^S[ON]\d{5,}/.test(x)) || "",
        };
        if (/^IV/i.test(row.key)) rows.push(row);
        else credits.push({ ...row, ofIv: rest.find(x => /^IV\d{5,}/.test(x)) || "" });
      } else if (!/^IV/i.test(c[iDoc]) && _REC_DATE.test(c[iDoc + 1] || "") && _REC_MONEY.test(c[iDoc + 2] || "")) {
        subs.push({ key: c[iDoc], date: _recD2(c[iDoc + 1]), amt: _recNum(c[iDoc + 2]), of: lastMain });
      }
      continue;
    }
    const l = l0.replace(/"/g, "");
    const mMain = l.match(/(\d{2}\/\d{2}\/\d{2}(?:\d{2})?)\s+((?:IV|SR|DR|CN)\d{5,}(?:\.\d+)?)\s/);
    if (mMain) {
      const nums = (l.match(/-?[\d,]+\.\d{2}/g) || []).map(_recNum);
      const row = {
        key: mMain[2], date: _recD2(mMain[1]),
        billAmt: nums[0] || 0, paidAmt: nums[1] || 0,
        amt: nums.length >= 3 ? nums[2] : (nums[0] || 0),        // ยอดคงค้าง
        bi: (l.match(/\bBI\d{5,}\b/) || [])[0] || "",
        so: (l.match(/\bSO\d{5,}(?:\.\d+)?\b/) || [])[0] || "",
      };
      lastMain = row.key;
      // 🧾 แถวหลักที่ไม่ใช่ IV = ใบลดหนี้/เพิ่มหนี้ที่ยัง「ลอย」รอเอาไปตัดตอนรับชำระ (แบบ ②)
      //    ช่องท้ายบรรทัดของแถวพวกนี้เป็นเลข **IV** ที่ออกใบมาจาก ไม่ใช่เลข SO เหมือนแถว IV ปกติ
      if (/^IV/i.test(row.key)) rows.push(row);
      else credits.push({ ...row, ofIv: (l.match(/\bIV\d{5,}\b/) || [])[0] || "" });
      continue;
    }
    const mSub = l.match(/\b((?:SR|DR|RE|RN|CN)\d{5,})\b\s+(\d{2}\/\d{2}\/\d{2})\s+(-?[\d,]+\.\d{2})/);
    if (mSub) subs.push({ key: mSub[1], date: mSub[2], amt: _recNum(mSub[3]), of: lastMain });
  }
  return { rows, subs, credits };
}
// 🔎 ตัวช่วยอ่านผลจากไฟล์ลูกหนี้ — ใช้ร่วมกันทั้งตารางส่วนต่างและการ์ด「SR รอตัดหนี้」
//    คืน: subsOf(IV) = แถว「ตัดยอดโดย」ของ IV นั้น · creditsFloat = SR/DR ลอยทั้งหมด
function _recArIndex() {
  const ar = (_recLoadExp() || {}).ar || {};
  const byIv = new Map();
  (ar.subs || []).forEach(s => {
    const k = _recNormSO(s.of); if (!k) return;
    if (!byIv.has(k)) byIv.set(k, []);
    byIv.get(k).push(s);
  });
  return { has: !!(ar.rows || []).length, subsOf: iv => byIv.get(_recNormSO(iv)) || [], credits: ar.credits || [] };
}
// ➖ แยกยอดที่ถูกตัดออกจาก IV ว่าเป็น「ลดหนี้」หรือ「รับชำระ」 — SR/CN = ลดหนี้ · RE/RN = เงินเข้า · DR = เพิ่มหนี้
function _recCutSplit(subs) {
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;   // 🔒 ประกาศในตัวเอง — `_r2` ก้อนใหญ่อยู่ท้ายไฟล์ (แพทเทิร์นเดียวกับ _recMoney)
  let sr = 0, re = 0, dr = 0;
  (subs || []).forEach(s => {
    const k = String(s.key || "").toUpperCase(), a = Math.abs(Number(s.amt) || 0);
    if (/^(SR|CN)/.test(k)) sr += a; else if (/^(RE|RN)/.test(k)) re += a; else if (/^DR/.test(k)) dr += a;
  });
  return { sr: r2(sr), re: r2(re), dr: r2(dr), docs: (subs || []).map(s => s.key).join(", ") };
}
// 🔎 เลขที่ SR/DR ใบนี้ Express รู้จักไหม และอยู่สถานะไหน — "cut" ตัดจาก IV แล้ว · "float" ลอยรอตัด · "" ไม่มีในไฟล์
function _recSrState(docNo) {
  const k = _recNormSO(docNo); if (!k) return "";
  const ar = (_recLoadExp() || {}).ar || {};
  if ((ar.subs || []).some(s => _recNormSO(s.key) === k)) return "cut";
  if ((ar.credits || []).some(c => _recNormSO(c.key) === k)) return "float";
  return "";
}
// 🧭 อธิบายส่วนต่างของ IV ที่ยอดไม่ตรง — ไล่ทีละข้อ หยุดที่ข้อแรกที่ลงตัว
//    ⚠️ คิดโชว์อย่างเดียว **ไม่เขียนทับยอดในใบงานเลย** (กฎ 只填空字段 / ห้ามระบบเขียนเอง)
//    เหตุที่ต้องไล่หลายข้อ: ยอดในใบงานของแต่ละใบไม่ได้กรอกมาตรฐานเดียวกัน — บางใบเป็นยอดเต็ม บางใบหักลดหนี้ไปแล้ว
function _recDiffWhy(p, hit) {
  const near = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 1;   // เพี้ยนไม่ถึง 1 บาท = ถือว่าตรง (เศษ VAT)
  const mine = _recMoney(p).inclVat;
  const full = Number(hit?.billAmt) || 0;                       // ยอดในบิล (ก่อนถูกตัด)
  const out  = Number(hit?.amt) || 0;                           // ยอดคงค้าง (หลังถูกตัด)
  const cut  = _recCutSplit(_recArIndex().subsOf(hit?.key));
  const srAmt = Number(p?.stages?.SR?.amount) || 0;
  const srNo  = String(p?.stages?.SR?.docNumber || "").trim();
  const srSys = (p?.srNeeded && !p?.stages?.SR?.pending) ? srAmt : 0;   // ยอดที่ระบบเราหักออกไปแล้วจริง
  const B = n => "฿" + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString();

  if (near(mine, out)) return { ok: true, tag: "ตรง · 一致", why: "ยอดตรงกับยอดคงค้าง Express · 与Express未收金额一致" };

  // ① ยอดตั้งหนี้ตรงกัน — ที่ต่างเพราะ Express ตัดยอดไปแล้ว (ลดหนี้ / รับชำระบางส่วน)
  if (near(mine, full) && (cut.sr || cut.re || cut.dr)) {
    const part = [cut.sr ? `ลดหนี้ ${B(cut.sr)}` : "", cut.re ? `รับชำระแล้ว ${B(cut.re)}` : "", cut.dr ? `เพิ่มหนี้ ${B(cut.dr)}` : ""].filter(Boolean).join(" + ");
    return { ok: true, tag: "Express ตัดยอดแล้ว · Express已冲销", why: `ยอดตั้งหนี้ตรงกัน (${B(full)}) — ต่างเพราะ ${part}${cut.docs ? ` [${cut.docs}]` : ""} · 开票金额一致,差额来自冲销` };
  }
  // ② ระบบเรายังไม่หักลดหนี้ แต่หักแล้วตรงพอดี (SR ติ๊ก「เก็บไว้ตัดตอนรับชำระ」ก็มาทางนี้)
  if (srAmt && near(mine - srAmt, out)) {
    return { ok: true, tag: "หัก SR แล้วตรง · 减SR后一致", why: `ยอดในใบงานยังไม่หักลดหนี้ ${srNo || "SR"} ${B(srAmt)} — หักแล้วตรงกับ Express · 工单金额未减SR,减后一致` };
  }
  // ③ ยอดในใบงานหักลดหนี้ไปแล้ว แต่ Express ยังไม่ตัด (หรือยังไม่ได้ออกใบ SR ใน Express)
  if (srAmt && near(mine + srAmt, full)) {
    const st = _recSrState(srNo);
    return {
      ok: st !== "",
      tag: st === "" ? "⚠ Express ยังไม่ออก SR · Express未开SR" : "SR ยังไม่ตัด · SR未冲销",
      why: st === ""
        ? `ระบบเรามีใบลดหนี้ ${srNo || "SR"} ${B(srAmt)} แต่หาไม่เจอในไฟล์ Express เลย — ต้องไปออกใบลดหนี้ใน Express · 系统有SR但Express里查无此单`
        : `ยอดในใบงานหักลดหนี้ ${srNo || "SR"} ${B(srAmt)} ไปแล้ว แต่ Express ยังไม่ตัดจาก IV ใบนี้ · 工单已减SR,Express尚未冲销`,
    };
  }
  // ④ ระบบหัก SR ไปแล้ว และตรงกับยอดในบิลพอดี (ทางกลับของข้อ ②)
  if (srSys && near(mine + srSys, out)) {
    return { ok: true, tag: "หัก SR ซ้ำ · 重复减SR", why: `ระบบหักลดหนี้ ${B(srSys)} ไปแล้ว แต่ Express ยังไม่หัก — ยอดคงค้างจริงคือ ${B(out)} · 系统已减,Express未减` };
  }
  return { ok: false, tag: "⚠ ต่างจริง · 真差额", why: `อธิบายด้วยลดหนี้/รับชำระไม่ได้ ต่าง ${B(mine - out)} — ต้องเปิดใบกำกับตัวจริงเทียบ · 无法用冲销解释,需对原始发票` };
}
// ③ ไฟล์ใบวางบิล = แถวแม่ BI + แถวลูกผูก SO ↔ IV (นี่คือหลักฐานชิ้นสำคัญที่สุด)
function _recParseBI(lines) {
  const rows = [], links = [];
  let curBI = "";
  for (const l0 of lines) {
    const l = l0.replace(/"/g, "");
    const mP = l.match(/(\d{2}\/\d{2}\/\d{2})\s+(BI\d{5,})\s+(\d{2}\/\d{2}\/\d{2})/);
    if (mP) {
      const nums = (l.match(/-?[\d,]+\.\d{2}/g) || []).map(_recNum);
      curBI = mP[2];
      // 📅 วันที่ 2 ในแถวใบวางบิล = วันนัดชำระ/ครบกำหนด (เก็บไว้ใช้เติม BI.dueDate) · 第二个日期=约定付款日
      rows.push({ key: mP[2], date: mP[1], dueDate: mP[3], billAmt: nums[0] || 0, amt: nums.length >= 2 ? nums[1] : (nums[0] || 0) });
      continue;
    }
    // ⚠️ เลข SO มีลำดับต่อท้ายได้ (SO6500124.1) และมีวันที่คั่นก่อนเลข IV ได้
    const mC = l.match(/\b(SO\d{5,}(?:\.\d+)?)(?:-\s*\d+)?\s+(?:\d{2}\/\d{2}\/\d{2}\s+)?(IV\d{5,})\s+(\d{2}\/\d{2}\/\d{2})\s+(-?[\d,]+\.\d{2})/);
    if (mC) links.push({ so: mC[1], iv: mC[2], date: mC[3], amt: _recNum(mC[4]), bi: curBI });
  }
  return { rows, links };
}
// ④ ไฟล์รับชำระหนี้ = แถวแม่ RE/RN + แถวลูกผูก IV (ใช้ตอบว่า "เก็บเงินไปแล้ว")
function _recParseRE(lines) {
  const rows = [], links = [];
  let cur = "", curDate = "", curVoid = false;
  for (const l0 of lines) {
    const l = l0.replace(/"/g, "");
    const mP = l.match(/(\d{2}\/\d{2}\/\d{2})\s+((?:RE|RN)\d{5,})\s/);
    if (mP) { const nums = (l.match(/-?[\d,]+\.\d{2}/g) || []).map(_recNum); cur = mP[2]; curDate = mP[1]; curVoid = false; rows.push({ key: mP[2], date: mP[1], amt: nums[0] || 0 }); continue; }
    // 🆕 รายงาน「แยกตามพนักงานขาย(วันที่รับชำระ)」(2026-10-02): เลขใบเสร็จมา **ก่อน** วันที่ · มี * นำ = ใบเสร็จถูกยกเลิก · เลขมี .A ต่อท้ายได้
    //    ⛔ ใบเสร็จที่ถูกยกเลิก: แถวลูกของมัน **ไม่นับว่าเก็บเงินแล้ว** (ไม่งั้นระบบจะบอกให้ปิดงานจากใบเสร็จที่ไม่มีจริง)
    //    按业务员排的收款报表: 收据号在日期前; 带*=已作废, 其子行不算已收款
    const mQ = l.match(/^\s*([*!>]?)\s*((?:RE|RN)\d{5,}(?:\.\w+)?)\s+(\d{2}\/\d{2}\/\d{2}(?:\d{2})?)\s/);
    if (mQ) {
      const nums = (l.match(/-?[\d,]+\.\d{2}/g) || []).map(_recNum);
      cur = mQ[2]; curDate = _recD2(mQ[3]); curVoid = mQ[1] === "*";
      const row = { key: mQ[2], date: curDate, amt: nums[0] || 0 };
      if (curVoid) row.void = 1;
      rows.push(row);
      continue;
    }
    // ⚠️ เลข IV ต่อท้ายด้วย「.1」หรือ「-1」= **คนละใบ** (ทะเบียน IV ยืนยัน: IV2601840 / IV2601840-1 / IV2601840-2 ออกจากคนละ SO) → เก็บทั้งเลข ห้ามตัด
    //    (ต่างจากเลข SO ที่「-  1」= ลำดับรายการในใบเดียวกัน) · NV = ใบกำกับไม่มี VAT
    const mC = l.match(/^\s*((?:IV|NV)\d{5,}(?:[.-]\w+)?)\s+(?:\d{2}\/\d{2}\/\d{2}(?:\d{2})?\s+)?(-?[\d,]+\.\d{2})/);
    if (mC && !curVoid) links.push({ iv: mC[1], amt: _recNum(mC[2]), re: cur, date: curDate });
  }
  return { rows, links };
}
// ⑤ ทะเบียน IV =「รายงานใบกำกับสินค้า เรียงตามเลขที่」— IV/NV ทุกใบที่ Express เคยออก (แถวหัว 12 ช่อง + แถวรายการสินค้าใต้ใบ ซึ่งข้ามไป)
//    ไม่ใช่ตัวเทียบ เป็น **หลักฐาน** ตอบกอง「IV มีแต่ในระบบเรา」ได้ตรง ๆ ว่า Express ยังมีใบนี้ไหม:
//      * นำหน้าเลข = ถูกยกเลิก (ท้ายรายงานเขียนกำกับไว้เอง) · ช่องสุดท้าย「เก็บเงิน」Y = เก็บครบแล้ว / N = ยังค้าง
//    ⚠️ รายงานนี้ถูกกรองตามพนักงานขาย/ลูกค้าตอนสั่งพิมพ์ได้ ⇒「ไม่เจอในทะเบียน」ยังไม่ใช่หลักฐานว่าถูกลบ (ไฟล์ 2/10/69 ขาด 4 ใบที่ยังค้างอยู่จริง)
//    发票登记(证据): *=已作废, 末列Y=已收款/N=未收; 报表可能被筛选过, 查不到≠已删除
function _recParseIVR(lines) {
  const rows = [];
  for (const l of lines) {
    const c = _recCsvCells(l);
    if (c.length < 12 || !_REC_DATE.test(c[1])) continue;
    const m = /^([*>]?)\s*((?:IV|NV)\d{5,}(?:[.-]\w+)?)$/.exec(c[0]);   // IV2601840-1 / -2 = คนละใบ (คนละ SO) เก็บทั้งเลข
    if (!m) continue;
    const row = { key: m[2], date: _recD2(c[1]), cust: c[2], amt: _recNum(c[8]), so: c[10] };
    if (c[11] === "Y") row.paid = 1;
    if (m[1] === "*") row.void = 1;
    rows.push(row);
  }
  return { rows };
}
function _recParseExpress(buf) {
  const lines = _recDecode(buf).split(/\r?\n/);
  const k = _recKindOf(lines);
  if (!k) return { err: "ไม่รู้จักรายงานนี้ — รองรับ: SO คงค้าง / ลูกหนี้คงค้าง / ใบวางบิล / รับชำระหนี้ / ใบกำกับสินค้า · 无法识别报表类型" };
  const out = { kind: k.kind, label: k.label, use: k.use, basis: k.basis };
  Object.assign(out, k.kind === "so" ? _recParseSO(lines) : k.kind === "ar" ? _recParseAR(lines) : k.kind === "bi" ? _recParseBI(lines) : k.kind === "ivr" ? _recParseIVR(lines) : _recParseRE(lines));
  return out;
}
function _recLoadExp() {
  if (_reconExp) return _reconExp;
  _reconExp = {};
  try { const raw = localStorage.getItem(_RECON_EXP_KEY); if (raw) _reconExp = JSON.parse(raw) || {}; } catch (e) {}
  return _reconExp;
}
// 🔎 หลักฐานจากไฟล์ BI/RE — ใช้ตอบว่า "ใบนี้ไม่ตรงเพราะอะไร"
function _recEvidence() {
  const exp = _recLoadExp();
  const soToIv = new Map(), ivToSo = new Map(), ivToRe = new Map();
  ((exp.bi && exp.bi.links) || []).forEach(x => {
    if (x.so && !soToIv.has(_recNormSO(x.so))) soToIv.set(_recNormSO(x.so), x);
    if (x.iv && !ivToSo.has(_recNormSO(x.iv))) ivToSo.set(_recNormSO(x.iv), x);
  });
  ((exp.re && exp.re.links) || []).forEach(x => { if (x.iv && !ivToRe.has(_recNormSO(x.iv))) ivToRe.set(_recNormSO(x.iv), x); });
  // 🧾 ทะเบียน IV (ไฟล์ชนิดที่ 5) — บอกได้ว่า IV ใบนี้ Express ยกเลิกแล้ว / เก็บเงินแล้ว / ยังค้าง
  const ivReg = new Map();
  ((exp.ivr && exp.ivr.rows) || []).forEach(r => { const k = _recNormSO(r.key); if (k && !ivReg.has(k)) ivReg.set(k, r); });
  return { soToIv, ivToSo, ivToRe, ivReg, hasIVR: ivReg.size > 0, hasBI: !!(exp.bi && exp.bi.links && exp.bi.links.length), hasRE: !!(exp.re && exp.re.links && exp.re.links.length) };
}
function _recWhySO(p, ev) {   // SO ที่ระบบเรามีแต่ Express ไม่มีแล้ว → เพราะอะไร
  const hit = ev.soToIv.get(_recNormSO(_recSoNo(p)));
  if (hit) return `Express ออก ${hit.iv} แล้วเมื่อ ${hit.date}${hit.bi ? ` (ใบวางบิล ${hit.bi})` : ""} → ควรกรอกเลข IV กลับเข้าระบบ · 已开IV,请回填`;
  return ev.hasBI ? "ไม่เจอในไฟล์ใบวางบิลด้วย — อาจปิด/ยกเลิกฝั่ง Express · 放单文件里也没有" : "อัปไฟล์ใบวางบิลเพิ่มจะบอกได้ว่าออก IV ไปหรือยัง · 上传放单文件可查明";
}
function _recWhyIV(iv, ev) {  // IV ที่ Express มีแต่ระบบเราไม่มี → ไปเติมที่งานไหน
  const hit = ev.ivToSo.get(_recNormSO(iv));
  return hit ? `มาจากงาน ${hit.so}${hit.bi ? ` (ใบวางบิล ${hit.bi})` : ""} → ไปเติมเลข IV ที่งานนั้น · 去该工单回填IV号` : (ev.hasBI ? "ผูกกับเลข SO ไม่ได้จากไฟล์ใบวางบิล · 放单文件里查不到对应SO" : "อัปไฟล์ใบวางบิลเพิ่มจะบอกได้ว่าเป็นงานไหน · 上传放单文件可查明");
}
const _recIvNo = p => String(p?.stages?.IV?.docNumber || "").trim().toUpperCase();
// 🧾 กอง「IV มีแต่ใน Express」— บอกเหตุผลรายใบจากของจริง (อั้งทัก 2026-10-02:「ขนาดว่ามีเลขที่ IV แล้วก็ยังบอกให้ไปเติมข้อมูล」)
//   ต้นตอ: เดิมดูแค่ไฟล์ใบวางบิลว่า IV มาจาก SO ไหน แล้วบอก「ไปเติมเลข IV ที่งานนั้น」**โดยไม่เคยค้นว่ามีใบงานถือเลข IV นี้อยู่แล้วหรือยัง**
//   กอง ② ที่เอามาเทียบ รับเฉพาะใบที่ผ่านประตู active → !ปิดงาน → SO/SN → !รับชำระ
//   ⇒ ใบที่ถือเลขครบแต่ตกประตูใดประตูหนึ่ง จะไม่ถูกจับคู่ แล้วโดนบอกให้ไปเติมเลขทั้งที่มีอยู่แล้ว (เรื่องเดียวกับฝั่ง SO ที่แก้ไว้ใน _recExpWhyOne)
//   `holder` = ใบงานที่ถือเลข IV นี้ · `soJob` = ใบงานของ SO ที่ไฟล์ใบวางบิลบอกว่า IV นี้ออกมาจาก · ประตูใช้ชุดเดียวกับ renderReconcile (_recArGate)
//   只在Express的IV: 先查有没有工单已持有该IV号, 有就说明它为什么没进②(已取消/已结案/非SO·SN/已登记收款), 不再叫人去回填
function _recIvExpWhy(r, ev, holder, soJob) {
  const iv = String(r.key || "").trim();
  const g = _recArGate || {};
  const lbl = p => _recSoNo(p) || docLabel(p);                  // ไม่ escape ตรงนี้ — _reconListDraw escape ทั้งเซลล์ให้อยู่แล้ว
  if (holder) {
    const head = `ใบงาน ${lbl(holder)} มีเลข ${iv} อยู่แล้ว ไม่ต้องเติม`;
    if (g.active && !g.active(holder)) return `🚫 ${head} — แต่ใบนี้「ยกเลิกแล้ว」ในระบบเรา ขณะที่ Express ยังค้างยอดอยู่ → เช็คว่ายกเลิกถูกใบไหม หรือไปตัดฝั่ง Express · 工单已有此IV但已取消`;
    if (g.recClosed && g.recClosed(holder)) return `✅ ${head} — แต่「ปิดงานแล้ว: ${String(holder.closeStatus || "").trim()}」จึงไม่เข้ากระทบยอด ขณะที่ Express ยังค้างยอดอยู่ → ต้องไปตัดฝั่ง Express · 已结案,Express仍挂账`;
    if (g.isSoSn && !g.isSoSn(holder)) return `🔀 ${head} — แต่เป็นประเภท ${String(_orderTypeOf(holder))} ไม่ใช่ SO/SN กระทบยอดนับแค่ SO/SN · 非SO/SN单`;
    if (g.hasRE && g.hasRE(holder)) {
      const re = String(holder.stages?.PAID?.docNumber || "").trim();
      return `💰 ${head} — ระบบเราลงรับชำระแล้ว${re ? ` (${re})` : ""} แต่ Express ยังค้างยอดอยู่ → เช็คว่ารับครบจริงไหม หรือไปตัดรับชำระฝั่ง Express · 系统已登记收款,Express仍未冲销`;
    }
    return `⚠️ ${head} — เปิดใบงานเช็คเลข/ขั้นตอนอีกที · 工单已有此IV号`;
  }
  if (soJob) {
    const cur = _recIvNo(soJob);
    if (cur && _recNormSO(cur) !== _recNormSO(iv)) return `⚠️ งาน ${lbl(soJob)} มีเลข IV อยู่แล้ว แต่เป็น ${cur} ไม่ใช่ ${iv} → เช็คว่าเลขไหนถูก (Express อาจออก IV ใหม่ หรือออกหลายใบจาก SO เดียว) · 该工单已有另一个IV号`;
  }
  return _recWhyIV(iv, ev);
}
// ═══ 🟡 กอง「SO มีแต่ใน Express」— บอกรายใบว่าทำไมจับคู่ไม่ได้ (อั้งเจอเอง 2026-08-17) ═══
//   ปัญหา: การ์ดเขียนป้ายว่า「ระบบเราไม่มี」แต่เกณฑ์จริงคือ「หาคู่ในกอง c1 ไม่เจอ」ซึ่งเป็นคนละเรื่อง
//          อั้งไล่มือทั้ง 23 ใบแล้วพบว่า **15 ใบ (฿711,243 = 91% ของยอด) มีในระบบ** แค่ถูกประตูใน c1 ตัดออก
//   ⭐ ประตูที่ตัดใบออกจาก c1 มี 5 บาน + อีก 1 เคสคือ「อยู่ใน c1 แล้วแต่เลข SO ใช้จับคู่ไม่ได้」
//      ⇒ ต้องใช้ **ประตูชุดเดียวกับที่การ์ดใช้จริง** ไม่ใช่เขียนเกณฑ์ใหม่ (บทเรียนเดิม: การ์ดกับบล็อกใช้คนละเกณฑ์ = เลขไม่ตรงกันเอง)
//      ⇒ เลยรับ `g` = ชุด predicate จาก renderReconcile() เข้ามาตรง ๆ
//   ⭐ และ **ค้นใบงานจากเลข QT ที่ไฟล์ Express ให้มาด้วย** (คอลัมน์อ้างอิง) — เดิมค้นแค่เลข SO จึงไม่เคยเจอ
//   逐单说明为什么落在「只在Express」: 用 renderReconcile 里同一套判断, 并用Express给的QT号反查工单
function _recExpWhyMap(m, g) {
  const out = new Map();
  if (!m || !Array.isArray(m.onlyExp) || !m.onlyExp.length) return out;
  const byDoc = new Map();
  const put = (v, p) => { const k = _recNormSO(v); if (k && !byDoc.has(k)) byDoc.set(k, p); };
  // 🔎 เลข SO ก่อน (ตัวจับคู่หลัก) แล้วค่อยเลข QT — เลข SO กับ QT ขึ้นต้นต่างกันจึงไม่ทับกัน
  (projects || []).forEach(p => { put(p.stages?.SO?.docNumber, p); put(p.docNumber, p); });
  (projects || []).forEach(p => { put(p.stages?.QT?.docNumber, p); put(p.qtNumber, p); });
  m.onlyExp.forEach(r => {
    const viaSo = byDoc.get(_recNormSO(r.key));
    const p = viaSo || byDoc.get(_recNormSO(r.ref));
    out.set(_recNormSO(r.key), _recExpWhyOne(p, r, g, !viaSo && !!p));
  });
  return out;
}
// 🗂 แยกกอง「มีแต่ใน Express」เป็น 3 ก้อนตาม kind — ใช้แพตเทิร์นเดียวกับกล่อง「ยอดไม่ตรงกัน」(_recDiffSplit):
//    เลขตัวใหญ่ = ของจริงที่ต้องทำ · ที่เหลือบอกเป็นบรรทัดรอง **ยังกดดูได้ ไม่ได้ตัดทิ้ง**
//    ⇒ ยอดรวมของไฟล์ Express ยังโชว์ครบบนหัวบล็อก ไม่มีอะไรหายเงียบ
function _recExpSplit(m) {
  const out = { missing: [], ivvoid: [], express: [], ours: [] };
  const why = (_recExpWhy instanceof Map) ? _recExpWhy : new Map();
  ((m && m.onlyExp) || []).forEach(r => {
    const k = (why.get(_recNormSO(r.key)) || {}).kind;
    (out[k] || out.missing).push(r);
  });
  return out;
}
const _recExpSum = arr => (arr || []).reduce((s, r) => s + (Number(r.amt) || 0), 0);
// 🧾 เหตุผลรายใบ + id ใบงานให้กดเด้งไปแก้ได้ · viaRef = เจอเพราะเลข QT ที่ Express อ้างอิงมา
//   `kind` = ต้องไปทำที่ไหน (อั้งเคาะ 2026-08-17:「ทุกอย่างมันมีขั้นตอนอยู่แล้ว แค่เอาไปเข้าการ์ดที่ถูกต้อง」)
//     missing = ไม่มีใบในระบบจริง ⇒ ของหายจริง
//     ivvoid  = 🧾 **IV ถูกยกเลิกฝั่ง Express แน่นอน** (อั้งชี้เอง 2026-08-17) ⇒ ติ๊กแล้วกดส่งเข้าการ์ดบัญชีได้เลย
//     express = ใบอยู่ในการ์ดที่ถูกต้องของมันแล้ว (ลูกหนี้ / ปิดงาน / ฝ่ายขาย) ⇒ ที่ต้องเคลียร์อยู่ฝั่ง Express
//     ours    = ต้องไปแก้ในใบงานฝั่งเรา (กรอกเลข SO ให้ตัวเทียบอ่านได้)
function _recExpWhyOne(p, r, g, viaRef) {
  if (!p) return { kind: "missing", id: "", txt: "❌ ไม่มีในระบบเราจริง ๆ — เปิดใบงานเพิ่ม หรือเช็คว่าฝั่ง Express ต้องตัดทิ้ง · 系统真的没有此单" };
  const id = p.id || "";
  const found = viaRef ? `เจอจากเลข ${String(r.ref || "").trim()} · ` : "";
  const soRaw = String(p.stages?.SO?.docNumber || "").trim();
  const tail = " ⇒ ยอดไม่ได้หายไปไหน แค่ไม่ได้อยู่ในกองที่เอามาเทียบกับไฟล์ SO คงค้าง";
  // ⚠️ ลำดับต้องตรงกับลำดับประตูใน c1 เป๊ะ: active → !closed → isSoSn → hasSoNo → !movedOn
  if (!g.active(p)) return { kind: "express", id, txt: `${found}🚫 มีในระบบ แต่「ยกเลิกแล้ว」→ ต้องไปตัดฝั่ง Express · 系统有,但已取消` };
  if (g.recClosed(p)) return { kind: "express", id, txt: `${found}✅ มีในระบบ แต่「ปิดงานแล้ว: ${String(p.closeStatus || "").trim()}」→ ปิดแล้วไม่เข้ากระทบยอด (เจ้าของสั่งไว้ 2026-08-05) ต้องไปตัดฝั่ง Express · 已结案不参与对账` };
  if (!g.isSoSn(p)) return { kind: "express", id, txt: `${found}🔀 มีในระบบ แต่เป็นประเภท ${_orderTypeOf(p)} ไม่ใช่ SO/SN → กระทบยอดนับแค่ SO/SN${tail} · 非SO/SN单` };
  if (!g.hasSoNo(p)) return { kind: "ours", id, txt: `${found}📋 มีในระบบ อยู่การ์ดฝ่ายขายแล้ว แต่「ยังอยู่ขั้น ${String(p.currentStage || "QT")} ยังไม่ได้กรอกเลข SO」→ ไปกรอกเลข ${r.key} ในขั้น SO ของใบนี้ · 还在业务阶段,没填SO号` };
  // 🧾 IV ถูกยกเลิกฝั่ง Express — **หลักฐาน 2 ทาง** จึงกล้าเสนอให้กดย้าย (อั้งชี้เคสนี้เอง 2026-08-17)
  //    ① Express เอา SO ใบนี้กลับมาค้างในไฟล์ SO คงค้าง (ก็คือแถวนี้เอง)
  //    ② เรายังถือเลข IV อยู่ แต่ **ไฟล์ลูกหนี้คงค้างของ Express ไม่มี IV นั้นแล้ว** ⇒ เขายกเลิก IV จริง
  //    ⚠️ ยังไม่อัปไฟล์ลูกหนี้ (g.hasAR = false) → ไม่เดา ตกไปเป็น express ธรรมดา
  //    ⚠️ ใบที่ส่งเข้าการ์ดบัญชีไปแล้ว (ivEverIssued) ไม่เสนอซ้ำ
  if (g.ivVoided && g.ivVoided(p)) {
    const iv = String(p.stages?.IV?.docNumber || "").trim();
    return { kind: "ivvoid", id, txt: `${found}🧾 มีในระบบ ถือเลข IV ${iv} อยู่ แต่「Express ไม่มี IV นี้ในไฟล์ลูกหนี้แล้ว + เอา SO กลับมาค้าง」⇒ IV ถูกยกเลิกฝั่ง Express → ติ๊กแล้วกดปุ่ม 🧾 ส่งเข้าการ์ดบัญชีได้เลย · IV已被Express作废,可勾选送去会计卡` };
  }
  if (g.movedOn(p)) {
    const at = [["IV", p.stages?.IV?.docNumber], ["BI", p.stages?.BI?.docNumber], ["ใบเสร็จ·收据", p.stages?.PAID?.docNumber]]
      .filter(x => String(x[1] || "").trim()).map(x => `${x[0]} ${String(x[1]).trim()}`).join(" · ")
      || (p.status === "paid" ? "รับชำระแล้ว·已收款" : "");
    return { kind: "express", id, txt: `${found}➡️ มีในระบบ「เดินไปขั้นบัญชีแล้ว${at ? ": " + at : ""}」อยู่ในการ์ด ② ลูกหนี้คงค้างแล้ว → ใบ SO นี้ฝั่ง Express ต้องตัด${tail} · 已到会计阶段,在②里` };
  }
  if (_recSoBroken(p)) return { kind: "ours", id, txt: `${found}🚩 มีในระบบ อยู่การ์ด ① แล้ว แต่「เลขในขั้น SO รูปแบบไม่ถูก: ${soRaw}」(ต้องเป็น SO/SN + ตัวเลข ≥5 หลัก) → ไปแก้เป็น ${r.key} · SO号格式不对` };
  if (!_recSoNo(p)) return { kind: "ours", id, txt: `${found}🚩 มีในระบบ แต่「ช่องเลขในขั้น SO ว่าง」${p.docNumber ? `(เลขอยู่แต่ในช่องเลขที่ SO หลัก: ${String(p.docNumber).trim()})` : ""} → ตัวจับคู่อ่านแค่เลขในขั้น SO ไปกรอก ${r.key} ให้ตรงกัน · SO阶段号码栏是空的` };
  return { kind: "ours", id, txt: `${found}⚠️ มีในระบบและอยู่ในกองที่เอามาเทียบแล้ว แต่เลข ${_recSoNo(p)} ไม่ตรงกับ ${r.key} ในไฟล์ → เช็คว่าเลขไหนถูก · 号码不一致` };
}
// ═══ ⚠️ เลข IV ใส่ผิดใบ — อั้งถามเอง 2026-08-17:「บางทีใส่ IV ผิด SO มั้ย」 ═══
//   ⭐ ระบบมีหลักฐานพอจะจับได้เองอยู่แล้วแต่ไม่มีใครเอามาใช้:
//      **ไฟล์ใบวางบิลของ Express บอกว่า IV ใบไหนมาจาก SO ไหน** (`ev.ivToSo` มีอยู่ ใช้อยู่ 3 ที่ แต่ไม่มีที่ไหนเช็คทิศนี้)
//      ⇒ ใบเราถือ IV6901111 · ไฟล์บอก IV6901111 เป็นของ SO6900925 · แต่ใบเราคือ SO6900900 ⇒ **ใส่ผิดใบ 100% ไม่ต้องเดา**
//   🔗 มันโผล่เป็นคู่: ใบที่ควรได้ IV นั้นจะยังไม่มีเลข IV ⇒ ค้างกอง SO ฝั่งเรา แต่ Express ออก IV ไปแล้ว
//      ⇒ ใบนั้นไปโผล่กอง 🔴「SO มีแต่ในระบบเรา」พร้อมข้อความ「Express ออก IVxxx แล้ว」(`_recWhySO`)
//   ⚠️ ต้องอัปไฟล์ใบวางบิลก่อน ไม่มีไฟล์ = ตรวจไม่ได้ (คืนลิสต์ว่าง ไม่เดา)
//   ⚠️ เทียบกับ **ทั้งเลขในขั้น SO และเลขที่ SO หลัก** — ตรงอันใดอันหนึ่งถือว่าถูก (กันฟ้องผิดใบที่กรอกคนละช่อง)
//   ⚠️ ใบที่ไม่มีเลข SO เลย → เทียบไม่ได้ ข้ามไป ไม่ฟ้อง
//   IV填错单: 放单文件里 IV→SO 的对应关系与工单自己的SO号不一致
function _recIvWrongSo(p, ev) {
  if (!ev || !ev.hasBI) return null;
  const iv = _recIvNo(p);
  if (!iv) return null;
  const hit = ev.ivToSo.get(_recNormSO(iv));
  const expSo = _recNormSO(hit && hit.so);
  if (!expSo) return null;                                   // ไฟล์ไม่ได้บอกว่า IV นี้มาจาก SO ไหน → ไม่เดา
  const mine = [_recSoNo(p), p.docNumber].map(_recNormSO).filter(Boolean);
  if (!mine.length) return null;                             // ใบเราไม่มีเลข SO เลย → เทียบไม่ได้
  if (mine.includes(expSo)) return null;                     // ตรงอันใดอันหนึ่ง = ถูกแล้ว
  return { iv, expSo: String(hit.so).trim().toUpperCase(), bi: String(hit.bi || "").trim(), date: String(hit.date || "").trim() };
}
// 🔀 จับคู่ตัวเทียบหลัก — คืน 4 กอง (ตรงกัน / มีแต่ในระบบ / มีแต่ใน Express / ยอดต่าง)
function _recMatchBy(sysList, expRows, keyOfSys, amtOfSys, ev, whyFn) {
  if (!expRows || !expRows.length) return null;
  const eMap = new Map();
  expRows.forEach(r => { const k = _recNormSO(r.key); if (k) eMap.set(k, r); });
  const both = [], onlySys = [], diff = [], seen = new Set();
  for (const p of sysList) {
    const k = _recNormSO(keyOfSys(p));
    const hit = k && eMap.get(k);
    if (hit) {
      seen.add(k); both.push(p);
      const mine = amtOfSys(p);
      // 📎 แนบแถวดิบจาก Express (hit) มาด้วย — ตารางส่วนต่างต้องใช้ billAmt/paidAmt มาแตกยอดให้ดู · 带上原始行以便拆解金额
      if (Math.abs(mine - (Number(hit.amt) || 0)) >= 1) diff.push({ p, hit, expAmt: Number(hit.amt) || 0, myAmt: mine });
    } else onlySys.push({ p, why: whyFn ? whyFn(p, ev) : "" });
  }
  const onlyExp = expRows.filter(r => !seen.has(_recNormSO(r.key)));
  return { both, onlySys, onlyExp, diff, expTot: expRows.reduce((s, r) => s + (Number(r.amt) || 0), 0), expN: expRows.length };
}
// 🧾 แถบ「จับคู่กับไฟล์ Express」— จัดการไฟล์ 4 แบบ + ช่องโน้ต + ผลจับคู่ของตัวเทียบหลัก 2 ตัว (SO / IV)
// 🕒 แถบ「ตรวจกับ Express ล่าสุดเมื่อไหร่」— เจ้าของขอ 2026-08-03
//    แต่ละไฟล์เก็บเวลาอัปไว้อยู่แล้ว (exp[kind].at) แต่โชว์เป็นตัวเล็ก ๆ แยกกันในแต่ละช่อง
//    ต้องกวาดดูทีละช่องถึงจะรู้ว่าข้อมูลที่กำลังเทียบอยู่เก่าแค่ไหน → สรุปเป็นบรรทัดเดียวไว้บนสุด
//    + บอกว่าผ่านมากี่วันแล้ว และเปลี่ยนสีเตือนเมื่อข้อมูลเริ่มเก่า (ตัวเลขที่เห็นอาจไม่ใช่ของจริงแล้ว)

function _recDiffSplit(m, bucket) {
  const out = { real: [], explained: [] };
  (m?.diff || []).forEach(d => {
    const why = bucket === "a" ? _recDiffWhy(d.p, d.hit) : _recSoDiffWhy(d.p, d.hit);
    (why && why.ok ? out.explained : out.real).push({ ...d, why });
  });
  return out;
}


export function computeReconcile(projects) {
  projects = projects || [];
  const hasIV = p => !!(p.stages?.IV?.docNumber || "").trim();
  const hasBI = p => !!(p.stages?.BI?.docNumber || "").trim();
  const hasRE = p => !!(p.stages?.PAID?.docNumber || "").trim() || p.status === "paid";
  const active = p => p.status !== "cancelled";
  const isSoSn = p => { const t = _orderTypeOf(p); return t === "SO" || t === "SN"; };
  const _RECON_PRE_SO = ["QT", "PO"];
  const hasSoNo = p => !!String(p.stages?.SO?.docNumber || "").trim()
    || !_RECON_PRE_SO.includes(String(p.currentStage || "QT"));
  const movedOn = p => hasIV(p) || hasBI(p) || hasRE(p);
  const _recClosed = p => CLOSE_STATUSES.includes(String(p?.closeStatus || "").trim());
  const c1   = projects.filter(p => active(p) && !_recClosed(p) && isSoSn(p) && hasSoNo(p) && !movedOn(p));
  const soBad = projects.filter(p => active(p) && isSoSn(p) && !movedOn(p) && _recSoBroken(p));
  const soNoStage = projects.filter(p => active(p) && !_recClosed(p) && isSoSn(p) && !movedOn(p)
    && !String(p.stages?.SO?.docNumber || "").trim() && _recSoOK(p.docNumber));
  const biNoIv = projects.filter(p => active(p) && isSoSn(p) && hasBI(p) && !hasIV(p) && !hasRE(p));
  const noAmt = projects.filter(p => active(p) && !_recClosed(p) && isSoSn(p)
    && (Number(p.qtAmount) || 0) > 0 && _recMoney(p).preVat <= 0);
  const ar   = projects.filter(p => active(p) && !_recClosed(p) && isSoSn(p) &&  hasIV(p) && !hasRE(p));
  const _skipClosed = projects.filter(p => active(p) && _recClosed(p) && isSoSn(p)
    && ((hasSoNo(p) && !movedOn(p)) || (hasIV(p) && !hasRE(p))));
  const arBI = ar.filter(hasBI);
  const arNo = ar.filter(p => !hasBI(p));
  const hasSR = p => (Number(p.stages?.SR?.amount) || 0) > 0 || !!(p.stages?.SR?.docNumber || "").trim();
  const srList = projects.filter(p => active(p) && isSoSn(p) && hasSR(p));
  const sum = arr => arr.reduce((s, p) => s + _recMoney(p).inclVat, 0);
  const sumGross = arr => arr.reduce((s, p) => s + _recMoney(p).preVat, 0);
  const sumSR = arr => arr.reduce((s, p) => s + (Number(p.stages?.SR?.amount) || 0), 0);
  const _qtMis = projects.filter(p => active(p)
    && (Number(p.qtAmount) || 0) > 0 && (Number(p.value) || 0) > 0
    && Math.abs((Number(p.value) || 0) - (Number(p.qtAmount) || 0)) >= 0.01);
  const _qtMisNoPrice = _qtMis.filter(p => !((Number(p.priceFinal) || 0) > 0));
  const _isY69 = s => /^(SO|SN|QT)\s*69/i.test(String(s || "").trim());
  const _hasQtFile = p => !!String(p.qtDocUrl || "").trim()
    || (Array.isArray(p.qtVersions) && p.qtVersions.some(v => !!String(v && v.url || "").trim()));
  const noQt69 = projects.filter(p => active(p)
    && (_isY69(p.stages?.SO?.docNumber) || _isY69(p.stages?.QT?.docNumber) || _isY69(p.docNumber))
    && !_hasQtFile(p));
  const _ev = _recEvidence();
  const _exp = _recLoadExp();
  const _mSO = _recMatchBy(c1, (_exp.so && _exp.so.rows) || [], p => _recSoNo(p), p => _recMoney(p).preVat, _ev, _recWhySO);
  const _mAR = _recMatchBy(ar, (_exp.ar && _exp.ar.rows) || [], p => _recIvNo(p), p => _recMoney(p).inclVat, _ev, (p, ev) => {
    const h = ev.ivToRe.get(_recNormSO(_recIvNo(p)));
    return h ? `Express เก็บเงินแล้วตามใบเสร็จ ${h.re}${h.date ? " เมื่อ " + h.date : ""} → ควรปิดงาน · 已收款,应结案`
      : (ev.hasRE ? "ไม่เจอในไฟล์ใบเสร็จด้วย — เช็คว่าฝั่ง Express ยกเลิก/ลดหนี้หรือเปล่า · 收款文件里也没有" : "อัปไฟล์ใบเสร็จเพิ่มจะบอกได้ว่าเก็บเงินไปหรือยัง · 上传收款文件可查明");
  });
  const ivWrong = [];
  try {
    projects.forEach(p => {
      if (!active(p) || !isSoSn(p)) return;
      const w = _recIvWrongSo(p, _ev);
      if (w) ivWrong.push({ p, ...w });
    });
  } catch (e) {}
  const _arIvSet = new Set((((_exp.ar && _exp.ar.rows) || [])).map(r => _recNormSO(r.key)).filter(Boolean));
  const _ivVoided = p => !!(_arIvSet.size && !p.ivEverIssued && active(p) && !_recClosed(p) && isSoSn(p)
    && _recIvNo(p) && !_arIvSet.has(_recNormSO(_recIvNo(p))));
  _recArGate = { active, recClosed: _recClosed, isSoSn, hasRE };
  try { _recExpWhy = _recExpWhyMap(_mSO, { active, recClosed: _recClosed, isSoSn, hasSoNo, movedOn, ivVoided: _ivVoided }); }
  catch (e) { _recExpWhy = new Map(); }

  const dataFound = [noAmt.length, _qtMis.length, noQt69.length, soBad.length, biNoIv.length, ivWrong.length].filter(n => n > 0).length;
  const dataDocs = noAmt.length + _qtMis.length + noQt69.length + soBad.length + biNoIv.length + ivWrong.length;
  const mismatch = (_mSO ? _mSO.onlySys.length + _mSO.onlyExp.length + _recDiffSplit(_mSO, "m").real.length : 0)
    + (_mAR ? _mAR.onlySys.length + _mAR.onlyExp.length + _recDiffSplit(_mAR, "a").real.length : 0);

  const KINDS = [
    { k: "so", l: "SO" },
    { k: "ar", l: "IV/AR" },
    { k: "bi", l: "BI" },
    { k: "re", l: "RE" },
    { k: "ivr", l: "IVR" },
  ];
  const got = KINDS.map(x => ({ ...x, at: String(_exp[x.k]?.at || "") })).filter(x => x.at);
  got.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const newest = got[0] || null;
  const newestDate = newest ? new Date(newest.at) : null;
  const days = newestDate && !isNaN(newestDate) ? Math.floor((Date.now() - newestDate.getTime()) / 86400000) : null;

  const moneyOf = (arr, kind) => ({
    n: arr.length,
    pre: kind === "sr" ? sumSR(arr) : sumGross(arr),
    incl: kind === "sr" ? sumSR(arr) : sum(arr),
  });

  return {
    c1, ar, arBI, arNo, sr: srList, soBad, soNoStage, biNoIv, noAmt,
    qtMis: _qtMis, qtMisNoPrice: _qtMisNoPrice, noQt69, ivWrong, skipClosed: _skipClosed,
    mSO: _mSO, mAR: _mAR, exp: _exp,
    expOn: !!(_mSO || _mAR), mismatch, dataFound, dataDocs,
    files: Object.keys(_exp).length,
    lastCheck: {
      none: !got.length,
      newestKind: newest ? newest.l : "",
      at: newest ? newest.at : "",
      days,
      missing: KINDS.filter(x => !_exp[x.k]?.at).map(x => x.l),
      stale: days != null && days > 7,
    },
    sums: {
      c1: moneyOf(c1, "c1"),
      ar: moneyOf(ar, "ar"),
      arBI: moneyOf(arBI, "arBI"),
      arNo: moneyOf(arNo, "arNo"),
      sr: moneyOf(srList, "sr"),
    },
    soDiff: _mSO ? _recDiffSplit(_mSO, "m") : { real: [], explained: [] },
    arDiff: _mAR ? _recDiffSplit(_mAR, "a") : { real: [], explained: [] },
  };
}

export function recMoney(p) { return _recMoney(p); }
export function recSoNo(p) { return _recSoNo(p) || String(p.docNumber || "").trim(); }
export function recIvNo(p) { return _recIvNo(p); }
