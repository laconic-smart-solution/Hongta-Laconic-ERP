import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  answerKnowledgeAsk,
  createCustomer,
  createGroup,
  updateCustomer,
  updateFollowup,
  updateGroup,
  updateKnowledge,
  updatePriceItem,
  updateSupportTicket,
} from "@/shared/services/catalog.service";
import {
  addCreditNote,
  addFollowupMail,
  listCreditNotes,
  listFollowupMails,
  resolveFollowupMail,
} from "@/shared/services/followup-extra.service";
import {
  addFollowup,
  addKnowledge,
  addPrice,
  addSupportTicket,
  askKnowledge,
  createStaffUser,
  getOps,
  getUserCatalog,
  listKnowledgeAsks,
  type KnowledgeItem,
  type PriceItem,
} from "@/shared/services/ops.service";
import { addMobileUsage, addQrJob, listQrJobs } from "@/shared/services/support-extra.service";
import { applyUserPreset, passwordAdmin, replaceUserAccess } from "@/shared/services/user-admin.service";

export const opsKeys = {
  all: ["ops"] as const,
  overview: () => [...opsKeys.all, "overview"] as const,
};

function invalidateOps(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: opsKeys.all });
}

export function useOps() {
  return useQuery({
    queryKey: opsKeys.overview(),
    queryFn: getOps,
  });
}

export function useAddKnowledge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (item: Omit<KnowledgeItem, "id">) => addKnowledge(item),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useUpdateKnowledge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...item }: { id: string; title: string; tags: string; body: string }) =>
      updateKnowledge(id, { question: item.title, categoryName: item.tags, answer: item.body }),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useAddPrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (item: Omit<PriceItem, "id">) => addPrice(item),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useUpdatePrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...item }: PriceItem) =>
      updatePriceItem(id, {
        itemName: item.item,
        sizeText: item.size,
        brandName: item.brand,
        signPrice: item.price,
        unitName: item.unit,
      }),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useAddSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (topic: string) => addSupportTicket(topic),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useUpdateSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, title }: { id: string; status: "open" | "done"; title: string }) =>
      updateSupportTicket(id, { title, statusCode: status === "done" ? "DONE" : "OPEN" }),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useAddFollowup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addFollowup,
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useUpdateFollowup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      matter,
      customer,
      owner,
      dueDate,
      note,
      status,
    }: {
      id: string;
      matter: string;
      customer?: string;
      owner?: string;
      dueDate?: string;
      note?: string;
      status?: string;
    }) =>
      updateFollowup(id, {
        title: matter,
        docNo: customer,
        assigneeName: owner,
        dueDate,
        note,
        statusCode: status,
      }),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useAskKnowledge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: askKnowledge,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...opsKeys.all, "asks"] });
    },
  });
}

export function useAnswerKnowledgeAsk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, answer }: { id: string; answer: string }) => answerKnowledgeAsk(id, answer),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...opsKeys.all, "asks"] });
    },
  });
}

export function useKnowledgeAsks() {
  return useQuery({
    queryKey: [...opsKeys.all, "asks"] as const,
    queryFn: listKnowledgeAsks,
  });
}

export function useUserCatalog() {
  return useQuery({
    queryKey: [...opsKeys.all, "catalog"] as const,
    queryFn: getUserCatalog,
  });
}

export function useCreateStaffUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createStaffUser,
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useReplaceUserAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, pages, caps }: { id: string; pages: string[]; caps: string[] }) =>
      replaceUserAccess(id, pages, caps),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function usePasswordAdmin() {
  return useMutation({
    mutationFn: ({ action, uid }: { action: string; uid: string }) => passwordAdmin(action, uid),
  });
}

export function useApplyUserPreset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, positionKey }: { id: string; positionKey: string }) => applyUserPreset(id, positionKey),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCustomer,
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; customerCode: string; customerName: string; tel?: string; address?: string; siteName?: string; contactPerson?: string }) =>
      updateCustomer(id, input),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useCreateGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createGroup,
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useUpdateGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; groupCode: string; groupName: string; description?: string }) =>
      updateGroup(id, input),
    onSuccess: () => invalidateOps(queryClient),
  });
}

export function useFollowupMails() {
  return useQuery({
    queryKey: [...opsKeys.all, "mails"] as const,
    queryFn: () => listFollowupMails(true),
  });
}

export function useAddFollowupMail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addFollowupMail,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...opsKeys.all, "mails"] });
    },
  });
}

export function useResolveFollowupMail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resolveFollowupMail,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...opsKeys.all, "mails"] });
    },
  });
}

export function useCreditNotes() {
  return useQuery({
    queryKey: [...opsKeys.all, "credits"] as const,
    queryFn: listCreditNotes,
  });
}

export function useAddCreditNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addCreditNote,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...opsKeys.all, "credits"] });
    },
  });
}

export function useQrJobs() {
  return useQuery({
    queryKey: [...opsKeys.all, "qr"] as const,
    queryFn: listQrJobs,
  });
}

export function useAddQrJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addQrJob,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...opsKeys.all, "qr"] });
    },
  });
}

export function useAddMobileUsage() {
  return useMutation({ mutationFn: addMobileUsage });
}
