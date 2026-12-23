import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { allocateErpCode, getErpRegistry } from "@/shared/services/phase2.service";

export function ErpCodesPage() {
  const [registry, setRegistry] = useState<Record<string, unknown>>({});
  const [kind, setKind] = useState("customer");
  const [dept, setDept] = useState("A");
  const [cat, setCat] = useState("A");
  const [matl, setMatl] = useState("MA");
  const [spec, setSpec] = useState("0000001");
  const [lastCode, setLastCode] = useState("");

  async function refresh() {
    setRegistry((await getErpRegistry()) as Record<string, unknown>);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function allocate() {
    try {
      const body =
        kind === "material"
          ? { dept, cat, matl, spec }
          : kind === "fg"
            ? { flow: "BA", matl: "A", craft: "0", seg: "00", acc: "Z", svc: "Z" }
            : {};
      const result = (await allocateErpCode(kind, body)) as { code?: string };
      setLastCode(result.code || "");
      toast.success(`Allocated ${result.code}`);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Allocate failed");
    }
  }

  return (
    <div>
      <PageHead crumb="Ops" title="ERP code registries" subtitle="Material / FG / customer / subcontractor" />
      <div className="mb-3 flex flex-wrap gap-2">
        <select className="h-8 rounded-md border px-2 text-[12px]" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="material">material</option>
          <option value="fg">fg</option>
          <option value="customer">customer</option>
          <option value="subcontractor">subcontractor</option>
        </select>
        {kind === "material" ? (
          <>
            <Input className="h-8 w-16" value={dept} onChange={(e) => setDept(e.target.value)} />
            <Input className="h-8 w-16" value={cat} onChange={(e) => setCat(e.target.value)} />
            <Input className="h-8 w-20" value={matl} onChange={(e) => setMatl(e.target.value)} />
            <Input className="h-8 w-28" value={spec} onChange={(e) => setSpec(e.target.value)} />
          </>
        ) : null}
        <Button type="button" size="sm" onClick={() => void allocate()}>
          Allocate
        </Button>
      </div>
      {lastCode ? <div className="mb-2 text-[13px] font-semibold">Last: {lastCode}</div> : null}
      <pre className="overflow-auto rounded-md border bg-muted/30 p-3 text-[11px]">{JSON.stringify(registry, null, 2)}</pre>
    </div>
  );
}
