import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";


import { AcctWatermark } from "@/components/common/acct-watermark";
import { FabDock } from "@/components/common/fab-dock";
import { SignNudge } from "@/components/common/sign-nudge";
import { PageErrorBoundary } from "@/components/common/page-error-boundary";
import { AppHeader } from "@/components/core/app-header";
import { WORKSPACES, workspaceByPath } from "@/constants/workspaces";
import { BillingChrome } from "@/features/billing/components/billing-chrome";
import { DeptViewBar } from "@/features/billing/components/dept-view-bar";
import { HeaderDialogs } from "@/features/ops/components/header-dialogs";
import { JobModal } from "@/features/jobs/components/job-modal";
import { deptViewLandingPath, pageKeyFromPath, pageOfTab, useDeptView } from "@/features/billing/lib/dept-view";
import { useSession } from "@/shared/queries/auth.query";
import { useUiStore } from "@/shared/stores/ui-store";

export function DashboardLayout() {
  const location = useLocation();
  const { data: session, isLoading } = useSession();
  const workspace = workspaceByPath(location.pathname);
  const lastWorkspaceId = useUiStore((state) => state.lastWorkspaceId);
  const setLastWorkspaceId = useUiStore((state) => state.setLastWorkspaceId);
  const deptView = useDeptView();
  const { canSeePage, impersonating, ready } = deptView;
  const pageKey = pageKeyFromPath(location.pathname);

  useEffect(() => {
    if (workspace && workspace.id !== lastWorkspaceId) {
      setLastWorkspaceId(workspace.id);
    }
  }, [workspace, lastWorkspaceId, setLastWorkspaceId]);

  const headerWorkspace = workspace ?? WORKSPACES.find((w) => w.id === lastWorkspaceId) ?? WORKSPACES[0];

  if (isLoading) {
    return <div className="flex min-h-svh items-center justify-center bg-background" />;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (session.mustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  if (session.needsProfile) {
    return <Navigate to="/profile" replace />;
  }

  if (session.pendingApproval) {
    return <Navigate to="/pending-approval" replace />;
  }

  if (ready && impersonating && pageKey && !canSeePage(pageOfTab(pageKey))) {
    return <Navigate to={deptViewLandingPath(deptView)} replace />;
  }

  return (
    <div className="min-h-svh bg-background">
      <AppHeader user={session} workspace={headerWorkspace} />
      <main className="p-5">
        <DeptViewBar />
        {workspace?.id === "billing" ? <BillingChrome /> : null}
        <PageErrorBoundary>
          <Outlet />
        </PageErrorBoundary>
      </main>
      <JobModal />
      <FabDock />
      <AcctWatermark />
      <SignNudge />
      <HeaderDialogs />
    </div>
  );
}
