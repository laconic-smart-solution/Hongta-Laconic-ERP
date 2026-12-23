// 🧩 shared/render-cards.js — 批5a(2026-11-04): 部门/汇总「只读展示」卡片渲染搬出 app.js。
//   _sumCardsHTML(汇总卡, 生产页/销售页) / _deptStageCardsHTML(会计阶段卡 IV/BI/RE)。
//   纯展示: 数据(cards/list/keys)当参数传入, 不读全局。
//   依赖: STUCK_ALERT_DAYS(import constants) + 实时 helper slaStatus/daysInCurrentStage/STAGE_PAGES 经 window.* 桥接(均 stale-safe: 函数声明/const)。
//   只被 app.js import(单文件升版不连锁)。?v= 跟版本一起升。
import { STUCK_ALERT_DAYS } from "./constants.js?v=5.1122.0";

export function _sumCardsHTML(cards, activeKey, pickFn) {
  const money = n => (Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:12px;">` +
    cards.map(c => {
      const amt = c.items.reduce((s, p) => s + (Number(p.value) || 0), 0);
      const over = c.items.filter(p => window.slaStatus(p)?.overdue).length;
      const on = c.key === activeKey;
      return `<button onclick="window.${pickFn}('${c.key}')" style="cursor:pointer;text-align:left;border:1.5px solid ${c.color}40;border-left:6px solid ${c.color};background:${on ? c.color + '1a' : '#fff'};border-radius:12px;padding:14px 15px;box-shadow:${on ? '0 2px 8px ' + c.color + '33' : 'none'};">
        <div style="font-size:12.5px;font-weight:700;color:${c.color};margin-bottom:7px;line-height:1.35;min-height:34px;">${c.emoji} ${c.title}</div>
        <div style="font-size:27px;font-weight:800;color:#0f172a;line-height:1;">${c.items.length.toLocaleString()} <span style="font-size:12px;color:#64748b;font-weight:600;">งาน·项</span></div>
        <div class="js-amt" style="font-size:13px;color:#334155;margin-top:4px;font-weight:600;">฿${money(amt)}</div>
        ${over ? `<div style="font-size:11px;color:#dc2626;font-weight:700;margin-top:5px;">⚠ เกินกำหนด·逾期 ${over}</div>` : `<div style="font-size:11px;color:#16a34a;margin-top:5px;">✓ ตรงเวลา·准时</div>`}
        ${on ? `<div style="font-size:10px;color:${c.color};margin-top:6px;font-weight:700;">▼ กำลังแสดงด้านล่าง · 明细见下方</div>` : `<div style="font-size:10px;color:#94a3b8;margin-top:6px;">คลิกดูรายการ · 点击查看</div>`}
      </button>`;
    }).join("") + `</div>`;
}

export function _deptStageCardsHTML(keys, list) {
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;">` +
    keys.map(k => {
      const sp = window.STAGE_PAGES.find(x => x.key === k);
      if (!sp) return "";
      const items = list.filter(sp.filter);
      const amount = items.reduce((s, p) => s + (Number(p.value) || 0), 0);
      const issues = items.filter(p => p.status === "issue" || p.eventType).length;
      const overdue = items.filter(p => window.daysInCurrentStage(p) >= STUCK_ALERT_DAYS && !p.closeStatus).length;
      const closed = items.filter(p => p.closeStatus).length;
      return `<div class="stage-ov-card s-${sp.key}" onclick="window._openDeptStage('${sp.key}')" style="cursor:pointer;">
        <div class="so-head">
          <div class="so-icon s-${sp.key}">${sp.icon}</div>
          <div class="so-titles"><div class="so-title">${sp.label}</div><div class="so-sub">${sp.full}</div></div>
          <div class="so-arrow">›</div>
        </div>
        <div class="so-main">
          <div class="so-count">${items.length.toLocaleString()} <small>งาน · 项</small></div>
          <div><span class="so-amount-lbl">ยอดคงค้าง · 应付</span> <span class="so-amount">฿${amount.toLocaleString()}</span></div>
        </div>
        <div class="so-stats">
          <div class="so-stat"><div class="so-stat-num warn">${overdue}</div><div class="so-stat-lbl">เกินกำหนด · 逾期</div></div>
          <div class="so-stat"><div class="so-stat-num danger">${issues}</div><div class="so-stat-lbl">ติดปัญหา · 有问题</div></div>
          <div class="so-stat"><div class="so-stat-num success">${closed}</div><div class="so-stat-lbl">ปิดงานแล้ว · 已结案</div></div>
        </div>
        <div class="so-action">เปิดดูรายละเอียด · 查看详情 →</div>
      </div>`;
    }).join("") + `</div>`;
}
