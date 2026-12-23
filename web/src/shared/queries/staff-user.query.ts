import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { storeKeys } from "@/shared/queries/store.query";
import {
  approveStaffUser,
  listStaffUsers,
  mergeDoc,
  resetStaffPassword,
  saveStaffUser,
  seedStaffPasswords,
} from "@/shared/services/staff-user.service";
import { storeGet, storeSave } from "@/shared/services/store.service";

export const staffKeys = {
  all: ["staff-users"] as const,
  gates: ["staff-gates"] as const,
};

/** Company-wide switches shown above the table. The value applies while a switch was never saved. */
export const GATE_DEFAULTS = {
  openGate: false,
  ownerLock: false,
  variationLock: false,
  designGate: true,
  prodPayLock: false,
  rushGate: true,
};

export type GateId = keyof typeof GATE_DEFAULTS;

async function readSetting(id: string) {
  try {
    return await storeGet("settings", id);
  } catch {
    return {} as Record<string, unknown>;
  }
}

export function useStaffUsers() {
  return useQuery({ queryKey: staffKeys.all, queryFn: listStaffUsers });
}

function useRefreshUsers() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: staffKeys.all });
    void queryClient.invalidateQueries({ queryKey: storeKeys.all });
  };
}

export function useSaveStaffUser() {
  const refresh = useRefreshUsers();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) => saveStaffUser(id, patch),
    onSettled: refresh,
  });
}

export function useApproveStaffUser() {
  const refresh = useRefreshUsers();
  return useMutation({
    mutationFn: ({ id, approvedBy, approvedAt }: { id: string; approvedBy: string; approvedAt: string }) =>
      approveStaffUser(id, { approvedBy, approvedAt }),
    onSettled: refresh,
  });
}

export function useResetStaffPassword() {
  const refresh = useRefreshUsers();
  return useMutation({ mutationFn: resetStaffPassword, onSettled: refresh });
}

export function useSeedStaffPasswords() {
  const refresh = useRefreshUsers();
  return useMutation({ mutationFn: seedStaffPasswords, onSettled: refresh });
}

export function useGates() {
  return useQuery({
    queryKey: staffKeys.gates,
    queryFn: async () => {
      const ids = Object.keys(GATE_DEFAULTS) as GateId[];
      const docs = await Promise.all(ids.map(readSetting));
      return Object.fromEntries(
        ids.map((id, i) => [id, docs[i].enabled === undefined ? GATE_DEFAULTS[id] : Boolean(docs[i].enabled)]),
      ) as Record<GateId, boolean>;
    },
  });
}

export function useSetGate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, enabled, by }: { id: GateId; enabled: boolean; by: string }) => {
      const current = await readSetting(id);
      await storeSave("settings", id, mergeDoc(current, { enabled, updatedBy: by, updatedAt: new Date().toISOString() }));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: staffKeys.gates }),
  });
}
