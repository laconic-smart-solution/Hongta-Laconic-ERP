import type { ComponentType } from "react";
import { Navigate, RouterProvider, createBrowserRouter } from "react-router-dom";

import { AuthLayout } from "@/components/layouts/auth-layout";
import { DashboardLayout } from "@/components/layouts/dashboard-layout";

const hydrateFallback = <div className="min-h-svh bg-background" />;

function lazyPage(loader: () => Promise<{ Component: ComponentType }>) {
  return loader;
}

const router = createBrowserRouter([
  {
    hydrateFallbackElement: hydrateFallback,
    element: <AuthLayout />,
    children: [
      {
        path: "/login",
        lazy: async () => {
          const { LoginPage } = await import("@/features/auth/pages/login-page");
          return { Component: LoginPage };
        },
      },
      {
        path: "/change-password",
        lazy: async () => {
          const { PasswordChangePage } = await import("@/features/auth/pages/password-change-page");
          return { Component: PasswordChangePage };
        },
      },
      {
        path: "/profile",
        lazy: async () => {
          const { ProfilePage } = await import("@/features/auth/pages/profile-page");
          return { Component: ProfilePage };
        },
      },
      {
        path: "/pending-approval",
        lazy: async () => {
          const { PendingApprovalPage } = await import("@/features/auth/pages/pending-approval-page");
          return { Component: PendingApprovalPage };
        },
      },
    ],
  },
  {
    hydrateFallbackElement: hydrateFallback,
    element: <DashboardLayout />,
    children: [
      { path: "/billing/dashboard", lazy: lazyPage(async () => ({ Component: (await import("@/features/billing/pages/dashboard-page")).DashboardPage })) },
      { path: "/billing/outstanding", lazy: lazyPage(async () => ({ Component: (await import("@/features/billing/pages/outstanding-page")).OutstandingPage })) },
      { path: "/billing/workpath", lazy: lazyPage(async () => ({ Component: (await import("@/features/billing/pages/workpath-page")).WorkpathPage })) },
      { path: "/billing/board", lazy: lazyPage(async () => ({ Component: (await import("@/features/billing/pages/board-page")).BoardPage })) },
      { path: "/billing/list", lazy: lazyPage(async () => ({ Component: (await import("@/features/billing/pages/list-page")).ListPage })) },
      { path: "/billing/workflow", lazy: lazyPage(async () => ({ Component: (await import("@/features/billing/pages/workflow-page")).WorkflowPage })) },
      { path: "/billing/issues", lazy: lazyPage(async () => ({ Component: (await import("@/features/billing/pages/issues-page")).IssuesPage })) },
      { path: "/billing/commission", lazy: lazyPage(async () => ({ Component: (await import("@/features/billing/pages/commission-page")).CommissionPage })) },
      { path: "/rr/prodboard", lazy: lazyPage(async () => ({ Component: (await import("@/features/rr/pages/prodboard-page")).ProdboardPage })) },
      { path: "/rr/installers", lazy: lazyPage(async () => ({ Component: (await import("@/features/rr/pages/installers-page")).InstallersPage })) },
      { path: "/rr/subcontractors", lazy: lazyPage(async () => ({ Component: (await import("@/features/rr/pages/subcontractors-page")).SubcontractorsPage })) },
      { path: "/rr/products", lazy: lazyPage(async () => ({ Component: (await import("@/features/rr/pages/products-page")).ProductsPage })) },
      { path: "/docflow/qtrriv", lazy: lazyPage(async () => ({ Component: (await import("@/features/docflow/pages/qtrriv-dashboard-page")).QtrrivDashboardPage })) },
      { path: "/docflow/qtrriv-list", lazy: lazyPage(async () => ({ Component: (await import("@/features/docflow/pages/qtrriv-list-page")).QtrrivListPage })) },
      { path: "/docflow/qtrriv-urgent", lazy: lazyPage(async () => ({ Component: (await import("@/features/docflow/pages/qtrriv-urgent-page")).QtrrivUrgentPage })) },
      { path: "/warehouse", lazy: lazyPage(async () => ({ Component: (await import("@/features/warehouse/pages/warehouse-page")).WarehousePage })) },
      { path: "/petty", lazy: lazyPage(async () => ({ Component: (await import("@/features/petty/pages/petty-page")).PettyPage })) },
      { path: "/followups", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/followups-page")).FollowupsPage })) },
      { path: "/assistant", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/assistant-page")).AssistantPage })) },
      { path: "/assistant/knowledge", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/knowledge-page")).KnowledgePage })) },
      { path: "/assistant/prices", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/pricelist-page")).PricelistPage })) },
      { path: "/activity", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/activity-page")).ActivityPage })) },
      { path: "/customers", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/customers-page")).CustomersPage })) },
      { path: "/groups", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/groups-page")).GroupsPage })) },
      { path: "/users", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/users-page")).UsersPage })) },
      { path: "/support", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/support-page")).SupportPage })) },
      { path: "/ops-issues", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/ops-issues-page")).OpsIssuesPage })) },
      { path: "/signature", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/signature-page")).SignaturePage })) },
      { path: "/integrations", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/integrations-page")).IntegrationsPage })) },
      { path: "/online-docs", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/online-doc-settings-page")).OnlineDocSettingsPage })) },
      { path: "/erp-codes", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/erp-codes-page")).ErpCodesPage })) },
      { path: "/accounting", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/accounting-page")).AccountingPage })) },
      { path: "/department-work", lazy: lazyPage(async () => ({ Component: (await import("@/features/ops/pages/department-work-page")).DepartmentWorkPage })) },
    ],
  },
  { path: "/", element: <Navigate to="/billing/dashboard" replace /> },
  { path: "*", element: <Navigate to="/billing/dashboard" replace /> },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
