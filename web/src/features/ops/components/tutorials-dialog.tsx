import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TUTORIAL_BASE, TUTORIAL_EXTRAS, TUTORIAL_STEPS } from "@/constants/tutorials";

interface TutorialsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface TutorialItem {
  key: string;
  no: string;
  file: string;
  who: string;
}

function TutorialRow({ item }: { item: TutorialItem }) {
  const { t } = useTranslation("ops");
  return (
    <a
      href={`${TUTORIAL_BASE}${item.file}`}
      target="_blank"
      rel="noopener noreferrer"
      className="tut-row flex items-center gap-3 rounded-[12px] bg-card px-[15px] py-[13px] no-underline"
    >
      <span className="flex-none text-[22px]">📄</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-extrabold text-foreground">
          {item.no} {t(`tut.${item.key}`)}
        </span>
        <span className="mt-0.5 block text-[11px] text-muted-foreground">👤 {t(`tut.who_${item.who}`)}</span>
      </span>
      <span className="tut-open flex-none text-[15px]">{t("tut.open")}</span>
    </a>
  );
}

export function TutorialsDialog({ open, onOpenChange }: TutorialsDialogProps) {
  const { t } = useTranslation("ops");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="tut-panel max-h-[90vh] w-[min(640px,calc(100%-2rem))] max-w-none overflow-y-auto rounded-2xl p-[22px]">
        <div className="flex items-center gap-2.5">
          <span className="flex-none text-[26px]">📖</span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-[19px] font-black text-foreground">{t("tut.title")}</DialogTitle>
            <DialogDescription className="text-[12.5px]">{t("tut.sub")}</DialogDescription>
          </div>
        </div>
        <div className="mt-3.5 flex flex-col gap-[9px]">
          {TUTORIAL_STEPS.map((item) => (
            <TutorialRow key={item.key} item={item} />
          ))}
        </div>
        <div className="tut-extras mt-5 text-[13px] font-extrabold">{t("tut.extras")}</div>
        <div className="mt-2 flex flex-col gap-[9px]">
          {TUTORIAL_EXTRAS.map((item) => (
            <TutorialRow key={item.key} item={item} />
          ))}
        </div>
        <div className="mt-3.5 text-center text-[11.5px] text-muted-foreground">{t("tut.more")}</div>
      </DialogContent>
    </Dialog>
  );
}
