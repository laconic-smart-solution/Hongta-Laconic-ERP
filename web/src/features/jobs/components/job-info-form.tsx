import { useEffect, useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { JOB_OWNERS, ORDER_TYPES } from "@/constants/order-types";
import { JobCheckField } from "@/features/jobs/components/job-check-field";
import {
  JOB_SECTION_GROUPS,
  type JobSectionKey,
  type JobSectionPrefs,
} from "@/features/jobs/components/job-fold-bar";
import { JobCloseCard, JobIssueBanner } from "@/features/jobs/components/job-issue-detail";
import { JobPriceBreakdown } from "@/features/jobs/components/job-price-breakdown";
import { JobQtItems } from "@/features/jobs/components/job-qt-items";
import { JobRushInstaller } from "@/features/jobs/components/job-rush-installer";
import { JobSelectField } from "@/features/jobs/components/job-select-field";
import { JobSoFlags } from "@/features/jobs/components/job-so-flags";
import { JobStagesSection } from "@/features/jobs/components/job-stages-section";
import { JobTextField } from "@/features/jobs/components/job-text-field";
import { JobInstallRounds } from "@/features/jobs/components/job-install-rounds";
import { JobSoVariation } from "@/features/jobs/components/job-so-variation";
import { JobVariations } from "@/features/jobs/components/job-variations";
import { JobWorkpathSection } from "@/features/jobs/components/job-workpath-section";
import { calcVat, NEW_JOB_ID } from "@/features/jobs/job-form-map";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { useOps } from "@/shared/queries/ops.query";
import { useReleaseProd, useRrCatalog } from "@/shared/queries/rr.query";
import { useStaffUsers } from "@/shared/queries/staff-user.query";
import { getAllSalespeople } from "@/features/billing/legacy/views.legacy";
import { useUiStore } from "@/shared/stores/ui-store";
import { formatBaht } from "@/util/money";
import type { TrackerStatus } from "@/util/tracker-job";

interface JobInfoFormProps {
  expanded: boolean;
  sectionPrefs: JobSectionPrefs;
  tracker?: TrackerStatus;
}

function FoldHeader({
  groupKey,
  isOpen,
  onToggle,
}: {
  groupKey: JobSectionKey;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const g = JOB_SECTION_GROUPS.find((item) => item.key === groupKey);
  if (!g) return null;
  return (
    <div
      role="button"
      tabIndex={0}
      className={isOpen ? "fold-h is-open" : "fold-h"}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      <span className="fold-ic">{g.ic}</span>
      <span className="fold-t">{g.th}</span>
      <span className="fold-zh">{g.zh}</span>
      <span className="fold-tag">ของฝ่ายคุณ·你的</span>
      <span className="fold-chev">{isOpen ? "▾ ปิด·收起" : "▸ กางดู·展开"}</span>
    </div>
  );
}

export function JobInfoForm({ expanded, sectionPrefs, tracker }: JobInfoFormProps) {
  const { t } = useTranslation("billing");
  const navigate = useNavigate();
  const closeJob = useUiStore((state) => state.closeJob);
  const jobId = useUiStore((state) => state.openJobId);
  const { watch, setValue, register } = useFormContext<JobFormValues>();
  const { data: ops } = useOps();
  const release = useReleaseProd();
  const catalog = useRrCatalog();

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [pdfStatus, setPdfStatus] = useState("");
  const [docReqDate, setDocReqDate] = useState("");
  const [docReqType, setDocReqType] = useState("");
  const [srDesc, setSrDesc] = useState("");
  const [srAmt, setSrAmt] = useState(0);
  const [prodReleased, setProdReleased] = useState(tracker?.released ?? false);

  const [foldOpen, setFoldOpen] = useState<Record<JobSectionKey, boolean>>({
    qt: true,
    so: true,
    rush: false,
    prod: true,
    install: true,
    stages: true,
    close: true,
  });

  const didMountFold = useRef(false);
  useEffect(() => {
    if (!didMountFold.current) {
      didMountFold.current = true;
      return;
    }
    setFoldOpen({
      qt: expanded,
      so: expanded,
      rush: expanded,
      prod: expanded,
      install: expanded,
      stages: expanded,
      close: expanded,
    });
  }, [expanded]);

  const orderType = watch("orderType");
  const siteVisit = watch("siteVisit");
  const installMode = watch("installMode");
  const noVat = watch("noVat");
  const qtGross = watch("qtGross");
  const qtDiscount = watch("qtDiscount");
  const amount = watch("amount");
  const dmgParty = watch("dmgParty");
  const currentOwner = watch("owner");
  const staffQ = useStaffUsers();
  const ownerOptions = Array.from(
    new Set([
      ...JOB_OWNERS,
      ...(getAllSalespeople() as string[]),
      ...(staffQ.data ?? [])
        .filter((u) => !u.resigned)
        .map((u) => u.nickname || u.firstName || u.email.split("@")[0])
        .filter(Boolean),
      ...(currentOwner ? [currentOwner] : []),
    ]),
  );

  useEffect(() => {
    if (!qtGross && !qtDiscount) return;
    const skipVat = noVat || orderType === "SN" || orderType === "SF" || orderType === "SS";
    const money = calcVat(qtGross, qtDiscount, skipVat);
    setValue("qtVat", money.vat);
    setValue("amount", money.amount);
  }, [noVat, orderType, qtDiscount, qtGross, setValue]);

  function applyCustomer(name: string) {
    const hit = ops?.customers.find((row) => row.name === name);
    if (!hit) return;
    setValue("customerCode", hit.code);
    setValue("branch", hit.branch);
    setValue("group", hit.group);
  }

  function toggleFold(key: JobSectionKey) {
    setFoldOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="flex flex-col">
      {/* 📋 ข้อมูลงานหลัก 工作信息 */}
      <section id="sec-qt" className="jd-card">
        <div className="jd-card-h">
          <span className="jd-ic">📋</span> ข้อมูลงานหลัก <span className="zh-inline">工作信息</span>
        </div>

        {/* 💼 ลูกค้า / QT / ราคา */}
        {sectionPrefs.qt ? (
          <>
            <FoldHeader groupKey="qt" isOpen={foldOpen.qt} onToggle={() => toggleFold("qt")} />
            <div className={foldOpen.qt ? "" : "fold-hidden"}>
              <div className="jd-subpanel">
                <div className="jd-subpanel-h">
                  📝 ข้อมูลเปิดงาน (QT / ฝ่ายขาย) · 开单资料（报价单 + 业务信息）
                </div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="cursor-pointer rounded-md border border-[#86efac] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#166534] hover:bg-[#f0fdf4]"
                  >
                    📄 อ่าน QT PDF อัตโนมัติ · 读报价单PDF自动填
                  </button>
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const match = file.name.match(/QT\d+/i);
                      if (match && !watch("qtNo")) setValue("qtNo", match[0].toUpperCase());
                      setPdfStatus(`📄 ${file.name}`);
                      toast.info(`เลือกไฟล์ ${file.name} แล้ว · 已选择 ${file.name}`);
                      e.target.value = "";
                    }}
                  />
                  {pdfStatus ? <span className="text-[11.5px] text-[#64748b]">{pdfStatus}</span> : null}
                </div>

                <div className="mb-2 grid gap-3 sm:grid-cols-2">
                  <JobTextField name="qtNo" label="เลขที่ QT · QT 号码" placeholder="เช่น QT6802001 · 例如" />
                  <JobTextField name="qtDate" label="📅 วันที่ QT · QT 日期" type="date" />
                </div>

                <div className="mb-2">
                  <label htmlFor="owner">
                    ผู้รับผิดชอบหลัก · 主负责人{" "}
                    <small className="font-normal text-muted-foreground">(เลือกจากรายชื่อ · 从名单选)</small>
                  </label>
                  <select id="owner" className={FILTER_SELECT_CLASS} {...register("owner")}>
                    <option value="">— เลือกผู้รับผิดชอบ · 选负责人 —</option>
                    {ownerOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <JobCheckField name="siteVisit" className="jd-chk border-[#c7d2fe] bg-[#eef2ff] text-[#3730a3]">
                  🔍 ต้องดูหน้างานก่อน · 需先看现场
                  <span className="ml-1 text-[11.5px] font-normal text-[#6366f1]">
                    (勾了保存后自动生成看现场单 SS，免另开单)
                  </span>
                </JobCheckField>
                {siteVisit ? (
                  <div className="mb-2.5 rounded-lg border border-[#c7d2fe] bg-[#eef2ff] px-3 py-[9px]">
                    <JobTextField name="siteVisitDate" label={`📅 ${t("job.form.site_visit_date")}`} type="date" />
                  </div>
                ) : null}

                <JobCheckField name="wiring" className="jd-chk border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e]">
                  🔌 ต้องร้อยสายไฟก่อนติดตั้ง (เข้าหน้างาน 2 ครั้ง) · 需先留电线(安装两次)
                  <span className="ml-1 text-[11.5px] font-normal text-[#0d9488]">
                    (勾了→进「待留电线」卡提醒生产部安排两次；每趟排师傅/算钱在下方安装的「进场次数」表)
                  </span>
                </JobCheckField>

                <div className="mb-2 grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1">
                    <label htmlFor="customerName" className="flex items-center justify-between gap-2">
                      <span>ลูกค้า · 客户</span>
                      <button
                        type="button"
                        onClick={() => {
                          closeJob();
                          navigate("/customers");
                        }}
                        className="cursor-pointer border-0 bg-transparent p-0 text-[11px] font-semibold text-primary hover:underline"
                      >
                        + เพิ่มลูกค้าใหม่ · 添加客户
                      </button>
                    </label>
                    <input
                      id="customerName"
                      list="job-customers"
                      autoComplete="off"
                      placeholder="พิมพ์เพื่อค้นหาจากฐานลูกค้า · 输入搜索客户"
                      {...register("customerName", {
                        onChange: (event) => applyCustomer(event.target.value),
                      })}
                    />
                    <datalist id="job-customers">
                      {(ops?.customers ?? []).map((row) => (
                        <option key={row.id} value={row.name} />
                      ))}
                    </datalist>
                  </div>
                  <div className="grid gap-1">
                    <label htmlFor="customerCode">
                      รหัสลูกค้า · 客户编号{" "}
                      <small className="font-normal text-muted-foreground">
                        (อ้างอิงจากชื่อ — คลิกเลือกถ้ามีหลายรหัส)
                      </small>
                    </label>
                    <input
                      id="customerCode"
                      readOnly
                      placeholder="เลือกลูกค้าก่อน → รหัสมาเอง · 自动填写"
                      {...register("customerCode")}
                    />
                  </div>
                </div>

                <div className="mb-2 grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1">
                    <label htmlFor="group" className="flex items-center justify-between gap-2">
                      <span>กลุ่ม · 组别</span>
                      <span className="text-[10.5px] font-normal text-muted-foreground">
                        🔗 ลิงก์จากลูกค้า · 来自客户(只读)
                      </span>
                    </label>
                    <input id="group" readOnly placeholder="- ยังไม่มีกลุ่ม · 无组别 -" {...register("group")} />
                  </div>
                  <div className="grid gap-1">
                    <label htmlFor="brand">
                      🏷 แบรนด์ · 品牌{" "}
                      <span className="text-[10.5px] font-normal text-muted-foreground">
                        (เครือเดียวกันหลายแบรนด์ · 同公司多品牌)
                      </span>
                    </label>
                    <input id="brand" placeholder="เลือกหรือพิมพ์แบรนด์ · 点选或输入品牌" {...register("brand")} />
                  </div>
                </div>

                {/* 💰 ราคาเสนอ */}
                <div className="mb-2 rounded-lg border border-[#bbf7d0] bg-[#f7fef9] px-3 py-2.5">
                  <div className="mb-1.5 text-[12px] font-semibold">💰 ราคาเสนอ · 报价金额 ⓘ</div>
                  <JobCheckField name="noVat" className="jd-chk-sm border-[#fdba74] bg-[#fff7ed] text-[#9a3412]">
                    🧾 ไม่มี VAT (SN) · 本单不含税(SN) ⓘ
                  </JobCheckField>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <JobTextField name="qtGross" label="ยอดก่อน VAT · 税前金额" type="number" />
                    <JobTextField name="qtDiscount" label="ส่วนลด · 减价" type="number" />
                    <JobTextField name="qtVat" label="VAT 7% · 税7% (อัตโนมัติ)" type="number" readOnly />
                    <JobTextField name="amount" label="ราคารวม VAT · 含税总价" type="number" readOnly />
                  </div>
                  <div className="mt-1 text-[12px] font-black">{formatBaht(Number(amount) || 0)}</div>
                </div>

                {/* CM + ขอเอกสารจากลูกค้า + Google Maps */}
                <div className="mb-2 grid gap-2 sm:grid-cols-2">
                  <JobTextField
                    name="cmName"
                    label="👷 ชื่อ CM (ผู้ตรวจ/เซ็นรับ) · CM 名字"
                    placeholder="ชื่อ CM · CM 联系人姓名"
                  />
                  <JobTextField
                    name="cmPhone"
                    label="📞 เบอร์ CM · CM 电话"
                    placeholder="เบอร์โทร CM · CM 电话号码"
                  />
                </div>

                <div className="mb-2 grid gap-2 sm:grid-cols-2">
                  <div>
                    <label>
                      📎 ขอเอกสารจากลูกค้าเมื่อ · 向客户索取资料日期{" "}
                      <small className="font-normal text-muted-foreground">
                        (เกิน 7 วันยังไม่ได้ → ขึ้นการ์ดเตือน)
                      </small>
                    </label>
                    <input type="date" value={docReqDate} onChange={(e) => setDocReqDate(e.target.value)} />
                  </div>
                  <div>
                    <label>ประเภทเอกสาร · 资料类型</label>
                    <select value={docReqType} onChange={(e) => setDocReqType(e.target.value)}>
                      <option value="">— ประเภทเอกสาร · 资料类型 —</option>
                      <option value="PO">🛍 PO ลูกค้า · 客户 PO</option>
                      <option value="design">📐 แบบ/ดีไซน์ · 设计图</option>
                      <option value="info">📋 ข้อมูลหน้างาน · 现场资料</option>
                      <option value="other">📎 อื่นๆ · 其他</option>
                    </select>
                  </div>
                </div>

                <div className="mb-2">
                  <JobTextField
                    name="mapsUrl"
                    label="🔗 ลิงก์ที่อยู่ (Google Maps) · 地址链接"
                    placeholder="วางลิงก์ Google Maps ให้ช่างติดตั้ง · 安装地址链接"
                  />
                </div>
              </div>
            </div>
          </>
        ) : null}

        {/* 🏭 ผลิต / ตีกลับ (inside ข้อมูลงานหลัก, matching Testing) */}
        {sectionPrefs.prod ? (
          <div>
            <FoldHeader groupKey="prod" isOpen={foldOpen.prod} onToggle={() => toggleFold("prod")} />
            <div className={foldOpen.prod ? "mb-2" : "fold-hidden"}>
              <JobWorkpathSection />
            </div>
          </div>
        ) : null}

        {/* 🔧 ติดตั้ง / ช่าง / ค่าติดตั้ง (inside ข้อมูลงานหลัก, matching Testing) */}
        {sectionPrefs.install ? (
          <div id="sec-install">
            <FoldHeader groupKey="install" isOpen={foldOpen.install} onToggle={() => toggleFold("install")} />
            <div className={foldOpen.install ? "mb-2 rounded-[10px] border border-info/30 bg-info/5 p-3" : "fold-hidden"}>
              <div className="mb-2 text-[12.5px] font-bold text-[#1e3a8a]">
                🔧 การติดตั้ง · 安装 / 送货 <span className="font-normal text-muted-foreground">(ฝ่ายขายระบุ · 业务说明)</span>
              </div>
              <div className="flex flex-wrap gap-4 text-[12.5px]">
                {[
                  { value: "install", label: "🔧 ติดตั้ง · 安装" },
                  { value: "none", label: "✖ ไม่ต้องติดตั้ง (ต้องกรอกวันส่ง) · 不安装(要填送货日期)" },
                  { value: "delivery", label: "🚚 ส่งของ · 送货" },
                ].map((item) => (
                  <label key={item.value} className="mb-0! flex cursor-pointer items-center gap-1.5 font-semibold">
                    <input type="radio" value={item.value} {...register("installMode")} />
                    {item.label}
                  </label>
                ))}
              </div>
              {installMode === "install" || installMode === "delivery" || installMode === "none" ? (
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <JobTextField name="installDate" label="📅 วันที่ส่งมอบ · 送货/交付日期 *" type="date" />
                  <div>
                    <label htmlFor="installTod">⏰ ช่วงเวลา · 时段</label>
                    <select id="installTod" className={FILTER_SELECT_CLASS} {...register("installTod")}>
                      <option value="">{t("job.form.install_tod_ph")}</option>
                      <option value="เช้า·上午">🌅 {t("job.form.tod_morning")}</option>
                      <option value="บ่าย·下午">🌤 {t("job.form.tod_afternoon")}</option>
                      <option value="เย็น/กลางคืน·晚上">🌙 {t("job.form.tod_evening")}</option>
                    </select>
                  </div>
                  <JobTextField
                    name="installTimeNote"
                    label={t("job.form.install_time_note")}
                    placeholder={t("job.form.install_time_ph")}
                  />
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* 🧩 รายการเพิ่ม/ลด (always visible inside ข้อมูลงานหลัก, matching Testing) */}
        <div className="mb-2.5">
          <JobVariations />
          <JobSoVariation />
          <JobInstallRounds tracker={tracker} />
        </div>

        {/* 📄 SO + ปล่อยงาน */}
        {sectionPrefs.so ? (
          <div id="sec-so" className="mt-3">
            <FoldHeader groupKey="so" isOpen={foldOpen.so} onToggle={() => toggleFold("so")} />
            <div className={foldOpen.so ? "flex flex-col gap-2.5" : "fold-hidden"}>
              <div className="grid gap-2 sm:grid-cols-2">
                <JobSelectField
                  name="orderType"
                  label="ประเภทออเดอร์ · 订单类型"
                  options={ORDER_TYPES.map((item) => ({
                    value: item.value,
                    label: t(`job.form.order_${item.value.toLowerCase()}`),
                  }))}
                />
                <JobTextField name="soDate" label="📅 วันที่ SO · SO日期" type="date" />
                <JobTextField
                  name="soNo"
                  label="เลขที่เอกสาร (SO) · 文件号 SO"
                  placeholder="เปิดงานใหม่ปล่อยว่างไว้ก่อน · 开新单先留空(等授权人填)"
                />
                <JobTextField
                  name="branch"
                  label="สาขา · 分公司 (เลือกจากฐานลูกค้า)"
                  placeholder="เลือกลูกค้าก่อน แล้วเลือกสาขา · 先选客户再选分公司"
                />
              </div>

              {/* 📋 รายการสินค้า/บริการ */}
              <JobQtItems />

              {/* ➖ รายการที่ต้องลดหนี้ */}
              <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] p-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label>➖ รายการที่ต้องลดหนี้ (กรณีไม่มีรายการย่อย) · 需减债项目（无明细时）</label>
                    <input
                      type="text"
                      value={srDesc}
                      onChange={(e) => setSrDesc(e.target.value)}
                      placeholder="เช่น ป้ายหน้าร้าน ลดเหลือ 2 ชุด · 例如：门头招牌减为2套"
                    />
                  </div>
                  <div>
                    <label>💵 ลดเท่าไร · 减多少 (บาท รวม VAT)</label>
                    <input
                      type="number"
                      value={srAmt}
                      onChange={(e) => setSrAmt(Number(e.target.value) || 0)}
                    />
                  </div>
                </div>
                <div className="mt-1 text-[11px] text-[#991b1b]">
                  ฝ่ายบัญชีจะเห็นข้อความนี้ตอนออกใบลดหนี้ (SR) และงานจะเข้าการ์ด「🧾 รอออกใบลดหนี้」ให้อัตโนมัติ · 会计开减债单(SR)时会看到这段文字
                </div>
              </div>

              {/* ➕ งานเพิ่ม + ⏭ ไม่ต้องผ่านฝ่ายผลิต */}
              <JobSoFlags />

              {/* SX / SF / SD conditional fields */}
              {orderType === "SX" ? (
                <div className="grid gap-2 rounded-lg border border-doc-sx/40 bg-doc-sx/5 p-2.5 sm:grid-cols-2">
                  <JobSelectField
                    name="repairType"
                    label={t("job.form.repair_type")}
                    placeholder={t("job.form.repair_type_ph")}
                    options={[
                      { value: "paid", label: `💰 ${t("job.form.repair_paid")}` },
                      { value: "free", label: `🆓 ${t("job.form.repair_free")}` },
                    ]}
                  />
                  <JobSelectField
                    name="repairBlame"
                    label={t("job.form.repair_blame")}
                    placeholder={t("job.form.repair_blame_ph")}
                    options={[
                      { value: "production", label: `🏭 ${t("job.form.blame_production")}` },
                      { value: "installer", label: `🔧 ${t("job.form.blame_installer")}` },
                      { value: "design", label: `🎨 ${t("job.form.blame_design")}` },
                      { value: "sales", label: `🧑‍💼 ${t("job.form.blame_sales")}` },
                      { value: "customer", label: `🙋 ${t("job.form.blame_customer")}` },
                      { value: "material", label: `📦 ${t("job.form.blame_material")}` },
                      { value: "other", label: `❓ ${t("job.form.blame_other")}` },
                    ]}
                  />
                </div>
              ) : null}
              {orderType === "SF" ? (
                <JobTextField name="sfReason" label={`📝 ${t("job.form.sf_reason")}`} />
              ) : null}
              {orderType === "SD" ? (
                <div className="grid gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 sm:grid-cols-2">
                  <div className="text-[13px] font-extrabold text-destructive sm:col-span-2">🛠 {t("job.form.dmg_title")}</div>
                  <JobTextField name="dmgSo" label={`🔗 ${t("job.form.dmg_so")}`} />
                  <JobTextField name="dmgProduct" label={`📦 ${t("job.form.dmg_product")}`} />
                  <JobSelectField
                    name="dmgParty"
                    label={`⚠ ${t("job.form.dmg_party")}`}
                    placeholder={t("job.form.select")}
                    options={[
                      { value: "employee", label: `🧑‍🏭 ${t("job.form.dmg_party_employee")}` },
                      { value: "installer", label: `🔧 ${t("job.form.dmg_party_installer")}` },
                    ]}
                  />
                  {dmgParty === "employee" ? (
                    <JobTextField name="dmgPerson" label="🧑‍🏭 ชื่อพนักงานผู้ทำเสีย · 责任员工" placeholder="เช่น แน็ค / ฝ่ายสต็อก" />
                  ) : null}
                  {dmgParty === "installer" ? (
                    <JobSelectField
                      name="dmgInstaller"
                      label="🔧 ช่างผู้ทำเสีย · 责任师傅"
                      placeholder={t("job.form.select")}
                      options={(catalog.data?.installers ?? []).map((inst) => ({
                        value: inst.name,
                        label: inst.phone ? `${inst.name} (${inst.phone})` : inst.name,
                      }))}
                    />
                  ) : null}
                  <JobTextField name="dmgDeduct" label={`💸 ${t("job.form.dmg_deduct")}`} type="number" />
                  <JobTextField name="dmgReason" label={`📝 ${t("job.form.dmg_reason")}`} className="sm:col-span-2" />
                </div>
              ) : null}

              {/* 🧾 แยกราคาบิล */}
              <JobPriceBreakdown />

              {/* 📅 วันที่รันงาน */}
              <div className="grid items-end gap-2 sm:grid-cols-2">
                <JobTextField name="startDate" label="📅 วันที่รันงาน · 开单日期" type="date" />
                <div className="pb-2 text-[11.5px] text-muted-foreground">
                  ← เปิด SO วันไหน (ใช้คิดค่าคอม) · 何时开单(算佣金)
                </div>
              </div>

              {/* 🏭 ส่งให้ฝ่ายผลิต */}
              <div className="rounded-[10px] border border-[#bbf7d0] bg-[#f0fdf4] p-3">
                <div className="mb-2 text-[12.5px] font-bold text-[#166534]">🏭 ส่งให้ฝ่ายผลิต · 放行给生产</div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={release.isPending}
                    onClick={() => {
                      if (!jobId || jobId === NEW_JOB_ID) {
                        setProdReleased((v) => !v);
                        return;
                      }
                      const productId = catalog.data?.products[0]?.id;
                      if (!productId) {
                        toast.error(t("job.no_product"));
                        return;
                      }
                      void release.mutateAsync({ projectId: jobId, productId }).then(
                        () => {
                          setProdReleased(true);
                          toast.success(t("job.release_ok"));
                        },
                        () => toast.error(t("job.release_fail")),
                      );
                    }}
                    className="cursor-pointer rounded-md bg-[#16a34a] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#15803d]"
                  >
                    ✅ ยืนยันส่งให้ผลิต · 确认放给生产
                  </button>
                  <span className="text-[12px] font-semibold text-[#64748b]">
                    {prodReleased ? "✅ ส่งให้ผลิตแล้ว · 已放给生产" : "ยังไม่ส่งให้ผลิต · 未放给生产"}
                  </span>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="cursor-pointer rounded-md border border-[#86efac] bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#166534]"
                  >
                    🏭 ออกใบสั่งผลิต (ให้ฝ่ายผลิต) · 生成生产单（给生产部）
                  </button>
                </div>
                <div>
                  <label htmlFor="prodNote">
                    📝 รายละเอียดการผลิต · 生产备注{" "}
                    <small className="font-normal text-muted-foreground">
                      (ฝ่ายผลิตกรอก — จะโชว์บนใบสั่งผลิต · 生产填写，显示在生产单上)
                    </small>
                  </label>
                  <textarea
                    id="prodNote"
                    rows={2}
                    placeholder="เช่น วัสดุที่ใช้ / จำนวนชิ้น / สิ่งที่ต้องระวัง · 如：用料/件数/注意事项"
                    {...register("prodNote")}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : null}
        {/* ⚡ ขออนุมัติงานด่วน (inside ข้อมูลงานหลัก, matching Testing) */}
        {sectionPrefs.rush ? (
          <div className="mt-1">
            <FoldHeader groupKey="rush" isOpen={foldOpen.rush} onToggle={() => toggleFold("rush")} />
            <div className={foldOpen.rush ? "" : "fold-hidden"}>
              <JobRushInstaller />
            </div>
          </div>
        ) : null}
      </section>

      {/* 🧾 เอกสารแต่ละขั้น (IV/BI/RE) */}
      {sectionPrefs.stages ? (
        <div>
          <FoldHeader groupKey="stages" isOpen={foldOpen.stages} onToggle={() => toggleFold("stages")} />
          <div className={foldOpen.stages ? "" : "fold-hidden"}>
            <JobStagesSection tracker={tracker} />
          </div>
        </div>
      ) : null}

      {/* 🏁 ปิดงาน & หมายเหตุ */}
      {sectionPrefs.close ? (
        <div>
          <FoldHeader groupKey="close" isOpen={foldOpen.close} onToggle={() => toggleFold("close")} />
          <div className={foldOpen.close ? "" : "fold-hidden"}>
            <JobCloseCard />
          </div>
        </div>
      ) : null}

      {/* 🚩 เหตุการณ์พิเศษ / ติดปัญหา (always visible at bottom, matching Testing) */}
      <JobIssueBanner />
    </div>
  );
}
