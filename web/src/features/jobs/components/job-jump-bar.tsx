import { useTranslation } from "react-i18next";

const JUMPS = [
  { id: "sec-qt", kind: "qt", label: "QT" },
  { id: "sec-so", kind: "so", label: "SO" },
  { id: "sec-ai", kind: "ai", label: "AI" },
  { id: "sec-iv", kind: "iv", label: "IV" },
  { id: "sec-bi", kind: "bi", label: "BI" },
  { id: "sec-re", kind: "re", label: "RE" },
  { id: "sec-prod", kind: "qc", label: "🔍 QC" },
  { id: "sec-info", kind: "extra", labelKey: "jump_extra" as const, prefix: "🧩 " },
] as const;

const JUMP_GROUPS = [
  {
    label: "📋 เสนอราคา/เปิดงาน (ฝ่ายขาย) · 报价/开单(业务)",
    items: [
      { value: "qtNo", label: "เลขที่ QT · QT号码" },
      { value: "qtGross", label: "💰 ราคาเสนอ · 报价金额" },
      { value: "poNo", label: "เลขที่ PO · PO号" },
      { value: "orderType", label: "ประเภทออเดอร์ · 订单类型" },
      { value: "sec-install", label: "ติดตั้ง/ส่งของ · 安装/送货" },
      { value: "soNo", label: "เลขที่ SO · SO号" },
      { value: "sec-info", label: "🧩 รายการเพิ่ม/ลด · 增减项目" },
      { value: "customerName", label: "ลูกค้า · 客户" },
      { value: "qt-items-wrap", label: "รายการสินค้า(QT) · 项目明细" },
      { value: "price-breakdown-wrap", label: "ยอดเงิน/แยกบิล · 金额/账单拆分" },
      { value: "mapsUrl", label: "ลิงก์ที่อยู่ · 地址链接" },
      { value: "owner", label: "ผู้รับผิดชอบ · 主负责人" },
    ],
  },
  {
    label: "🏭 ผลิต/ติดตั้ง · 生产/安装",
    items: [
      { value: "sec-files", label: "🎨 ดูแบบ/ดีไซน์ · 看设计稿" },
      { value: "designUrl", label: "🎨 ช่องแบบ(วางลิงก์) · 设计图栏" },
      { value: "sec-prod", label: "📄 ดูใบสั่งผลิต · 看生产单" },
      { value: "sec-prod", label: "🔍 QC ตรวจก่อนออก · QC检验" },
      { value: "sec-installer", label: "🔧 ช่างติดตั้ง · 安装师傅" },
      { value: "sec-files", label: "📸 รูปงาน/ติดตั้ง · 工作/安装图片" },
      { value: "sec-files", label: "📦 ใบส่งมอบ · 交付单" },
    ],
  },
  {
    label: "💰 ออกบิล/รับเงิน (บัญชี) · 开票/收款(会计)",
    items: [
      { value: "sec-iv", label: "IV · ใบกำกับ · 发票" },
      { value: "sec-bi", label: "BI · ใบวางบิล · 账单" },
      { value: "sec-re", label: "RE รับเงิน · 收款" },
    ],
  },
] as const;

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function JobJumpBar() {
  const { t } = useTranslation("billing");

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-bold text-[#64748b]">⤳ {t("job.form.jump_to")}</span>
      {JUMPS.map((jump) => (
        <button
          key={jump.id}
          type="button"
          data-kind={jump.kind}
          className="jd-jump rounded-[7px] border px-3 py-1 text-[12px] font-bold"
          onClick={() => scrollToSection(jump.id)}
        >
          {"label" in jump ? jump.label : `${jump.prefix}${t(`job.form.${jump.labelKey}`)}`}
        </button>
      ))}
      <select
        className="jd-jump max-w-[200px] rounded-[7px] border-[1.5px] border-[#94a3b8] bg-[#f8fafc] px-2.5 py-1 text-[12px] font-bold text-[#334155]"
        defaultValue=""
        onChange={(event) => {
          const value = event.target.value;
          if (value) scrollToSection(value);
          event.target.value = "";
        }}
      >
        <option value="">⤳ {t("job.form.jump_other")}</option>
        {JUMP_GROUPS.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.items.map((item) => (
              <option key={`${group.label}-${item.label}`} value={item.value}>
                {item.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
