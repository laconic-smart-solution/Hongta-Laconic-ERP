// 🧩 重构批 ui: 共享 UI 工具（toast 消息条 · 看图弹窗 等）。
// 纯 UI，不碰 数据 / 钱 / 权限 / 网络；从 app.js 原样搬出，行为一字不改。
// ?v= 跟版本号一起升防缓存（见 app.js 顶部 import 与 index.html）。
import { escapeAttr, _driveImageUrl } from "./utils.js?v=5.1123.0";   // 纯工具（同 app.js 的 utils import 同一 ?v → 浏览器复用同一模块实例）
const $ = (id) => document.getElementById(id);   // 与 app.js 同义（纯 DOM 取元素），无闭包依赖

// 屏幕底部的消息提示条（2.8 秒后自动隐藏）。kind 可选: "error" / "success" 等走 CSS class。
export function toast(msg, kind) {
  const el = $("toast");
  el.textContent = msg;
  el.className = "toast" + (kind ? " " + kind : "");
  el.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add("hidden"), 2800);
}

// 从一段文本里抽出所有 http(s) 链接（图片/文件 URL，支持换行/逗号/分号/空格分隔）。
export function _viewImgUrls(raw) {
  return String(raw || "").split(/[\n,;\s]+/).map(s => s.trim()).filter(s => /^https?:\/\//i.test(s));
}

// Drive 文件链接 → 可嵌入的 /preview 链接（非 Drive 文件返回 ""）。纯 URL 转换，无依赖。
export function drivePreviewUrl(url) {
  const m = url.match(/\/file\/d\/([^/?]+)/) || url.match(/[?&]id=([^&]+)/) || url.match(/\/d\/([^/?]+)/);
  if (m && url.includes("drive.google.com") && !url.includes("/folders/")) {
    return `https://drive.google.com/file/d/${m[1]}/preview`;
  }
  return "";   // ไม่ใช่ไฟล์ Drive ที่ฝังพรีวิวได้
}

// 看图弹窗：全屏遮罩显示一张/多张图（Drive 链接 / data URL / 文件夹），点背景、✕ 或 Esc 关闭。
export function _viewImg(raw, title) {
  const _raw = String(raw || "").trim();
  const _isDataImg = /^data:/i.test(_raw);   // 🖼 รูปแนบ (data URL) — ดูเต็มจอได้เหมือนรูป Drive
  const urls = _isDataImg ? [_raw] : _viewImgUrls(raw);
  if (!urls.length) { toast("ยังไม่มีรูป/ไฟล์ · 还没有图片/文件", "error"); return; }
  const ov = document.createElement("div");
  ov.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,.85);z-index:100000;display:flex;flex-direction:column;padding:14px;";
  const cards = urls.map((u, i) => {
    if (/^data:/i.test(u)) return `<div style="display:block;background:#0f172a;border-radius:8px;overflow:hidden;margin-bottom:12px;"><img src="${escapeAttr(u)}" style="max-width:100%;max-height:82vh;object-fit:contain;display:block;margin:0 auto;background:#fff;" /></div>`;
    const prev = drivePreviewUrl(u);
    const isFolder = /\/folders\//.test(u);
    const inner = isFolder
      ? `<div style="padding:40px 20px;text-align:center;color:#334155;">📁 โฟลเดอร์ · 文件夹<br><span style="font-size:12px;color:#64748b;">คลิกเปิด · 点击打开</span></div>`
      : `<img src="${escapeAttr(_driveImageUrl(u))}" style="max-width:100%;max-height:78vh;object-fit:contain;display:block;margin:0 auto;background:#fff;"
           onerror="this.style.display='none';var f=this.nextElementSibling;if(f)f.style.display='block';" />
         <iframe src="${escapeAttr(prev)}" style="display:none;width:100%;height:78vh;border:0;background:#fff;"></iframe>`;
    return `<a href="${escapeAttr(u)}" target="_blank" rel="noopener" style="display:block;text-decoration:none;background:#0f172a;border-radius:8px;overflow:hidden;margin-bottom:12px;"
       title="เปิดต้นฉบับในแท็บใหม่ · 新标签打开原图">${inner}</a>`;
  }).join("");
  ov.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;color:#fff;margin-bottom:10px;flex:0 0 auto;">
      <span style="font-weight:800;font-size:15px;">👁 ${escapeAttr(title || "ดูรูป · 查看图片")}</span>
      <span style="font-size:12px;color:#cbd5e1;">${urls.length > 1 ? urls.length + " รูป · 张" : ""}</span>
      <button id="_vimg-close" style="margin-left:auto;background:#e11d48;color:#fff;border:none;border-radius:8px;padding:7px 16px;font-size:14px;font-weight:800;cursor:pointer;">✕ ปิด · 关闭</button>
    </div>
    <div style="flex:1 1 auto;overflow:auto;">${cards}</div>`;
  const close = () => ov.remove();
  ov.addEventListener("click", e => { if (e.target === ov) close(); });
  ov.querySelector("#_vimg-close").addEventListener("click", close);
  document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", esc); } });
  document.body.appendChild(ov);
}

// 点弹窗「背景」才关闭（必须在背景上按下并松开 → 防拖选文字时鼠标滑出框外误关，表单数据不丢失）。通用，任意 modal 复用。
export function wireSafeBackdropClose(modalEl, closeFn) {
  if (!modalEl) return;
  let downOnBackdrop = false;
  modalEl.addEventListener("mousedown", (e) => {
    downOnBackdrop = (e.target === modalEl);
  });
  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl && downOnBackdrop) closeFn();
    downOnBackdrop = false;
  });
}

// ⛶ 弹窗全屏 / 缩小切换（给 modalEl 挂 _setFullscreen 供别处触发）。通用，任意 modal 复用。
export function wireModalExpand(modalEl, btnId) {
  const btn = $(btnId);
  if (!btn || !modalEl) return;
  const apply = (fs) => {
    modalEl.classList.toggle("fullscreen", fs);
    btn.textContent = fs ? "⊟ ย่อจอ · 缩小" : "⛶ เต็มจอ · 全屏";
    btn.title = fs ? "ย่อกลับ · 退出全屏" : "ขยายเต็มจอ · 全屏";
  };
  btn.addEventListener("click", () => {
    apply(!modalEl.classList.contains("fullscreen"));
  });
  // ให้ที่อื่นสั่งเปิด/ย่อได้
  modalEl._setFullscreen = apply;
  apply(false); // ค่าเริ่มต้น = กล่องปกติ (กดขยายเองได้)
}
