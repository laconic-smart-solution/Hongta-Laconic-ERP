import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  getDashboard,
  getDashboardCardPage,
  searchDashboard,
} from "@/shared/services/dashboard.service";
import { useUiStore } from "@/shared/stores/ui-store";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  overview: (year: string, month: string, owner: string, viewDept = "") =>
    [...dashboardKeys.all, "overview", year, month, owner, viewDept] as const,
  card: (key: string, year: string, month: string, owner: string, viewDept = "", q = "") =>
    [...dashboardKeys.all, "card", key, year, month, owner, viewDept, q] as const,
  search: (year: string, month: string, owner: string, viewDept = "", row = "", q = "") =>
    [...dashboardKeys.all, "search", year, month, owner, viewDept, row, q] as const,
};

const PAGE_SIZE = 50;

/** Testing's department cards follow the dashboard year / month / owner filters (not doctype). */
export function useDashboard() {
  const year = useUiStore((state) => state.billingFilter.year);
  const month = useUiStore((state) => state.billingFilter.month);
  const owner = useUiStore((state) => state.billingFilter.owner);
  const viewDept = useUiStore((state) => state.viewDept);
  return useQuery({
    queryKey: dashboardKeys.overview(year, month, owner, viewDept),
    queryFn: () => getDashboard({ year, month, owner }, viewDept),
    placeholderData: (previous) => previous,
  });
}

/** Scroll pages for one dashboard card's project table. */
export function useDashboardCardProjects(cardKey: string | undefined, q = "") {
  const year = useUiStore((state) => state.billingFilter.year);
  const month = useUiStore((state) => state.billingFilter.month);
  const owner = useUiStore((state) => state.billingFilter.owner);
  const viewDept = useUiStore((state) => state.viewDept);
  return useInfiniteQuery({
    queryKey: dashboardKeys.card(cardKey ?? "", year, month, owner, viewDept, q),
    enabled: Boolean(cardKey),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getDashboardCardPage(cardKey ?? "", { year, month, owner }, viewDept, pageParam, PAGE_SIZE, q),
    getNextPageParam: (last) => {
      const loaded = last.page * last.size;
      return loaded < last.total ? last.page + 1 : undefined;
    },
  });
}

/** Search against `/api/v1/dashboard/search` (min 2 chars). Pass `row` to limit to one department. */
export function useDashboardSearch(row: string | undefined, query: string, enabled = true) {
  const year = useUiStore((state) => state.billingFilter.year);
  const month = useUiStore((state) => state.billingFilter.month);
  const owner = useUiStore((state) => state.billingFilter.owner);
  const viewDept = useUiStore((state) => state.viewDept);
  const [debounced, setDebounced] = useState(query);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);
  const ready = enabled && debounced.trim().length >= 2;
  return useQuery({
    queryKey: dashboardKeys.search(year, month, owner, viewDept, row ?? "", debounced.trim()),
    enabled: ready,
    queryFn: () => searchDashboard({ year, month, owner }, viewDept, debounced.trim(), { row, limit: 25 }),
  });
}
