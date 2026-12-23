import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { JobCheckField } from "@/features/jobs/components/job-check-field";
import { JobPathToggles } from "@/features/jobs/components/job-path-toggles";
import { NEW_JOB_ID } from "@/features/jobs/job-form-map";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { useAddProdShot } from "@/shared/queries/rr.query";
import { saveProjectQc } from "@/shared/services/phase2.service";
import { useUiStore } from "@/shared/stores/ui-store";

/** Testing `🛤️ เส้นทางงาน · ขั้นตอนของงานนี้ 工作路径` card: toggles, QC, photos, delivery, docs, Paul sign, email billing. */
export function JobWorkpathSection() {
  const { t } = useTranslation("billing");
  const { register, setValue, watch, getValues } = useFormContext<JobFormValues>();
  const jobId = useUiStore((state) => state.openJobId);
  const addShot = useAddProdShot();

  const qcPassed = watch("qcPassed");
  const hasPhoto = watch("hasPhoto");
  const photoUrl = watch("photoUrl");
  const deliveryDone = watch("deliveryDone");
  const invoiceDone = watch("invoiceDone");
  const otherDocUrl = watch("otherDocUrl");
  const poNo = watch("poNo");
  const qtNo = watch("qtNo");

  const [paulSigned, setPaulSigned] = useState(false);
  const [exemptNoPo, setExemptNoPo] = useState(false);
  const [paulSigner, setPaulSigner] = useState("");
  const [paulSignUrl, setPaulSignUrl] = useState("");
  const [paulSignDate, setPaulSignDate] = useState("");
  const [billFolderUrl, setBillFolderUrl] = useState("");
  const [gmailUrl, setGmailUrl] = useState("");
  const [custReply, setCustReply] = useState("wait");

  const hasQt = Boolean(qtNo?.trim());
  const hasPo = Boolean(poNo?.trim());
  const hasSitePhoto = Boolean(hasPhoto || photoUrl?.trim());
  const hasDelivery = Boolean(deliveryDone);
  const missingCount = [hasQt, hasPo, hasSitePhoto, hasDelivery].filter((x) => !x).length;

  return (
    <section id="sec-prod" className="jd-card flex flex-col gap-3">
      <div className="jd-card-h">
        <span className="jd-ic">🛤️</span> เส้นทางงาน · ขั้นตอนของงานนี้ <span className="zh-inline">工作路径</span>
      </div>
      <p className="-mt-2 text-[11.5px] text-muted-foreground">
        ติ๊กเฉพาะขั้นตอนที่งานนี้ต้องผ่าน — ขั้นที่ไม่เกี่ยวข้องจะถูกซ่อน · 勾选本工作需经过的步骤
      </p>

      <JobPathToggles embedded />

      {/* 🔍 QC */}
      <div id="qc-wrap" className="rounded-[10px] border border-[#fcd34d] bg-[#fffbeb] p-3">
        <div className="mb-2 text-[12.5px] font-bold text-[#92400e]">
          🔍 QC ตรวจก่อนออกจากโรงงาน · QC 出厂检验{" "}
          <span className="font-normal text-[#b45309]">(QC ผ่านก่อนถึงออกได้ · QC通过才可出厂)</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !qcPassed;
              setValue("qcPassed", next);
              if (!jobId || jobId === NEW_JOB_ID) return;
              void saveProjectQc(jobId, {
                qcPassed: next,
                prodNote: getValues("prodNote"),
                qtItems: getValues("qtItems"),
              })
                .then(() => toast.success(next ? "QC saved" : "QC revoked"))
                .catch((err) => toast.error(err instanceof Error ? err.message : "QC save failed"));
            }}
            className="cursor-pointer rounded-md border border-[#16a34a] bg-[#16a34a] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#15803d]"
          >
            {qcPassed ? "↩ ยกเลิก QC · 撤销QC" : "✅ QC ผ่าน · QC 通过"}
          </button>
          <span className="text-[12px] font-semibold text-[#64748b]">
            {qcPassed ? "✅ ผ่าน QC แล้ว · 已通过QC" : "ยังไม่ผ่าน QC · 未通过QC"}
          </span>
        </div>
      </div>

      {/* 🖼 รูปสำหรับใบสั่งผลิต */}
      <div className="rounded-[10px] border border-[#bbf7d0] bg-[#f0fdf4] p-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#166534]">
            🖼 รูปสำหรับใบสั่งผลิต · 生产单图片{" "}
            <span className="font-normal text-[#64748b]">(อัปโหลดหรือวางลิงก์ 1 บรรทัด/1 รูป · 上传或贴链接，一行一个)</span>
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.accept = "image/*,application/pdf";
                input.multiple = true;
                input.onchange = () => {
                  void (async () => {
                    const { uploadFile } = await import("@/shared/services/file.service");
                    const files = [...(input.files || [])];
                    const paths: string[] = [];
                    for (const file of files) {
                      try {
                        const uploaded = await uploadFile(file, "design");
                        paths.push(uploaded.relativePath);
                      } catch (error) {
                        toast.error(`อัปโหลดไม่สำเร็จ · 上传失败: ${(error as Error).message}`);
                      }
                    }
                    if (!paths.length) return;
                    const cur = (watch("prodImages") || "").trim();
                    setValue("prodImages", cur ? `${cur}\n${paths.join("\n")}` : paths.join("\n"), { shouldDirty: true });
                    toast.success("✅ อัปโหลดแล้ว · 已上传");
                  })();
                };
                input.click();
              }}
              className="cursor-pointer rounded-md border border-[#7dd3fc] bg-[#f0f9ff] px-2.5 py-1 text-[11.5px] font-semibold text-[#0369a1]"
            >
              📤 อัปโหลด · 上传图片/文件
            </button>
            <button
              type="button"
              onClick={() => {
                const first = (watch("prodImages") || "").split(/\n+/)[0]?.trim();
                if (first) window.open(first, "_blank", "noopener");
                else toast.info("ยังไม่มีรูป · 暂无图片");
              }}
              className="cursor-pointer rounded-md border border-[#c4b5fd] bg-[#f5f3ff] px-2.5 py-1 text-[11.5px] font-semibold text-[#7c3aed]"
            >
              👁 ดู · 查看
            </button>
          </div>
        </div>
        <textarea
          rows={2}
          placeholder="วางลิงก์รูป 1 บรรทัด/1 รูป · 每行一个图片链接"
          {...register("prodImages")}
        />
      </div>

      {/* 📸 รูปประกอบงาน */}
      <div className="rounded-[10px] border border-[#bae6fd] bg-[#f0f9ff] p-3">
        <JobCheckField name="hasPhoto" className="mb-1 border-transparent bg-transparent p-0 text-[#0c4a6e]">
          📸 มีรูปประกอบงาน · 有工作照片
        </JobCheckField>
        <div className="mb-1.5 text-[11.5px] text-muted-foreground">รูปติดตั้ง/หน้างาน · 安装/现场照片</div>
        <div className="mb-2 text-[12px] font-semibold text-[#b45309]">
          {hasPhoto || photoUrl ? "✅ มีรูปแล้ว · 已有照片" : "⚠ ยังไม่มีรูป · 无照片"}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-[#bae6fd] pt-2">
          <span className="text-[12px] font-bold text-[#334155]">🔧 รูปแก้ไข/ซ่อม · 修改/返工照片:</span>
          <button
            type="button"
            disabled={!photoUrl || !jobId || jobId === NEW_JOB_ID || addShot.isPending}
            onClick={() => {
              if (!jobId || !photoUrl) {
                toast.info("แนบรูปในศูนย์ไฟล์ด้านบน · 请在上方文件中心添加图片");
                return;
              }
              void addShot.mutateAsync({ projectId: jobId, fileUrl: photoUrl }).then(
                () => toast.success(t("job.shot_ok")),
                () => toast.error(t("job.shot_fail")),
              );
            }}
            className="cursor-pointer rounded-md border border-[#7dd3fc] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#0369a1]"
          >
            📤 อัปโหลด · 上传修改照片（可多选）
          </button>
          <button
            type="button"
            onClick={() => {
              if (photoUrl) window.open(photoUrl, "_blank", "noopener");
              else toast.info("ยังไม่มีรูป · 暂无图片");
            }}
            className="cursor-pointer rounded-md border border-[#c4b5fd] bg-[#f5f3ff] px-2.5 py-1 text-[11.5px] font-semibold text-[#7c3aed]"
          >
            👁 ดู · 查看
          </button>
          <span className="text-[11.5px] text-muted-foreground">
            {photoUrl ? photoUrl : "— ยังไม่มีรูป · 暂无图片 —"}
          </span>
        </div>
      </div>

      {/* 📦 ใบส่งมอบงาน */}
      <div className="rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] p-3">
        <JobCheckField name="deliveryDone" className="mb-1 border-transparent bg-transparent p-0 text-[#1e3a8a]">
          📦 มีใบส่งมอบงานแล้ว · 已有交付单
        </JobCheckField>
        <div className="mb-1 text-[11.5px] text-muted-foreground">
          ติ๊กเมื่อส่งมอบงาน + มีใบส่งมอบเรียบร้อย (ก่อนคุณพอลเซ็น) · 交付后勾选
        </div>
        <div className="mb-2 text-[12px] font-semibold text-[#b45309]">
          {deliveryDone ? "✅ ส่งมอบแล้ว · 已交付" : "⚠ ยังไม่ส่งมอบ · 未交付"}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toast.message(t("job.delivery_mock"))}
            className="cursor-pointer rounded-md bg-primary px-3 py-1.5 text-[12px] font-bold text-primary-foreground"
          >
            🧾 สร้างใบส่งมอบ · 生成交付单
          </button>
          <span className="text-[11px] text-muted-foreground">
            เลือกแบบตามชื่อแบรนด์/ลูกค้าอัตโนมัติ · 按品牌/客户名称自动匹配
          </span>
        </div>
      </div>

      {/* 🧾 ใบแจ้งหนี้/ใบส่งของ */}
      <div className="rounded-[10px] border border-[#fde68a] bg-[#fefce8] p-3">
        <JobCheckField name="invoiceDone" className="mb-1 border-transparent bg-transparent p-0 text-[#854d0e]">
          🧾 มีใบแจ้งหนี้/ใบส่งของแล้ว · 已有请款单/送货单
        </JobCheckField>
        <div className="mb-1 text-[11.5px] text-muted-foreground">
          ติ๊กเมื่อมีใบแจ้งหนี้/ใบส่งของเรียบร้อย (ใช้ตอนวางบิล) · 开票后勾选
        </div>
        <div className="mb-2 text-[12px] font-semibold text-[#b45309]">
          {invoiceDone ? "✅ มีใบแจ้งหนี้แล้ว · 已有请款单" : "⚠ ยังไม่มีใบแจ้งหนี้ · 未有请款单"}
        </div>
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => toast.info("วาง URL ด้านล่าง · 请在下方粘贴链接")}
            className="cursor-pointer rounded-md border border-[#7dd3fc] bg-[#f0f9ff] px-2.5 py-1 text-[11.5px] font-semibold text-[#0369a1]"
          >
            📤 อัปโหลด · 上传图片/文件
          </button>
          <button
            type="button"
            onClick={() => {
              const u = watch("invoiceUrl");
              if (u) window.open(u, "_blank", "noopener");
              else toast.info("ยังไม่มีไฟล์ · 无");
            }}
            className="cursor-pointer rounded-md border border-[#c4b5fd] bg-[#f5f3ff] px-2.5 py-1 text-[11.5px] font-semibold text-[#7c3aed]"
          >
            👁 ดู · 查看
          </button>
        </div>
        <input type="text" placeholder="วาง URL ใบแจ้งหนี้/ใบส่งของ · 粘贴请款单/送货单链接" {...register("invoiceUrl")} />
      </div>

      {/* 📎 เอกสารอื่นๆ */}
      <div className="rounded-[10px] border border-border bg-[#f8fafc] p-3">
        <div className="mb-1 text-[12.5px] font-bold text-[#334155]">📎 มีเอกสารอื่นๆ · 其他文件</div>
        <div className="mb-1.5 text-[11.5px] text-muted-foreground">
          เอกสารเพิ่มเติม เช่น ใบลดหนี้ ฯลฯ (ไม่บังคับ) · 补充文件（可选，如减债单） —{" "}
          {otherDocUrl ? "✅ มีไฟล์ · 有" : "— ไม่มี · 无"}
        </div>
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => toast.info("วาง URL ด้านล่าง · 请在下方粘贴链接")}
            className="cursor-pointer rounded-md border border-[#7dd3fc] bg-[#f0f9ff] px-2.5 py-1 text-[11.5px] font-semibold text-[#0369a1]"
          >
            📤 อัปโหลด · 上传图片/文件
          </button>
          <button
            type="button"
            onClick={() => {
              if (otherDocUrl) window.open(otherDocUrl, "_blank", "noopener");
              else toast.info("ยังไม่มีไฟล์ · 无");
            }}
            className="cursor-pointer rounded-md border border-[#c4b5fd] bg-[#f5f3ff] px-2.5 py-1 text-[11.5px] font-semibold text-[#7c3aed]"
          >
            👁 ดู · 查看
          </button>
        </div>
        <input type="text" placeholder="วาง URL เอกสารอื่นๆ · 粘贴其他文件链接" {...register("otherDocUrl")} />
      </div>

      {/* 🔓 ผู้ดูแลอนุมัติ เปิด SO ก่อน ยังไม่มี PO */}
      <label className="jd-chk mb-0! border-[#fcd34d] bg-[#fffbeb] text-[#92400e]">
        <input type="checkbox" checked={exemptNoPo} onChange={(e) => setExemptNoPo(e.target.checked)} />
        🔓 ผู้ดูแลอนุมัติ &quot;เปิด SO ก่อน ยังไม่มี PO&quot; (ต้องเติม PO ก่อนวางบิล) · 管理员临时豁免：先开 SO，放单前必须补齐 PO
      </label>

      {/* 📎 เอกสารงาน */}
      <div className="rounded-[10px] border border-border bg-[#f8fafc] p-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-[#334155]">📎 เอกสารงาน · 工作文档</span>
        </div>
        <div className="text-[11.5px] text-muted-foreground">
          อัปโหลดไฟล์ในช่องด้านบน/ด้านล่าง แล้ว「ติ๊ก」ว่ามีอะไรบ้าง · 在上下方上传文件后勾选已有资料
        </div>
      </div>

      {/* ✍ คุณพอลเซ็นอนุมัติแล้ว */}
      <div id="sec-qt-approve" className="rounded-[10px] border border-[#ddd6fe] bg-[#f5f3ff] p-3">
        <div className="mb-1 text-[12.5px] font-bold text-[#5b21b6]">
          ✍ คุณพอลเซ็นอนุมัติแล้ว · Paul 已签批(纸面)
        </div>
        <div className="mb-2 text-[11.5px] text-[#6d28d9]">
          คุณพอลเซ็นบนกระดาษ → ฝ่ายขายเจ้าของงานแนบรูปลายเซ็น + กดยืนยัน ก่อนส่งบัญชี · Paul纸面签,业务负责人附签名图后确认
        </div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-semibold text-[#b45309]">
            {paulSigned ? "✅ คุณพอลเซ็นแล้ว · 已签" : "⚠ ยังไม่เซ็น · 未签"}
          </span>
          <button
            type="button"
            onClick={() => {
              setPaulSigned((v) => !v);
              if (!paulSigned && !paulSignDate) setPaulSignDate(new Date().toISOString().slice(0, 10));
            }}
            className="cursor-pointer rounded-md bg-[#7c3aed] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#6d28d9]"
          >
            ✅ ยืนยันคุณพอลเซ็นแล้ว (ต้องแนบรูป) · 确认Paul已签(需附签名图)
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label>
              📎 ไฟล์/รูปลายเซ็น (หลักฐาน) · 已签名文件/图片(证据){" "}
              <small className="font-normal text-muted-foreground">
                (单据已纸面签字→拍照上传，业务/会计可凭此确认)
              </small>
            </label>
            <input
              type="text"
              value={paulSignUrl}
              onChange={(e) => setPaulSignUrl(e.target.value)}
              placeholder="วางลิงก์รูปลายเซ็น · 粘贴签名图链接"
            />
          </div>
          <div>
            <label>👤 ผู้แนบรูป · 放图片的人</label>
            <input
              type="text"
              value={paulSigner}
              onChange={(e) => setPaulSigner(e.target.value)}
              placeholder="— เลือก · 选 —"
            />
          </div>
          <div>
            <label>📅 วันที่คุณพอลเซ็น · 签批日期 (ระบบบันทึกอัตโนมัติ · 系统自动记录)</label>
            <input type="date" value={paulSignDate} onChange={(e) => setPaulSignDate(e.target.value)} />
          </div>
        </div>
      </div>

      {/* 📧 ส่งอีเมลวางบิลให้ลูกค้า */}
      <div className="rounded-[10px] border border-[#c7d2fe] bg-[#eef2ff] p-3">
        <div className="mb-1.5 text-[12.5px] font-bold text-[#3730a3]">📧 ส่งอีเมลวางบิลให้ลูกค้า · 放单发客户邮件</div>
        <div className="mb-1 text-[11.5px] text-[#334155]">
          🧾 วิธีวางบิลของลูกค้านี้ · 此客户放单方式：<b>📋 วางบิลปกติ · 直接放单 (ไม่มี Capex/GR)</b>{" "}
          <span className="text-muted-foreground">(ตั้งที่หน้าลูกค้า · 在客户资料设定一次)</span>
        </div>
        <div className="mb-1 text-[11.5px] text-[#334155]">
          📨 ส่งถึง · 收件人 To (0 人)：<span className="text-muted-foreground">— ยังไม่ได้ตั้งที่หน้าลูกค้า · 还没在客户资料填收件人</span>
        </div>
        <div className="mb-2 text-[11.5px] text-[#334155]">
          📧 CC อัตโนมัติ · 自动抄送 (2 人)：thanapornxie@gmail.com、hdinkjet@hotmail.com
        </div>

        <div className="mb-2 rounded-lg border border-[#c7d2fe] bg-white p-2.5">
          <div className="mb-1.5 text-[11.5px] font-bold text-[#1e3a8a]">
            📋 เอกสารวางบิล — ครบ 4 อย่างถึงส่งเมลได้ · 放单文件清单（4样齐才能发邮件）
          </div>
          <div className="flex flex-wrap gap-2 text-[11.5px] font-semibold">
            <span>{hasQt ? "✅" : "⬜"} 📄 รายงานราคา QT·报价单</span>
            <span>{hasPo ? "✅" : "⬜"} 🛍 PO ลูกค้า·客户PO</span>
            <span>{hasSitePhoto ? "✅" : "⬜"} 📸 รูปหน้างาน·现场照片</span>
            <span>{hasDelivery ? "✅" : "⬜"} 📦 ใบส่งมอบ·签收单</span>
          </div>
          <div className="mt-1 text-[11px] font-semibold text-[#b45309]">
            {missingCount === 0
              ? "✅ ครบแล้ว ส่งเมลได้ · 已齐，可以发邮件"
              : `ยังไม่ครบ — เติมให้ครบ ${missingCount} อย่างก่อน · 还没齐，${missingCount}样补齐才能发`}
          </div>
        </div>

        <div className="grid gap-2">
          <div>
            <label>📎 ลิงก์ไฟล์/โฟลเดอร์เอกสารวางบิลของงานนี้ · 本单放单文件(夹)链接</label>
            <input
              type="text"
              value={billFolderUrl}
              onChange={(e) => setBillFolderUrl(e.target.value)}
              placeholder="วางลิงก์โฟลเดอร์/ไฟล์ของงานนี้ · 粘贴本单文件链接"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toast.info("สร้างร่างอีเมลแล้ว · 已生成邮件草稿")}
              className="cursor-pointer rounded-md bg-[#4f46e5] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#4338ca]"
            >
              📧 สร้างอีเมล (พร้อมลิงก์ไฟล์) · 一键生成邮件
            </button>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(billFolderUrl || "");
                toast.success("📋 คัดลอกเนื้อหาแล้ว · 已复制内容");
              }}
              className="cursor-pointer rounded-md border border-[#cbd5e1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#334155]"
            >
              📋 คัดลอกเนื้อหา · 复制内容
            </button>
            <span className="text-[11.5px] text-muted-foreground">ยังไม่ได้ส่ง · 未发送</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label>🔗 ลิงก์อีเมล (Gmail) · 邮件对话链接</label>
              <input
                type="text"
                value={gmailUrl}
                onChange={(e) => setGmailUrl(e.target.value)}
                placeholder="วางลิงก์ Gmail conversation · 粘贴 Gmail 链接"
              />
            </div>
            <div>
              <label>📥 ผลตอบกลับจากลูกค้า · 客户回复结果</label>
              <select value={custReply} onChange={(e) => setCustReply(e.target.value)}>
                <option value="wait">⏳ รอตอบกลับ · 待回复</option>
                <option value="ok">✅ ลูกค้าตอบรับแล้ว · 客户已确认</option>
                <option value="fix">⚠ ขอแก้ไขเอกสาร · 需修改资料</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
