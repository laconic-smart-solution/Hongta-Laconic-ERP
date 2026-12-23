import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NEW_JOB_ID } from "@/features/jobs/job-form-map";
import { listOwners, saveOwner } from "@/shared/services/owner.service";
import { useUiStore } from "@/shared/stores/ui-store";

export function JobOwners({ orderId, stageCode }: { orderId?: string; stageCode: string }) {
  const { t } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const jobId = useUiStore((state) => state.openJobId);
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const sourceId = orderId || (jobId && jobId !== NEW_JOB_ID ? jobId : "");
  const owners = useQuery({
    queryKey: ["owners", sourceId],
    queryFn: () => listOwners(sourceId),
    enabled: Boolean(sourceId),
  });
  const save = useMutation({
    mutationFn: () => saveOwner({ orderId: sourceId, stageCode, employeeName: name }),
    onSuccess: () => {
      setName("");
      void queryClient.invalidateQueries({ queryKey: ["owners", sourceId] });
    },
  });

  if (!sourceId) return null;

  return (
    <section className="mb-3 rounded-[12px] border border-border bg-card p-3">
      <div className="jd-card-h">{t("job.owners")}</div>
      <form
        className="mb-2 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          void save.mutateAsync().then(() => toast.success(tCommon("saved"))).catch(() => toast.error(tCommon("error")));
        }}
      >
        <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("job.owner_ph")} className="h-8 max-w-xs" />
        <Button type="submit" size="sm" disabled={save.isPending}>{tCommon("save")}</Button>
      </form>
      <ul className="space-y-1 text-[12.5px]">
        {(owners.data ?? []).map((row) => (
          <li key={row.id}>
            {row.stageCode}: {row.employeeName}
          </li>
        ))}
      </ul>
    </section>
  );
}
