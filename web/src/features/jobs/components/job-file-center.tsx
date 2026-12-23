import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useDeptView } from "@/features/billing/lib/dept-view";
import { NEW_JOB_ID } from "@/features/jobs/job-form-map";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { addDocFile, listDocFiles, removeDocFile } from "@/shared/services/doc-file.service";
import { useUiStore } from "@/shared/stores/ui-store";

type FcTagKey = "qt" | "so" | "po" | "re" | "site" | "design";

interface FcTagDef {
  k: FcTagKey;
  lb: string;
  opt?: boolean;
  field?: "designUrl" | "photoUrl" | "deliveryUrl" | "otherDocUrl";
}

const FC_TAGS: FcTagDef[] = [
  { k: "qt", lb: "QT ใบเสนอราคา·报价单", field: "otherDocUrl" },
  { k: "so", lb: "SO ใบสั่งขาย·SO单(PDF·给生产,无价格)" },
  { k: "po", lb: "PO ใบสั่งซื้อ·采购单" },
  { k: "re", lb: "ใบตรวจรับ·验收单", field: "deliveryUrl" },
  { k: "site", lb: "รูปหน้างาน·现场图", field: "photoUrl" },
  { k: "design", lb: "แบบ/ดีไซน์·设计图", opt: true, field: "designUrl" },
];

const SX_HIDE = new Set<FcTagKey>(["qt", "so", "po", "re"]);

