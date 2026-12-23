import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";

import {
  DEPT_VIEW_KEYS,
  computeDeptView,
  deptViewLandingPath,
  useCanSwitchDeptView,
  useDeptView,
} from "@/features/billing/lib/dept-view";
import { setViewDeptImpersonation } from "@/features/billing/legacy/views.legacy";
import { useSession } from "@/shared/queries/auth.query";
import { useStoreDoc } from "@/shared/queries/store.query";
import { useUiStore } from "@/shared/stores/ui-store";
import { workspaceByPath } from "@/constants/workspaces";

/** Old client `_DEPT_VIEW_OPTS`: Thai and Chinese together. */
const BILINGUAL_LABELS: Record<string, string> = {
  dv_label: "👁 ดูมุมมองฝ่าย·部门视角:",
  dv_all: "ทั้งหมด·全部(ตัวเอง)",
  dv_sales: "ฝ่ายขาย·业务",
  dv_purchasing: "ฝ่ายจัดซื้อ·采购",
  dv_production: "ฝ่ายผลิต·生产",
  dv_design: "ฝ่ายออกแบบ·设计",
  dv_accounting: "ฝ่ายบัญชี·会计",
  dv_it: "ฝ่ายไอที·IT",
  dv_floor: "🏭 คนหน้างาน·现场工人",
  dv_note: "กำลังดูในมุมมองฝ่าย·正以部门身份查看",
  dv_note_floor: "กำลังดูแบบคนหน้างาน·正以现场工人身份查看",
};

/** Screens copied from the old client, which stay bilingual whatever the language. */
const OLD_SCREENS = ["/users", "/petty", "/activity"];

export function DeptViewBar() {
  const { t, i18n } = useTranslation("billing");
  const canSwitch = useCanSwitchDeptView();
  const viewDept = useUiStore((state) => state.viewDept);
  const setViewDept = useUiStore((state) => state.setViewDept);
  const { impersonating, impFloor } = useDeptView();
  const { data: session } = useSession();
  const { data: profile } = useStoreDoc("userProfiles", session?.id ?? "", canSwitch);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const asOld = i18n.language === "original" || OLD_SCREENS.includes(pathname);
  const label = (key: string) => (asOld ? BILINGUAL_LABELS[key] : t(`dashboard.${key}`));

  useEffect(() => {
    setViewDeptImpersonation(viewDept);
  }, [viewDept]);

  // Testing: bar only on workspace tabs (billing/rr/docflow/warehouse/petty) — hide on users/customers/…
  if (!canSwitch) return null;
  if (!workspaceByPath(pathname)) return null;

  function onPick(key: string) {
    setViewDept(key);
    setViewDeptImpersonation(key);
    navigate(deptViewLandingPath(computeDeptView(session, key, profile)), { replace: true });
  }

  return (
    <div className={asOld ? "dept-view-bar is-old" : "dept-view-bar"}>
      <span className="dv-label">{label("dv_label")}</span>
      {DEPT_VIEW_KEYS.map((key) => (
        <button
          key={key || "all"}
          type="button"
          data-active={viewDept === key ? "true" : undefined}
          onClick={() => onPick(key)}
        >
          {label(`dv_${key || "all"}`)}
        </button>
      ))}
      {impersonating ? (
        <span className="dv-note">({label(impFloor ? "dv_note_floor" : "dv_note")})</span>
      ) : null}
    </div>
  );
}
