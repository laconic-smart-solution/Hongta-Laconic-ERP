import { useMemo, useState } from "react";
import { useFormContext } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NEW_JOB_ID } from "@/features/jobs/job-form-map";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { selectVariationRows, type VariationPdfRow } from "@/features/jobs/lib/variation-so";
import { approveReleaseSoVariation, createSoVariation } from "@/shared/services/phase2.service";
import { useUiStore } from "@/shared/stores/ui-store";

/** SO PDF row pick + approve/release into production qtItems (separate from amount variations). */
export function JobSoVariation() {
  const openJobId = useUiStore((s) => s.openJobId);
  const { setValue, watch } = useFormContext<JobFormValues>();
  const [rowsText, setRowsText] = useState("desc|size|qty|unit\nSign A|120x60|2|ชุด");
  const [selected, setSelected] = useState("0");
  const [busy, setBusy] = useState(false);
  const soVariations = (watch("variations") ? [] : []) as never[];
  void soVariations;

  const parsedRows = useMemo(() => {
    return rowsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .filter((line) => !line.toLowerCase().startsWith("desc|"))
      .map((line) => {
        const [desc, size, qty, unit] = line.split("|").map((x) => x.trim());
        return { desc, size, qty, unit } satisfies VariationPdfRow;
      });
  }, [rowsText]);

  async function createDraft() {
    if (!openJobId || openJobId === NEW_JOB_ID) {
      toast.error("Save the job first");
      return;
    }
    try {
      setBusy(true);
      const indices = selected
        .split(",")
        .map((x) => Number(x.trim()))
        .filter((n) => Number.isInteger(n));
      const addedItems = selectVariationRows(parsedRows, indices);
      const saved = (await createSoVariation(openJobId, {
        rows: parsedRows,
        selected: indices,
        sign: 1,
        desc: "SO item variation",
        amount: 0,
        soSource: { url: "" },
      })) as { qtItems?: unknown; soVariations?: unknown[] };
      if (Array.isArray((saved as { qtItems?: unknown }).qtItems)) {
        setValue("qtItems", (saved as { qtItems: JobFormValues["qtItems"] }).qtItems, { shouldDirty: true });
      }
      toast.success(`Draft variation with ${addedItems.length} item(s)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create variation failed");
    } finally {
      setBusy(false);
    }
  }

  async function releaseLatest() {
    if (!openJobId || openJobId === NEW_JOB_ID) return;
    const variationId = window.prompt("Variation id to approve/release");
    if (!variationId?.trim()) return;
    try {
      setBusy(true);
      const saved = (await approveReleaseSoVariation(openJobId, variationId.trim())) as {
        qtItems?: JobFormValues["qtItems"];
      };
      if (saved.qtItems) setValue("qtItems", saved.qtItems, { shouldDirty: true });
      toast.success("Variation released to production");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Release failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-3 rounded-[12px] border border-primary/30 bg-primary/5 p-3">
      <div className="mb-2 text-[13px] font-extrabold">SO variation items (production)</div>
      <p className="mb-2 text-[11px] text-muted-foreground">
        Paste PDF rows as <code>desc|size|qty|unit</code>, select 0-based indices, then draft / approve-release.
      </p>
      <textarea
        className="mb-2 h-24 w-full rounded-md border border-border bg-background p-2 text-[12px]"
        value={rowsText}
        onChange={(e) => setRowsText(e.target.value)}
      />
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Input
          className="h-8 w-40 text-[12px]"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          placeholder="selected indices e.g. 0,2"
        />
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void createDraft()}>
          Create draft
        </Button>
        <Button type="button" size="sm" disabled={busy} onClick={() => void releaseLatest()}>
          Approve + release
        </Button>
      </div>
      <div className="text-[11px] text-muted-foreground">{parsedRows.length} parsed row(s)</div>
    </section>
  );
}