export function JobFileCenter() {
  const { t: tCommon } = useTranslation("common");
  const { canSeeAmount } = useDeptView();
  const { watch, register, setValue } = useFormContext<JobFormValues>();
  const jobId = useUiStore((state) => state.openJobId);
  const queryClient = useQueryClient();

  const orderType = watch("orderType");
  const designUrl = watch("designUrl");
  const photoUrl = watch("photoUrl");
  const deliveryUrl = watch("deliveryUrl");
  const otherDocUrl = watch("otherDocUrl");

  const [selectedTypes, setSelectedTypes] = useState<Set<FcTagKey>>(() => new Set());
  const [noDesign, setNoDesign] = useState(false);
  const [noPo, setNoPo] = useState(false);
  const [noFileReason, setNoFileReason] = useState("");
  const [showAddUrl, setShowAddUrl] = useState(false);
  const [urlInput, setUrlInput] = useState("");

  const sourceId = jobId && jobId !== NEW_JOB_ID ? jobId : "";
  const remote = useQuery({
    queryKey: ["doc-files", "PROJECT", sourceId],
    queryFn: () => listDocFiles("PROJECT", sourceId),
    enabled: Boolean(sourceId),
  });

  const add = useMutation({
    mutationFn: (link: string) => addDocFile("PROJECT", sourceId, link),
    onSuccess: () => {
      setUrlInput("");
      setShowAddUrl(false);
      void queryClient.invalidateQueries({ queryKey: ["doc-files", "PROJECT", sourceId] });
      toast.success("✅ อัปโหลด+ติ๊กให้แล้ว·已上传并自动标记");
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => removeDocFile(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["doc-files", "PROJECT", sourceId] });
    },
  });

  const isService = ["SX", "SF", "SS", "SD"].includes(orderType);
  const visibleTags = FC_TAGS.filter((tag) => {
    if (isService && SX_HIDE.has(tag.k)) return false;
    if (!canSeeAmount && tag.k === "qt") return false;
    return true;
  });

  function toggleType(key: FcTagKey) {
    setSelectedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function filesForTag(tag: FcTagDef): Array<{ id?: string; url: string; name: string }> {
    const out: Array<{ id?: string; url: string; name: string }> = [];
    const fieldVal =
      tag.field === "designUrl"
        ? designUrl
        : tag.field === "photoUrl"
          ? photoUrl
          : tag.field === "deliveryUrl"
            ? deliveryUrl
            : tag.field === "otherDocUrl"
              ? otherDocUrl
              : "";
    if (fieldVal?.trim()) {
      for (const u of fieldVal.split(/\n+/).map((x) => x.trim()).filter(Boolean)) {
        out.push({ url: u, name: u.split("/").pop() || "ไฟล์·文件" });
      }
    }
    return out;
  }

  function handleAddLink() {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (selectedTypes.has("design")) setValue("designUrl", trimmed);
    if (selectedTypes.has("site")) setValue("photoUrl", trimmed);
    if (selectedTypes.has("re")) setValue("deliveryUrl", trimmed);
    if (selectedTypes.has("qt") || selectedTypes.size === 0) setValue("otherDocUrl", trimmed);
    if (sourceId) {
      void add.mutateAsync(trimmed).catch(() => toast.error(tCommon("error")));
    } else {
      setUrlInput("");
      setShowAddUrl(false);
      toast.success("✅ บันทึกลิงก์ไฟล์แล้ว · 已添加文件链接");
    }
  }

  return (
    <div id="sec-files">
      <div className="mb-[11px] rounded-[10px] border-[1.5px] border-[#cbd5e1] bg-[#f8fafc] px-[13px] py-[11px]">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-black text-[#0f172a]">
            📎 ไฟล์วางบิล · 放单文件中心{" "}
            <small className="font-semibold text-[#64748b]">
              (① ติ๊กประเภท → ② กดอัปโหลด · ①勾类型 → ②点上传)
            </small>
          </span>
          <button
            type="button"
            onClick={() => setShowAddUrl((v) => !v)}
            className="cursor-pointer whitespace-nowrap rounded-lg border border-[#0d9488] bg-[#0d9488] px-3.5 py-[7px] text-[12.5px] font-bold text-white hover:bg-[#0f766e]"
          >
            📤 อัปโหลดไฟล์ · 上传文件(可多选)
          </button>
        </div>

        {showAddUrl ? (
          <div className="mb-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-[#99f6e4] bg-[#f0fdfa] p-2">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="วางลิงก์ไฟล์ / URL · 粘贴文件链接"
              className="min-w-[220px] flex-1 rounded-md border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-[12.5px]"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddLink();
                }
              }}
            />
            <button
              type="button"
              disabled={add.isPending}
              onClick={handleAddLink}
              className="cursor-pointer rounded-md bg-[#0d9488] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#0f766e]"
            >
              💾 เพิ่ม · 添加
            </button>
          </div>
        ) : null}

        <div className="flex flex-wrap items-start gap-2">
          {visibleTags.map((tag) => {
            const on = selectedTypes.has(tag.k);
            const tagFiles = filesForTag(tag);
            const ok = tagFiles.length > 0;
            const stIcon = ok ? "✅" : tag.opt ? "◻" : "❌";

            return (
              <div
                key={tag.k}
                className="box-border flex w-[178px] flex-[0_0_178px] flex-col gap-1 rounded-lg border px-2 py-[7px]"
                style={{
                  background: on ? "#ecfdf5" : "#fff",
                  borderColor: on ? "#6ee7b7" : "#e5e7eb",
                }}
              >
                <label className="mb-0! flex cursor-pointer items-start gap-1.5 text-[11px] leading-[1.3] font-bold text-[#334155]">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggleType(tag.k)}
                    className="mt-px h-[15px] w-[15px] min-w-[15px] flex-none cursor-pointer"
                  />
                  <span className="min-w-0 flex-1 break-words">
                    {tag.lb} <span className="text-[13px]">{stIcon}</span>
                  </span>
                </label>

                <div className="flex flex-col gap-[3px]">
                  {tagFiles.length > 0 ? (
                    tagFiles.map((f, idx) => (
                      <span
                        key={`${tag.k}-${idx}`}
                        className="inline-flex max-w-full items-center gap-0.5 rounded-[5px] border border-[#bfdbfe] bg-[#eff6ff] px-[5px] py-px"
                      >
                        <a
                          href={f.url}
                          target="_blank"
                          rel="noreferrer"
                          className="max-w-[105px] truncate text-[10.5px] font-bold text-[#1d4ed8] no-underline"
                          title={f.url}
                        >
                          👁 {f.name.slice(0, 16)}
                        </a>
                        {tag.field ? (
                          <button
                            type="button"
                            onClick={() => setValue(tag.field!, "")}
                            title="ลบ·删"
                            className="cursor-pointer border-0 bg-transparent p-0 text-[11px] text-[#b91c1c]"
                          >
                            🗑
                          </button>
                        ) : null}
                      </span>
                    ))
                  ) : (
                    <span className="text-[10.5px] text-[#94a3b8]">
                      {tag.opt ? "— (可选)" : "还没传·ยังไม่มี"}
                    </span>
                  )}
                </div>

                {tag.k === "design" ? (
                  <label className="mt-1 mb-0! flex cursor-pointer items-center gap-[5px] border-t border-dashed border-[#fcd34d] pt-1 text-[10.5px] font-extrabold text-[#b45309]">
                    <input
                      type="checkbox"
                      checked={noDesign}
                      onChange={(e) => setNoDesign(e.target.checked)}
                      className="h-[15px] w-[15px] min-w-[15px] flex-none cursor-pointer"
                    />
                    ไม่มีแบบ·没有设计图
                  </label>
                ) : null}

                {tag.k === "po" ? (
                  <label className="mt-1 mb-0! flex cursor-pointer items-center gap-[5px] border-t border-dashed border-[#fcd34d] pt-1 text-[10.5px] font-extrabold text-[#b45309]">
                    <input
                      type="checkbox"
                      checked={noPo}
                      onChange={(e) => setNoPo(e.target.checked)}
                      className="h-[15px] w-[15px] min-w-[15px] flex-none cursor-pointer"
                    />
                    ไม่มี PO·没有PO
                  </label>
                ) : null}
              </div>
            );
          })}
        </div>

        {(remote.data ?? []).length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-dashed border-[#cbd5e1] pt-2">
            {(remote.data ?? []).map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1 rounded-[5px] border border-[#bfdbfe] bg-[#eff6ff] px-1.5 py-0.5 text-[11px]"
              >
                <a href={item.url} target="_blank" rel="noreferrer" className="font-bold text-[#1d4ed8] no-underline">
                  👁 {(item.name || item.url).slice(0, 22)}
                </a>
                <button
                  type="button"
                  onClick={() => remove.mutate(item.id)}
                  className="cursor-pointer border-0 bg-transparent p-0 text-[11px] text-[#b91c1c]"
                >
                  🗑
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {!isService ? (
        <div
          id="poNo"
          className="mt-[-2px] mb-[11px] rounded-[9px] border border-dashed border-[#93c5fd] bg-[#eff6ff] px-3 py-2"
        >
          <label className="mb-1 block text-[12px] font-bold text-[#1d4ed8]">
            🛍 เลขที่ PO ลูกค้า · 客户 PO 号
          </label>
          <input
            type="text"
            placeholder="เช่น PR387199 / 4600250782 · 例如"
            className="w-full rounded-[7px] border border-[#cbd5e1] bg-white px-[9px] py-1.5 text-[12.5px]"
            {...register("poNo")}
          />
        </div>
      ) : null}

      {noDesign || noPo ? (
        <div className="mt-[-2px] mb-[11px] rounded-[9px] border border-dashed border-[#f59e0b] bg-[#fffbeb] px-3 py-2">
          <label className="mb-1 block text-[12px] font-bold text-[#b45309]">
            📝 เหตุผลที่ไม่มีแบบ/PO · 没有设计图/PO的原因{" "}
            <span className="text-[11px] font-normal text-[#92400e]">(จำเป็น·必填)</span>
          </label>
          <input
            type="text"
            value={noFileReason}
            onChange={(e) => setNoFileReason(e.target.value)}
            placeholder="⚠ เช่น ลูกค้ายังไม่ส่งแบบ/PO / งานซ่อม / รอเอกสาร · 例:客户还没给设计/PO、维修单、等文件中"
            className="w-full rounded-[7px] border-[1.5px] border-[#fcd34d] bg-white px-[9px] py-1.5 text-[12.5px]"
          />
        </div>
      ) : null}
    </div>
  );
}
