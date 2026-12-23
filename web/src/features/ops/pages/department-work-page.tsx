import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { storeKeys, useStoreDocs } from "@/shared/queries/store.query";
import { getDepartmentLayout, saveDepartmentLayout, saveDepartmentWork, saveProjectQc } from "@/shared/services/phase2.service";

export function DepartmentWorkPage() {
  const queryClient = useQueryClient();
  const workDocsQ = useStoreDocs("departmentWork");
  const [dept, setDept] = useState("design");
  const [layoutJson, setLayoutJson] = useState('{"columns":[],"fields":[]}');
  const [workNote, setWorkNote] = useState("");
  const [qcProjectId, setQcProjectId] = useState("");

  useEffect(() => {
    void (async () => {
      const layout = await getDepartmentLayout(dept);
      setLayoutJson(JSON.stringify(layout, null, 2));
    })();
  }, [dept]);

  return (
    <div>
      <PageHead crumb="Ops" title="Department work / editor" subtitle="Layouts, work rows, QC metadata recovery" />
      <div className="mb-3 flex gap-2">
        <Input className="h-8 w-40" value={dept} onChange={(e) => setDept(e.target.value)} />
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            void saveDepartmentLayout(dept, JSON.parse(layoutJson) as Record<string, unknown>)
              .then(() => toast.success("Layout saved"))
              .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"))
          }
        >
          Save layout
        </Button>
      </div>
      <textarea
        className="mb-3 h-40 w-full rounded-md border p-2 text-[12px]"
        value={layoutJson}
        onChange={(e) => setLayoutJson(e.target.value)}
      />
      <div className="mb-3 flex gap-2">
        <Input className="h-8 flex-1" value={workNote} onChange={(e) => setWorkNote(e.target.value)} placeholder="work note" />
        <Button
          type="button"
          size="sm"
          onClick={() =>
            void saveDepartmentWork(dept, `${dept}-${Date.now()}`, { dept, note: workNote, status: "open" })
              .then(() => {
                toast.success("Work saved");
                setWorkNote("");
                void queryClient.invalidateQueries({ queryKey: storeKeys.col("departmentWork") });
              })
              .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"))
          }
        >
          Save work
        </Button>
      </div>
      <section className="rounded-[12px] border p-3">
        <div className="mb-2 font-extrabold">QC save (preserves gfx / extraSteps)</div>
        <div className="flex gap-2">
          <Input className="h-8 w-40" value={qcProjectId} onChange={(e) => setQcProjectId(e.target.value)} placeholder="project id" />
          <Button
            type="button"
            size="sm"
            onClick={() =>
              void saveProjectQc(qcProjectId, { qcPassed: true })
                .then(() => toast.success("QC passed saved"))
                .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"))
            }
          >
            QC pass
          </Button>
        </div>
      </section>

      <section className="mt-4 rounded-[12px] border p-3">
        <div className="mb-2 font-extrabold">Saved department work ({(workDocsQ.data ?? []).length})</div>
        {(workDocsQ.data ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground">No saved department work yet.</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {(workDocsQ.data ?? []).map((doc) => (
              <div
                key={String(doc.id ?? "")}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold">{String(doc.dept ?? doc.id ?? "")}</span>
                  <span>{String(doc.note ?? "")}</span>
                </div>
                <span className="text-muted-foreground">{String(doc.status ?? "open")}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
