import { cn } from "@/util/cn";

interface PbStatusChipProps {
  active: boolean;
  label: string;
  onClick: () => void;
}

export function PbStatusChip({ active, label, onClick }: PbStatusChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-lg border-[1.5px] px-3 py-1.5 text-[12.5px] font-bold",
        active ? "border-info bg-info/10 text-info" : "border-border bg-card text-muted-foreground",
      )}
    >
      {label}
    </button>
  );
}
