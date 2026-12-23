import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { OPS_ISSUE_CATS } from "@/constants/ops-issue-cats";
import { useAddSupportTicket, useOps } from "@/shared/queries/ops.query";
import type { OpsIssue } from "@/shared/services/ops.service";

const NONE = "none";
const CAT_KEYS: string[] = OPS_ISSUE_CATS.map((cat) => cat.key);

function catOf(item: OpsIssue) {
  return CAT_KEYS.includes(item.cat) ? item.cat : NONE;
}

function isOpen(item: OpsIssue) {
  return !/(done|closed|resolved)/i.test(item.status || "");
}

export function OpsIssuesPage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useOps();
  const addIssue = useAddSupportTicket();
  const [cat, setCat] = useState<string | null>(null);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [writing, setWriting] = useState(false);
  const [title, setTitle] = useState("");

  const issues = useMemo(() => data?.opsIssues ?? [], [data]);
  const rows = useMemo(() => {
    if (cat === null) return [];
    return issues.filter((item) => catOf(item) === cat && (!onlyOpen || isOpen(item)));
  }, [cat, issues, onlyOpen]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  const tiles = [...OPS_ISSUE_CATS.map((item) => ({ key: item.key as string, emoji: item.emoji as string })), { key: NONE, emoji: "🗂" }];
  const catTitle = (key: string) => {
    const found = tiles.find((item) => item.key === key);
    return `${found?.emoji ?? ""} ${t(`oi.cat_${key}`)}`;
  };

  return (
    <div>
      <Link to="/assistant" className="mb-2.5 inline-flex rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] font-bold">
        ← {t("as.back")}
      </Link>
      <PageHead
        crumb={t("oi.crumb")}
        title={t("oi.title")}
        subtitle={t("oi.sub")}
        action={
          <Button type="button" className="bg-info hover:bg-info/90" onClick={() => setWriting((value) => !value)}>
            {t("oi.write_btn")}
          </Button>
        }
      />

      {writing ? (
        <div className="filter-bar">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("oi.write")} />
          <Button
            type="button"
            disabled={!title.trim() || addIssue.isPending}
            onClick={() => {
              void addIssue.mutateAsync(title.trim()).then(() => {
                toast.success(t("oi.saved"));
                setTitle("");
                setWriting(false);
              });
            }}
          >
            {t("oi.send")}
          </Button>
        </div>
      ) : null}

      {cat === null ? (
        <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
          {tiles.map((item) => {
            const list = issues.filter((issue) => catOf(issue) === item.key);
            if (item.key === NONE && list.length === 0) return null;
            const open = list.filter(isOpen).length;
            return (
              <button
                key={item.key}
                type="button"
                data-cat={item.key}
                onClick={() => setCat(item.key)}
                className="oi-tile flex flex-col gap-[5px] rounded-[12px] bg-card p-3.5 text-left"
              >
                <div className="text-[26px] leading-none">{item.emoji}</div>
                <div className="oi-name text-[14px] font-extrabold">{t(`oi.cat_${item.key}`)}</div>
                <div className="mt-0.5 text-[12px]">
                  {open ? <b className="oi-new">{t("oi.new_count", { count: open })}</b> : <span className="oi-ok">{t("oi.no_new")}</span>}{" "}
                  <span className="text-muted-foreground">{t("oi.total", { count: list.length })}</span> →
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-2">
          <div className="mb-3 flex flex-wrap items-center gap-2.5">
            <Button type="button" variant="outline" onClick={() => setCat(null)}>
              {t("oi.back")}
            </Button>
            <b className="text-[16px] text-foreground">{catTitle(cat)}</b>
            <select className={`${FILTER_SELECT_CLASS} ml-auto`} value={onlyOpen ? "open" : "all"} onChange={(event) => setOnlyOpen(event.target.value === "open")}>
              <option value="all">{t("oi.f_all")}</option>
              <option value="open">{t("oi.f_open")}</option>
            </select>
          </div>
          <div className="flex flex-col gap-2.5">
            {rows.length === 0 ? <p className="text-[13px] text-muted-foreground">{t("oi.empty")}</p> : null}
            {rows.map((row) => (
              <div key={row.id} className="rounded-[10px] border border-border bg-card px-3.5 py-2.5 text-[13px]">
                <div className="font-extrabold">{row.title}</div>
                <div className="text-[12px] text-muted-foreground">
                  {row.owner} · {row.status}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
