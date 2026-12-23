import { STAGE_DEPT, _ownerMatch, monthOf, workYear } from "@/features/billing/legacy/views.legacy";
import type { JobListFilter } from "@/util/filter-jobs";

/** Testing filtered() predicates used by Pipeline and List (toolbar-filters). */
export function passToolbarFilters(project: any, filter: JobListFilter): boolean {
  const year = String(filter.year || "");
  const month = String(filter.month || "");
  const stage = String(filter.stage || "");
  const group = String(filter.group || "");
  const status = String(filter.status || "");
  const close = String(filter.close || "");
  const dept = String(filter.dept || "");
  const owner = String(filter.owner || "");

  if (year && String(workYear(project)) !== year) return false;
  if (month && String(monthOf(project)) !== month) return false;
  if (stage && project.currentStage !== stage) return false;
  if (group && (project.group || "(ไม่ระบุกลุ่ม)") !== group) return false;
  if (owner && !_ownerMatch(project.primaryOwner, owner)) return false;
  if (status === "active" && (project.closeStatus || project.status === "issue" || project.status === "cancelled" || project.status === "paid")) {
    return false;
  }
  if (status === "issue" && project.status !== "issue") return false;
  if (close && project.closeStatus !== close) return false;
  const stageDepts = (STAGE_DEPT as Record<string, string[]>)[String(project.currentStage || "")] || [];
  if (dept && !stageDepts.includes(dept)) return false;
  const search = String(filter.search || "").trim().toLowerCase();
  if (search) {
    const haystack = [
      project.docNumber,
      project.qtNumber,
      project.poNumber,
      project.stages?.SO?.docNumber,
      project.stages?.QT?.docNumber,
      project.stages?.PO?.docNumber,
      project.stages?.IV?.docNumber,
      project.stages?.BI?.docNumber,
      project.stages?.PAID?.docNumber,
      project.customer,
      project.customerCode,
      project.branch,
      project.group,
      project.primaryOwner,
      project.title,
      project.detail,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(search)) return false;
  }
  return true;
}
