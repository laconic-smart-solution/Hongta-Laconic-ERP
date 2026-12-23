import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { PageHead } from "@/components/common/page-head";
import { TutorialsDialog } from "@/features/ops/components/tutorials-dialog";
import { useHeaderModals } from "@/features/ops/lib/header-modals";
import { useOps } from "@/shared/queries/ops.query";
import { useStoreDocs } from "@/shared/queries/store.query";

export function AssistantPage() {
  const { t } = useTranslation("ops");
  const navigate = useNavigate();
  const openOps = useHeaderModals((s) => s.openOps);
  const [tutorOpen, setTutorOpen] = useState(false);
  const kb = useStoreDocs("productKB");
  const prices = useStoreDocs("priceItems");
  const rest = useOps();
  const kbCount = kb.data?.length || rest.data?.knowledge?.length || 0;
  const priceCount = prices.data?.length || rest.data?.prices?.length || 0;

  const cards = useMemo(
    () => [
      { key: "tutor", color: "#9333ea", emoji: "📖", title: t("as_cards.tutor_title"), desc: t("as_cards.tutor_desc"), meta: t("as_cards.tutor_meta"), onClick: () => setTutorOpen(true) },
      { key: "kb", color: "#2563eb", emoji: "📚", title: t("as_cards.kb_title"), desc: t("as_cards.kb_desc"), meta: t("as_cards.unit", { count: kbCount }), onClick: () => navigate("/assistant/knowledge") },
      { key: "price", color: "#16a34a", emoji: "💰", title: t("as_cards.price_title"), desc: t("as_cards.price_desc"), meta: t("as_cards.unit", { count: priceCount }), onClick: () => navigate("/assistant/prices") },
      { key: "ops", color: "#1d4ed8", emoji: "🗣", title: t("as_cards.ops_title"), desc: t("as_cards.ops_desc"), meta: t("as_cards.ops_meta"), onClick: () => openOps() },
      { key: "contacts", color: "#6366f1", emoji: "📇", title: t("as_cards.contacts_title"), desc: t("as_cards.contacts_desc"), meta: t("as_cards.contacts_meta"), onClick: () => navigate("/customers") },
    ],
    [kbCount, navigate, openOps, priceCount, t],
  );

  return (
    <div>
      <PageHead crumb={t("as.crumb")} title={t("as.title")} subtitle={t("as.sub")} />
      <div className="assistant-cards">
        {cards.map((card) => (
          <button key={card.key} type="button" className="as-card" style={{ borderColor: `${card.color}55` }} onClick={card.onClick}>
            <div className="text-[30px] leading-none">{card.emoji}</div>
            <div className="text-[16px] font-extrabold" style={{ color: card.color }}>{card.title}</div>
            <div className="text-[12px] text-slate-500">{card.desc}</div>
            <div className="mt-0.5 text-[12px] text-slate-400">{card.meta} →</div>
          </button>
        ))}
      </div>
      <TutorialsDialog open={tutorOpen} onOpenChange={setTutorOpen} />
    </div>
  );
}
