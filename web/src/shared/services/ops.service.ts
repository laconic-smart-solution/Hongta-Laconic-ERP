import { getAllPagesSafe, httpClient } from "@/app/api/http-client";

export interface Followup {
  id: string;
  customer: string;
  dept: string;
  owner: string;
  matter: string;
  followDate: string;
  dueDate: string;
  status: string;
  note: string;
}

export interface CustomerRow {
  id: string;
  code: string;
  name: string;
  branch: string;
  group: string;
  extra: string;
  contact: string;
  phone: string;
  address: string;
  note: string;
}

export interface GroupRow {
  id: string;
  color: string;
  code: string;
  name: string;
  desc: string;
  customers: number;
  jobs: number;
  note: string;
}

export interface ActivityRow {
  id: string;
  time: string;
  user: string;
  nick: string;
  dept: string;
  role: string;
  action: string;
  target: string;
  detail: string;
}

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  dept: string;
  role: string;
  perms: string;
  lastLogin: string;
}

export interface AssistantCard {
  id: string;
  emoji: string;
  title: string;
  zh: string;
  desc: string;
  href: string;
  meta: string;
}

export interface SupportTicket {
  id: string;
  from: string;
  topic: string;
  status: "open" | "done";
  when: string;
}

export interface OpsIssue {
  id: string;
  cat: string;
  title: string;
  owner: string;
  status: string;
}

export interface KnowledgeItem {
  id: string;
  title: string;
  tags: string;
  body: string;
}

export interface PriceItem {
  id: string;
  item: string;
  size: string;
  brand: string;
  price: number;
  unit: string;
}

export interface OpsOverview {
  followups: Followup[];
  customers: CustomerRow[];
  groups: GroupRow[];
  activity: ActivityRow[];
  users: StaffUser[];
  assistant: AssistantCard[];
  support: SupportTicket[];
  opsIssues: OpsIssue[];
  knowledge: KnowledgeItem[];
  prices: PriceItem[];
}

const ASSISTANT: AssistantCard[] = [
  { id: "tutor", emoji: "📖", title: "tutor", zh: "", desc: "tutor", href: "/assistant", meta: "tutor" },
  { id: "kb", emoji: "📚", title: "kb", zh: "", desc: "kb", href: "/assistant/knowledge", meta: "kb" },
  { id: "price", emoji: "💰", title: "price", zh: "", desc: "price", href: "/assistant/prices", meta: "price" },
  { id: "ops", emoji: "🗣", title: "ops", zh: "", desc: "ops", href: "/ops-issues", meta: "ops" },
  { id: "contacts", emoji: "📇", title: "contacts", zh: "", desc: "contacts", href: "/customers", meta: "contacts" },
];

export async function addKnowledge(item: Omit<KnowledgeItem, "id">): Promise<KnowledgeItem> {
  const { data } = await httpClient.post<{ kbId: number; question?: string; categoryName?: string; answer?: string }>(
    "/api/v1/knowledge",
    { categoryName: item.tags, question: item.title, answer: item.body },
  );
  return { id: String(data.kbId), title: data.question || item.title, tags: data.categoryName || item.tags, body: data.answer || item.body };
}

export async function addPrice(item: Omit<PriceItem, "id">): Promise<PriceItem> {
  const { data } = await httpClient.post<{ priceId: number; itemName?: string; sizeText?: string; brandName?: string; signPrice?: number; unitName?: string }>(
    "/api/v1/price-items",
    { itemName: item.item, sizeText: item.size, brandName: item.brand, signPrice: item.price, unitName: item.unit },
  );
  return {
    id: String(data.priceId),
    item: data.itemName || item.item,
    size: data.sizeText || item.size,
    brand: data.brandName || item.brand,
    price: Number(data.signPrice ?? item.price) || 0,
    unit: data.unitName || item.unit,
  };
}

export async function addFollowup(input: { customer: string; matter: string; owner: string; dueDate: string; note: string }) {
  const { data } = await httpClient.post<{
    followupId: number;
    docNo?: string;
    title?: string;
    statusCode?: string;
    assigneeName?: string;
    dueDate?: string;
    note?: string;
    createdAt?: string;
  }>("/api/v1/followups", {
    docNo: input.customer,
    title: input.matter,
    assigneeName: input.owner,
    dueDate: input.dueDate || undefined,
    note: input.note,
    statusCode: "OPEN",
  });
  return {
    id: String(data.followupId),
    customer: data.docNo || input.customer,
    dept: "",
    owner: data.assigneeName || input.owner,
    matter: data.title || input.matter,
    followDate: (data.createdAt || "").slice(0, 10),
    dueDate: data.dueDate || input.dueDate,
    status: data.statusCode || "OPEN",
    note: data.note || input.note,
  } satisfies Followup;
}

export async function askKnowledge(question: string) {
  const { data } = await httpClient.post<number>("/api/v1/knowledge/asks", { question });
  return String(data);
}

export async function listKnowledgeAsks() {
  const { data } = await httpClient.get<Array<{ askId: number; question?: string; askedBy?: string; statusCode?: string; answer?: string }>>(
    "/api/v1/knowledge/asks",
  );
  return (data ?? []).map((row) => ({
    id: String(row.askId),
    question: row.question || "",
    askedBy: row.askedBy || "",
    status: row.statusCode || "",
    answer: row.answer || "",
  }));
}

