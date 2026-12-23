// @ts-nocheck
/**
 * Testing prodboard unit collection — verbatim helpers from client/app.js + shared/constants.js.
 * Writes (claim/finish/issue) are not included.
 */
const PRODUCTION_STEPS = [
  // 🎨 设计 = 每单自动的第1道工序 (owner 2026-10-09「设计是生产的一道工序」A方案): auto=不给手动选(自动插最前), 做完才解锁后面工序; 放最前→部门排序也在最左
  { key: "design",   label: "ออกแบบ · 设计",             dept: "设计·ออกแบบ", auto: true },
  // ✂️🖨 กราฟิก (อัง/พี่กุ้ง 2026-10-29): กราฟิกรับแค่ 2 งาน — ไดคัทสติกเกอร์ (ทำเองจบแล้วไปติดสติกเกอร์/QC/แพ็ค) + งานพิมพ์ (ส่งร้าน→จัดซื้อ แล้วกลับมาผลิตทำต่อ)
  //    ตั้งอัตโนมัติจากสินค้า (_gfxDefault) ฝ่ายผลิตติ๊กเพิ่ม/เอาออกได้ตอนจัดคิว (it.gfx) · 取代旧「设计」自动步
  { key: "diecut",   label: "ไดคัท · 模切",               dept: "设计·ออกแบบ", auto: true },
  { key: "print",    label: "งานพิมพ์ · 喷绘",            dept: "设计·ออกแบบ", auto: true },
  // 🏭 工序拆开 (owner 2026-10-07): 每个工序=独立一道, 各分一个部门(一个部门可含多工序). 不再把 laser+围边、放灯+组装 合并
  { key: "laser",    label: "เลเซอร์ตัด · laser切割",     dept: "laser切割·เลเซอร์" },
  { key: "edge",     label: "เก็บขอบ · 围边",             dept: "围边·เก็บขอบ" },
  { key: "B",        label: "ตัดอะคริลิค · 亚克力切割",    dept: "亚克力·อะคริลิค" },
  { key: "H",        label: "CNC ตัด · CNC切割",           dept: "CNC切割·ซีเอ็นซี" },
  { key: "C",        label: "พ่นสี · 喷漆",                dept: "喷漆·พ่นสี" },
  { key: "D",        label: "ติดสติกเกอร์ · 贴贴纸",        dept: "贴贴纸·สติกเกอร์" },
  { key: "light",    label: "ใส่ไฟ · 放灯",               dept: "放灯·ใส่ไฟ" },
  { key: "assemble", label: "ประกอบ · 组装",              dept: "组装·ประกอบ" },
  // 🆕 工序 (owner 2026-10-08, 产品工序核对导入): 外送折边(铁框外发折边)/灯光布(灯箱布面)/买轮子(带轮子的采购)
  { key: "foldedge", label: "พับขอบ(ส่งนอก) · 外送折边",  dept: "外送·จ้างนอก" },
  { key: "flexface", label: "ผ้าไฟ(หน้าตู้) · 灯光布",     dept: "组装·ประกอบ" },
  { key: "buywheel", label: "ซื้อล้อ · 买轮子",            dept: "采购·จัดซื้อ" },
  { key: "warehouse", label: "เบิก/จ่ายของคลัง · 仓库领料/发料", dept: "仓库·คลังสินค้า" },   // 📦 仓库发料 (owner 2026-10-09): 改灯等要仓库发电源/变压器→现场装; 仓库填「发了什么+几个」
  { key: "F",        label: "เชื่อมโครงเหล็ก · 焊框架",    dept: "焊框架·โครงเหล็ก" },
  { key: "G",        label: "รีโนเวท · 翻新",              dept: "翻新·รีโนเวท" },
  { key: "outsource", label: "จ้างผลิตนอก · 外包",        dept: "外送·จ้างนอก" },
  { key: "qc",   label: "ขึ้นรูป/QC · 成型QC",            dept: "QC" },
  { key: "pack", label: "แพ็ค · 打包",                    dept: "打包·แพ็ค" },
  // 🕰 旧合并工序(A=字壳围边→已拆laser+围边; E=放灯组装→已拆放灯+组装) — legacy隐藏不给选, 仅供迁移前老数据/老单显示 (owner 2026-10-07)
  { key: "A", label: "ทำตัวอักษร/เก็บขอบ · 字壳围边",  dept: "字壳围边·ตัวอักษร", legacy: true },
  { key: "E", label: "ใส่ไฟ/ประกอบ · 放灯组装",        dept: "放灯组装·ใส่ไฟ", legacy: true },
]

