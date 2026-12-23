export const WORKSPACE_IDS = [
  "billing",
  "rr",
  "docflow",
  "warehouse",
  "petty",
] as const;

export type WorkspaceId = (typeof WORKSPACE_IDS)[number];

export interface WorkspaceTab {
  id: string;
  path: string;
  titleKey: string;
  zhKey: string;
  icon: string;
}

export interface WorkspaceConfig {
  id: WorkspaceId;
  path: string;
  titleKey: string;
  zhKey: string;
  subtitleKey: string;
  icon: string;
  defaultTab: string;
  tabs: WorkspaceTab[];
}

export const WORKSPACES: WorkspaceConfig[] = [
  {
    id: "billing",
    path: "/billing",
    titleKey: "nav:workspaces.billing.title",
    zhKey: "nav:workspaces.billing.zh",
    subtitleKey: "nav:workspaces.billing.subtitle",
    icon: "💼",
    defaultTab: "dashboard",
    tabs: [
      { id: "dashboard", path: "/billing/dashboard", titleKey: "nav:tabs.dashboard", zhKey: "nav:tabs.dashboard_zh", icon: "📊" },
      { id: "outstanding", path: "/billing/outstanding", titleKey: "nav:tabs.outstanding", zhKey: "nav:tabs.outstanding_zh", icon: "💰" },
      { id: "workpath", path: "/billing/workpath", titleKey: "nav:tabs.workpath", zhKey: "nav:tabs.workpath_zh", icon: "🛣" },
      { id: "board", path: "/billing/board", titleKey: "nav:tabs.board", zhKey: "nav:tabs.board_zh", icon: "🔁" },
      { id: "list", path: "/billing/list", titleKey: "nav:tabs.list", zhKey: "nav:tabs.list_zh", icon: "📑" },
      { id: "workflow", path: "/billing/workflow", titleKey: "nav:tabs.workflow", zhKey: "nav:tabs.workflow_zh", icon: "🔧" },
      { id: "issues", path: "/billing/issues", titleKey: "nav:tabs.issues", zhKey: "nav:tabs.issues_zh", icon: "⚠" },
      { id: "commission", path: "/billing/commission", titleKey: "nav:tabs.commission", zhKey: "nav:tabs.commission_zh", icon: "💰" },
    ],
  },
  {
    id: "rr",
    path: "/rr",
    titleKey: "nav:workspaces.rr.title",
    zhKey: "nav:workspaces.rr.zh",
    subtitleKey: "nav:workspaces.rr.subtitle",
    icon: "🔧",
    defaultTab: "prodboard",
    tabs: [
      { id: "prodboard", path: "/rr/prodboard", titleKey: "nav:tabs.prodboard", zhKey: "nav:tabs.prodboard_zh", icon: "🏭" },
      { id: "installers", path: "/rr/installers", titleKey: "nav:tabs.installers", zhKey: "nav:tabs.installers_zh", icon: "🔧" },
      { id: "subcontractors", path: "/rr/subcontractors", titleKey: "nav:tabs.subcontractors", zhKey: "nav:tabs.subcontractors_zh", icon: "📦" },
      { id: "products", path: "/rr/products", titleKey: "nav:tabs.products", zhKey: "nav:tabs.products_zh", icon: "📦" },
    ],
  },
  {
    id: "docflow",
    path: "/docflow",
    titleKey: "nav:workspaces.docflow.title",
    zhKey: "nav:workspaces.docflow.zh",
    subtitleKey: "nav:workspaces.docflow.subtitle",
    icon: "🔄",
    defaultTab: "qtrriv",
    tabs: [
      { id: "qtrriv", path: "/docflow/qtrriv", titleKey: "nav:tabs.qtrriv", zhKey: "nav:tabs.qtrriv_zh", icon: "📊" },
      { id: "qtrriv-list", path: "/docflow/qtrriv-list", titleKey: "nav:tabs.qtrriv_list", zhKey: "nav:tabs.qtrriv_list_zh", icon: "📋" },
      { id: "qtrriv-urgent", path: "/docflow/qtrriv-urgent", titleKey: "nav:tabs.qtrriv_urgent", zhKey: "nav:tabs.qtrriv_urgent_zh", icon: "⚡" },
    ],
  },
  {
    id: "warehouse",
    path: "/warehouse",
    titleKey: "nav:workspaces.warehouse.title",
    zhKey: "nav:workspaces.warehouse.zh",
    subtitleKey: "nav:workspaces.warehouse.subtitle",
    icon: "📦",
    defaultTab: "index",
    tabs: [{ id: "index", path: "/warehouse", titleKey: "nav:tabs.warehouse", zhKey: "nav:tabs.warehouse_zh", icon: "📦" }],
  },
  {
    id: "petty",
    path: "/petty",
    titleKey: "nav:workspaces.petty.title",
    zhKey: "nav:workspaces.petty.zh",
    subtitleKey: "nav:workspaces.petty.subtitle",
    icon: "💵",
    defaultTab: "index",
    tabs: [{ id: "index", path: "/petty", titleKey: "nav:tabs.petty", zhKey: "nav:tabs.petty_zh", icon: "💵" }],
  },
];

export const UTILITY_LINKS = [
  { id: "followups", path: "/followups", titleKey: "nav:utils.followups", zhKey: "nav:utils.followups_zh", icon: "📋" },
  { id: "assistant", path: "/assistant", titleKey: "nav:utils.assistant", zhKey: "nav:utils.assistant_zh", icon: "🤖" },
  { id: "activity", path: "/activity", titleKey: "nav:utils.activity", zhKey: "nav:utils.activity_zh", icon: "📜" },
  { id: "customers", path: "/customers", titleKey: "nav:utils.customers", zhKey: "nav:utils.customers_zh", icon: "👥" },
  { id: "groups", path: "/groups", titleKey: "nav:utils.groups", zhKey: "nav:utils.groups_zh", icon: "🏷" },
  { id: "users", path: "/users", titleKey: "nav:utils.users", zhKey: "nav:utils.users_zh", icon: "🛡️" },
  { id: "support", path: "/support", titleKey: "nav:utils.support", zhKey: "nav:utils.support_zh", icon: "🛠" },
  { id: "online-docs", path: "/online-docs", titleKey: "nav:utils.online_docs", zhKey: "nav:utils.online_docs_zh", icon: "📄" },
  { id: "erp-codes", path: "/erp-codes", titleKey: "nav:utils.erp_codes", zhKey: "nav:utils.erp_codes_zh", icon: "🔢" },
  { id: "accounting", path: "/accounting", titleKey: "nav:utils.accounting", zhKey: "nav:utils.accounting_zh", icon: "📒" },
  { id: "department-work", path: "/department-work", titleKey: "nav:utils.department_work", zhKey: "nav:utils.department_work_zh", icon: "🏭" },
] as const;

export function workspaceByPath(pathname: string): WorkspaceConfig | undefined {
  return WORKSPACES.find((workspace) => {
    if (pathname === workspace.path) return true;
    return pathname.startsWith(`${workspace.path}/`);
  });
}

export function workspaceHref(workspace: WorkspaceConfig) {
  if (workspace.defaultTab === "index") return workspace.path;
  return `${workspace.path}/${workspace.defaultTab}`;
}
