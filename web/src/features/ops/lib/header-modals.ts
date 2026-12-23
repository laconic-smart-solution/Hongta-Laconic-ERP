import { create } from "zustand";

interface HeaderModalState {
  reportOpen: boolean;
  opsOpen: boolean;
  signatureOpen: boolean;
  openReport: () => void;
  openOps: () => void;
  openSignature: () => void;
  setReportOpen: (open: boolean) => void;
  setOpsOpen: (open: boolean) => void;
  setSignatureOpen: (open: boolean) => void;
}

export const useHeaderModals = create<HeaderModalState>((set) => ({
  reportOpen: false,
  opsOpen: false,
  signatureOpen: false,
  openReport: () => set({ reportOpen: true }),
  openOps: () => set({ opsOpen: true }),
  openSignature: () => set({ signatureOpen: true }),
  setReportOpen: (reportOpen) => set({ reportOpen }),
  setOpsOpen: (opsOpen) => set({ opsOpen }),
  setSignatureOpen: (signatureOpen) => set({ signatureOpen }),
}));