const _GFX_KEYS = ["design", "diecut", "print"];
const _FINISH_STEP_KEYS = ["qc", "pack"];

let products = [];
let _flowSidN = 0;

function docLabel(p) { return (p?.docNumber || "").trim() || (p?.stages?.QT?.docNumber || "").trim() || "-"; }

function _flowSid() { return "c" + Date.now().toString(36) + (_flowSidN++); }

function _normFlow(flow) {
  if (!Array.isArray(flow)) return [];
  return flow.map(f => {
    if (typeof f === "string") { const s = PRODUCTION_STEPS.find(x => x.key === f); return { sid: f, key: f, label: s ? s.label : f, dept: s ? s.dept : "", note: "", parallel: false }; }
    if (f && f.key) { const s = PRODUCTION_STEPS.find(x => x.key === f.key); return { sid: f.sid || f.key, key: f.key, label: f.label || (s ? s.label : f.key), dept: f.dept != null ? f.dept : (s ? s.dept : ""), note: f.note || "", parallel: !!f.parallel }; }
    return { sid: (f && f.sid) || _flowSid(), key: null, label: (f && f.label) || "", dept: (f && f.dept) || "", note: (f && f.note) || "", parallel: !!(f && f.parallel) };
  });
}

function _designStep() { const s = PRODUCTION_STEPS.find(x => x.key === "design"); return { sid: "design", key: "design", label: s ? s.label : "ออกแบบ · 设计", dept: s ? s.dept : "设计·ออกแบบ", note: "", parallel: false }; }

function _gfxStepOf(key) { const s = PRODUCTION_STEPS.find(x => x.key === key); return { sid: key, key, label: s ? s.label : key, dept: s ? s.dept : "设计·ออกแบบ", note: "", parallel: false }; }

function _gfxLegacy(it) { const d = ((it && (it.prodSteps || (it._orig && it._orig.prodSteps))) || {}).design; return !!(d && (d.claimedAt || d.doneAt || d.osOut)); }

function _gfxDefault(it, prod) {
  // 🚧 รายการที่ฝ่ายผลิตเริ่มทำไปแล้ว (ก่อนมีกติกานี้) → ไม่เติมขั้นกราฟิกย้อนหลัง
  const _ps = (it && (it.prodSteps || (it._orig && it._orig.prodSteps))) || {};
  if (Object.keys(_ps).some(k => !_GFX_KEYS.includes(k) && _ps[k] && (_ps[k].claimedAt || _ps[k].doneAt))) return { diecut: false, print: false };
  if (it && !it.prodId && !(it.oldStock && it.oldStock.use) && (_isStickerCat(it.pickCat || it._pickCat) || _isStickerByDesc(it.desc))) {
    const d = String(it.desc || "");   // สติกเกอร์ไม่มีสินค้า: ดูจากชื่อรายการ — มีพิมพ์/อิงค์เจ็ท/INKJET/ไวนิล = งานพิมพ์, มีไดคัท = ไดคัท, ไม่บอก = ไดคัท
    const print = /พิมพ์|อิงค์?เจ็[ทตค]|inkjet|ไวนิล/i.test(d), diecut = /ไดคั[ทต]|die.?cut/i.test(d) || !print;   // เจ็ค(สะกดผิดของ inkjet, ลงท้าย ค) ก็นับเป็นงานพิมพ์
    return { diecut, print };
  }
  if (!prod) return { diecut: false, print: false };
  const nm = [prod.thaiName, prod.name].filter(Boolean).join(" ");
  if (/นีออน|neon/i.test(nm)) return { diecut: false, print: false };
  const print = /อิงค์?เจ็[ทต]|พิมพ์/.test(nm) && !/ไม่เอางานพิมพ์/.test(nm);
  const diecut = !print && (_normFlow(prod.flow || []).some(s => s.key === "D") || /die.?cut|ไดคั[ทต]/i.test(nm));
  return { diecut, print };
}

