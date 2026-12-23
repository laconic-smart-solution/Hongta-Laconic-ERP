import fs from "node:fs";
import path from "node:path";

const root = path.resolve("src/locales");

function set(obj, dotted, value) {
  const parts = dotted.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]]) cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

const authZh = {
  login: {
    title: "鸿达装饰广告公司",
    title_zh: "鸿达装饰广告公司",
    subtitle: "工作跟踪系统 QT → 收款",
    email: "邮箱",
    password: "密码",
    submit: "🔓 登录",
    email_placeholder: "填你的邮箱",
    password_placeholder: "密码",
    forgot: "忘记密码?",
    signup: "新员工注册",
    note: "所有人首次密码是 123456789，登录后系统会马上让你设置自己的密码",
    note_zh: "所有人首次密码是 123456789，登录后系统会马上让你设置自己的密码",
    hint: "试用：demo@hongta.local / hongta123",
    invalid: "邮箱或密码不正确",
    show_password: "显示/隐藏密码",
  },
  password_change: {
    title: "设置你自己的密码",
    title_zh: "设置你自己的密码",
    subtitle: "123456789 是大家共用的初始密码，请先设置自己的密码",
    current: "当前密码",
    new: "新密码",
    confirm: "再输一次新密码",
    submit: "💾 保存新密码",
    mismatch: "新密码不一致",
    too_short: "至少 8 位",
  },
  profile: {
    title: "新用户注册",
    title_zh: "新用户注册",
    subtitle: "填写信息以开始使用系统",
    first_name: "姓名",
    last_name: "姓氏",
    nickname: "昵称",
    submit: "保存并开始使用",
  },
  validation: {
    email: "请填写正确的邮箱",
    required: "此字段为必填",
  },
};

fs.writeFileSync(path.join(root, "zh/auth.json"), JSON.stringify(authZh, null, 2) + "\n");

const opsZh = {
  "prodboard.sub": "每个生产任务按步骤列出 — 开始/完成会记录人员与时间",
  "prodboard.search": "🔍 搜索 SO / 客户 / 产品 / 步骤",
  "installers.sub": "采购管理 — 姓名 · LINE · 电话",
  "installers.search": "🔍 搜索 姓名 / LINE / 电话",
  "subs.sub": "外协加工 — 与安装师傅分开管理",
  "subs.search": "🔍 搜索 姓名 / 电话 / 类型",
  "products.sub": "产品名称 + 生产步骤",
  "products.search": "🔍 搜索名称 / 类别",
  "qrd.sub": "安装 (RR) → 老板签 QT → 开 IV",
  "qrlist.sub": "全部工单 — 筛选 / 搜索 / 新增 / 编辑 / 导出",
  "qrlist.search": "🔍 搜索 SO/QT/RR/IV/Brand",
  "urgent.sub": "长时间卡住的工单 + 问题工单",
  "urgent.wait_qt": "🟡 等待老板签 QT >20 天",
  "urgent.wait_qt_sub": "已安装但老板尚未签字",
  "urgent.wait_iv": "🟠 等待开 IV >20 天",
  "urgent.wait_iv_sub": "QT 已签但会计尚未开 IV",
  "urgent.nopo": "📝 尚无 PO 的工单",
  "urgent.nopo_sub": "需与销售 / 客户确认",
  "urgent.credit": "💸 有贷项通知单 (SR) 的工单",
  "urgent.credit_sub": "减债 / 退货",
  "petty.sub": "申请 → 审批 → 付款+回单 → 核销",
  "fu.sub": "分配 / 跟踪 / 提醒 — 每人只看自己的任务",
  "fu.search": "🔍 搜索 客户 / 主题 / 负责人",
  "as.sub": "选择工具 — 答复客户 / 报价",
  "kb.sub": "客户问答 — 材料 / 价格 / 交期 / 保修",
  "kb.search": "🔎 搜索，例如贴纸价格",
  "kb.empty": "暂无知识 — 点击“+ 添加知识”开始",
  "pl.sub": "招牌价 + 安装费，按品牌 / 项目 / 尺寸",
  "pl.search": "🔍 搜索 项目 / 尺寸",
  "pl.empty": "暂无价格 — 点击“+ 添加价格”",
  "act.sub": "谁在何时做了什么",
  "act.search": "🔍 搜索用户 / 单据 / 详情",
  "cust.sub": "代码、名称、分店、分组、联系人、电话、地址",
  "cust.search": "🔍 搜索 代码 / 名称 / 分店 / 电话",
  "grp.sub": "新增 / 编辑 / 删除客户分组",
  "grp.search": "🔍 搜索 代码 / 名称",
  "users.sub": "账号与访问权限",
  "users.search": "🔍 搜索 邮箱 / 姓名 / 部门 / 职位",
  "users.pages_caps": "页面: {{pages}} · 权限: {{caps}}",
  "rr.ph_sku": "SKU",
  "rr.col_sku": "SKU",
};

const billingZh = {
  "outstanding.sub": "按 SO / IV / BI · 按年份与客户查看",
  "outstanding.hint": "💡 点击任意卡片或数字，查看组成该金额的全部单据",
  "workpath.sub": "跟踪每一步、查看积压并下载数据",
  "board.sub": "全部阶段总览 — 选择卡片查看完整详情",
  "issues.sub": "全部阶段的问题工单 — 点击卡片打开并填写详情",
  "commission.sub": "SO 开立后须在 3 个月内开 IV 才能拿提成",
  "workflow.sub": "跟踪 GR (PTG) 与 Capex (MINOR) 直至收款",
  "workflow.empty_hint": "当客户/分组勾选 Capex/GR，或在工单表单勾选 Capex/GR 步骤时会出现",
};

for (const [file, map] of [
  ["ops", opsZh],
  ["billing", billingZh],
]) {
  const p = path.join(root, "zh", `${file}.json`);
  const obj = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [k, v] of Object.entries(map)) set(obj, k, v);
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + "\n");
  console.log("patched", file);
}

const thai = /[\u0E00-\u0E7F]/;
function walk(obj, prefix = "") {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") out.push(...walk(v, p));
    else if (typeof v === "string" && thai.test(v)) out.push(p);
  }
  return out;
}

for (const ns of ["ops", "billing", "auth"]) {
  const zh = JSON.parse(fs.readFileSync(path.join(root, "zh", `${ns}.json`), "utf8"));
  const hits = walk(zh);
  console.log(ns, "thai left", hits.length, hits);
}
