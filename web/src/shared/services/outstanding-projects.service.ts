import { httpClient } from "@/app/api/http-client";

/** A Testing `projects` document (free-form store row). */
export type OutstandingProject = Record<string, any> & { id: string };

interface StorePage {
  items?: Record<string, unknown>[];
}

/** Same read as Testing's firestore-compat `load("projects")`: one page of up to 5000 rows, id stringified. */
export async function loadOutstandingProjects(): Promise<OutstandingProject[]> {
  const { data } = await httpClient.get<StorePage>("/api/v1/store/projects", { params: { page: 1, size: 5000 } });
  return (data?.items ?? []).map((row) => ({ ...row, id: String(row.id) }));
}
