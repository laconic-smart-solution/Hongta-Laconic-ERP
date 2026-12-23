// 🧩 shared/xlsx.js — 共享导出核心 (重构批3.0, 2026-11-02 从 app.js 搬出)
//    downloadXLSX / makeColWidths: 零依赖纯工具, 几乎所有 Excel 导出都走它们。
//    依赖全局 XLSX 库(index.html 用 classic <script> 加载, ES模块里直接按全局名引用即可)。
//    app.js 用 `import { downloadXLSX, makeColWidths } from "./shared/xlsx.js?v=5.XXXX.0"` 引入;
//    改这文件必须跟 app.js/index.html 一起升 ?v= 否则浏览器用旧缓存。

export function downloadXLSX(workbook, filename) {
  XLSX.writeFile(workbook, filename);
}

export function makeColWidths(widths) {
  return widths.map(w => ({ wch: w }));
}