function _gfxOf(it, prod) { const g = it && it.gfx; return (g && typeof g === "object") ? { diecut: !!g.diecut, print: !!g.print } : _gfxDefault(it, prod); }

function _itemFlow(it, prod) {
  const base = (prod && Array.isArray(prod.flow)) ? _normFlow(prod.flow) : [];
  const extra = (it && Array.isArray(it.extraSteps)) ? _normFlow(it.extraSteps) : [];
  let flow = base.concat(extra);
  if (_gfxLegacy(it)) {
    // 🎨 (แบบเก่า) 设计只在「有车贴(D·贴贴纸)」的单才插 (owner 2026-10-11)
    if (flow.some(s => s.key === "D") && !flow.some(s => s.key === "design")) flow = [_designStep()].concat(flow);
    return flow;
  }
  flow = flow.filter(s => !_GFX_KEYS.includes(s.key));
  const g = _gfxOf(it, prod), pre = [];
  if (g.print) pre.push(_gfxStepOf("print"));
  if (g.diecut) pre.push(_gfxStepOf("diecut"));
  if (pre.length && !flow.length) flow = [_gfxStepOf("qc"), _gfxStepOf("pack")];   // สติกเกอร์ไม่มีสินค้า: กราฟิกเสร็จ → QC → แพ็ค (อัง 2026-10-29)
  return pre.concat(flow);
}

function _zhOnly(label) { const l = String(label || ""); return l.includes("·") ? l.split("·")[1].trim() : l; }

function _stepLetterMap(it, flow) {
  const grp = (it && it.stepGroup) || {};
  const isFin = s => _FINISH_STEP_KEYS.includes(s.key);
  const res = {}; const cnt = {}; let maxPart = 0; let maxLetter = 64;   // 64='@', A=65
  (flow || []).forEach(s => { if (isFin(s)) return; if (_GFX_KEYS.includes(s.key)) return; const L = String(grp[s.sid] || "A").toUpperCase().slice(0, 1); const pos = (cnt[L] = (cnt[L] || 0) + 1); res[s.sid] = { letter: L, pos, stage: pos }; if (pos > maxPart) maxPart = pos; if (L.charCodeAt(0) > maxLetter) maxLetter = L.charCodeAt(0); });   // 🎨 设计不占轨道位 (A方案)
  let fi = 0; const finBase = Math.max(67, maxLetter + 1);   // 收尾字母从 max(part字母)+1 或 C 起
  (flow || []).forEach(s => { if (!isFin(s)) return; fi++; res[s.sid] = { letter: String.fromCharCode(finBase + fi - 1), pos: 1, stage: maxPart + fi, finish: true }; });
  return res;
}

function _prodByName(name) {
  const n = (name || "").trim().toLowerCase(); if (!n) return null;
  // ① 完全同名
  let hit = products.find(p => (p.name || "").trim().toLowerCase() === n); if (hit) return hit;
  // ② 关键词匹配: QT描述里"包含"产品的任一 matchKeys → 认这个产品 (泰/中/英; 包含匹配, 掉声调/多余字也能中) (owner 2026-09-13)
  hit = products.find(p => Array.isArray(p.matchKeys) && p.matchKeys.some(k => k && n.includes(String(k).toLowerCase())));
  return hit || null;
}

