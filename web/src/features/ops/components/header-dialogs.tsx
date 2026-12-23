import { OpsIssueDialog } from "@/features/ops/components/ops-issue-dialog";
import { ReportIssueDialog } from "@/features/ops/components/report-issue-dialog";
import { SignatureDialog } from "@/features/ops/components/signature-dialog";

export function HeaderDialogs() {
  return (
    <>
      <ReportIssueDialog />
      <OpsIssueDialog />
      <SignatureDialog />
    </>
  );
}
