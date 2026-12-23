import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { useAddKnowledge, useAnswerKnowledgeAsk, useAskKnowledge, useKnowledgeAsks, useOps } from "@/shared/queries/ops.query";

export function KnowledgePage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useOps();
  const add = useAddKnowledge();
  const asks = useKnowledgeAsks();
  const ask = useAskKnowledge();
  const answerAsk = useAnswerKnowledgeAsk();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [body, setBody] = useState("");
  const [question, setQuestion] = useState("");

  const categories = useMemo(
    () => [...new Set((data?.knowledge ?? []).map((item) => item.tags).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [data],
  );

  const items = useMemo(() => {
    let list = data?.knowledge ?? [];
    if (category) list = list.filter((item) => item.tags === category);
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => `${item.title} ${item.tags} ${item.body}`.toLowerCase().includes(q));
  }, [category, data, query]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  return (
    <div>
      <Link to="/assistant" className="mb-2.5 inline-flex rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] font-bold">
        ← {t("as.back")}
      </Link>
      <PageHead crumb={t("kb.crumb")} title={t("kb.title")} subtitle={t("kb.sub")} />
      <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("kb.search")} className="mb-3 h-auto rounded-[10px] border-[1.5px] border-info/50 px-3.5 py-2.5" />
      <form
        className="mb-3 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!question.trim()) return;
          void ask.mutateAsync(question).then(() => {
            toast.success(t("oi.saved"));
            setQuestion("");
          });
        }}
      >
        <Input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={t("kb.ph_ask")} className="h-8 max-w-md" />
        <Button type="submit" size="sm" disabled={ask.isPending}>{t("kb.ask")}</Button>
      </form>
      {(asks.data ?? []).length ? (
        <div className="mb-3 space-y-2 rounded-[10px] border border-border bg-card p-3 text-[12.5px]">
          {(asks.data ?? []).map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <span className="font-semibold">{item.question}</span>
                {item.answer ? <span className="text-muted-foreground"> — {item.answer}</span> : null}
              </p>
              {!item.answer ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const answer = window.prompt(t("kb.answer_prompt"));
                    if (!answer) return;
                    void answerAsk.mutateAsync({ id: item.id, answer }).then(() => toast.success(t("oi.saved")));
                  }}
                >
                  {t("kb.answer")}
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      <div className="filter-bar">
        <Button type="button" onClick={() => setOpen((value) => !value)}>+ {t("kb.add")}</Button>
        <select className={FILTER_SELECT_CLASS} value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">{t("kb.all_cat")}</option>
          {categories.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      {open ? (
        <form
          className="mb-3 grid gap-2 rounded-[10px] border border-border bg-card p-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            void add.mutateAsync({ title, tags, body }).then(() => {
              toast.success(t("oi.saved"));
              setTitle("");
              setTags("");
              setBody("");
              setOpen(false);
            });
          }}
        >
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("kb.ph_title")} required />
          <Input value={tags} onChange={(event) => setTags(event.target.value)} placeholder={t("kb.ph_tags")} />
          <textarea className="min-h-20 rounded-md border border-input px-2 py-1.5 text-[12.5px] sm:col-span-2" value={body} onChange={(event) => setBody(event.target.value)} placeholder={t("kb.ph_body")} />
          <Button type="submit" size="sm" disabled={add.isPending}>{tCommon("save")}</Button>
        </form>
      ) : null}
      {items.length === 0 ? (
        <div className="rounded-[10px] border border-border bg-card px-4 py-6 text-center text-[13px] text-muted-foreground">
          {t("kb.empty")}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <article key={item.id} className="rounded-[10px] border border-border bg-card px-3.5 py-3">
              <h3 className="text-[14px] font-extrabold">{item.title}</h3>
              <p className="text-[11px] text-muted-foreground">{item.tags}</p>
              <p className="mt-1 text-[13px]">{item.body}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
