import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

export const JOB_SECTION_GROUPS = [
  { key: "qt", ic: "💼", th: "ลูกค้า / QT / ราคา", zh: "客户·报价·金额" },
  { key: "so", ic: "📄", th: "SO + ปล่อยงาน", zh: "销售单·放行" },
  { key: "rush", ic: "⚡", th: "ขออนุมัติงานด่วน (ผลิต-ติดตั้ง)", zh: "加急审批单" },
  { key: "prod", ic: "🏭", th: "ผลิต / ตีกลับ", zh: "生产·退回" },
  { key: "install", ic: "🔧", th: "ติดตั้ง / ช่าง / ค่าติดตั้ง", zh: "安装·师傅·费用" },
  { key: "stages", ic: "🧾", th: "เอกสารแต่ละขั้น (IV/BI/RE)", zh: "各阶段单据" },
  { key: "close", ic: "🏁", th: "ปิดงาน & หมายเหตุ", zh: "结案·备注" },
] as const;

export type JobSectionKey = (typeof JOB_SECTION_GROUPS)[number]["key"];
export type JobSectionPrefs = Record<JobSectionKey, boolean>;

const STORAGE_KEY = "hongta.jobSections";

export function defaultJobSectionPrefs(): JobSectionPrefs {
  return { qt: true, so: true, rush: true, prod: true, install: true, stages: true, close: true };
}

export function loadJobSectionPrefs(): JobSectionPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultJobSectionPrefs();
    return { ...defaultJobSectionPrefs(), ...(JSON.parse(raw) as Partial<JobSectionPrefs>) };
  } catch {
    return defaultJobSectionPrefs();
  }
}

interface JobFoldBarProps {
  open: boolean;
  onToggle: () => void;
  prefs: JobSectionPrefs;
  onSavePrefs: (next: JobSectionPrefs) => void;
}

export function JobFoldBar({ open, onToggle, prefs, onSavePrefs }: JobFoldBarProps) {
  const { t } = useTranslation("billing");
  const [popOpen, setPopOpen] = useState(false);
  const [draft, setDraft] = useState<JobSectionPrefs>(prefs);

  function openPop() {
    setDraft(prefs);
    setPopOpen((v) => !v);
  }

  function handleSave() {
    if (!Object.values(draft).some(Boolean)) {
      toast.error("ต้องเลือกอย่างน้อย 1 ส่วน · 至少选一项");
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage errors
    }
    onSavePrefs(draft);
    const nShow = Object.values(draft).filter(Boolean).length;
    toast.success(`✓ บันทึกแล้ว — เห็น ${nShow} ส่วน · 已保存(${nShow}项)`);
    setPopOpen(false);
  }

  return (
    <div className="jd-fold-wrap">
      <div className="relative">
        <button type="button" className="jd-fold-btn" onClick={openPop}>
          ⚙️ เลือกส่วนที่อยากเห็น · 选择要看的部分
        </button>
        {popOpen ? (
          <div className="sec-pop">
            <div className="sec-h">⚙️ เลือกส่วนที่อยากเห็นในใบงาน · 选择要看的部分</div>
            <div className="sec-hint">
              ติ๊กไว้ = เห็น · ไม่ติ๊ก = ไม่โผล่เลย
              <br />
              ตั้งครั้งเดียวจำไว้ตลอด · 设一次就记住
            </div>
            {JOB_SECTION_GROUPS.map((g) => (
              <label key={g.key} className="sec-item">
                <input
                  type="checkbox"
                  checked={draft[g.key] !== false}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [g.key]: e.target.checked }))}
                />
                <span className="sec-th">
                  {g.ic} {g.th}
                </span>
                <span className="sec-zh">{g.zh}</span>
              </label>
            ))}
            <div className="sec-foot">
              <button
                type="button"
                className="jd-fold-btn"
                onClick={() => setDraft(defaultJobSectionPrefs())}
              >
                ทั้งหมด·全部
              </button>
              <span className="flex-1" />
              <button type="button" className="jd-fold-btn" onClick={() => setPopOpen(false)}>
                ยกเลิก·取消
              </button>
              <button
                type="button"
                className="rounded-md bg-primary px-2.5 py-1 text-[11.5px] font-bold text-primary-foreground"
                onClick={handleSave}
              >
                💾 บันทึก·保存
              </button>
            </div>
          </div>
        ) : null}
      </div>
      <button type="button" className="jd-fold-btn" onClick={onToggle}>
        🗂 {open ? t("job.form.fold_collapse") : t("job.form.fold_expand")}
      </button>
    </div>
  );
}
