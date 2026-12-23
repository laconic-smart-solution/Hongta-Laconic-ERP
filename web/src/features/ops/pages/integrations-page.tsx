import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAddMobileUsage, useAddQrJob, useQrJobs } from "@/shared/queries/ops.query";
import { getHealth } from "@/shared/services/health.service";
import {
  getLumiChatLog,
  ingestLumiMail,
  pokeLumiDailyReport,
  postLumiLineLog,
  postLumiLineWebhook,
} from "@/shared/services/lumi.service";
import { storeBatch } from "@/shared/services/store.service";

export function IntegrationsPage() {
  const { t } = useTranslation("ops");
  const qrJobs = useQrJobs();
  const addQr = useAddQrJob();
  const mobile = useAddMobileUsage();
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [chat, setChat] = useState<Record<string, unknown> | null>(null);

  return (
    <div>
      <PageHead crumb={t("int.crumb")} title={t("int.title")} subtitle={t("int.sub")} />
      <div className="mb-3 grid gap-3 lg:grid-cols-2">
        <section className="rounded-[10px] border border-border bg-card p-3">
          <div className="mb-2 text-[13px] font-extrabold">{t("int.health")}</div>
          <Button
            type="button"
            size="sm"
            onClick={() =>
              getHealth()
                .then((data) => {
                  setHealth(data);
                  toast.success(t("int.ok"));
                })
                .catch(() => toast.error(t("int.fail")))
            }
          >
            GET /health
          </Button>
          {health ? <pre className="mt-2 overflow-auto text-[11px]">{JSON.stringify(health, null, 2)}</pre> : null}
        </section>

        <section className="rounded-[10px] border border-border bg-card p-3">
          <div className="mb-2 text-[13px] font-extrabold">{t("int.qr")}</div>
          <form
            className="mb-2 flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void addQr.mutateAsync({ qrCode }).then(() => {
                toast.success(t("int.ok"));
                setQrCode("");
              });
            }}
          >
            <Input value={qrCode} onChange={(event) => setQrCode(event.target.value)} placeholder={t("int.qr_ph")} className="h-8" />
            <Button type="submit" size="sm">{t("int.add_qr")}</Button>
          </form>
          <Button type="button" size="sm" variant="outline" className="mb-2" onClick={() => mobile.mutateAsync("web").then(() => toast.success(t("int.ok")))}>
            {t("int.mobile")}
          </Button>
          <ul className="space-y-1 text-[12.5px]">
            {(qrJobs.data ?? []).map((item) => (
              <li key={item.id}>{item.qrCode || item.id} · {item.note || "—"}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-[10px] border border-border bg-card p-3 lg:col-span-2">
          <div className="mb-2 text-[13px] font-extrabold">{t("int.lumi")}</div>
          <Input value={secret} onChange={(event) => setSecret(event.target.value)} placeholder={t("int.secret")} className="mb-2 h-8 max-w-sm" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => getLumiChatLog({ limit: 20 }).then((data) => { setChat(data); toast.success(t("int.ok")); }).catch(() => toast.error(t("int.fail")))}>
              {t("int.chat")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => ingestLumiMail({ subject: "test", body: "from web" }, secret).then((data) => toast.message(JSON.stringify(data))).catch(() => toast.error(t("int.fail")))}>
              {t("int.mail")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => pokeLumiDailyReport(true, secret).then((data) => toast.message(JSON.stringify(data))).catch(() => toast.error(t("int.fail")))}>
              {t("int.report")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => postLumiLineLog("{}", "").then((data) => toast.message(String(data))).catch(() => toast.error(t("int.fail")))}>
              {t("int.line_log")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => postLumiLineWebhook("{}", "").then((data) => toast.message(String(data))).catch(() => toast.error(t("int.fail")))}>
              {t("int.line_hook")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => storeBatch("job-extras", [{ id: "_ping", data: { ping: Date.now() } }]).then((ids) => toast.message(`${t("int.batch")} ${ids.join(",")}`)).catch(() => toast.error(t("int.fail")))}>
              {t("int.batch")}
            </Button>
          </div>
          {chat ? <pre className="mt-2 max-h-64 overflow-auto text-[11px]">{JSON.stringify(chat, null, 2)}</pre> : null}
        </section>
      </div>
    </div>
  );
}
