import { create } from "zustand";

import type { AppLocale } from "@/constants/locales";
import type { OrderType } from "@/constants/order-types";
import type { WorkspaceId } from "@/constants/workspaces";
import { EMPTY_JOB_FILTER, type JobListFilter } from "@/util/filter-jobs";

const LOCALE_KEY = "hongta.locale";

function readStoredLocale(): AppLocale {
  if (typeof window === "undefined") return "original";
  const stored = window.localStorage.getItem(LOCALE_KEY);
  if (stored === "original" || stored === "en" || stored === "th" || stored === "zh") return stored;
  return "original";
}

interface UiState {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  openJobId: string | null;
  draftOrderType: OrderType;
  expandedJob: boolean;
  openJob: (id: string) => void;
  openNewJob: (orderType?: OrderType) => void;
  closeJob: () => void;
  toggleExpandedJob: () => void;
  billingFilter: JobListFilter;
  setBillingFilter: (patch: Partial<JobListFilter>) => void;
  resetBillingFilter: () => void;
  viewDept: string;
  setViewDept: (dept: string) => void;
  lastWorkspaceId: WorkspaceId;
  setLastWorkspaceId: (id: WorkspaceId) => void;
}

export const useUiStore = create<UiState>((set) => ({
  locale: readStoredLocale(),
  setLocale: (locale) => {
    window.localStorage.setItem(LOCALE_KEY, locale);
    set({ locale });
  },
  openJobId: null,
  draftOrderType: "SO",
  expandedJob: false,
  openJob: (id) => set({ openJobId: id, expandedJob: false }),
  openNewJob: (orderType = "SO") => set({ openJobId: "new", draftOrderType: orderType, expandedJob: false }),
  closeJob: () => set({ openJobId: null, draftOrderType: "SO", expandedJob: false }),
  toggleExpandedJob: () => set((state) => ({ expandedJob: !state.expandedJob })),
  billingFilter: EMPTY_JOB_FILTER,
  setBillingFilter: (patch) => set((state) => ({ billingFilter: { ...state.billingFilter, ...patch } })),
  resetBillingFilter: () => set({ billingFilter: EMPTY_JOB_FILTER }),
  viewDept: "",
  setViewDept: (viewDept) => set({ viewDept }),
  lastWorkspaceId: "billing",
  setLastWorkspaceId: (lastWorkspaceId) => set({ lastWorkspaceId }),
}));
