import { setViewData } from "@/features/billing/legacy/views.legacy";
import { loadCollection, loadCollectionSafe, loadCurrentUser } from "@/shared/services/dashboard.service";

/** A Testing `projects` document (free-form store row). */
export type ViewProject = Record<string, any> & { id: string };

export interface ViewData {
  projects: ViewProject[];
  customers: any[];
  users: any[];
}

/**
 * Same documents Testing's pages read (store collections via firestore-compat → `/api/v1/store/*`),
 * handed to the verbatim legacy predicates. Read-only GETs.
 */
export async function loadViewData(): Promise<ViewData> {
  const [projects, customers, groups, users, currentUser] = await Promise.all([
    loadCollection("projects"),
    loadCollectionSafe("customers"),
    loadCollectionSafe("groups"),
    loadCollectionSafe("users"),
    loadCurrentUser(),
  ]);
  setViewData({ projects, customers, groups, users, currentUser });
  return { projects: projects as ViewProject[], customers, users };
}

/** Re-bind the legacy module globals (another page may have replaced them). */
export function bindViewData(data: ViewData) {
  setViewData({ projects: data.projects, customers: data.customers, users: data.users });
}
