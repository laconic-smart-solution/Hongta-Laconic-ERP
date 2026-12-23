import { useSession } from "@/shared/queries/auth.query";
import { useProfileUser } from "@/shared/queries/store.query";

export function AcctWatermark() {
  const { data: session } = useSession();
  const { data: profile } = useProfileUser();
  const p = (profile?.profile ?? {}) as Record<string, unknown>;
  const name =
    String(p.nickname || "").trim() ||
    [p.firstName, p.lastName].filter(Boolean).join(" ").trim() ||
    session?.displayName ||
    profile?.name ||
    "";
  const email = session?.email || profile?.email || "";
  if (!name && !email) return null;
  return <div className="acct-watermark">👤 {name}{email ? ` · ${email}` : ""}</div>;
}
