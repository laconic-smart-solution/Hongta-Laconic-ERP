import { computeLegacyHomeTodos } from "@/features/billing/legacy/home-todos.legacy";
import { loadCollection, loadCollectionSafe, loadCurrentUser } from "@/shared/services/dashboard.service";

/** A Testing `projects` document (free-form store row). */
export type WpProject = Record<string, any> & { id: string };

export interface WorkpathData {
  projects: WpProject[];
  /** Testing `_homeTodoMap[key].items` — the dashboard card's jobs, by card key (ids into `byId`). */
  itemIds: Record<string, string[]>;
  byId: Record<string, WpProject>;
  users: any[];
}

/**
 * Testing's work-path page is driven by the dashboard cards (`_homeTodoMap`). This runs the same
 * verbatim legacy card engine over the same store documents (read-only GETs).
 */
export async function getWorkpathLegacy(): Promise<WorkpathData> {
  const [projects, customers, groups, creditNoteWait, users, currentUser] = await Promise.all([
    loadCollection("projects"),
    loadCollectionSafe("customers"),
    loadCollectionSafe("groups"),
    loadCollectionSafe("creditNoteWait"),
    loadCollectionSafe("users"),
    loadCurrentUser(),
  ]);
  const result = computeLegacyHomeTodos({ projects, customers, groups, creditNoteWait, currentUser, allUsers: users, filters: {} });
  const itemIds: Record<string, string[]> = {};
  result.rows.forEach((row) =>
    row.tiles.forEach((tile) => {
      if (!tile.rowBreak && !tile.docFlowLink) itemIds[tile.key] = tile.itemIds ?? [];
    }),
  );
  const byId: Record<string, WpProject> = {};
  projects.forEach((p) => {
    byId[p.id] = p as WpProject;
  });
  return { projects: projects as WpProject[], itemIds, byId, users };
}
