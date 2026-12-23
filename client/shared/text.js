// 🧩 重构批 text: 纯文本/匹配工具（泰文名规范 normTH/thBare/custName · SO号规范 _normSO/_recNormSO · JSON/HTML转义 _pcJs/_permEsc）。
// 全是输入→输出纯函数，不碰 数据/钱/权限/DOM；从 app.js 原样搬出（含隐形字符/泰文组合符），行为一字不改。
// 只被 app.js import（单文件升版，不连锁）。?v= 跟版本一起升。
import { escapeAttr } from "./utils.js?v=5.1123.0";   // _pcJs 用（utils 未变，同 ?v 复用同一实例）

export function normTH(s) {
  return String(s || "")
    .normalize("NFC")                      // จัดเรียงสระ/วรรณยุกต์ให้เป็นมาตรฐานเดียว
    .replace(/[​-‍﻿]/g, "") // ลบอักขระล่องหน (zero-width)
    .replace(/\s+/g, " ")                  // ช่องว่างซ้ำ → ช่องเดียว
    .trim();
}

export function thBare(s) {
  return normTH(s).toLowerCase()
    .replace(/[ัำ-ฺ็-๎]/g, "")
    .replace(/\s+/g, "");
}

export function custName(c) {
  return (c?.customerName || c?.name || "").trim();
}

export function _permEsc(s) {
  return String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

export function _recNormSO(s) { return String(s || "").trim().toUpperCase().replace(/[\s_]/g, ""); }

export function _normSO(s) { return (s || "").trim().toUpperCase().replace(/\s+/g, "").replace(/^(SO|SN|QT)/, ""); }

export function _pcJs(s) { return escapeAttr(JSON.stringify(String(s ?? ""))); }