export async function getUserCatalog() {
  const { data } = await httpClient.get<{ pages?: string[]; caps?: string[]; presets?: Array<{ positionKey?: string; label?: string }> }>(
    "/api/v1/users/catalog",
  );
  return {
    pages: data?.pages ?? [],
    caps: data?.caps ?? [],
    presets: data?.presets ?? [],
  };
}

export async function createStaffUser(input: { email: string; displayName: string; department: string; roleCode: string; password: string }) {
  await httpClient.post("/api/v1/users", {
    ...input,
    activeFlag: "Y",
  });
}

export async function addSupportTicket(topic: string): Promise<SupportTicket> {
  const { data } = await httpClient.post<{ ticketId: number; title?: string; reporterEmail?: string; statusCode?: string }>(
    "/api/v1/support/tickets",
    { title: topic, body: topic, statusCode: "OPEN" },
  );
  return {
    id: String(data.ticketId),
    from: data.reporterEmail || "",
    topic: data.title || topic,
    status: (data.statusCode || "").toUpperCase().includes("DONE") ? "done" : "open",
    when: new Date().toISOString().slice(0, 16).replace("T", " "),
  };
}

export async function getOps(): Promise<OpsOverview> {
  const [followups, customers, groups, activity, users, tickets, knowledge, prices] = await Promise.all([
    getAllPagesSafe<{ followupId: number; docNo?: string; title?: string; statusCode?: string; assigneeName?: string; dueDate?: string; note?: string; createdAt?: string }>("/api/v1/followups"),
    getAllPagesSafe<{ customerId: number; customerCode?: string; customerName?: string; siteName?: string; groupName?: string; contactPerson?: string; tel?: string; address?: string; capexNeeded?: string }>("/api/v1/customers"),
    getAllPagesSafe<{ groupId: number; groupCode?: string; groupName?: string; description?: string }>("/api/v1/groups"),
    getAllPagesSafe<{ logId: number; createdAt?: string; actorEmail?: string; actType?: string; entityKey?: string; detail?: string }>("/api/v1/activity"),
    getAllPagesSafe<{ userId: number; email?: string; displayName?: string; department?: string; roleCode?: string; pages?: string[] }>("/api/v1/users"),
    getAllPagesSafe<{ ticketId: number; title?: string; reporterEmail?: string; statusCode?: string; body?: string; assigneeEmail?: string }>("/api/v1/support/tickets"),
    getAllPagesSafe<{ kbId: number; question?: string; categoryName?: string; answer?: string }>("/api/v1/knowledge"),
    getAllPagesSafe<{ priceId: number; itemName?: string; sizeText?: string; brandName?: string; signPrice?: number; unitName?: string }>("/api/v1/price-items"),
  ]);

  const support: SupportTicket[] = tickets.map((row) => ({
    id: String(row.ticketId),
    from: row.reporterEmail || "",
    topic: row.title || "",
    status: (row.statusCode || "").toUpperCase().includes("DONE") || (row.statusCode || "").toUpperCase().includes("CLOSE") ? "done" : "open",
    when: "",
  }));

  return {
    followups: followups.map((row) => ({
      id: String(row.followupId),
      customer: row.docNo || "",
      dept: "",
      owner: row.assigneeName || "",
      matter: row.title || "",
      followDate: (row.createdAt || "").slice(0, 10),
      dueDate: row.dueDate || "",
      status: row.statusCode || "",
      note: row.note || "",
    })),
    customers: customers.map((row) => ({
      id: String(row.customerId),
      code: row.customerCode || "",
      name: row.customerName || "",
      branch: row.siteName || "",
      group: row.groupName || "",
      extra: row.capexNeeded === "Y" ? "Capex" : "",
      contact: row.contactPerson || "",
      phone: row.tel || "",
      address: row.address || "",
      note: "",
    })),
    groups: groups.map((row) => ({
      id: String(row.groupId),
      color: "bg-info",
      code: row.groupCode || "",
      name: row.groupName || "",
      desc: row.description || "",
      customers: 0,
      jobs: 0,
      note: "",
    })),
    activity: activity.map((row) => ({
      id: String(row.logId),
      time: row.createdAt || "",
      user: row.actorEmail || "",
      nick: "",
      dept: "",
      role: "",
      action: row.actType || "",
      target: row.entityKey || "",
      detail: row.detail || "",
    })),
    users: users.map((row) => ({
      id: String(row.userId),
      email: row.email || "",
      name: row.displayName || row.email || "",
      dept: row.department || "",
      role: row.roleCode || "",
      perms: (row.pages ?? []).join(", "),
      lastLogin: "—",
    })),
    assistant: ASSISTANT.map((card) =>
      card.id === "kb"
        ? { ...card, meta: String(knowledge.length) }
        : card.id === "price"
          ? { ...card, meta: String(prices.length) }
          : card,
    ),
    support,
    opsIssues: support.map((row) => ({
      id: row.id,
      cat: "general",
      title: row.topic,
      owner: row.from,
      status: row.status,
    })),
    knowledge: knowledge.map((row) => ({
      id: String(row.kbId),
      title: row.question || "",
      tags: row.categoryName || "",
      body: row.answer || "",
    })),
    prices: prices.map((row) => ({
      id: String(row.priceId),
      item: row.itemName || "",
      size: row.sizeText || "",
      brand: row.brandName || "",
      price: Number(row.signPrice) || 0,
      unit: row.unitName || "",
    })),
  };
}
