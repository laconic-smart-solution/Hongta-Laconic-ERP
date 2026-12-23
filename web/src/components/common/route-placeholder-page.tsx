import { useTranslation } from "react-i18next";
import { useMatches } from "react-router-dom";

import { PagePlaceholder } from "@/components/common/page-placeholder";

interface RouteHandle {
  titleKey?: string;
}

export function RoutePlaceholderPage() {
  const { t } = useTranslation();
  const matches = useMatches();
  const handle = matches.at(-1)?.handle as RouteHandle | undefined;
  const title = t(handle?.titleKey ?? "common:coming_soon");

  return <PagePlaceholder title={title} />;
}
