import { useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NEW_JOB_ID } from "@/features/jobs/job-form-map";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { visitTimeline, type VisitLike } from "@/features/jobs/lib/install-rounds";
import { getPurchasingQueues, upsertInstallRound } from "@/shared/services/phase2.service";
import { useUiStore } from "@/shared/stores/ui-store";
import type { TrackerStatus } from "@/util/tracker-job";

interface JobInstallRoundsProps {
  tracker?: TrackerStatus;
}

export function JobInstallRounds({ tracker }: JobInstallRoundsProps) {
  const { t } = useTranslation("billing");
  const { getValues } = useFormContext<JobFormValues>();
  const openJobId = useUiStore((s) => s.openJobId);
  const [timeline, setTimeline] = useState<VisitLike[]>([]);
  const [queues, setQueues] = useState<Record<string, VisitLike[]>>({});
  const [date, setDate] = useState("");
  const [type, setType] = useState("install");

  async function refresh() {
    if (!openJobId || openJobId === NEW_JOB_ID) return;
    try {
      const data = (await getPurchasingQueues(openJobId)) as {
        timeline?: VisitLike[];
        awaitingInstaller?: VisitLike[];
        awaitingInstall?: VisitLike[];
        wageEntry?: VisitLike[];
      };
      setTimeline(data.timeline || []);
      setQueues({
        awaitingInstaller: data.awaitingInstaller || [],
        awaitingInstall: data.awaitingInstall || [],
        wageEntry: data.wageEntry || [],
      });
    } catch {
      setTimeline(visitTimeline({ installDate: getValues("installDate"), installRounds: tracker?.installRounds }));
    }
  }

  useEffect(() => {
    void refresh();
  }, [openJobId]);

  async function addRound() {
    if (!openJobId || openJobId === NEW_JOB_ID) {
      toast.error("Save the job first");
      return;
    }
    try {
      await upsertInstallRound(openJobId, { date, type });
      toast.success("Round saved");
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save round failed");
    }
  }

  const isDone = (visit: VisitLike) => (visit.kind === "main" ? tracker?.installDone : visit.done);

  return (
    <section className="mt-3 rounded-[12px] border border-border p-3">
      <div className="mb-2 text-[13px] font-extrabold">Install rounds / visits</div>
      <div className="mb-2 flex flex-wrap gap-2">
        <Input className="h-8 w-40 text-[12px]" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Input className="h-8 w-32 text-[12px]" value={type} onChange={(e) => setType(e.target.value)} />
        <Button type="button" size="sm" variant="outline" onClick={() => void addRound()}>
          Add round
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => void refresh()}>
          Refresh
        </Button>
      </div>
      <ul className="mb-2 space-y-1 text-[12px]">
        {timeline.map((v) => (
          <li key={`${v.id}-${v.displayNo}`}>
            #{String(v.displayNo)} · {String(v.date || "—")} · {String(v.type || "")} · seq={String(v.seq)}
            {isDone(v) ? ` · ${t("job.install_done")}` : ""}
          </li>
        ))}
      </ul>
      <div className="grid gap-2 text-[11px] text-muted-foreground md:grid-cols-3">
        <div>Awaiting installer: {queues.awaitingInstaller?.length ?? 0}</div>
        <div>Awaiting install: {queues.awaitingInstall?.length ?? 0}</div>
        <div>Wage entry: {queues.wageEntry?.length ?? 0}</div>
      </div>
    </section>
  );
}
