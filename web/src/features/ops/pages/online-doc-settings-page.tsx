import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validateNumberConfig, type NumberConfig } from "@/features/jobs/lib/online-documents";
import { allocateOnlineDoc, getOnlineDocSettings, saveOnlineDocSettings } from "@/shared/services/phase2.service";

const emptyCfg = (): NumberConfig => ({ prefix: "QT69", from: "2026-01-01", to: "2026-12-31", last: 0 });
const emptySoCfg = (): NumberConfig => ({ ...emptyCfg(), prefix: "SO69" });

export function OnlineDocSettingsPage() {
  const [qt, setQt] = useState<NumberConfig>(emptyCfg());
  const [so, setSo] = useState<NumberConfig>(emptySoCfg());

  useEffect(() => {
    void (async () => {
      const data = (await getOnlineDocSettings()) as { QT?: NumberConfig; SO?: NumberConfig };
      if (data.QT) setQt({ ...emptyCfg(), ...data.QT });
      if (data.SO) setSo({ ...emptySoCfg(), ...data.SO });
    })();
  }, []);

  async function save() {
    try {
      validateNumberConfig("QT", qt);
      validateNumberConfig("SO", so);
      await saveOnlineDocSettings({ QT: qt, SO: so });
      toast.success("Saved online QT/SO number settings");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  }

  async function allocate(kind: "QT" | "SO") {
    try {
      const result = (await allocateOnlineDoc(kind)) as { number?: string };
      toast.success(`Allocated ${kind}: ${result.number || ""}`);
      const data = (await getOnlineDocSettings()) as { QT?: NumberConfig; SO?: NumberConfig };
      if (data.QT) setQt({ ...emptyCfg(), ...data.QT });
      if (data.SO) setSo({ ...emptySoCfg(), ...data.SO });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Allocate failed");
    }
  }

  function fields(cfg: NumberConfig, set: (next: NumberConfig) => void) {
    return (
      <div className="grid gap-2 md:grid-cols-4">
        <Input className="h-8" value={cfg.prefix} onChange={(e) => set({ ...cfg, prefix: e.target.value })} placeholder="prefix" />
        <Input className="h-8" type="date" value={cfg.from} onChange={(e) => set({ ...cfg, from: e.target.value })} />
        <Input className="h-8" type="date" value={cfg.to} onChange={(e) => set({ ...cfg, to: e.target.value })} />
        <Input
          className="h-8"
          type="number"
          value={cfg.last}
          onChange={(e) => set({ ...cfg, last: Number(e.target.value) || 0 })}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHead crumb="Ops" title="Online QT/SO numbers" subtitle="Allocate Express-style series without Firebase" />
      <section className="mb-4 rounded-[12px] border border-border p-3">
        <div className="mb-2 font-extrabold">QT series</div>
        {fields(qt, setQt)}
        <Button className="mt-2" size="sm" variant="outline" type="button" onClick={() => void allocate("QT")}>
          Allocate next QT
        </Button>
      </section>
      <section className="mb-4 rounded-[12px] border border-border p-3">
        <div className="mb-2 font-extrabold">SO series</div>
        {fields(so, setSo)}
        <Button className="mt-2" size="sm" variant="outline" type="button" onClick={() => void allocate("SO")}>
          Allocate next SO
        </Button>
      </section>
      <Button type="button" onClick={() => void save()}>
        Save settings
      </Button>
    </div>
  );
}
