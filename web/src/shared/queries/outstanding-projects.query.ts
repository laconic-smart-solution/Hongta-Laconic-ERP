import { useQuery } from "@tanstack/react-query";

import { loadOutstandingProjects } from "@/shared/services/outstanding-projects.service";

export function useOutstandingProjects() {
  return useQuery({
    queryKey: ["outstanding", "projects"],
    queryFn: loadOutstandingProjects,
  });
}