function _orderDesignUrls(p) {
  const out = [], seen = new Set();
  const add = u => { u = String(u || "").trim(); if (/^https?:\/\//i.test(u) && !seen.has(u)) { seen.add(u); out.push(u); } };
  (Array.isArray(p?.files) ? p.files : []).forEach(f => { if (f && f.tags && f.tags.design && f.url) add(f.url); });
  add(p?.designDraftUrl);   // ใบเก่า/ฟิลด์เดิม เผื่อยังไม่เข้า file-center · 旧单兜底
  return out;
}

function _isFeeItem(name) {
  const n = String(name || "").trim();
  if (!n) return false;
  if (/^ค่า/.test(n)) return true;                                                      // ค่า... = 各种费用(ค่าติดตั้ง安装/ค่าเดินทาง路费/ค่าบริการ服务/ค่าแรง工费…)
  if (/(ส่วนลด|มัดจำ|ภาษีมูลค่าเพิ่ม|ภาษีหัก ณ ที่จ่าย)/.test(n)) return true;           // 折扣/押金/VAT/预扣税
  if (/\bvat\b/i.test(n)) return true;
  if (/(安装费|运费|路费|车费|服务费|工费|手续费|折扣|定金|押金|税金|税额|预扣税)/.test(n)) return true;
  return false;
}

function _isServiceCat(prod) { return !!(prod && /服务|บริการ/.test(String(prod.category || ""))); }

function _isStickerCat(cat) {
  const value = String(cat || "")
    .normalize("NFC")
    .replace(/\s+/g, "")
    .toLowerCase();

  return /贴纸|车贴|สติ.{0,2}กเกอ/.test(value);   // สะกดได้หลายแบบ (สติ๊ก/สติก/สติ้ก, มี/ไม่มี ์) — ใช้แบบหลวมเหมือนเดิม
}

function _isStickerByDesc(desc) {
  const v = String(desc || "").normalize("NFC").trim().toLowerCase();   // INKJET(英文)靠 toLowerCase 兜住
  // ⚠️ 必须「整项就是贴纸/喷印」= 描述以 สติกเกอร์/inkjet/อิงค์เจ็ท 开头才算。
  //    不能只靠包含: 否则灯箱/招牌(主体金属+亚克力+LED)中间提一句「ติดด้วยสติ๊กเกอร装饰」会被误判成纯贴纸, 丢掉金属制作工序。
  //    也不认 งานพิมพ์/ไวนิล 这类太宽的词。
  return /^(สติ.{0,2}กเกอ|inkjet|อิงค์?เจ็[ทตค])/.test(v);
}

function _itemIsSticker(it) {
  if (!it) return false;
  if (_isStickerCat(it.pickCat || it._pickCat)) return true;
  return !it.prodId && !(it.oldStock && it.oldStock.use) && _isStickerByDesc(it.desc);
}

export function collectProdUnits(projectList, productList) {
  return collectProdBoardUnits(projectList, productList);
}

function collectWithProjects(projects) {
  const units = [];
  (projects || []).forEach(p => {
    if (p.status === "cancelled" || p.closeStatus) return;
    if (p.productionDone) return;
    if (!p.productionArranged) return;
    const items = Array.isArray(p.qtItems) ? p.qtItems : [];
    items.forEach((it, idx) => {
      if (it.outsource && it.outsource.active) return;
      if (it.oldStock && it.oldStock.use) { if (it.oldStock.status !== "approved" || it.oldStock.mode === "nowork") return; }
      const prod = (it.oldStock && it.oldStock.use) ? null : (it.prodId ? (products || []).find(x => x.id === it.prodId) : _prodByName(it.desc));
      if (!(it.oldStock && it.oldStock.use) && (it.feeItem || it.pickStock || _isFeeItem(it.productName || it.desc) || _isServiceCat(prod))) return;
      let flow = (it.oldStock && it.oldStock.use) ? _normFlow(Array.isArray(it.extraSteps) ? it.extraSteps : []) : _itemFlow(it, prod);
      if (p.designStageOnly) flow = flow.filter(s => s.key === "design" || /设计|ออกแบบ/.test(String(s.dept || "")));
      const _started = Object.values(it.prodSteps || {}).some(st => st && (st.claimedAt || st.doneAt));
      if (!it.prodId && !(it.oldStock && it.oldStock.use) && _itemIsSticker(it) && !_started && !_gfxLegacy(it)) flow = _itemFlow(it, null);
      if (!flow.length) return;
      const steps = it.prodSteps || {};
      const _sidDone = sid => !!(steps[sid] || {}).doneAt;
      const parOf = s => (it.stepPar && (s.sid in it.stepPar)) ? !!it.stepPar[s.sid] : !!s.parallel;
      const _hasGrp = it.stepGroup && Object.keys(it.stepGroup).length;
      const _lm = _hasGrp ? _stepLetterMap(it, flow) : null;
      const stageMap = {};
      if (_lm) { flow.forEach(s => { stageMap[s.sid] = _lm[s.sid] ? _lm[s.sid].stage : 1; }); }
      else { let stg = 0; flow.forEach((s, i) => { if (_GFX_KEYS.includes(s.key)) { stageMap[s.sid] = 1; return; } const ov = it.stepOrder && it.stepOrder[s.sid]; if (ov != null && String(ov) !== "") stageMap[s.sid] = Number(ov) || 1; else { if (stg === 0) stg = 1; else if (!parOf(s)) stg++; stageMap[s.sid] = stg; } }); }
      flow.forEach((step, si) => {
        const st = steps[step.sid] || {};
        const status = st.doneAt ? "done" : (st.claimedAt ? "doing" : "todo");
        const myStage = stageMap[step.sid] || 1;
        let locked = false, waitFor = "";
        if (status === "todo") {
          const blockers = flow.filter(s2 => (stageMap[s2.sid] || 1) < myStage && !_sidDone(s2.sid));
          if (blockers.length) { locked = true; waitFor = blockers.map(s2 => _zhOnly(s2.label) || s2.label).join("/"); }
          if (step.key === "D") {
            const _dsg = flow.filter(s2 => _GFX_KEYS.includes(s2.key) && !_sidDone(s2.sid));
            if (_dsg.length) { locked = true; const _w = _dsg.map(s2 => _zhOnly(s2.label)).join("/"); waitFor = waitFor ? (_w + "/" + waitFor) : _w; }
          }
          if (_FINISH_STEP_KEYS.includes(step.key)) { const _gp = flow.filter(s2 => _GFX_KEYS.includes(s2.key) && !_sidDone(s2.sid)); if (_gp.length) { locked = true; const _w = _gp.map(s2 => _zhOnly(s2.label)).join("/"); if (!waitFor.includes(_w)) waitFor = waitFor ? (_w + "/" + waitFor) : _w; } }
          const _pr = flow.find(s2 => s2.key === "print");
          if (_pr && !_GFX_KEYS.includes(step.key) && !_sidDone(_pr.sid)) { locked = true; const _w = _zhOnly(_pr.label); if (!waitFor.includes(_w)) waitFor = waitFor ? (_w + "/" + waitFor) : _w; }
        }
        if (_GFX_KEYS.includes(step.key)) { locked = false; waitFor = ""; }
        units.push({ pid: p.id, doc: docLabel(p), customer: p.customer || "", branch: p.branch || "", design: _orderDesignUrls(p).join("\n"),
          idx, itemTag: (idx < 26 ? String.fromCharCode(65 + idx) : "#" + (idx + 1)), desc: it.desc, size: it.size || "", qty: it.qty || "", unit: it.unit || "",
          sid: step.sid, stepZh: _zhOnly(step.label) || step.label, stepNo: si + 1, stageNo: myStage, dept: _zhOnly(step.dept || ""), deptFull: step.dept || "",
          key: step.key || "", issues: Array.isArray(st.issues) ? st.issues : [], stepNote: step.note || "",
          osOut: !!st.osOut, osVendor: st.osVendor || "",
          retBack: st.retBack || null, itemFlowSteps: flow.map(s => ({ sid: s.sid, label: _zhOnly(s.label) || s.label })),
          parallel: parOf(step), locked, waitFor,
          status, claimedBy: st.claimedBy || "", claimedAt: st.claimedAt || "", doneBy: st.doneBy || "", doneAt: st.doneAt || "" });
      });
    });
  });
  return units;
}

// Avoid the Testing-global version running against undefined `projects`.
export function collectProdBoardUnits(projectList, productList) {
  products = productList || [];
  return collectWithProjects(projectList || []);
}
